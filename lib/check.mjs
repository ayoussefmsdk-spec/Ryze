// The check runner — fetches fresh stats for clips, applies the guard checks,
// records history, and handles cycle freezing. Used by the "Check now" button,
// single-clip rechecks, fetch-on-submit, and the scheduler.
import { query } from './db.mjs';
import { extractYouTubeId, parseClip } from '../core/platform.mjs';
import { evaluateFlags, resolveViews, TRANSIENT_FLAGS } from '../core/normalize.mjs';
import { computeEngagement } from '../core/payout.mjs';
import { analyzeViewCurve, engagementSuspect } from '../core/intel.mjs';
import { fetchYouTubeStats } from './fetchers/youtube.mjs';
import { fetchTikTokStats, fetchInstagramStats } from './fetchers/apify.mjs';
import { fetchFacebookStats, resolveFbShareUrl } from './fetchers/facebook.mjs';
import { fbPostsFirst, rememberFbVia } from './fbVia.mjs';

const isFbShareKey = (k) => typeof k === 'string' && k.startsWith('facebook:share:');

/**
 * upgradeFbShareClip(clip, realUrl) — a Facebook clip stored as an opaque
 * share link (facebook.com/share/r/…) is moved to its REAL reel URL + key, so
 * page-route matching and duplicate detection work from now on. If the same
 * reel is already in this cycle, the share copy is flagged 'duplicate' (the
 * one-per-cycle index exempts flagged copies, so the update can't collide).
 * Mutates `clip` in place so the caller's lookups use the new key.
 */
async function upgradeFbShareClip(clip, realUrl) {
  if (!isFbShareKey(clip.normalized_key) || !realUrl) return;
  const p = parseClip(realUrl);
  if (!p.valid || !p.key || isFbShareKey(p.key) || !/^\d{6,}$/.test(String(p.id || ''))) return;
  const { rows: other } = await query(
    `select 1 from clips where cycle_id = $1 and normalized_key = $2 and id <> $3 limit 1`,
    [clip.cycle_id, p.key, clip.id],
  );
  // alias_key keeps the share link's own key, so the same share link pasted
  // again later is recognised as this clip.
  await query(
    `update clips set url = $1, normalized_key = $2, alias_key = coalesce(alias_key, $5),
            flags = case when $3 then (select array(select distinct unnest(flags || '{duplicate}'::text[]))) else flags end
      where id = $4`,
    [p.canonicalUrl || realUrl, p.key, other.length > 0, clip.id, clip.normalized_key],
  );
  clip.url = p.canonicalUrl || realUrl;
  clip.normalized_key = p.key;
}

/** Before a Facebook fetch: follow share links to their real reel URLs. */
async function resolveFbShareClips(clips) {
  for (const c of clips) {
    if (!isFbShareKey(c.normalized_key)) continue;
    const real = await resolveFbShareUrl(c.url);
    if (real) await upgradeFbShareClip(c, real);
  }
}

// Flags recomputed from fetched data each check; ingestion-time flags persist.
const FETCH_FLAGS = ['unknown_account', 'outside_dates', 'missing_hashtag', 'ig_suspect', 'view_drop', 'removed', 'fetch_failed', 'engagement_suspect', 'velocity_suspect', 'api_glitch'];

// Platforms fetched through Apify — the only source that can silently return
// bad numbers (zeroes / truncated stats) when the scraper is degraded.
const APIFY_PLATFORMS = new Set(['tiktok', 'instagram', 'facebook']);

/** 'YYYY-MM-DD' for "now" in an IANA timezone. */
export function todayInTz(tz) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

/** Load cycle with its campaign timezone resolved. */
export async function getCycleWithTz(cycleId) {
  const { rows } = await query(
    `select cy.*, coalesce(cy.timezone, ca.timezone) as effective_tz, ca.name as campaign_name
       from cycles cy join campaigns ca on ca.id = cy.campaign_id
      where cy.id = $1`,
    [cycleId],
  );
  return rows[0] || null;
}

/** True when the cycle's end date has passed in its timezone. */
export function isPastEnd(cycle) {
  return todayInTz(cycle.effective_tz) > String(cycle.ends_on);
}

/** Cycle context for evaluateFlags (camelCase shape the core expects). */
function flagCycle(cycle) {
  return {
    enforcePostWindow: cycle.enforce_post_window,
    startsOn: cycle.starts_on,
    endsOn: cycle.ends_on,
    hashtagMode: cycle.hashtag_mode,
    requiredHashtags: cycle.required_hashtags || [],
  };
}

/** Linked handles for one clipper+platform. */
async function knownHandles(clipperId, platform) {
  const { rows } = await query(
    `select handle from clipper_accounts where clipper_id = $1 and platform = $2`,
    [clipperId, platform],
  );
  return rows.map((r) => r.handle);
}

/** Apply fetched stats to one clip row: flags, views, history, auto-reject. */
async function applyStats(clip, cycle, stats) {
  // Views NEVER go down on their own (all platforms). The floor is the
  // highest number recorded since the manager last typed one (Set stats) —
  // a lower fetch means the scraper/API returned bad data, so the floor is
  // kept and the clip flagged; the next good check brings it up. Only a
  // typed number can lower views.
  const { rows: peakRows } = await query(
    `select max(views) as peak from view_history
      where clip_id = $1 and ($2::timestamptz is null or checked_at >= $2)`,
    [clip.id, clip.floor_reset_at || null],
  );
  const legacyManual = clip.manual_override && !clip.floor_reset_at;
  const floor = legacyManual
    ? Number(clip.views) || 0
    : Math.max(Number(clip.views) || 0, Number(peakRows[0]?.peak) || 0);
  let vr = resolveViews({ fetched: stats.views, floor });
  // Locked views are final: whatever the source says, the number stays, and
  // a different read is not a "glitch".
  if (clip.views_locked) vr = { views: Number(clip.views) || 0, glitch: false, lowRead: true };
  if (vr.glitch) {
    // The whole read is suspect: don't let it lower likes/comments either.
    const keep = (prev, next) => (prev == null ? next : next == null ? prev : Math.max(Number(prev), Number(next)));
    stats = { ...stats, likes: keep(clip.likes, stats.likes), comments: keep(clip.comments, stats.comments) };
  }

  const accounts = await knownHandles(clip.clipper_id, clip.platform);
  // One account can answer under several names (Facebook: numeric id, page
  // name, display name — different per scraper). Store ONE: the name the
  // manager linked, else the name the clip already carries — so a clip never
  // flips between names and per-account totals stay together.
  let accountHandle = stats.accountHandle;
  if (Array.isArray(stats.accountAliases) && stats.accountAliases.length) {
    const canon = (h) => String(h).toLowerCase().replace(/^@/, '').replace(/\s+/g, '');
    const names = new Set(stats.accountAliases.map(canon));
    const linked = accounts.find((a) => names.has(canon(a)));
    if (linked) accountHandle = linked;
    else if (clip.account_handle && names.has(canon(clip.account_handle))) accountHandle = clip.account_handle;
  }
  const newFlags = evaluateFlags({
    stats,
    cycle: flagCycle(cycle),
    clipperAccounts: accounts,
    previousViews: null, // views can't drop anymore; a bad low read is api_glitch below
  });
  if (vr.glitch) newFlags.push('api_glitch');

  // A typed number stays "manual" until a fetch meets or beats it.
  const keepManual = Boolean(clip.manual_override) && vr.lowRead;
  const views = vr.views;
  const engagement = computeEngagement({ views, likes: stats.likes, comments: stats.comments });

  // Fraud intelligence: engagement floor + view-curve forensics.
  if (engagementSuspect({ platform: clip.platform, views, likes: stats.likes, comments: stats.comments })) {
    newFlags.push('engagement_suspect');
  }
  const { rows: histRows } = await query(
    `select extract(epoch from checked_at)*1000 as t, views
       from view_history where clip_id = $1 order by checked_at asc limit 200`,
    [clip.id],
  );
  const curvePoints = [...histRows.map((r) => ({ t: Number(r.t), views: Number(r.views) })), { t: Date.now(), views }];
  if (analyzeViewCurve(curvePoints).suspect) newFlags.push('velocity_suspect');

  const kept = (clip.flags || []).filter((f) => !FETCH_FLAGS.includes(f));
  // Manager-dismissed flags never come back — except per-fetch ones, which
  // describe THIS read and must be able to fire again.
  const dismissed = new Set((clip.dismissed_flags || []).filter((f) => !TRANSIENT_FLAGS.includes(f)));
  const flags = [...new Set([...kept, ...newFlags])].filter((f) => !dismissed.has(f));

  // Hashtag auto-reject (only demotes pending clips; approved stays your call).
  let status = clip.status;
  if (cycle.hashtag_mode === 'auto_reject' && flags.includes('missing_hashtag') && status === 'pending') {
    status = 'rejected';
  }

  const { rows } = await query(
    `update clips set
        views = $1, likes = $2, comments = $3, engagement = $4,
        account_handle = coalesce($5, account_handle),
        caption = coalesce($6, caption),
        posted_at = coalesce($7, posted_at),
        thumbnail_url = coalesce($8, thumbnail_url),
        last_checked_at = now(), miss_streak = 0, glitch_hold_views = null,
        source = case when $12 then source else 'auto' end,
        manual_override = case when $12 then manual_override else false end,
        flags = $9, status = $10
      where id = $11
      returning *`,
    [
      views, stats.likes, stats.comments, engagement,
      accountHandle, stats.caption, stats.postedAt, stats.thumbnailUrl,
      flags, status, clip.id, keepManual,
    ],
  );
  await query(
    `insert into view_history (clip_id, views, likes, comments) values ($1,$2,$3,$4)`,
    [clip.id, views, stats.likes, stats.comments],
  );
  return rows[0];
}

/** Mark a clip's fetch as failed without losing its last known numbers.
 *  Respects manager-dismissed flags. */
async function markFailed(clipId, flag) {
  // fetch_failed / removed are per-fetch facts — always raise them.
  await query(
    `update clips set flags = (select array(select distinct unnest(flags || $1::text[])))
      where id = $2`,
    [[flag], clipId],
  );
}

/** Second duplicate-detection layer, independent of the ingest paths: every
 *  check run re-scans the whole cycle and flags any extra copies of the same
 *  video (all but the earliest). Catches anything that ever slips through —
 *  races, rescues, old data. Respects manager-dismissed flags. */
async function sweepDuplicates(cycleId) {
  const { rows } = await query(
    `update clips c
        set flags = (select array(select distinct unnest(c.flags || '{duplicate}'::text[])))
      where c.cycle_id = $1
        and not ('duplicate' = any(c.flags))
        and not ('duplicate' = any(c.dismissed_flags))
        and exists (select 1 from clips e
                     where e.cycle_id = c.cycle_id and e.normalized_key = c.normalized_key
                       and e.id <> c.id
                       and (e.created_at < c.created_at or (e.created_at = c.created_at and e.id < c.id)))
      returning c.id`,
    [cycleId],
  );
  return rows.length;
}

/** FB clips whose own account_handle is unresolved borrow the CLIPPER's linked
 *  Facebook page — that's what powers the page-route fetch for /reel/ links
 *  (whose URLs never reveal the posting page). */
export async function withFbHandles(clips) {
  // Candidates per clip = its own stored handle PLUS every facebook page
  // linked to its clipper — a stale/wrong handle on the clip (or a page that
  // was re-linked later) must never block the page-route fetch.
  const clipperIds = [...new Set(clips.map((c) => c.clipper_id))];
  const linked = new Map(); // clipper_id -> [handles]
  if (clipperIds.length) {
    const { rows } = await query(
      `select clipper_id, handle from clipper_accounts where platform = 'facebook' and clipper_id = any($1)`,
      [clipperIds],
    );
    for (const r of rows) linked.set(r.clipper_id, [...(linked.get(r.clipper_id) || []), r.handle]);
  }
  const allHandles = [...new Set(clips.flatMap((c) => [c.account_handle, ...(linked.get(c.clipper_id) || [])]).filter(Boolean))];
  const postsFirst = await fbPostsFirst(allHandles);
  return clips.map((c) => {
    const handles = [...new Set([c.account_handle, ...(linked.get(c.clipper_id) || [])].filter(Boolean))];
    return { url: c.url, handle: handles[0] || null, handles, postsFirst: handles.filter((h) => postsFirst.has(h)), postedAt: c.posted_at || null };
  });
}

/** Persist which scraper read each Facebook account during a fetch. */
export async function persistFbVias(stats) {
  for (const [h, via] of stats?.fbVias || []) {
    try { await rememberFbVia(h, via); } catch { /* best effort */ }
  }
}

/** A paid (Apify) batch succeeded but this post wasn't in it. One miss is a
 *  scraper hiccup ("check failed"); two IN A ROW means the post is really
 *  gone/private ("video removed?"). A successful fetch resets the streak. */
async function recordPaidMiss(clip) {
  // Facebook misses never escalate to "removed": its page-route fetch only
  // sees a page's recent posts, so an older clip missing from a batch is
  // expected — not evidence of deletion.
  if (clip.platform === 'facebook') {
    await markFailed(clip.id, 'fetch_failed');
    return;
  }
  const streak = Number(clip.miss_streak || 0) + 1;
  await query(`update clips set miss_streak = $1 where id = $2`, [streak, clip.id]);
  if (streak >= 2) {
    await query(`update clips set flags = array_remove(flags, 'fetch_failed') where id = $1`, [clip.id]);
    await markFailed(clip.id, 'removed');
  } else {
    await markFailed(clip.id, 'fetch_failed');
  }
}

/** Guard: how many paid (Apify) fetches happened today vs the cap. */
async function paidBudgetLeft() {
  const { rows: capRows } = await query(`select apify_daily_cap from app_settings where id = 1`);
  const cap = capRows[0]?.apify_daily_cap ?? 200;
  const { rows } = await query(
    `select count(*)::int as used
       from view_history vh join clips c on c.id = vh.clip_id
      where c.platform in ('tiktok','instagram','facebook') and vh.checked_at::date = current_date`,
  );
  const used = rows[0]?.used ?? 0;
  return { left: Math.max(0, cap - used), cap, used };
}

/**
 * runCheck(cycleId, { scope }) — scope: 'free' (YouTube only) | 'paid'
 * (TikTok+IG) | 'facebook' (FB only) | 'all' (YouTube+TikTok+IG — never FB).
 * Returns a summary { checked, failed, skipped, frozen }.
 * Handles freeze: when the end date has passed, runs one final capture, then
 * marks the cycle frozen so future checks skip it.
 */
export async function runCheck(cycleId, { scope = 'all', onProgress = null, clipIds = null } = {}) {
  // Progress notes for the background runner (best-effort, never throws).
  const note = async (text) => { try { await onProgress?.(text); } catch { /* ignore */ } };
  const cycle = await getCycleWithTz(cycleId);
  if (!cycle) throw new Error('Cycle not found');
  if (cycle.status === 'frozen') return { frozen: true, checked: 0, failed: 0, skipped: 0 };

  // 'clips' = read just the given clips (links that were just pasted in): a
  // partial read, so it never counts as the cycle's final capture.
  const dueFreeze = scope !== 'clips' && cycle.status === 'active' && isPastEnd(cycle);

  let { rows: clips } = await query(
    `select * from clips where cycle_id = $1 and status in ('pending','approved')`,
    [cycleId],
  );
  // Clips whose views the manager LOCKED are left exactly as they are: not
  // fetched (no cost), not flagged, not counted.
  const locked = clips.filter((c) => c.views_locked).length;
  clips = clips.filter((c) => !c.views_locked);
  if (scope === 'clips') {
    const want = new Set((clipIds || []).map(String));
    clips = clips.filter((c) => want.has(String(c.id)));
    await note(`Reading ${clips.length} new clip${clips.length === 1 ? '' : 's'}…`);
  }
  // 'retry' = only clips whose last check failed or returned bad data — a
  // cheap targeted re-fetch instead of paying for the whole cycle again.
  if (scope === 'retry') {
    clips = clips.filter((c) => (c.flags || []).some((f) => f === 'fetch_failed' || f === 'api_glitch'));
    await note(`Retrying ${clips.length} clip${clips.length === 1 ? '' : 's'} whose last check failed…`);
  }

  let checked = 0;
  let failed = 0;
  let skipped = 0;
  let unfetched = 0; // batches Apify couldn't run even after retries (numbers kept)
  let failError = null;

  // ---- YouTube (free; runs for 'all' and 'free' scopes) ---------------------
  const ytClips = clips.filter((c) => c.platform === 'youtube');
  if (ytClips.length && (scope === 'all' || scope === 'free' || scope === 'retry' || scope === 'clips')) {
    await note(`YouTube: checking ${ytClips.length} clips (free)…`);
    try {
      const ids = ytClips.map((c) => extractYouTubeId(c.url)).filter(Boolean);
      const { stats, missing } = await fetchYouTubeStats(ids);
      for (const clip of ytClips) {
        const id = extractYouTubeId(clip.url);
        if (id && stats.has(id)) {
          await applyStats(clip, cycle, stats.get(id));
          checked++;
        } else if (id && missing.has(id)) {
          await markFailed(clip.id, 'removed');
          failed++;
        }
      }
    } catch {
      for (const clip of ytClips) await markFailed(clip.id, 'fetch_failed');
      failed += ytClips.length;
    }
  }

  // ---- TikTok + Instagram + Facebook (paid, per-scope) ----------------------
  // scope: 'all' = YouTube+TikTok+IG · 'paid' = TikTok+IG only (their
  // schedule) · 'facebook' = FB only (its own button/schedule) · 'free' = YT.
  // Facebook is deliberately NOT part of 'all': it's month-end-only tracking,
  // and 'all' gets pressed casually — FB spends Apify credit only when its
  // dedicated scope runs.
  const doPaid = scope === 'all' || scope === 'paid' || scope === 'retry' || scope === 'clips';
  const doFb = scope === 'facebook' || scope === 'retry' || scope === 'clips';
  let capInfo = null; // set when the daily spend cap limited this run
  if (doPaid || doFb) {
    const guard = await paidBudgetLeft();
    let budget = guard.left;
    for (const [platform, fetcher, enabled] of [
      ['tiktok', fetchTikTokStats, doPaid],
      ['instagram', fetchInstagramStats, doPaid],
      ['facebook', fetchFacebookStats, doFb],
    ]) {
      const group = clips.filter((c) => c.platform === platform);
      if (!group.length) continue;
      if (!enabled) { skipped += group.length; continue; }
      // Spend cap: check as many as the budget allows — STALEST first, so
      // every clip still rotates through across runs — and say so, instead of
      // silently skipping the whole platform.
      let toCheck = group;
      if (budget < group.length) {
        capInfo = { cap: guard.cap, used: guard.used };
        toCheck = [...group]
          .sort((a, b) => new Date(a.last_checked_at || 0) - new Date(b.last_checked_at || 0))
          .slice(0, Math.max(0, budget));
        skipped += group.length - toCheck.length;
        if (!toCheck.length) continue;
      }
      budget -= toCheck.length;
      await note(`${platform === 'tiktok' ? 'TikTok' : platform === 'instagram' ? 'Instagram' : 'Facebook'}: fetching ${toCheck.length} clips from Apify (runs in batches of 100)…`);
      try {
        // FB gets url+handle pairs (its fetcher can fall back to the page route).
        if (platform === 'facebook') await resolveFbShareClips(toCheck);
        const stats = platform === 'facebook'
          ? await fetcher(await withFbHandles(toCheck))
          : await fetcher(toCheck.map((c) => c.url));
        if (platform === 'facebook') await persistFbVias(stats);
        await note(`${platform}: saving ${toCheck.length} results…`);
        for (const clip of toCheck) {
          const s = stats.get(clip.normalized_key);
          if (s) {
            if (s.resolvedUrl) await upgradeFbShareClip(clip, s.resolvedUrl);
            await applyStats(clip, cycle, s); checked++;
          }
          // The batch itself could not be fetched (even after retries): NOT
          // evidence the post is gone — keep its numbers, flag "check failed",
          // never count toward "removed".
          else if (stats.unfetched?.has(clip.normalized_key)) {
            await markFailed(clip.id, 'fetch_failed'); failed++; unfetched++;
            failError ??= stats.failError || null;
          }
          // Batch succeeded but this post came back empty. Could be deleted —
          // or Apify degrading. Two consecutive misses before "removed".
          else { await recordPaidMiss(clip); failed++; }
        }
      } catch (err) {
        for (const clip of toCheck) await markFailed(clip.id, 'fetch_failed');
        failed += toCheck.length;
        unfetched += toCheck.length;
        failError ??= String(err?.message || err).slice(0, 300);
      }
    }
  } else {
    skipped += clips.filter((c) => APIFY_PLATFORMS.has(c.platform)).length;
  }

  // Twitter/other are manual-only — never fetched.

  // Duplicate safety net — flags any same-video copies that ever slipped in.
  await note('Finishing: duplicate sweep…');
  const dupesFlagged = await sweepDuplicates(cycleId);

  if (dueFreeze) {
    await query(
      `update cycles set status = 'frozen', freeze_at = now() where id = $1 and status = 'active'`,
      [cycleId],
    );
    await query(
      `insert into cycle_changes (cycle_id, field, old_value, new_value, note)
         values ($1, 'status', 'active', 'frozen', 'End date passed — final capture done, tracking stopped')`,
      [cycleId],
    );
  }

  return { checked, failed, skipped, unfetched, failError, frozen: dueFreeze, dupesFlagged, capInfo, locked };
}

/** Fetch stats for ONE clip (recheck button / fetch-on-submit). */
export async function fetchSingleClip(clipId) {
  const { rows } = await query(`select * from clips where id = $1`, [clipId]);
  const clip = rows[0];
  if (!clip) throw new Error('Clip not found');
  const cycle = await getCycleWithTz(clip.cycle_id);
  if (!cycle || cycle.status === 'frozen') return clip;
  if (clip.views_locked) return clip; // final numbers — nothing to fetch

  if (clip.platform === 'youtube') {
    const id = extractYouTubeId(clip.url);
    if (!id) throw new Error('Could not read a video id from this URL');
    const { stats, missing } = await fetchYouTubeStats([id]);
    if (stats.has(id)) return applyStats(clip, cycle, stats.get(id));
    if (missing.has(id)) { await markFailed(clip.id, 'removed'); }
    return clip;
  }
  if (APIFY_PLATFORMS.has(clip.platform)) {
    if ((await paidBudgetLeft()).left < 1) throw new Error('Daily paid-check cap reached — raise it in System');
    const fetcher = clip.platform === 'tiktok' ? fetchTikTokStats
      : clip.platform === 'instagram' ? fetchInstagramStats
        : fetchFacebookStats;
    if (clip.platform === 'facebook') await resolveFbShareClips([clip]);
    const fbPairs = clip.platform === 'facebook' ? await withFbHandles([clip]) : null;
    const stats = fbPairs ? await fetcher(fbPairs) : await fetcher([clip.url]);
    if (fbPairs) await persistFbVias(stats);
    const s = stats.get(clip.normalized_key);
    if (s) {
      if (s.resolvedUrl) await upgradeFbShareClip(clip, s.resolvedUrl);
      return applyStats(clip, cycle, s);
    }
    // FB dead-end: without a page handle the page-route can't even try —
    // say exactly what unblocks it instead of failing silently.
    if (clip.platform === 'facebook') {
      throw new Error(
        'Facebook did not return this post. Open the link to make sure it still works and is public; if it does, try again in a minute, or type the number with Set stats.',
      );
    }
    await recordPaidMiss(clip); // fetch ran, post not there — removed after 2 misses
    return clip;
  }
  // twitter/other: manual platforms — nothing to fetch.
  return clip;
}

// Account-scan orchestrator: pull a clipper's recent posts from their linked
// accounts, keep only tagged + in-window + new ones, ingest them as clips.
import { query, getPool } from './db.mjs';
import { parseClip } from '../core/platform.mjs';
import { computeEngagement } from '../core/payout.mjs';
import { selectScanCandidates, estimateScanCostCents, resolveScanHashtags, scanCoverage } from '../core/scan.mjs';
import { fetchChannelRecent } from './fetchers/youtube.mjs';
import { scanTikTokProfile, scanInstagramProfile } from './fetchers/apify.mjs';
import { scanFacebookPage } from './fetchers/facebook.mjs';

const PAID = new Set(['tiktok', 'instagram', 'facebook']);
// Accounts are read a few at a time: a deep scan of 9 accounts one after the
// other took far too long, and each account is its own scraper run anyway.
const SCAN_PARALLEL = Math.max(1, Number(process.env.SCAN_PARALLEL_ACCOUNTS) || 3);
/** Most skipped posts listed back to the panel (the counts are always complete). */
export const SKIPPED_LIST_MAX = 1000;

/**
 * scanClipper({ cycleId, clipperId, perAccount, autoApprove, onlyAccounts })
 * onlyAccounts: optional array of "platform:handle" strings — when given, only
 * those linked accounts are scanned (the panel's per-account checkboxes).
 * onProgress(text): optional — called with a short human note as the scan moves.
 * Returns { scanned, accepted, rejected:{...}, costCents, ingested:[clip] }.
 */
/** scanHashtags: undefined = follow the cycle's hashtag rule;
 *  [] = no hashtag needed for THIS scan; ['tag'] = require these for THIS scan. */
export async function scanClipper({ cycleId, clipperId, perAccount = 20, autoApprove = false, onlyAccounts = null, scanHashtags = undefined, onProgress = null }) {
  const say = (text) => { try { Promise.resolve(onProgress?.(text)).catch(() => {}); } catch { /* progress is best-effort */ } };
  const cycle = (await query(`select * from cycles where id = $1`, [cycleId])).rows[0];
  if (!cycle) throw new Error('Cycle not found');
  if (cycle.status !== 'active') throw new Error('Cycle is not active');

  let accounts = (await query(
    `select platform, handle from clipper_accounts where clipper_id = $1`, [clipperId],
  )).rows;
  if (!accounts.length) throw new Error('This clipper has no linked accounts to scan');
  if (Array.isArray(onlyAccounts) && onlyAccounts.length) {
    const pick = new Set(onlyAccounts.map(String));
    accounts = accounts.filter((a) => pick.has(`${a.platform}:${a.handle}`));
    if (!accounts.length) throw new Error('None of the selected accounts belong to this clipper');
  }

  // Pull recent posts per linked account. NOTHING fails silently: every
  // account that couldn't be scanned (or came back suspiciously empty) is
  // reported in `issues` so a missed clip is never a mystery.
  const allowed = (cycle.allowed_platforms || []);
  // One account -> { posts, issues, notes }. Never throws: one bad account
  // never kills the scan — but you WILL hear about it.
  const scanOne = async (acc) => {
    const accKey = `${acc.platform}:${acc.handle}`;
    const res = { accKey, platform: acc.platform, handle: acc.handle, posts: null, issues: [], notes: [] };
    if (allowed.length && !allowed.includes(acc.platform)) {
      res.issues.push({ account: accKey, note: `skipped — ${acc.platform} isn't allowed in this cycle` });
      return res;
    }
    let posts = [];
    try {
      if (acc.platform === 'youtube') posts = await fetchChannelRecent(acc.handle, perAccount);
      else if (acc.platform === 'tiktok') posts = await scanTikTokProfile(acc.handle, perAccount);
      else if (acc.platform === 'instagram') posts = await scanInstagramProfile(acc.handle, perAccount);
      else if (acc.platform === 'facebook') {
        posts = await scanFacebookPage(acc.handle, perAccount, {
          onPage: ({ pages, reels }) => say(`Facebook @${acc.handle}: ${reels} reels so far (request ${pages}) — Facebook only gives ~30 posts at a time`),
        });
      }
      else {
        res.issues.push({ account: accKey, note: 'can’t be scanned (manual-only platform) — add its clips by link' });
        return res;
      }
    } catch (err) {
      res.issues.push({ account: accKey, note: `fetch FAILED — this account was not scanned: ${String(err.message || err).slice(0, 160)}` });
      return res;
    }
    res.posts = posts;
    if (posts.length === 0) {
      res.issues.push({
        account: accKey,
        note: posts.warning
          || 'zero posts came back — check the handle spelling, or the account may be private/empty',
      });
    } else if (posts.warning) {
      // A successful read via the backup scraper isn't a failure — it's info.
      if (posts.info) res.notes.push({ account: accKey, note: posts.warning });
      else res.issues.push({ account: accKey, note: `partial scan — ${posts.warning}` });
    }
    return res;
  };

  const perAcc = new Array(accounts.length);
  let doneAcc = 0;
  const runLanes = async (indexes, work) => {
    let next = 0;
    const lane = async () => {
      while (next < indexes.length) {
        const i = indexes[next++];
        perAcc[i] = await work(accounts[i]);
        doneAcc++;
        const r = perAcc[i];
        say(`Reading accounts — ${doneAcc} of ${accounts.length} done (@${r.handle}: ${r.posts ? `${r.posts.length} posts` : 'not read'})`);
      }
    };
    await Promise.all(Array.from({ length: Math.min(SCAN_PARALLEL, indexes.length) }, lane));
  };
  say(`Reading ${accounts.length} account${accounts.length === 1 ? '' : 's'} — up to ${perAccount} posts each…`);

  // A Facebook account is often linked twice: by the number in its profile
  // link AND by its name ("wz-clips"). The name is usually just the display
  // name — facebook.com/wz-clips opens nothing. So Facebook accounts linked by
  // NAME go last: by then the numbered ones have been read and have told us
  // every name they go by, and a name that is one of those is the same
  // account — not scanned (and paid for) a second time.
  const canon = (h) => String(h).toLowerCase().replace(/^@/, '').replace(/\s+/g, '');
  const isFbName = (a) => a.platform === 'facebook' && !/^\d{5,}$/.test(String(a.handle).replace(/^@/, ''));
  const first = accounts.map((_, i) => i).filter((i) => !isFbName(accounts[i]));
  const later = accounts.map((_, i) => i).filter((i) => isFbName(accounts[i]));
  await runLanes(first, scanOne);
  const fbNames = new Map(); // a name a scanned Facebook account goes by -> the handle it was scanned under
  for (const i of first) {
    const r = perAcc[i];
    if (r.platform !== 'facebook' || !r.posts) continue;
    for (const p of r.posts) for (const name of p.accountAliases || []) if (!fbNames.has(canon(name))) fbNames.set(canon(name), r.handle);
  }
  await runLanes(later, async (acc) => {
    const same = fbNames.get(canon(acc.handle));
    if (same) {
      return {
        accKey: `${acc.platform}:${acc.handle}`, platform: acc.platform, handle: acc.handle, posts: null, issues: [],
        notes: [{ account: `${acc.platform}:${acc.handle}`, note: `same Facebook account as @${same} (this is its display name) — already read above, not scanned twice. You can unlink @${acc.handle}.` }],
      };
    }
    const r = await scanOne(acc);
    // Nothing came back for a NAME: most likely it is not a real address.
    if (r.posts && r.posts.length === 0) {
      r.issues = [{
        account: r.accKey,
        note: `facebook.com/${acc.handle} could not be opened — on Facebook a name like this is often only the display name, not a real address. Link the account by the number in its profile link (facebook.com/profile.php?id=…) instead.`,
      }];
    }
    return r;
  });

  // Assemble in the accounts' own order, so results never depend on which
  // account happened to finish first.
  const candidates = [];
  const issues = []; // [{ account: 'platform:handle', note }] — real problems
  const notes = [];  // same shape — FYI only (e.g. read via the backup scraper)
  const pulled = {}; // 'platform:handle' -> posts fetched (=== perAccount ⇒ hit the depth limit)
  let paidPosts = 0;
  let unparseable = 0;
  // Per account: was it read back far enough that nothing in the cycle can
  // have been left unread? (See scanCoverage.)
  const coverage = {};
  const dayOf = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));
  for (const r of perAcc) {
    issues.push(...r.issues);
    notes.push(...r.notes);
    if (!r.posts) continue;
    pulled[r.accKey] = r.posts.length;
    if (r.posts.length) {
      const cov = scanCoverage({
        postedAts: r.posts.map((p) => p.postedAt), asked: perAccount,
        startsOn: dayOf(cycle.starts_on), enforceWindow: cycle.enforce_post_window,
      });
      coverage[r.accKey] = cov;
      if (!cov.complete) {
        issues.push({
          account: r.accKey,
          note: cycle.enforce_post_window
            ? `stopped at the ${perAccount} posts you asked for — it only got back to ${cov.backTo || 'an unknown date'}, but this cycle starts ${dayOf(cycle.starts_on)}. Anything this account posted between those dates was NOT read. Scan this account again with a higher number.`
            : `stopped at the ${perAccount} posts you asked for — this account has more (older) posts that were not read. Scan it again with a higher number if you need them.`,
        });
      }
    }
    // Billed = what the scraper returned (Instagram reads two feeds), not just
    // what survived the merge.
    if (PAID.has(r.platform)) paidPosts += Math.max(r.posts.length, Number(r.posts.billed) || 0);
    for (const p of r.posts) {
      const key = parseClip(p.url).key;
      if (!key) { unparseable++; continue; }
      candidates.push({
        key, platform: r.platform, url: p.url,
        postedAt: p.postedAt || null,
        hashtags: p.hashtags || [],
        // Facebook names one account several ways; a scan knows exactly which
        // linked account it read, so the clip carries THAT name.
        stat: p, accountHandle: r.platform === 'facebook' ? r.handle : (p.accountHandle || r.handle),
      });
    }
  }
  say(`Read ${candidates.length} posts — sorting out which are new…`);

  // Two DISTINCT "already handled" buckets, because they mean opposite things
  // to the manager: keys currently IN the cycle ("already in"), and keys the
  // manager DELETED from it before (tombstones — remembered so a re-scan
  // doesn't resurrect them, but shown separately so they can be brought back).
  const existing = new Set(
    (await query(`select normalized_key from clips where cycle_id = $1`, [cycleId]))
      .rows.map((r) => r.normalized_key),
  );
  const deleted = new Set(
    (await query(`select normalized_key from deleted_clips where cycle_id = $1`, [cycleId]))
      .rows.map((r) => r.normalized_key).filter((k) => !existing.has(k)),
  );

  // Same post already tracked under ANOTHER campaign (same clippers work for
  // several clients) — those get their own section in the results instead of
  // blending in, labeled with where they already live.
  const candKeys = [...new Set(candidates.map((c) => c.key))];
  const otherCycleKeys = new Map(
    candKeys.length
      ? (await query(
          `select distinct on (c.normalized_key)
                  c.normalized_key as key, ca.name as campaign_name, cy.name as cycle_name
             from clips c
             join cycles cy on cy.id = c.cycle_id
             join campaigns ca on ca.id = cy.campaign_id
            where cy.id <> $1 and c.normalized_key = any($2)
            order by c.normalized_key, c.created_at desc`,
          [cycleId, candKeys],
        )).rows.map((r) => [r.key, `${r.campaign_name} · ${r.cycle_name}`])
      : [],
  );

  const hashtagRule = resolveScanHashtags({
    scanHashtags, hashtagMode: cycle.hashtag_mode, requiredHashtags: cycle.required_hashtags,
  });
  const { accept, reject } = selectScanCandidates({
    candidates,
    requiredHashtags: hashtagRule,
    startsOn: cycle.starts_on,
    endsOn: cycle.ends_on,
    enforceWindow: cycle.enforce_post_window,
    existingKeys: existing,
    deletedKeys: deleted,
    otherCycleKeys,
  });

  // Ingest accepted posts (stats already fetched, so no extra cost).
  const status = autoApprove ? 'approved' : 'pending';
  if (accept.length) say(`Saving ${accept.length} new clip${accept.length === 1 ? '' : 's'}…`);
  const client = await getPool().connect();
  const ingested = [];
  try {
    await client.query('begin');
    for (const c of accept) {
      const s = c.stat;
      const engagement = computeEngagement({ views: s.views, likes: s.likes, comments: s.comments });
      const flags = s.addedFlags || [];
      const { rows } = await client.query(
        `insert into clips
           (cycle_id, clipper_id, platform, url, normalized_key, account_handle, status, source,
            added_via, views, likes, comments, engagement, thumbnail_url, caption, posted_at,
            last_checked_at, flags)
         values ($1,$2,$3,$4,$5,$6,$7,'auto','scan',$8,$9,$10,$11,$12,$13,$14, now(), $15)
         on conflict do nothing
         returning id`,
        [cycleId, clipperId, c.platform, c.url, c.key, c.accountHandle, status,
         s.views || 0, s.likes, s.comments, engagement, s.thumbnailUrl || null, s.caption || null, c.postedAt, flags],
      );
      if (rows[0]) {
        ingested.push(rows[0].id);
        await client.query(`insert into view_history (clip_id, views, likes, comments) values ($1,$2,$3,$4)`,
          [rows[0].id, s.views || 0, s.likes, s.comments]);
      }
    }
    await client.query('commit');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }

  // FREE stat refresh: a re-scan sees clips that are already in the cycle
  // ("duplicate") WITH their freshly fetched numbers — apply them instead of
  // throwing them away. This is what makes "scan once at month-end" work for
  // scan-only platforms like Facebook: the same scan that finds new posts also
  // brings every known post's views up to date, at no extra cost.
  // Only upward (fetched >= stored): protects manual floors and never lets a
  // degraded scrape drag numbers down. Clips with LOCKED views are skipped.
  let refreshed = 0;
  say('Refreshing the stats of clips already in…');
  for (const r of reject) {
    if (r.reason !== 'duplicate' || !r.key || !r.stat) continue;
    const s = r.stat;
    const views = Math.max(0, Math.trunc(Number(s.views) || 0));
    if (!(views > 0)) continue;
    const { rows } = await query(
      `update clips set
          views = $1,
          likes = coalesce($2, likes),
          comments = coalesce($3, comments),
          engagement = $4,
          caption = coalesce(caption, $5),
          posted_at = coalesce(posted_at, $6),
          thumbnail_url = coalesce(thumbnail_url, $7),
          last_checked_at = now()
        where cycle_id = $8 and normalized_key = $9
          and status <> 'rejected' and views <= $1 and not views_locked
        returning id`,
      [views, s.likes ?? null, s.comments ?? null,
       computeEngagement({ views, likes: s.likes, comments: s.comments }),
       s.caption || null, r.postedAt || null, s.thumbnailUrl || null,
       cycleId, r.key],
    );
    if (rows[0]) {
      refreshed++;
      await query(
        `insert into view_history (clip_id, views, likes, comments) values ($1,$2,$3,$4)`,
        [rows[0].id, views, s.likes ?? null, s.comments ?? null],
      );
    }
  }

  const rejectCounts = reject.reduce((m, r) => { m[r.reason] = (m[r.reason] || 0) + 1; return m; }, {});
  if (unparseable) rejectCounts.invalid = (rejectCounts.invalid || 0) + unparseable;
  // The skipped posts themselves (stats already fetched) so the manager can
  // rescue individual ones without re-scanning.
  const rescuable = reject.filter((r) => r.reason !== 'invalid' && r.url);
  // Over the list limit, "already in" rows give way first: they need nothing
  // from the manager, while the others are the ones worth rescuing.
  const listed = rescuable.length > SKIPPED_LIST_MAX
    ? [...rescuable.filter((r) => r.reason !== 'duplicate'), ...rescuable.filter((r) => r.reason === 'duplicate')]
    : rescuable;
  const skipped = listed
    .slice(0, SKIPPED_LIST_MAX)
    .map((r) => ({
      reason: r.reason,
      elsewhere: r.elsewhere || null, // 'Campaign · Cycle' for in_other_campaign
      url: r.url,
      platform: r.platform,
      accountHandle: r.accountHandle || r.stat?.accountHandle || null,
      postedAt: r.postedAt || null,
      views: r.stat?.views ?? 0,
      likes: r.stat?.likes ?? null,
      comments: r.stat?.comments ?? null,
      caption: r.stat?.caption ?? null,
      thumbnailUrl: r.stat?.thumbnailUrl ?? null,
    }));

  return {
    scanned: candidates.length,
    accepted: ingested.length,
    refreshed,
    rejected: rejectCounts,
    skipped,
    skippedTotal: rescuable.length, // the list above is capped — never claim "all"
    issues,
    notes,
    pulled,
    coverage, // per account: { pulled, backTo, hitLimit, complete }
    cycleStart: dayOf(cycle.starts_on),
    perAccount,
    hashtagRule, // the tags this scan required ([] = none) — shown so the result explains itself
    costCents: estimateScanCostCents({
      paidPosts,
      perThousand: Number((await query(`select apify_cents_per_1k from app_settings where id = 1`)).rows[0]?.apify_cents_per_1k) || 420,
    }),
    autoApprove,
  };
}

/**
 * ingestScannedClip — rescue ONE post the scan skipped (duplicate /
 * outside_dates / missing_hashtag), reusing the stats the scan already
 * fetched — no extra API cost. The skip reason stays on the clip as a flag.
 */
export async function ingestScannedClip({ cycleId, clipperId, candidate, autoApprove = false }) {
  const { addClip } = await import('./clips.mjs');
  const cycle = (await query(`select * from cycles where id = $1`, [cycleId])).rows[0];
  if (!cycle) throw new Error('Cycle not found');

  // IDEMPOTENT: rescuing means "make sure this post is in the cycle". If it
  // already is (a retried batch, a stale skipped list, the same post listed
  // twice), succeed WITHOUT inserting a flagged duplicate copy.
  const key = parseClip(String(candidate?.url || '')).key;
  if (key) {
    const { rows: have } = await query(
      `select id from clips where cycle_id = $1 and normalized_key = $2 limit 1`,
      [cycleId, key],
    );
    if (have.length) return { ok: true, clipId: have[0].id, alreadyIn: true };
  }

  const result = await addClip({
    cycle, clipperId,
    url: String(candidate?.url || ''),
    addedVia: 'scan',
    confirmDuplicate: true, // the manager explicitly chose to add it
  });
  if (!result.ok) return result;

  const s = candidate;
  const views = Math.max(0, Math.trunc(Number(s.views) || 0));
  const num = (x) => (x == null ? null : Math.max(0, Math.trunc(Number(x) || 0)));
  const engagement = computeEngagement({ views, likes: num(s.likes), comments: num(s.comments) });
  const reasonFlag = ['outside_dates', 'missing_hashtag', 'in_other_campaign'].includes(s.reason) ? [s.reason] : [];
  const { rows } = await query(
    `update clips set
        views = $1, likes = $2, comments = $3, engagement = $4,
        caption = coalesce($5, caption), posted_at = coalesce($6, posted_at),
        thumbnail_url = coalesce($7, thumbnail_url),
        account_handle = coalesce($8, account_handle),
        status = $9, last_checked_at = now(),
        flags = (select array(select distinct unnest(flags || $10::text[])))
      where id = $11 returning id`,
    [views, num(s.likes), num(s.comments), engagement,
     s.caption || null, s.postedAt || null, s.thumbnailUrl || null,
     (s.accountHandle || '').toLowerCase() || null,
     autoApprove ? 'approved' : 'pending', reasonFlag, result.clip.id],
  );
  await query(
    `insert into view_history (clip_id, views, likes, comments) values ($1,$2,$3,$4)`,
    [result.clip.id, views, num(s.likes), num(s.comments)],
  );
  return { ok: true, clipId: rows[0].id };
}

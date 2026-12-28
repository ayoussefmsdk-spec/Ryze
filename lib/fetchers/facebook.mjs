// Facebook page/profile scan via an Apify actor. FACEBOOK IS SCAN-ONLY by
// design: no automatic checks ever run for it, so Apify cost happens only when
// the manager presses Scan (typically once at month-end). The actor id is
// configurable (APIFY_FACEBOOK_ACTOR) and, since FB actors disagree on input
// shape, several common shapes are tried until one returns items.
import { normalizeFacebook } from '../../core/normalize.mjs';
import { parseClip } from '../../core/platform.mjs';
import { runActorAsync } from './apify.mjs';

const FB_ACTOR = process.env.APIFY_FACEBOOK_ACTOR || 'apify~facebook-reels-scraper';

/** Run a Facebook actor to completion (polled async run — no 4-minute cap,
 *  so deep scans finish) and return its dataset items. */
const runActorSync = (input, actor = FB_ACTOR) => runActorAsync(actor, input);

/**
 * fetchFacebookStats(urls) -> Map(normalizedKey -> stats)
 * Direct-post batch fetch — the exact counterpart of fetchTikTokStats, so
 * Facebook clips work with scheduled checks, "Check now", per-clip Recheck and
 * fetch-on-submit like every other paid platform. Actor input shapes vary, so
 * common shapes are tried until one returns items.
 */
const FB_POSTS_ACTOR = process.env.APIFY_FACEBOOK_POSTS_ACTOR || 'apify~facebook-posts-scraper';

/** The per-item URL, in order of trustworthiness (verified against real actor
 *  output): reels-feed items carry it in shareable_url/topLevelReelUrl (their
 *  inputUrl is the PROFILE url!), direct-post items in facebookUrl/facebookId. */
export const fbItemUrl = (item, { pageId = null } = {}) => {
  // The post's OWN address first. `facebookId` is NOT a post id on every
  // actor: the posts scraper puts the PAGE's id there, so building
  // /reel/<facebookId> turned every post of a page into one fake "reel".
  // Only use an id-built URL as a last resort, and never from a page's id.
  const pageIds = new Set(
    [pageId, item.pageId, item.profileId, item.userId, item.ownerId, item.user?.id]
      .filter((x) => x != null).map(String),
  );
  const idUrl = (id) => (id != null && /^\d{6,}$/.test(String(id)) && !pageIds.has(String(id))
    ? `https://www.facebook.com/reel/${id}` : null);
  const candidates = [
    item.shareable_url, item.topLevelReelUrl,
    item.url, item.postUrl, item.facebookUrl, item.topLevelUrl, item.link,
    idUrl(item.postId), idUrl(item.videoId),
    idUrl(item.facebookId),
    item.inputUrl,
  ];
  // First candidate that names an actual POST wins — feed items carry the
  // profile URL in several of these fields, and that must never pass as a clip.
  return candidates.find((u) => typeof u === 'string' && parseClip(u).valid) || null;
};

/** Merge two stat reads of the same post: max views, fill gaps from both
 *  (the direct read has likes/comments but no plays; the reels feed has plays
 *  but no likes — together they're complete). */
export const mergeStats = (a, b) => {
  const hi = (Number(b.views) || 0) >= (Number(a.views) || 0) ? b : a;
  const lo = hi === b ? a : b;
  const merged = { ...lo };
  for (const [k, v] of Object.entries(hi)) if (v != null) merged[k] = v;
  merged.views = Math.max(Number(a.views) || 0, Number(b.views) || 0);
  if (merged.likes == null) merged.likes = lo.likes ?? hi.likes ?? null;
  if (merged.comments == null) merged.comments = lo.comments ?? hi.comments ?? null;
  return merged;
};

const collectByKey = (items, out, aliases = null) => {
  for (const item of Array.isArray(items) ? items : []) {
    const link = fbItemUrl(item);
    const key = link ? parseClip(link).key : null;
    if (!key) continue;
    const s = normalizeFacebook(item);
    const prev = out.get(key);
    const merged = prev ? mergeStats(prev, s) : s;
    out.set(key, merged);
    // Share links (facebook.com/share/r/…) are opaque: the actor answers with
    // the REAL reel URL, so the clip's share key would never match. Direct
    // reads echo the URL we sent as inputUrl — use it to map the answer back,
    // and carry the real URL so the clip can be upgraded to it.
    const inKey = item.inputUrl ? parseClip(item.inputUrl).key : null;
    if (inKey && inKey.startsWith('facebook:share:') && inKey !== key) {
      out.set(inKey, { ...merged, resolvedUrl: link });
      if (aliases) aliases.set(inKey, key);
    }
  }
  return out;
};

/**
 * resolveFbShareUrl(url) -> real post URL | null
 * facebook.com/share/r/SLUG and fb.watch/SLUG are redirects with an opaque
 * slug. Follow them (best effort, short timeout) to the numeric /reel/ or
 * /videos/ address so matching and duplicate detection work. Returns null for
 * non-share URLs or when Facebook won't say (login wall, network).
 */
export async function resolveFbShareUrl(url) {
  const start = parseClip(String(url || ''));
  if (!start.key || !start.key.startsWith('facebook:share:')) return null;
  const real = (u) => {
    const p = parseClip(u);
    // Only a numeric post id counts — login walls and checkpoints parse as
    // "valid facebook" URLs too, and must never be mistaken for the post.
    return p.valid && p.platform === 'facebook' && /^\d{6,}$/.test(String(p.id || ''))
      ? (p.canonicalUrl || u) : null;
  };
  let current = start.canonicalUrl || url;
  try {
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(current, {
        redirect: 'manual',
        headers: {
          'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
          'accept-language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(8000),
      });
      const loc = res.headers.get('location');
      if (loc) {
        const next = new URL(loc, current).toString();
        const hit = real(next);
        if (hit) return hit;
        // Login walls carry the destination in ?next= — read it from there.
        const nxt = new URL(next).searchParams.get('next');
        if (nxt) { const h2 = real(decodeURIComponent(nxt)); if (h2) return h2; }
        current = next;
        continue;
      }
      // No redirect: the page itself may name its canonical post URL.
      const html = (await res.text()).slice(0, 300000);
      for (const m of html.matchAll(/(?:og:url"\s+content|rel="canonical"\s+href)="([^"]+)"/g)) {
        const hit = real(m[1].replace(/&amp;/g, '&'));
        if (hit) return hit;
      }
      const raw = html.match(/https?:\\?\/\\?\/www\.facebook\.com\\?\/reel\\?\/(\d{6,})/);
      if (raw) return `https://www.facebook.com/reel/${raw[1]}`;
      return null;
    }
  } catch { /* network / timeout — caller keeps the share link */ }
  return null;
}

/**
 * fetchFacebookStats(clips) -> Map(normalizedKey -> stats)
 * clips: [{ url, handle }] (handle = the posting page, when known).
 * Two strategies, cheapest first:
 *  1. Direct: the posts actor with the clip URLs as startUrls (works only if
 *     the actor supports single-post URLs — many are page-oriented).
 *  2. Page route: for keys still missing, scan each known page's recent reels
 *     (the thing FB scrapers are actually built for) and match by video id.
 */
export async function fetchFacebookStats(clips) {
  const list = clips.map((c) => (typeof c === 'string' ? { url: c, handle: null } : c));
  if (!list.length) return new Map();
  const token = process.env.APIFY_TOKEN;
  if (!token) throw new Error('APIFY_TOKEN is not set');

  const out = new Map();
  const aliases = new Map(); // share key -> real key (learned from the direct read)
  let directErr = null;
  try {
    const items = await runActorSync({ startUrls: list.map((c) => ({ url: c.url })), resultsLimit: list.length }, FB_POSTS_ACTOR);
    collectByKey(items, out, aliases);
  } catch (err) {
    directErr = err;
  }

  // Page route for anything the direct call didn't cover — including posts the
  // direct read returned WITHOUT a view count (it reports likes/comments but
  // often no plays; the reels feed supplies them and the reads merge).
  const missing = list.filter((c) => {
    const k = parseClip(c.url).key;
    return k && (!out.has(k) || !(out.get(k).views > 0));
  });
  const handles = [...new Set(missing.flatMap((c) => c.handles || [c.handle]).filter(Boolean))];
  // Accounts known to need the posts scraper (looked up by the caller).
  const postsFirst = new Set(list.flatMap((c) => c.postsFirst || []));
  const vias = new Map(); // handle -> scraper that read it this time
  let pageErr = null;
  // How far back each page must be read: the oldest missing clip that could
  // live on it (minus a day of slack). Without this, a reel from months ago
  // sits beyond the "recent reels" window forever and never gets its plays.
  const untilFor = (h) => {
    const dates = missing
      .filter((c) => (c.handles || [c.handle]).includes(h))
      .map((c) => Date.parse(c.postedAt || ''))
      .filter(Number.isFinite);
    return dates.length ? Math.min(...dates) - 86_400_000 : null;
  };
  for (const h of handles) {
    try {
      const posts = await scanFacebookPage(h, 100, { preferPosts: postsFirst.has(h), untilDate: untilFor(h) });
      if (posts.rememberVia) vias.set(h, posts.rememberVia);
      for (const p of posts) {
        const key = parseClip(p.url).key;
        if (!key) continue;
        // MERGE, don't skip: the direct read may already hold this key with
        // likes/comments but 0 views — the reels feed supplies the plays.
        const prev = out.get(key);
        out.set(key, prev ? mergeStats(prev, p) : p);
      }
    } catch (err) {
      pageErr = err;
    }
  }

  // Last resort for reels STILL without plays: the reels scraper pointed at
  // the reel URLs themselves. Not every actor version supports this; one
  // cheap run, errors ignored, anything it returns is merged.
  const stillMissing = list.filter((c) => {
    const k = parseClip(c.url).key;
    return k && /^facebook:\d+$/.test(k) && !(out.get(k)?.views > 0);
  });
  if (stillMissing.length) {
    try {
      const items = await runActorSync({ startUrls: stillMissing.map((c) => ({ url: c.url })), resultsLimit: stillMissing.length });
      const got = new Map();
      collectByKey(items, got);
      for (const [k, v] of got) {
        if (!(v.views > 0)) continue;
        const prev = out.get(k);
        out.set(k, prev ? mergeStats(prev, v) : v);
      }
    } catch { /* optional path — the page route already did its best */ }
  }

  // The page scan answers under REAL reel keys; a share-link clip learned its
  // real key from the direct read — fold the page's plays into it too.
  for (const [shareKey, realKey] of aliases) {
    const fromPage = out.get(realKey);
    const cur = out.get(shareKey);
    if (fromPage && cur) out.set(shareKey, { ...mergeStats(cur, fromPage), resolvedUrl: cur.resolvedUrl });
  }

  // Nothing worked at all -> surface the most useful error.
  if (out.size === 0 && (pageErr || directErr)) throw pageErr || directErr;
  out.fbVias = vias; // caller persists which scraper read each account
  return out;
}

/** Scan a Facebook page/profile's recent reels/videos -> [normalized stats]. */
/** Is a posts-scraper item a video/reel (vs a photo or text post)? Numeric
 *  reel/video URLs are; otherwise look for a play count or a video field. */
function isFbVideoItem(item, key) {
  if (/^facebook:\d+$/.test(key)) return true;
  for (const [k, v] of Object.entries(item || {})) {
    if (/play|view/i.test(k) && typeof v === 'number' && v > 0) return true;
    if (/^is_?video$/i.test(k) && v === true) return true;
  }
  return /"(?:video_?url|playable_url|videoId|video_id)"\s*:\s*"/i.test(JSON.stringify(item).slice(0, 20000));
}

/** Post times of one scraper response, in the order the items came back. */
function itemTimes(items) {
  return (Array.isArray(items) ? items : [])
    .map((it) => ((it?.error || it?.errorDescription) ? NaN : Date.parse(normalizeFacebook(it).postedAt || '')))
    .filter(Number.isFinite);
}

/**
 * The bottom of the feed in one response: its oldest post — NOT counting a
 * pinned post, which sits at the top of a timeline whatever its age. A real
 * feed runs newest → oldest, so a pinned post gives itself away: it is
 * FOLLOWED by posts more than a day newer than itself. Taking a months-old
 * pinned post for "the oldest post reached" made the next request start below
 * it and skip everything in between. (If many items look out of order, the
 * order isn't trustworthy — fall back to the plain oldest.)
 */
export function feedFrontier(times) {
  const DAY = 86_400_000;
  const odd = new Set();
  for (let i = 0; i < times.length - 1; i++) {
    let newerAfter = 0;
    for (let j = i + 1; j < times.length; j++) if (times[j] > times[i] + DAY) newerAfter++;
    if (newerAfter >= Math.min(3, times.length - 1 - i)) odd.add(i);
  }
  const kept = odd.size && odd.size <= 3 ? times.filter((_, i) => !odd.has(i)) : times;
  const pool = kept.length ? kept : times;
  return pool.length ? Math.min(...pool) : null;
}

export async function scanFacebookPage(handle, n = 20, { maxPages = 6, preferPosts = false, untilDate = null, onPage = null } = {}) {
  // untilDate (epoch ms): keep reading until the page's posts are OLDER than
  // this — used when a specific old clip is missing. Reels attempts ask for
  // many more results; the posts scraper pages deeper.
  const until = untilDate != null && Number.isFinite(Number(untilDate)) ? Number(untilDate) : null;
  const reelsN = until != null ? Math.max(n, 300) : n;
  if (until != null) maxPages = Math.max(maxPages, 12);
  // The posts fallback gets ~30 posts per request (logged-out wall), photos
  // and text posts included: a deep scan needs proportionally more requests.
  // Paging stops by itself when the timeline ends, so the budget is a ceiling.
  maxPages = Math.min(100, Math.max(maxPages, Math.ceil(n / 12) + 4));
  const user = String(handle).replace(/^@/, '');
  // Pages WITHOUT a username are addressed by numeric ID (profile.php?id=…).
  const numeric = /^\d{5,}$/.test(user);
  const pageUrl = numeric ? `https://www.facebook.com/profile.php?id=${user}` : `https://www.facebook.com/${user}`;
  const reelsUrl = numeric ? `${pageUrl}&sk=reels_tab` : `${pageUrl}/reels/`;
  // [actor, input] attempts, cheapest-to-most-general. The reels scraper is
  // tried first; when it can't read an account ("Empty or private data" —
  // common on personal profiles even when public), the POSTS scraper reads
  // the same feed a different way and its reels/videos come back as posts.
  const shapes = [
    [FB_ACTOR, { startUrls: [{ url: reelsUrl }], resultsLimit: reelsN }],
    [FB_ACTOR, { startUrls: [{ url: pageUrl }], resultsLimit: reelsN }],
    [FB_ACTOR, { profiles: [user], resultsLimit: reelsN }],
    [FB_ACTOR, { username: [user], resultsLimit: reelsN }],
    [FB_POSTS_ACTOR, { startUrls: [{ url: pageUrl }], resultsLimit: n }],
  ];
  // Known reels-unreadable account: go straight to the posts scraper (one run
  // instead of four failed ones first); the reels attempts stay as fallback.
  if (preferPosts) shapes.unshift(shapes.pop());
  let lastErr = null;
  let ranButEmpty = false;
  let reelsCameBackEmpty = false; // the reels scraper RAN and found nothing (vs. errored)
  let actorSaid = null; // the actor's own explanation, e.g. "content isn't available"

  // One accumulator per attempt; every item is accounted for, so a short
  // result explains itself.
  const fresh = () => ({
    out: [], seen: new Set(), oldest: null, frontier: null, items: 0,
    tally: { placeholders: 0, noLink: 0, repeats: 0, nonVideo: 0, unused: 0 }, nonVideoExamples: [],
  });
  const absorb = (items, actor, st) => {
    let added = 0;
    // Where the feed has got to (the cursor for the next request) — see feedFrontier.
    const f = feedFrontier(itemTimes(items));
    if (f != null && (st.frontier == null || f < st.frontier)) st.frontier = f;
    for (const item of items) {
      st.items++;
      // Error / "no posts" placeholder items are not posts — remember why.
      if (item.error || item.errorDescription) {
        actorSaid ??= String(item.errorDescription || item.error).slice(0, 200);
        st.tally.placeholders++;
        continue;
      }
      const stat = normalizeFacebook(item);
      // The oldest post seen at all (any kind, pinned included).
      const t = Date.parse(stat.postedAt || '');
      if (Number.isFinite(t) && (st.oldest == null || t < st.oldest)) st.oldest = t;
      const link = fbItemUrl(item, { pageId: numeric ? user : null });
      if (!link) { st.tally.noLink++; continue; }
      const key = parseClip(link).key;
      if (!key) { st.tally.noLink++; continue; }
      if (st.seen.has(key)) { st.tally.repeats++; continue; }
      // The posts scraper returns the WHOLE feed (photos, text posts…); clips
      // are videos, so keep only items that are reels/videos.
      if (actor === FB_POSTS_ACTOR && !isFbVideoItem(item, key)) {
        st.seen.add(key);
        st.tally.nonVideo++;
        if (st.nonVideoExamples.length < 2) st.nonVideoExamples.push(link);
        continue;
      }
      st.seen.add(key);
      st.out.push({ ...stat, url: link, platform: 'facebook' });
      added++;
    }
    return added;
  };

  for (const [actor, input] of shapes) {
    let items;
    try {
      items = await runActorSync(input, actor);
    } catch (err) {
      lastErr = err;
      continue;
    }
    const cameBackEmpty = () => { ranButEmpty = true; if (actor === FB_ACTOR) reelsCameBackEmpty = true; };
    if (!Array.isArray(items) || items.length === 0) { cameBackEmpty(); continue; }
    const st = fresh();
    absorb(items, actor, st);
    if (!st.out.length) { cameBackEmpty(); continue; } // only placeholders — next shape
    let pages = 1;
    let pagingNote = '';
    const busyDays = []; // days with more posts than one request shows
    if (actor === FB_POSTS_ACTOR) {
      // Logged-out Facebook stops loading a timeline after a few dozen posts.
      // That wall is per request, so ask again for posts OLDER than where the
      // feed got to — a fresh scroll that starts below the wall — until we
      // have n reels, the timeline ends, or the request budget runs out.
      //
      // Two cursors:
      //  'exact' — "older than the last post's own time, plus a second". That
      //    post must then come back as the newest one: the proof the scraper
      //    honoured the exact time. One repeat per request, nothing skipped,
      //    and no day is ever too busy.
      //  'day' — the fallback when that proof fails (the scraper only looks at
      //    the date, or rejects a time): "older than the day AFTER the last
      //    post". Repeats that whole day each time, misses nothing — but a day
      //    holding more posts than one request shows can't be got through;
      //    then (and only then) the scan steps over the rest of that day and
      //    says so.
      const needMore = () => st.out.length < n || (until != null && st.frontier > until);
      const dayOf = (t) => new Date(t).toISOString().slice(0, 10);
      let mode = 'exact';
      let stepOver = false;
      while (needMore() && pages < maxPages && st.frontier != null) {
        const at = st.frontier;
        const before = mode === 'exact' ? new Date(at + 1000).toISOString()
          : stepOver ? dayOf(at) : dayOf(at + 86_400_000);
        // Ask only for what is still missing (with room for photo/text posts):
        // on a page Facebook doesn't wall off, a flat "n more" at the very end
        // would fetch — and bill — hundreds of posts nobody asked for.
        const want = until != null ? n : Math.min(n, Math.max(40, (n - st.out.length) * 2 + 10));
        let more;
        try {
          more = await runActorSync(
            { startUrls: [{ url: pageUrl }], resultsLimit: want, onlyPostsOlderThan: before },
            FB_POSTS_ACTOR,
          );
        } catch (err) {
          pages++;
          if (mode === 'exact') { mode = 'day'; continue; } // exact times not accepted — use dates
          pagingNote = ` Paging deeper stopped: ${String(err.message || err).slice(0, 120)}`;
          break;
        }
        pages++;
        const list = Array.isArray(more) ? more : [];
        if (mode === 'exact' && !itemTimes(list).includes(at)) {
          // The last known post did not come back, so this answer can't be
          // trusted to follow on without a gap: drop it, switch to dates.
          st.items += list.length;
          st.tally.unused += list.length;
          mode = 'day';
          continue;
        }
        const gained = list.length ? absorb(list, actor, st) : 0;
        try { onPage?.({ pages, reels: st.out.length, oldest: st.frontier }); } catch { /* progress is best-effort */ }
        const progressed = gained > 0 || st.frontier < at;
        if (mode === 'exact') {
          if (!progressed) break; // only the last known post came back — the end of the timeline
          continue;
        }
        if (stepOver) {
          if (!progressed) break; // nothing older exists — the real end
          busyDays.push(dayOf(at));
          stepOver = false;
          continue;
        }
        if (!list.length) break;
        if (!progressed) stepOver = true; // stuck on one day — step over the rest of it
      }
      if (until == null && st.out.length > n) st.out.length = n; // date mode keeps everything back to the date
    }
    const out = st.out;
    if (actor === FB_POSTS_ACTOR) {
      // Fallback path: say what it saw, so "why only N?" answers itself.
      const { tally } = st;
      const parts = [`${st.items} item${st.items === 1 ? '' : 's'} came back over ${pages} request${pages === 1 ? '' : 's'} → ${out.length} reel${out.length === 1 ? '' : 's'} kept`];
      if (tally.nonVideo) parts.push(`${tally.nonVideo} dropped as photo/text posts (e.g. ${st.nonVideoExamples.join(', ')})`);
      if (tally.noLink) parts.push(`${tally.noLink} without a post link`);
      if (tally.repeats) parts.push(`${tally.repeats} repeats`);
      if (tally.unused) parts.push(`${tally.unused} from one unusable answer`);
      const reached = st.frontier ?? st.oldest;
      const reach = reached != null ? ` Oldest post reached: ${new Date(reached).toISOString().slice(0, 10)}.` : '';
      const busy = busyDays.length ? ` Very busy day${busyDays.length === 1 ? '' : 's'} (${[...new Set(busyDays)].slice(0, 4).join(', ')}): more posts than Facebook shows in one go — a few from then may be missing; add those by link.` : '';
      out.warning = `read via the backup (posts) scraper, because the reels scraper can't read this account: ${parts.join(' · ')}.${reach}`
        + ` It reads the account's timeline, so a reel that never appeared there can be missing.${busy}${pagingNote}`;
      out.info = true;
    }
    out.via = actor === FB_POSTS_ACTOR ? 'posts' : 'reels';
    // What to REMEMBER for next time. "Posts first" is only worth remembering
    // when the reels scraper demonstrably found nothing on this account — not
    // when it merely errored (a hiccup must not downgrade the account).
    out.rememberVia = actor !== FB_POSTS_ACTOR ? 'reels'
      : (preferPosts || reelsCameBackEmpty) ? 'posts' : null;
    out.billed = st.items; // everything the scraper returned is paid for, kept or not
    out.oldestReached = st.frontier ?? st.oldest; // epoch ms of how far back the feed was read (null if unknown)
    return out;
  }
  // An accepted-but-empty run is the truth ("no posts visible") — don't bury it
  // under a LATER shape's validation error. Say what Facebook said, if anything.
  if (ranButEmpty) {
    const empty = [];
    if (actorSaid) empty.warning = `the scraper got no reels — Facebook said: “${actorSaid}”`;
    return empty;
  }
  if (lastErr) throw lastErr;
  return [];
}

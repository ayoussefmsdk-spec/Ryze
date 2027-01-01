// Facebook via two Apify actors. What each one REALLY returns (verified on live
// runs, Dec 2026) decides everything below:
//
//   REELS scraper, given reel URLs      -> one item per reel with the exact
//       play count (play_count), caption (text), date, owner. The reliable way
//       to read a clip's views. It cannot open a share link (/share/r/…).
//   REELS scraper, given a profile      -> the reels on its Reels tab that
//       Facebook shows a logged-out visitor: plays (rounded), NO caption.
//   POSTS scraper, given a share link   -> the post, naming the real reel
//       (reporting_url / video.id), caption (message.text), date. NO plays.
//   POSTS scraper, given a profile      -> the timeline posts a logged-out
//       visitor sees: reel URL, exact plays (viewsCount), caption, likes.
//
// Facebook shows a logged-out visitor only PART of a profile — and a different
// part on the Reels tab than on the timeline (6 reels of 344 on the profile
// this was verified on). The official actors cannot get past that, so:
//
//   LISTING actor (thedoor/facebook-page-scraper, onlyReels) -> EVERY reel of
//       an account, newest first, via its Videos tab: exact plays, caption,
//       hashtags, date, reactions. This is what a scan uses. It is another
//       developer's actor, so the official pair stays as the fallback.
//
// A clip's views come from reading its reel directly; a scan lists the account
// with the listing actor (fallback: Reels tab + timeline merged).
import { normalizeFacebook } from '../../core/normalize.mjs';
import { parseClip } from '../../core/platform.mjs';
import { runActorAsync } from './apify.mjs';

const FB_ACTOR = process.env.APIFY_FACEBOOK_ACTOR || 'apify~facebook-reels-scraper';
const FB_POSTS_ACTOR = process.env.APIFY_FACEBOOK_POSTS_ACTOR || 'apify~facebook-posts-scraper';
// Read at call time (not import time) so it can be switched off: set
// APIFY_FACEBOOK_LIST_ACTOR to an empty value to use only the official actors.
const fbListActor = () => process.env.APIFY_FACEBOOK_LIST_ACTOR ?? 'thedoor~facebook-page-scraper';

/** Run a Facebook actor to completion (polled async run — no 4-minute cap,
 *  so deep scans finish) and return its dataset items. */
const runActorSync = (input, actor = FB_ACTOR) => runActorAsync(actor, input);

const isShareKey = (k) => typeof k === 'string' && k.startsWith('facebook:share:');
const keyOf = (u) => (typeof u === 'string' ? parseClip(u).key : null);

/** The post's own address inside an actor item. Candidates in order of trust;
 *  a REAL post address always beats a share link (the posts scraper echoes
 *  the share link we sent in `facebookUrl`, next to the real reel in
 *  `reporting_url` / `video.id`). */
export const fbItemUrl = (item, { pageId = null } = {}) => {
  // `facebookId` is NOT a post id on every actor: timeline items carry the
  // PAGE's id there, so building /reel/<facebookId> turned every post of a
  // page into one fake "reel". Never build a URL from an account's id.
  const pageIds = new Set(
    [pageId, item.pageId, item.profileId, item.userId, item.ownerId, item.user?.id,
      item.video_owner?.id, item.video?.owner?.id, item.tracking?.content_owner_id_new]
      .filter((x) => x != null).map(String),
  );
  const idUrl = (id) => (id != null && /^\d{6,}$/.test(String(id)) && !pageIds.has(String(id))
    ? `https://www.facebook.com/reel/${id}` : null);
  const candidates = [
    item.shareable_url, item.topLevelReelUrl,
    item.short_form_video_context?.shareable_url, item.reporting_url,
    item.url, item.postUrl, item.facebookUrl, item.topLevelUrl, item.link,
    idUrl(item.video?.id), idUrl(item.postId), idUrl(item.videoId),
    idUrl(item.facebookId),
    item.inputUrl,
  ].filter((u) => typeof u === 'string' && parseClip(u).valid);
  // Feed items carry the profile URL in several of these fields — parseClip
  // already refuses those, so a profile never passes as a clip.
  return candidates.find((u) => !isShareKey(parseClip(u).key)) || candidates[0] || null;
};

/** Merge two reads of the same post: the higher view count, and every other
 *  field from whichever read has it (one read has plays, another the caption
 *  or the likes — together they're complete). */
export const mergeStats = (a, b) => {
  const hi = (Number(b.views) || 0) >= (Number(a.views) || 0) ? b : a;
  const lo = hi === b ? a : b;
  const merged = { ...lo };
  for (const [k, v] of Object.entries(hi)) if (v != null) merged[k] = v;
  merged.views = Math.max(Number(a.views) || 0, Number(b.views) || 0);
  if (merged.likes == null) merged.likes = lo.likes ?? hi.likes ?? null;
  if (merged.comments == null) merged.comments = lo.comments ?? hi.comments ?? null;
  merged.hashtags = [...new Set([...(a.hashtags || []), ...(b.hashtags || [])])];
  merged.accountAliases = [...new Set([...(a.accountAliases || []), ...(b.accountAliases || [])])];
  return merged;
};

/** "Nothing here" placeholders the actors return instead of a post. */
const isFbErrorItem = (item) => Boolean(item?.error || item?.errorDescription);

const collectByKey = (items, out, aliases = null) => {
  for (const item of Array.isArray(items) ? items : []) {
    if (isFbErrorItem(item)) continue;
    const link = fbItemUrl(item);
    const key = link ? parseClip(link).key : null;
    if (!key) continue;
    const s = normalizeFacebook(item);
    const prev = out.get(key);
    const merged = prev ? mergeStats(prev, s) : s;
    out.set(key, merged);
    // The address we SENT is echoed back (inputUrl on the reels scraper,
    // facebookUrl on a single post read). When it differs from the post's own
    // address — a share link, or /videos/ID answering as /reel/ID — file the
    // answer under the sent address too, and remember the real one so a
    // share-link clip can be moved onto it.
    for (const sent of [item.inputUrl, item.facebookUrl]) {
      const inKey = keyOf(sent);
      if (!inKey || inKey === key) continue;
      out.set(inKey, { ...merged, resolvedUrl: link });
      if (aliases && isShareKey(inKey)) aliases.set(inKey, key);
    }
  }
  return out;
};

/** Run `work(chunk)` over `list` in chunks, a few at a time. Errors are kept,
 *  not thrown: one bad chunk must not lose the others. */
async function fbChunks(list, size, work, parallel = 3) {
  const chunks = [];
  for (let i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
  const results = new Array(chunks.length);
  let next = 0;
  const lane = async () => {
    while (next < chunks.length) {
      const i = next++;
      try { results[i] = { items: await work(chunks[i]), err: null }; }
      catch (err) { results[i] = { items: [], err }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, chunks.length) }, lane));
  return {
    items: results.flatMap((r) => (Array.isArray(r.items) ? r.items : [])),
    err: results.find((r) => r.err)?.err || null,
  };
}

/**
 * readFbReels(urls) -> { stats: Map(key -> stats), items, err }
 * The REELS scraper pointed at reel URLs themselves: exact plays + caption +
 * date for each. This is how a Facebook clip's views are read.
 */
export async function readFbReels(urls) {
  const list = [...new Set((urls || []).filter((u) => {
    const k = keyOf(u);
    return k && !isShareKey(k);
  }))];
  const stats = new Map();
  if (!list.length) return { stats, items: 0, err: null };
  const { items, err } = await fbChunks(list, 50, (chunk) => runActorSync(
    { startUrls: chunk.map((url) => ({ url })), resultsLimit: chunk.length },
  ));
  collectByKey(items, stats);
  return { stats, items: items.length, err };
}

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
 * clips: [{ url, handle, handles, postedAt }] (handle = the posting page, when known).
 * Cheapest sure route first:
 *  1. Share links -> the posts scraper names the real reel behind each.
 *  2. Every reel (given or just resolved) -> the reels scraper reads it
 *     directly: exact plays, caption, date. One result per clip.
 *  3. Clips that still have nothing -> a single-post read (non-reel posts).
 *  4. Clips still without plays -> scan their page and match by id.
 */
export async function fetchFacebookStats(clips) {
  const list = clips.map((c) => (typeof c === 'string' ? { url: c, handle: null } : c));
  if (!list.length) return new Map();
  if (!process.env.APIFY_TOKEN) throw new Error('APIFY_TOKEN is not set');

  const out = new Map();
  const aliases = new Map(); // share key -> real key
  let firstErr = null;
  const hasViews = (k) => (out.get(k)?.views > 0);
  const postRead = async (urls) => {
    const { items, err } = await fbChunks(urls, 50, (chunk) => runActorSync(
      { startUrls: chunk.map((url) => ({ url })), resultsLimit: chunk.length }, FB_POSTS_ACTOR,
    ));
    firstErr ??= err;
    collectByKey(items, out, aliases);
  };

  // 1. Share links: find the real reel behind each.
  const shares = list.map((c) => c.url).filter((u) => isShareKey(keyOf(u)));
  if (shares.length) await postRead(shares);

  // 2. Read every reel directly.
  const reelUrls = list.map((c) => {
    const k = keyOf(c.url);
    if (!k) return null;
    return isShareKey(k) ? (out.get(k)?.resolvedUrl || null) : c.url;
  }).filter(Boolean);
  if (reelUrls.length) {
    const direct = await readFbReels(reelUrls);
    firstErr ??= direct.err;
    for (const [k, v] of direct.stats) {
      const prev = out.get(k);
      out.set(k, prev ? { ...mergeStats(prev, v), resolvedUrl: prev.resolvedUrl ?? v.resolvedUrl } : v);
    }
  }
  const foldShares = () => {
    for (const [shareKey, realKey] of aliases) {
      const real = out.get(realKey);
      const cur = out.get(shareKey);
      if (real && cur) out.set(shareKey, { ...mergeStats(cur, real), resolvedUrl: cur.resolvedUrl });
    }
  };
  foldShares();

  // 3. Whatever has no answer at all yet (posts that are not reels): one
  //    single-post read. It carries no plays, but proves the post exists.
  const unanswered = list.map((c) => c.url).filter((u) => {
    const k = keyOf(u);
    return k && !isShareKey(k) && !out.has(k);
  });
  if (unanswered.length) await postRead(unanswered);

  // 4. Page route for clips still without plays: scan the page(s) they can
  //    live on and match by id.
  const missing = list.filter((c) => {
    const k = keyOf(c.url);
    return k && !hasViews(k);
  });
  const handles = [...new Set(missing.flatMap((c) => c.handles || [c.handle]).filter(Boolean))];
  let pageErr = null;
  // How far back each page must be read: the oldest missing clip that could
  // live on it (minus a day of slack).
  const untilFor = (h) => {
    const dates = missing
      .filter((c) => (c.handles || [c.handle]).includes(h))
      .map((c) => Date.parse(c.postedAt || ''))
      .filter(Number.isFinite);
    return dates.length ? Math.min(...dates) - 86_400_000 : null;
  };
  for (const h of handles) {
    try {
      const posts = await scanFacebookPage(h, 100, { untilDate: untilFor(h), enrich: false });
      for (const p of posts) {
        const key = keyOf(p.url);
        if (!key) continue;
        const prev = out.get(key);
        out.set(key, prev ? { ...mergeStats(prev, p), resolvedUrl: prev.resolvedUrl } : p);
      }
    } catch (err) {
      pageErr = err;
    }
  }
  foldShares();

  // Nothing worked at all -> surface the most useful error.
  if (out.size === 0 && (firstErr || pageErr)) throw firstErr || pageErr;
  out.fbVias = new Map(); // (kept for callers; per-account scraper memory is no longer needed)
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

/**
 * scanFacebookPage(handle, n, opts) -> [normalized stats] (newest first)
 * Discovers an account's reels.
 *   0. The listing actor returns the account's newest n reels in one run
 *      (everything, not just what a logged-out visitor is shown). Only the
 *      few it reports as rounded ("141K") are re-read for the exact count.
 * If that is unavailable, the official actors are used instead. They see only
 * part of an account, and a DIFFERENT part on the Reels tab than on the
 * timeline — so both are read and merged:
 *   1. the Reels tab (reels scraper)   — plays, no captions
 *   2. the timeline (posts scraper)    — plays, captions, likes; paged past
 *      the ~30-post wall. Skipped when the Reels tab already filled the request.
 *   3. `enrich`: every reel found is then read directly, for its exact play
 *      count and caption (hashtags) — one extra result per reel.
 * untilDate (epoch ms): keep reading the timeline back to this date.
 */
export async function scanFacebookPage(handle, n = 20, { maxPages = 6, untilDate = null, onPage = null, enrich = true } = {}) {
  const until = untilDate != null && Number.isFinite(Number(untilDate)) ? Number(untilDate) : null;
  const reelsN = until != null ? Math.max(n, 300) : n;
  if (until != null) maxPages = Math.max(maxPages, 12);
  // The timeline gives ~30 posts per request (logged-out wall), photos and
  // text posts included: a deep scan needs proportionally more requests.
  // Paging stops by itself when the timeline ends, so the budget is a ceiling.
  maxPages = Math.min(100, Math.max(maxPages, Math.ceil(n / 12) + 4));
  const user = String(handle).replace(/^@/, '');
  // Accounts WITHOUT a username are addressed by numeric ID (profile.php?id=…).
  const numeric = /^\d{5,}$/.test(user);
  const pageUrl = numeric ? `https://www.facebook.com/profile.php?id=${user}` : `https://www.facebook.com/${user}`;
  const reelsUrl = numeric ? `${pageUrl}&sk=reels_tab` : `${pageUrl}/reels/`;
  let actorSaid = null; // the actor's own explanation, e.g. "content isn't available"

  // One accumulator per source; every item is accounted for, so a short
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
      if (isFbErrorItem(item)) {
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

  const when = (p) => { const t = Date.parse(p.postedAt || ''); return Number.isFinite(t) ? t : -Infinity; };

  // ---- 0. The full listing ------------------------------------------------
  let listErr = null;
  const listActor = fbListActor();
  if (listActor) {
    try {
      // A few extra: the answer leads with whatever sits on the Reels tab
      // (often old reels), then the newest ones — the margin keeps "last n"
      // meaning the n NEWEST after sorting.
      const ask = reelsN + 10;
      const items = await runActorSync({
        pageUrls: [pageUrl], onlyReels: true, fillFromVideosTab: true,
        postsToScrape: ask, maxReelsPerRun: ask,
        includeTopComment: false, includeTranscript: false,
      }, listActor);
      const all = fresh();
      if (Array.isArray(items) && items.length) absorb(items, listActor, all);
      if (all.out.length) {
        let found = all.out.sort((a, b) => when(b) - when(a));
        if (until == null && found.length > n) found = found.slice(0, n);
        // The handful that come from the Reels tab carry a rounded count
        // ("141K"); read just those directly for the exact number.
        const rounded = new Set(items
          .filter((it) => /[km]/i.test(String(it?.playCountText ?? '')))
          .map((it) => keyOf(fbItemUrl(it))).filter(Boolean));
        let direct = { stats: new Map(), items: 0, err: null };
        const toFix = enrich ? found.filter((p) => rounded.has(keyOf(p.url))) : [];
        if (toFix.length) {
          try { direct = await readFbReels(toFix.map((p) => p.url)); }
          catch (err) { direct = { stats: new Map(), items: 0, err }; }
          found = found.map((p) => {
            const d = direct.stats.get(keyOf(p.url));
            return d ? { ...mergeStats(p, d), url: p.url, platform: 'facebook' } : p;
          });
        }
        const out = found;
        // Fewer than asked for = the account's whole public catalogue. Say so:
        // "why only 3?" is otherwise a mystery when the clipper has posted more
        // (reels that aren't public can't be read by anyone who isn't logged in).
        if (until == null && all.out.length < n) {
          out.warning = `this account has ${all.out.length} public reel${all.out.length === 1 ? '' : 's'} — that is everything Facebook shows without logging in. If the clipper has posted more, those aren't public: open the profile in a private/incognito window to see exactly what a scan can see, and ask them to make the profile and its reels public.`;
          out.info = true;
        }
        out.via = 'list';
        out.rememberVia = null;
        out.billed = all.items + direct.items;
        out.oldestReached = Math.min(...out.map(when).filter(Number.isFinite));
        if (!Number.isFinite(out.oldestReached)) out.oldestReached = null;
        return out;
      }
    } catch (err) {
      listErr = err;
    }
  }
  // The listing gave nothing (or is switched off): fall back to what the
  // official actors can see of the account.

  // ---- 1. The Reels tab ---------------------------------------------------
  const tab = fresh();
  let tabErr = null;
  const tabInputs = [
    { startUrls: [{ url: reelsUrl }], resultsLimit: reelsN },
    { startUrls: [{ url: pageUrl }], resultsLimit: reelsN },
    // A different reels actor (APIFY_FACEBOOK_ACTOR) may take the account by name.
    ...(process.env.APIFY_FACEBOOK_ACTOR ? [{ profiles: [user], resultsLimit: reelsN }, { username: [user], resultsLimit: reelsN }] : []),
  ];
  for (const input of tabInputs) {
    let items;
    try { items = await runActorSync(input); } catch (err) { tabErr = err; continue; }
    tabErr = null;
    if (Array.isArray(items) && items.length) absorb(items, FB_ACTOR, tab);
    if (tab.out.length) break;
  }

  // ---- 2. The timeline ----------------------------------------------------
  const tl = fresh();
  let tlErr = null;
  let pages = 0;
  let pagingNote = '';
  const busyDays = []; // days with more posts than one request shows
  if (until != null || tab.out.length < n) {
    let first = null;
    try { first = await runActorSync({ startUrls: [{ url: pageUrl }], resultsLimit: n }, FB_POSTS_ACTOR); }
    catch (err) { tlErr = err; }
    if (Array.isArray(first) && first.length) {
      pages = 1;
      absorb(first, FB_POSTS_ACTOR, tl);
      const st = tl;
      // Logged-out Facebook stops loading a timeline after a few dozen posts.
      // That wall is per request, so ask again for posts OLDER than where the
      // feed got to — a fresh scroll that starts below the wall — until we
      // have n reels, the timeline ends, or the request budget runs out.
      //
      // Two cursors:
      //  'exact' — "older than the last post's own time, plus a second". That
      //    post must then come back as the newest one: the proof the scraper
      //    honoured the exact time (it does — verified live). One repeat per
      //    request, nothing skipped, and no day is ever too busy.
      //  'day' — the fallback when that proof fails: "older than the day
      //    AFTER the last post". Repeats that whole day each time, misses
      //    nothing — but a day holding more posts than one request shows
      //    can't be got through; then (and only then) the scan steps over
      //    the rest of that day and says so.
      const needMore = () => st.out.length < n || (until != null && st.frontier > until);
      const dayOf = (t) => new Date(t).toISOString().slice(0, 10);
      let mode = 'exact';
      let stepOver = false;
      while (needMore() && pages < maxPages && st.frontier != null) {
        // A timeline with no video in its first pages is a photo/text account:
        // don't pay for its whole history looking for reels.
        if (!st.out.length && pages >= 3) break;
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
        const gained = list.length ? absorb(list, FB_POSTS_ACTOR, st) : 0;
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
    }
  }

  // ---- Merge the two lists ------------------------------------------------
  const byKey = new Map();
  for (const p of [...tl.out, ...tab.out]) {
    const k = keyOf(p.url);
    if (!k) continue;
    const prev = byKey.get(k);
    byKey.set(k, prev ? { ...mergeStats(prev, p), url: prev.url, platform: 'facebook' } : p);
  }
  let found = [...byKey.values()].sort((a, b) => when(b) - when(a));
  if (until == null && found.length > n) found = found.slice(0, n); // date mode keeps everything back to the date

  if (!found.length) {
    // Both sources failed outright -> a real error. Otherwise "nothing visible"
    // is the truth; say what Facebook said, if anything.
    if (tabErr && tlErr) throw listErr || tabErr;
    if (tabErr && !tl.items) throw listErr || tabErr;
    const empty = [];
    // Nothing listable. Say what that means and what to do — "Empty or private
    // data" alone left the manager guessing.
    const said = actorSaid ? ` (Facebook said: “${actorSaid}”)` : '';
    empty.warning = `Facebook shows none of this account's reels to a visitor who isn't logged in, so a scan has nothing to read${said}. `
      + 'The reels can still be public one by one. To make the account scannable, open it up on Facebook the same way as your accounts that scan fine '
      + '(on the account: Professional mode on, posts and reels set to Public), then scan again. '
      + 'Meanwhile, use “Paste several links” under Add clips: paste all its links at once and their views are read directly.';
    return empty;
  }

  // ---- 3. Read each reel directly: exact plays + caption ------------------
  let direct = { stats: new Map(), items: 0, err: null };
  if (enrich) {
    try { direct = await readFbReels(found.map((p) => p.url)); }
    catch (err) { direct = { stats: new Map(), items: 0, err }; }
    found = found.map((p) => {
      const d = direct.stats.get(keyOf(p.url));
      return d ? { ...mergeStats(p, d), url: p.url, platform: 'facebook' } : p;
    });
  }

  const out = found;
  // Say what was seen, so "why only N?" answers itself.
  const plural = (c, w) => `${c} ${w}${c === 1 ? '' : 's'}`;
  const notes = [];
  if (out.length < n) {
    notes.push(`Facebook showed the scan ${plural(out.length, 'reel')} on this account (${tab.out.length} on its Reels tab, ${tl.out.length} on its timeline). It only shows part of an account to visitors who aren't logged in, so more reels can exist — add those by their link (reel link or share link): their views are then read directly.`);
  }
  if (tl.items) {
    const { tally } = tl;
    const parts = [`${plural(tl.items, 'item')} came back over ${plural(pages, 'request')} → ${plural(tl.out.length, 'reel')} kept`];
    if (tally.nonVideo) parts.push(`${tally.nonVideo} dropped as photo/text posts (e.g. ${tl.nonVideoExamples.join(', ')})`);
    if (tally.noLink) parts.push(`${tally.noLink} without a post link`);
    if (tally.repeats) parts.push(`${plural(tally.repeats, 'repeat')}`);
    if (tally.unused) parts.push(`${tally.unused} from one unusable answer`);
    const reached = tl.frontier ?? tl.oldest;
    const reach = reached != null ? ` Oldest post reached: ${new Date(reached).toISOString().slice(0, 10)}.` : '';
    const busy = busyDays.length ? ` Very busy day${busyDays.length === 1 ? '' : 's'} (${[...new Set(busyDays)].slice(0, 4).join(', ')}): more posts than Facebook shows in one go — a few from then may be missing; add those by link.` : '';
    if (out.length < n || busy || pagingNote || tally.unused) notes.push(`Timeline: ${parts.join(' · ')}.${reach}${busy}${pagingNote}`);
  }
  const short = (e) => String(e?.message || e).slice(0, 140);
  if (listErr) notes.push(`The full listing was not available this time (${short(listErr)}), so this is only what Facebook shows publicly.`);
  if (tabErr) notes.push(`The Reels tab could not be read (${short(tabErr)}).`);
  if (tlErr) notes.push(`The timeline could not be read (${short(tlErr)}).`);
  if (enrich && direct.err) notes.push(`Some reels could not be read one by one (${short(direct.err)}) — their numbers come from the listing.`);
  if (notes.length) {
    out.warning = notes.join(' ');
    out.info = !(tabErr || tlErr); // a whole source failing is a real problem; the rest is information
  }
  out.via = tab.out.length && tl.out.length ? 'both' : tl.out.length ? 'posts' : 'reels';
  out.rememberVia = null; // both lists are always read now — nothing to remember per account
  out.billed = tab.items + tl.items + direct.items; // everything the scrapers returned is paid for, kept or not
  const oldestFound = Math.min(...out.map(when).filter(Number.isFinite));
  out.oldestReached = tl.frontier ?? (Number.isFinite(oldestFound) ? oldestFound : null); // epoch ms of how far back the account was read
  return out;
}

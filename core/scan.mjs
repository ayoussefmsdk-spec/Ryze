// Pure logic for account-scan: given candidate posts pulled from a clipper's
// linked accounts, decide which to ingest. No I/O — fully testable.

/**
 * selectScanCandidates({ candidates, requiredHashtags, startsOn, endsOn,
 *                        enforceWindow, existingKeys })
 * candidate: { key, platform, url, postedAt (ISO|null), hashtags: string[] }
 * Returns { accept: [candidate], reject: [{ ...candidate, reason }] }
 * Rules (in order): skip if already ingested; skip if the same post is already
 * tracked in ANOTHER campaign's cycle (reason 'in_other_campaign', with the
 * campaign name attached as `elsewhere`); drop if missing a required hashtag;
 * drop if posted outside the cycle window (when enforced).
 */
export function selectScanCandidates({
  candidates = [],
  requiredHashtags = [],
  startsOn = null,
  endsOn = null,
  enforceWindow = false,
  existingKeys = new Set(),
  deletedKeys = new Set(), // tombstones: manager deleted these from this cycle
  otherCycleKeys = new Map(), // key -> 'Campaign · Cycle' label
}) {
  const accept = [];
  const reject = [];
  const need = (requiredHashtags || []).map((h) => String(h).replace(/^[#＃]+/, '').trim().toLowerCase()).filter(Boolean);
  const start = startsOn ? Date.parse(startsOn) : null;
  const end = endsOn ? Date.parse(endsOn) + 86_399_000 : null; // inclusive end day
  const seen = new Set();

  for (const c of candidates) {
    if (!c || !c.key) { reject.push({ key: c?.key ?? null, reason: 'invalid' }); continue; }
    // The same post pulled twice in one scan (e.g. one channel linked under two
    // spellings) is ONE candidate — later copies are dropped silently. Giving
    // them a reject row would relabel the key with a contradictory reason
    // ("already in" for a post that isn't) and double it in the skipped list.
    if (seen.has(c.key)) continue;
    seen.add(c.key);
    if (existingKeys.has(c.key)) { reject.push({ ...c, reason: 'duplicate' }); continue; }
    // Cross-campaign wins over this cycle's tombstone: the money-affecting
    // warning ("this already counts for another client") must never be
    // swallowed by the friendlier "you deleted this, bring it back" bucket.
    if (otherCycleKeys.has(c.key)) {
      reject.push({ ...c, reason: 'in_other_campaign', elsewhere: otherCycleKeys.get(c.key) });
      continue;
    }
    // Deleted-before is its own bucket: "already in" must mean IN — a post the
    // manager deleted from Pending is not in, it's remembered-as-removed.
    if (deletedKeys.has(c.key)) { reject.push({ ...c, reason: 'deleted_before' }); continue; }

    if (need.length) {
      const have = new Set((c.hashtags || []).map((h) => String(h).toLowerCase()));
      if (need.some((h) => !have.has(h))) { reject.push({ ...c, reason: 'missing_hashtag' }); continue; }
    }

    if (enforceWindow && c.postedAt && start != null && end != null) {
      const t = Date.parse(c.postedAt);
      if (Number.isFinite(t) && (t < start || t > end)) { reject.push({ ...c, reason: 'outside_dates' }); continue; }
    }

    accept.push(c);
  }
  return { accept, reject };
}

/** Rough Apify cost estimate for a scan (TikTok/IG only; YouTube is free). */
export function estimateScanCostCents({ paidPosts, perThousand = 160 }) {
  return Math.ceil((paidPosts * perThousand) / 1000);
}

/** Most posts one account scan may ask for (the panel and the API both clamp to it). */
export const MAX_SCAN_POSTS = 1000;

/** Ceiling of posts a scan can be BILLED for, before it runs. TikTok and
 *  Facebook read up to `perAccount` per account; Instagram reads two feeds
 *  (grid + reels), so up to twice that; YouTube is free. Accounts with fewer
 *  posts cost less — this is the most the scan can cost, not a quote. */
export function scanBilledPostsCeiling(platforms = [], perAccount = 0) {
  const n = Math.max(0, Math.trunc(Number(perAccount)) || 0);
  let units = 0;
  for (const p of platforms) {
    if (p === 'instagram') units += 2;
    else if (p === 'tiktok' || p === 'facebook') units += 1;
  }
  return units * n;
}

/**
 * Which hashtags must a post carry to be taken by THIS scan?
 *   scanHashtags undefined -> the cycle's own rule (none when its hashtag mode is off)
 *   scanHashtags []        -> no hashtag needed for this scan
 *   scanHashtags ['a','b'] -> these, for this scan only (all of them)
 * Always returns clean tags: lowercased, no '#', no blanks, no repeats.
 */
export function resolveScanHashtags({ scanHashtags = undefined, hashtagMode = 'off', requiredHashtags = [] } = {}) {
  const raw = scanHashtags !== undefined
    ? (scanHashtags || [])
    : (hashtagMode !== 'off' ? (requiredHashtags || []) : []);
  return [...new Set(raw.map((t) => String(t ?? '').replace(/^[#＃]+/, '').trim().toLowerCase()).filter(Boolean))];
}

/**
 * scanCoverage({ postedAts, asked, startsOn, enforceWindow })
 * Did reading an account go back far enough to be sure nothing in the cycle
 * was left unread?
 *   - Fewer posts came back than were asked for -> the account was read to
 *     its end: complete.
 *   - The request was filled -> more may exist. Complete only if the posts
 *     read already go back past the cycle's first day.
 * "Back to" ignores the 3 oldest posts: profiles pin up to three old posts on
 * top, and a pinned post from last year says nothing about how far the feed
 * was read.
 * Returns { pulled, backTo: 'YYYY-MM-DD'|null, hitLimit, complete }.
 */
export function scanCoverage({ postedAts = [], asked = 0, startsOn = null, enforceWindow = true }) {
  const times = postedAts.map((d) => Date.parse(d || '')).filter(Number.isFinite).sort((a, b) => a - b);
  const pulled = postedAts.length;
  const hitLimit = asked > 0 && pulled >= asked;
  const pick = times.length ? times[Math.min(3, times.length - 1)] : null;
  const backTo = pick != null ? new Date(pick).toISOString().slice(0, 10) : null;
  const start = startsOn ? Date.parse(String(startsOn).slice(0, 10)) : NaN;
  const reachedStart = enforceWindow && Number.isFinite(start) && pick != null && pick < start;
  return { pulled, backTo, hitLimit, complete: !hitLimit || reachedStart };
}

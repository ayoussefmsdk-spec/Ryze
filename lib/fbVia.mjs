// Per-account memory of which Apify scraper can read a Facebook account.
import { query } from './db.mjs';

// Re-try the (richer) reels scraper now and then — Facebook changes, and an
// account that was unreadable may become readable. The posts scraper only
// sees the timeline (reels never shared there are missed), so being stuck on
// it for no reason costs clips.
const REMEMBER_DAYS = 3;

/** Set of facebook handles that should be read with the posts scraper first. */
export async function fbPostsFirst(handles) {
  const list = [...new Set((handles || []).filter(Boolean).map(String))];
  if (!list.length) return new Set();
  const { rows } = await query(
    `select distinct handle from clipper_accounts
      where platform = 'facebook' and handle = any($1) and fb_scan_via = 'posts'
        and fb_scan_via_at > now() - ($2 || ' days')::interval`,
    [list, String(REMEMBER_DAYS)],
  );
  return new Set(rows.map((r) => r.handle));
}

/** Record which scraper should read the account next time ('reels' | 'posts').
 *  A repeated 'posts' does NOT restart the clock: the note keeps its original
 *  date, so it truly runs out after REMEMBER_DAYS and the reels scraper gets
 *  another try. (Restarting it on every read made "posts" permanent.) Once it
 *  HAS run out and posts was needed again, the clock starts afresh. */
export async function rememberFbVia(handle, via) {
  if (!handle || !['reels', 'posts'].includes(via)) return;
  await query(
    `update clipper_accounts set
        fb_scan_via_at = case
          when $2 = 'posts' and fb_scan_via = 'posts'
               and fb_scan_via_at > now() - ($3 || ' days')::interval then fb_scan_via_at
          else now() end,
        fb_scan_via = $2
      where platform = 'facebook' and handle = $1`,
    [String(handle), via, String(REMEMBER_DAYS)],
  );
}

// The exact scenario from production: the direct posts actor returns a reel
// with likes/comments but NO play count, then the page reels feed returns the
// same reel with plays but no likes. The two reads must merge into one
// complete stat line — the plays must never be discarded because the key
// "already exists".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installApifyAdapter } from './_apify-adapter.mjs';

installApifyAdapter(); // stubs below answer per actor call; the fetchers use async runs
// These tests cover the official actors (the fallback path); the listing
// actor has its own tests, which switch it back on.
process.env.APIFY_FACEBOOK_LIST_ACTOR = '';
import { mergeStats, fbItemUrl } from '../lib/fetchers/facebook.mjs';
import { normalizeFacebook } from './normalize.mjs';
import { parseClip } from './platform.mjs';

test('facebook normalizer digs the thumbnail out of nested attachments', () => {
  // Real reels-feed items have NO flat thumbnail field — the image lives in
  // attachments[0] (media/image/uri style nesting varies per actor version).
  const img = 'https://scontent.xx.fbcdn.net/v/t15.5256-10/abc_123.jpg?stp=dst-jpg&_nc_cat=1';
  const nested = normalizeFacebook({
    shareable_url: 'https://www.facebook.com/reel/2347015899384936',
    playCountRounded: 63000,
    attachments: [{ media: { image: { uri: img }, video_url: 'https://video.fbcdn.net/v/x.mp4' } }],
  });
  assert.equal(nested.thumbnailUrl, img);
  assert.equal(nested.views, 63000);
  // A video file URL must never be picked as the "image".
  const videoOnly = normalizeFacebook({ attachments: [{ media: { video_url: 'https://video.fbcdn.net/v/x.mp4' } }] });
  assert.equal(videoOnly.thumbnailUrl, null);
  // full_picture (classic posts shape) works as a flat fallback.
  assert.equal(normalizeFacebook({ full_picture: img }).thumbnailUrl, img);
});

test('mergeStats combines a likes-only direct read with a plays-only feed read', (t) => {
  const direct = { views: 0, likes: 6203, comments: 37, postedAt: '2026-08-22T10:00:00.000Z', accountHandle: null };
  const feed = { views: 63000, likes: null, comments: null, postedAt: null, accountHandle: '61590459089254' };
  for (const merged of [mergeStats(direct, feed), mergeStats(feed, direct)]) {
    assert.equal(merged.views, 63000);
    assert.equal(merged.likes, 6203);
    assert.equal(merged.comments, 37);
    assert.equal(merged.postedAt, '2026-08-22T10:00:00.000Z');
    assert.equal(merged.accountHandle, '61590459089254');
  }
});

test('mergeStats keeps the higher view count from repeated reads', () => {
  const a = { views: 63000, likes: 100 };
  const b = { views: 65000, likes: null };
  assert.equal(mergeStats(a, b).views, 65000);
  assert.equal(mergeStats(a, b).likes, 100);
});

test('fbItemUrl prefers the real post URL over the profile inputUrl', () => {
  // Reels-feed items report the PROFILE url as inputUrl — that must lose.
  assert.equal(
    fbItemUrl({
      inputUrl: 'https://www.facebook.com/profile.php?id=61590459089254',
      shareable_url: 'https://www.facebook.com/reel/3170672053141859',
    }),
    'https://www.facebook.com/reel/3170672053141859',
  );
  assert.equal(
    fbItemUrl({ inputUrl: 'https://www.facebook.com/profile.php?id=1', topLevelReelUrl: 'https://facebook.com/reel/2347015899384936/' }),
    'https://facebook.com/reel/2347015899384936/',
  );
  // Direct-post items: construct from facebookId when no shareable_url.
  assert.equal(
    fbItemUrl({ facebookId: '3170672053141859', facebookUrl: 'https://www.facebook.com/reel/3170672053141859' }),
    'https://www.facebook.com/reel/3170672053141859',
  );
});

test('share-link clips get the actor answer via inputUrl, with the real URL attached', async () => {
  const { fetchFacebookStats } = await import('../lib/fetchers/facebook.mjs');
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  globalThis.fetch = async () => new Response(JSON.stringify([{
    inputUrl: 'https://www.facebook.com/share/r/1EzjhaEV4t/',
    facebookUrl: 'https://www.facebook.com/reel/1234567890123',
    facebookId: '1234567890123',
    playCountRounded: 4200, likes: 310, total_comment_count: 12,
  }]), { status: 200, headers: { 'content-type': 'application/json' } });
  try {
    const out = await fetchFacebookStats([{ url: 'https://www.facebook.com/share/r/1EzjhaEV4t', handle: null }]);
    const s = out.get('facebook:share:1ezjhaev4t');
    assert.ok(s, 'share key must be answered');
    assert.equal(s.views, 4200);
    assert.equal(s.likes, 310);
    assert.equal(s.resolvedUrl, 'https://www.facebook.com/reel/1234567890123');
    assert.ok(out.get('facebook:1234567890123'), 'real key present too');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('resolveFbShareUrl follows redirects (incl. login-wall ?next=) to the real reel', async () => {
  const { resolveFbShareUrl } = await import('../lib/fetchers/facebook.mjs');
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(null, { status: 302, headers: { location: 'https://www.facebook.com/reel/987654321012/?mibextid=abc' } });
    assert.equal(await resolveFbShareUrl('https://www.facebook.com/share/r/XyZ123'), 'https://www.facebook.com/reel/987654321012');

    globalThis.fetch = async () => new Response(null, { status: 302, headers: { location: 'https://www.facebook.com/login/?next=https%3A%2F%2Fwww.facebook.com%2Freel%2F555666777888%2F' } });
    assert.equal(await resolveFbShareUrl('https://www.facebook.com/share/r/XyZ123'), 'https://www.facebook.com/reel/555666777888');

    globalThis.fetch = async () => { throw new Error('network down'); };
    assert.equal(await resolveFbShareUrl('https://www.facebook.com/share/r/XyZ123'), null);
    // Non-share URLs are never touched.
    assert.equal(await resolveFbShareUrl('https://www.facebook.com/reel/111222333444'), null);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('facebook page/profile links are NOT clips; real post forms are', async () => {
  const { parseClip } = await import('./platform.mjs');
  for (const u of [
    'https://www.facebook.com/profile.php?id=61595456373129&sk=reels_tab',
    'https://www.facebook.com/profile.php?id=61594161490965',
    'https://www.facebook.com/az-clipz/reels/',
    'https://www.facebook.com/people/Az-Clipz/61590459089254/',
  ]) {
    const p = parseClip(u);
    assert.equal(p.valid, false, u);
    assert.equal(p.notAPost, true, u);
  }
  assert.equal(parseClip('https://www.facebook.com/reel/3170672053141859').key, 'facebook:3170672053141859');
  assert.equal(parseClip('https://www.facebook.com/videos/123456789012/').key, 'facebook:123456789012');
  assert.equal(parseClip('https://www.facebook.com/somepage/posts/pfbid02AbCdEf123').key, 'facebook:post:pfbid02abcdef123');
  assert.equal(parseClip('https://www.facebook.com/permalink.php?story_fbid=9876543210&id=61590459089254').key, 'facebook:post:9876543210');
  assert.equal(parseClip('https://www.facebook.com/photo/?fbid=1122334455').key, 'facebook:post:1122334455');
});

test('page scan skips error/placeholder items and reports what Facebook said', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response(JSON.stringify([{
      url: 'https://www.facebook.com/profile.php?id=61595456373129&sk=reels_tab',
      inputUrl: 'https://www.facebook.com/profile.php?id=61595456373129&sk=reels_tab',
      error: 'not_available',
      errorDescription: "This content isn't available right now",
    }]), { status: 200 });
  };
  try {
    const posts = await scanFacebookPage('61595456373129', 20);
    assert.equal(posts.length, 0, 'the profile URL must never pass as a post');
    assert.ok(calls > 1, 'must fall through to the other input shapes');
    assert.match(posts.warning, /isn't available/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('page scan: a feed item whose facebookUrl is the PROFILE still keys by its reel', async () => {
  const { fbItemUrl } = await import('../lib/fetchers/facebook.mjs');
  assert.equal(
    fbItemUrl({ facebookUrl: 'https://www.facebook.com/profile.php?id=1&sk=reels_tab', url: 'https://www.facebook.com/reel/5550001112223' }),
    'https://www.facebook.com/reel/5550001112223',
  );
  assert.equal(fbItemUrl({ facebookUrl: 'https://www.facebook.com/profile.php?id=1', inputUrl: 'https://www.facebook.com/profile.php?id=1' }), null);
});

test('page scan falls back to the POSTS scraper and keeps only videos', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  const actorsCalled = [];
  globalThis.fetch = async (url) => {
    const actor = String(url).match(/acts\/([^/]+)\//)[1];
    actorsCalled.push(actor);
    if (actor.includes('reels')) {
      return new Response(JSON.stringify([{ error: 'no_items', errorDescription: 'Empty or private data for provided input' }]), { status: 200 });
    }
    return new Response(JSON.stringify([
      { url: 'https://www.facebook.com/reel/7778889990001', facebookUrl: 'https://www.facebook.com/profile.php?id=61595456373129', likes: 40, time: '2026-10-29T10:00:00.000Z' },
      { url: 'https://www.facebook.com/somepage/posts/pfbid0PhotoOnly', facebookUrl: 'https://www.facebook.com/profile.php?id=61595456373129', likes: 3 },
    ]), { status: 200 });
  };
  try {
    const posts = await scanFacebookPage('61595456373129', 20);
    assert.ok(actorsCalled.some((a) => a.includes('posts')), 'posts scraper must be tried');
    assert.deepEqual(posts.map((p) => p.url), ['https://www.facebook.com/reel/7778889990001']);
    assert.equal(posts[0].likes, 40);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('posts-scraper items carrying the PAGE id in facebookId stay separate posts', async () => {
  const { scanFacebookPage, fbItemUrl } = await import('../lib/fetchers/facebook.mjs');
  const page = '61594161490965';
  const feed = [
    { facebookId: page, facebookUrl: `https://www.facebook.com/profile.php?id=${page}`, url: 'https://www.facebook.com/reel/1111111111111', viewsCount: 121 },
    { facebookId: page, facebookUrl: `https://www.facebook.com/profile.php?id=${page}`, url: 'https://www.facebook.com/reel/2222222222222', viewsCount: 1100 },
    { facebookId: page, facebookUrl: `https://www.facebook.com/profile.php?id=${page}`, url: 'https://www.facebook.com/reel/3333333333333', viewsCount: 93 },
  ];
  // Never build a "reel" out of the page's own id.
  assert.equal(fbItemUrl({ facebookId: page }, { pageId: page }), null);
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  globalThis.fetch = async (url) => {
    const actor = String(url).match(/acts\/([^/]+)\//)[1];
    return new Response(JSON.stringify(actor.includes('reels')
      ? [{ error: 'no_items', errorDescription: 'Empty or private data for provided input' }]
      : feed), { status: 200 });
  };
  try {
    const posts = await scanFacebookPage(page, 100);
    assert.deepEqual(posts.map((p) => p.url), [
      'https://www.facebook.com/reel/1111111111111',
      'https://www.facebook.com/reel/2222222222222',
      'https://www.facebook.com/reel/3333333333333',
    ]);
    assert.deepEqual(posts.map((p) => p.views), [121, 1100, 93]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('fallback scan explains a short result: items in, reels kept, what was dropped', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  globalThis.fetch = async (url) => {
    const actor = String(url).match(/acts\/([^/]+)\//)[1];
    return new Response(JSON.stringify(actor.includes('reels')
      ? [{ error: 'no_items', errorDescription: 'Empty or private data for provided input' }]
      : [
        { url: 'https://www.facebook.com/reel/4677240789261441', viewsCount: 169 },
        { url: 'https://www.facebook.com/somepage/posts/pfbid0PhotoA', likes: 2 },
        { url: 'https://www.facebook.com/somepage/posts/pfbid0PhotoB', likes: 1 },
      ]), { status: 200 });
  };
  try {
    const posts = await scanFacebookPage('61595456373129', 100);
    assert.equal(posts.length, 1);
    assert.match(posts.warning, /3 items came back over 1 request → 1 reel kept/);
    assert.match(posts.warning, /2 dropped as photo\/text posts \(e\.g\. https:\/\/www\.facebook\.com\/somepage\/posts\/pfbid0photoa|2 dropped as photo\/text posts/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('backup scan pages past the ~35-post logged-out wall using onlyPostsOlderThan', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  // 80 reels, one per ~9 hours going back in time (newest first).
  const t0 = Date.parse('2026-10-31T20:00:00Z');
  const all = Array.from({ length: 80 }, (_, i) => ({
    url: `https://www.facebook.com/reel/${9000000000000 + i}`,
    time: new Date(t0 - i * 9 * 3600_000).toISOString(),
    viewsCount: 100 + i,
  }));
  const WALL = 35;
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  const olderThanSeen = [];
  globalThis.fetch = async (url, init) => {
    const actor = String(url).match(/acts\/([^/]+)\//)[1];
    if (actor.includes('reels')) {
      return new Response(JSON.stringify([{ error: 'no_items', errorDescription: 'Empty or private data for provided input' }]), { status: 200 });
    }
    const input = JSON.parse(init.body);
    let pool = all;
    if (input.onlyPostsOlderThan) {
      olderThanSeen.push(input.onlyPostsOlderThan);
      const cut = Date.parse(input.onlyPostsOlderThan);
      pool = all.filter((p) => Date.parse(p.time) < cut);
    }
    return new Response(JSON.stringify(pool.slice(0, WALL)), { status: 200 }); // logged-out wall
  };
  try {
    const posts = await scanFacebookPage('61595456373129', 100);
    assert.equal(posts.length, 80, 'all 80 reels collected across pages');
    assert.equal(new Set(posts.map((p) => p.url)).size, 80, 'no duplicates');
    assert.ok(olderThanSeen.length >= 2, 'paged with the date cursor');
    assert.match(posts.warning, /→ 80 reels kept/);
    assert.match(posts.warning, /Oldest post reached: 2026-10-02/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('backup scan paging stops cleanly if the scraper rejects the date option', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  globalThis.fetch = async (url, init) => {
    const actor = String(url).match(/acts\/([^/]+)\//)[1];
    if (actor.includes('reels')) return new Response(JSON.stringify([]), { status: 200 });
    if (JSON.parse(init.body).onlyPostsOlderThan) return new Response('{"error":{"type":"invalid-input"}}', { status: 400 });
    return new Response(JSON.stringify([
      { url: 'https://www.facebook.com/reel/1212121212121', time: '2026-10-30T10:00:00Z', viewsCount: 50 },
    ]), { status: 200 });
  };
  try {
    const posts = await scanFacebookPage('61595456373129', 100);
    assert.equal(posts.length, 1, 'keeps what the first request found');
    assert.match(posts.warning, /Paging deeper stopped/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('page scan in date mode keeps paging until it reaches an old reel', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  const t0 = Date.parse('2026-12-01T12:00:00Z');
  const all = Array.from({ length: 120 }, (_, i) => ({
    url: `https://www.facebook.com/reel/${8000000000000 + i}`,
    time: new Date(t0 - i * 18 * 3600_000).toISOString(), // one reel every 18h → 120 reels ≈ 90 days
    viewsCount: 500 + i,
  }));
  const target = all[100]; // ~75 days back — far beyond a 20-post window
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  process.env.APIFY_RETRY_WAIT_MS = '1';
  globalThis.fetch = async (url, init) => {
    const actor = String(url).match(/acts\/([^/]+)\//)[1];
    if (actor.includes('reels')) return new Response(JSON.stringify([{ error: 'no_items', errorDescription: 'Empty or private data for provided input' }]), { status: 200 });
    const input = JSON.parse(init.body);
    let pool = all;
    if (input.onlyPostsOlderThan) pool = all.filter((p) => Date.parse(p.time) < Date.parse(input.onlyPostsOlderThan));
    return new Response(JSON.stringify(pool.slice(0, 35)), { status: 200 });
  };
  try {
    const shallow = await scanFacebookPage('61588659748451', 20);
    assert.equal(shallow.length, 20, 'normal mode stops at n');
    const deep = await scanFacebookPage('61588659748451', 20, { untilDate: Date.parse(target.time) - 86_400_000 });
    assert.ok(deep.some((p) => p.url === target.url), 'date mode reaches the old reel');
    assert.ok(deep.length >= 101, `kept everything back to the date (${deep.length})`);
    assert.ok(deep.oldestReached <= Date.parse(target.time));
  } finally {
    globalThis.fetch = realFetch;
  }
});

// A mock posts scraper: newest-first timeline behind a per-request wall, with
// the reels scraper unable to read the account. Counts the requests it serves.
//   datesOnly: the scraper ignores the time of day in onlyPostsOlderThan
//   pinned:    an (old) post that sits on top of every answer, whatever the filter
function fbTimelineMock(all, { wall = 35, reels = 'empty', datesOnly = false, pinned = null } = {}) {
  const calls = { posts: 0, cursors: [], items: 0 };
  const fetchMock = async (url, init) => {
    const actor = String(url).match(/acts\/([^/]+)\//)[1];
    if (actor.includes('reels')) {
      if (reels === 'error') return new Response('{"error":{"type":"internal","message":"boom"}}', { status: 500 });
      return new Response(JSON.stringify([{ error: 'no_items', errorDescription: 'Empty or private data for provided input' }]), { status: 200 });
    }
    calls.posts++;
    const input = JSON.parse(init.body);
    let pool = all;
    if (input.onlyPostsOlderThan) {
      calls.cursors.push(input.onlyPostsOlderThan);
      const cut = Date.parse(datesOnly ? String(input.onlyPostsOlderThan).slice(0, 10) : input.onlyPostsOlderThan);
      pool = all.filter((p) => Date.parse(p.time) < cut);
    }
    const page = [...(pinned ? [pinned] : []), ...pool].slice(0, wall);
    calls.items += page.length;
    return new Response(JSON.stringify(page), { status: 200 });
  };
  return { calls, fetchMock };
}
const fbReelsEvery = (count, minutes, t0, base) => Array.from({ length: count }, (_, i) => ({
  url: `https://www.facebook.com/reel/${base + i}`,
  time: new Date(Date.parse(t0) - i * minutes * 60_000).toISOString(),
  viewsCount: 10 + i,
}));

test('deep backup scan: exact-time paging reads a very busy account fully, with almost no repeats', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  // 200 reels in ~2 days (one every 15 minutes): far more per day than one
  // request shows, which a date-only cursor cannot get through.
  const all = fbReelsEvery(200, 15, '2026-11-20T23:00:00Z', 7000000000000);
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  const { calls, fetchMock } = fbTimelineMock(all);
  globalThis.fetch = fetchMock;
  try {
    const posts = await scanFacebookPage('61595456373129', 300);
    assert.equal(posts.length, 200, 'every reel is collected');
    assert.equal(new Set(posts.map((p) => p.url)).size, 200);
    assert.ok(calls.posts <= 8, `about one request per 34 new posts (${calls.posts} requests)`);
    assert.ok(calls.items <= 215, `paid for almost nothing twice (${calls.items} items for 200 reels)`);
    assert.doesNotMatch(posts.warning, /Very busy day/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('deep backup scan: a scraper that only looks at DATES still loses nothing on a normal account', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  const all = fbReelsEvery(80, 9 * 60, '2026-10-31T20:00:00Z', 9100000000000); // ~2.7 reels a day
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  const { calls, fetchMock } = fbTimelineMock(all, { datesOnly: true });
  globalThis.fetch = fetchMock;
  try {
    const posts = await scanFacebookPage('61595456373129', 100);
    assert.equal(posts.length, 80, 'the exact-time answer was recognised as unusable and dates took over');
    assert.equal(new Set(posts.map((p) => p.url)).size, 80);
    assert.match(posts.warning, /from one unusable answer/);
    assert.ok(calls.cursors.some((c) => /^\d{4}-\d\d-\d\d$/.test(c)), 'fell back to the date cursor');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('deep backup scan: dates-only scraper + a day too busy to page through → steps over it and says so', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  const all = fbReelsEvery(200, 15, '2026-11-20T23:00:00Z', 7100000000000);
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  const { fetchMock } = fbTimelineMock(all, { datesOnly: true });
  globalThis.fetch = fetchMock;
  try {
    const posts = await scanFacebookPage('61595456373129', 300);
    assert.ok(posts.length >= 70 && posts.length < 200, `reads what Facebook shows of each day (${posts.length})`);
    assert.match(posts.warning, /Very busy day/);
    assert.match(posts.warning, /2026-11-20/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a pinned post (old, always on top) does not make the scan skip the posts under it', async () => {
  const { scanFacebookPage, feedFrontier } = await import('../lib/fetchers/facebook.mjs');
  const all = fbReelsEvery(120, 6 * 60, '2026-11-30T18:00:00Z', 9200000000000); // 30 days of reels
  const pinned = { url: 'https://www.facebook.com/reel/9299999999999', time: '2025-03-01T10:00:00Z', viewsCount: 999 };
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  try {
    for (const datesOnly of [false, true]) {
      globalThis.fetch = fbTimelineMock(all, { pinned, datesOnly }).fetchMock;
      const posts = await scanFacebookPage('61595456373129', 200);
      assert.equal(posts.length, 121, `all 120 reels + the pinned one (datesOnly=${datesOnly})`);
    }
  } finally {
    globalThis.fetch = realFetch;
  }
  const h = 3600_000, d = 24 * h, now = Date.parse('2026-11-30T00:00:00Z');
  assert.equal(feedFrontier([now - 300 * d, now, now - h, now - 2 * h, now - 3 * h]), now - 3 * h, 'pinned first → ignored');
  assert.equal(feedFrontier([now, now - 2 * d, now - 9 * d]), now - 9 * d, 'a sparse but ordered feed keeps its real oldest');
  assert.equal(feedFrontier([now - 5 * d]), now - 5 * d);
  assert.equal(feedFrontier([]), null);
});

test('backup scan of a small account ends after one extra request, without inventing a busy day', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  const t0 = Date.parse('2026-11-20T12:00:00Z');
  const all = Array.from({ length: 10 }, (_, i) => ({
    url: `https://www.facebook.com/reel/${6000000000000 + i}`,
    time: new Date(t0 - i * 26 * 3600_000).toISOString(),
    viewsCount: 5 + i,
  }));
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  const { calls, fetchMock } = fbTimelineMock(all);
  globalThis.fetch = fetchMock;
  try {
    const posts = await scanFacebookPage('61595456373129', 350); // asking deep on a tiny account
    assert.equal(posts.length, 10);
    assert.ok(calls.posts <= 3, `stops quickly at the end of the timeline (${calls.posts} requests)`);
    assert.doesNotMatch(posts.warning, /Very busy day/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

// ---------------------------------------------------------------------------
// Fixtures shaped like the REAL actor answers (live runs, Dec 2026), with the
// ids and names replaced. Each comment says which actor + input produced it.
// ---------------------------------------------------------------------------
const OWNER = '61500000000001';
// POSTS scraper, startUrls = a share link. Note: no inputUrl; the link we sent
// is echoed in facebookUrl; the real reel is in reporting_url / video.id; the
// caption is message.text (an OBJECT); pageName is the numeric id; no plays.
const realShareRead = (shareUrl, reelId) => ({
  facebookUrl: shareUrl,
  tracking: { top_level_post_id: reelId, content_owner_id_new: OWNER, page_id: '1170000000000001' },
  short_form_video_context: { video: { id: reelId }, shareable_url: `https://www.facebook.com/reel/${reelId}` },
  post_id: '122160000000000001',
  creation_time: 1795893408, // 2026-11-28T19:16:48Z, unix seconds
  video: { id: reelId, owner: { __typename: 'User', id: OWNER } },
  reporting_url: `https://www.facebook.com/reel/${reelId}/`,
  feedback: { associated_group: null, id: 'ZmVlZGJhY2s6' },
  message: { text: 'Last guy alive and Camy throws the knife #Camy #Warzone', ranges: [] },
  facebookId: reelId,
  pageName: OWNER,
});
// REELS scraper, startUrls = a reel URL: exact play_count + caption + date.
const realReelRead = (reelId, plays, { text = 'clip caption #Camy #Warzone', time = '2026-11-28T19:16:48.000Z' } = {}) => ({
  facebookUrl: `https://www.facebook.com/reel/${reelId}`,
  inputUrl: `https://www.facebook.com/reel/${reelId}`,
  topLevelUrl: `https://facebook.com/${OWNER}/posts/122160000000000001/`,
  topLevelReelUrl: `https://facebook.com/reel/${reelId}/`,
  text,
  time,
  playCountRounded: Math.floor(plays / 100) * 100,
  video: { id: reelId, first_frame_thumbnail: 'https://scontent.xx.fbcdn.net/v/t51/thumb.jpg', owner: { id: OWNER } },
  shareable_url: `https://www.facebook.com/reel/${reelId}`,
  video_owner: { __typename: 'User', id: OWNER, name: 'Demo Clipz', url: `https://www.facebook.com/people/Demo-Clipz/${OWNER}/` },
  video_owner_type: 'FACEBOOK_USER',
  play_count: plays,
  play_count_reduced: `${(plays / 1000).toFixed(1)}K`,
});
// REELS scraper, startUrls = the profile's Reels tab: rounded plays, EMPTY text.
const realTabItem = (reelId, rounded, time) => ({
  facebookUrl: `https://www.facebook.com/profile.php?id=${OWNER}&sk=reels_tab`,
  inputUrl: `https://www.facebook.com/profile.php?id=${OWNER}&sk=reels_tab`,
  topLevelReelUrl: `https://facebook.com/reel/${reelId}/`,
  text: '',
  time,
  playCountRounded: rounded,
  video: { id: reelId, first_frame_thumbnail: 'https://scontent.xx.fbcdn.net/v/t51/thumb.jpg' },
  shareable_url: `https://www.facebook.com/reel/${reelId}`,
  video_owner: { id: OWNER, name: 'Demo Clipz', url: `https://www.facebook.com/people/Demo-Clipz/${OWNER}/` },
  play_count_reduced: String(rounded),
});
// POSTS scraper, startUrls = the profile: timeline items (facebookId = the PAGE id!).
const realTimelineItem = (reelId, views, time, text) => ({
  facebookUrl: `https://www.facebook.com/profile.php?id=${OWNER}`,
  inputUrl: `https://www.facebook.com/profile.php?id=${OWNER}`,
  pageName: 'Demo-Clipz',
  user: { id: OWNER, name: 'Demo Clipz' },
  facebookId: OWNER,
  postId: '122166000000000001',
  url: `https://www.facebook.com/reel/${reelId}/`,
  topLevelUrl: `https://www.facebook.com/${OWNER}/posts/122166000000000001`,
  time,
  timestamp: Math.floor(Date.parse(time) / 1000),
  text,
  likes: 176, comments: 140, shares: 4,
  isVideo: true,
  viewsCount: views,
  videoPostViewCount: Math.floor(views * 0.41),
  liveViewerCount: 0,
  media: [{ thumbnail: 'https://scontent.xx.fbcdn.net/v/t51/tl-thumb.jpg', __typename: 'Video', id: reelId }],
});
const realTimelinePhoto = (time) => ({
  facebookUrl: `https://www.facebook.com/profile.php?id=${OWNER}`,
  inputUrl: `https://www.facebook.com/profile.php?id=${OWNER}`,
  pageName: 'Demo-Clipz', user: { id: OWNER, name: 'Demo Clipz' }, facebookId: OWNER,
  url: `https://www.facebook.com/permalink.php?story_fbid=122096000000000001&id=${OWNER}`,
  time, text: '', likes: 1,
});
const NO_ITEMS = (url) => ({ url, error: 'no_items', errorDescription: 'Empty or private data for provided input' });

/** A fake Apify that answers like the real actors do, for one profile. */
function realFacebookMock({ reels = {}, tab = [], timeline = [], shares = {} } = {}) {
  const calls = [];
  const fetchMock = async (url, init) => {
    const actor = String(url).match(/acts\/([^/]+)\//)[1];
    const input = JSON.parse(init.body);
    const urls = (input.startUrls || []).map((u) => u.url);
    calls.push({ actor: actor.includes('reels') ? 'reels' : 'posts', urls, input });
    let items;
    if (actor.includes('reels')) {
      if (urls.some((u) => /profile\.php|\/reels\/?$/.test(u))) items = tab.length ? tab : [NO_ITEMS(urls[0])];
      else {
        items = urls.map((u) => {
          const id = (u.match(/\/reel\/(\d+)/) || [])[1];
          return id && reels[id] != null ? realReelRead(id, reels[id]) : NO_ITEMS(u); // incl. share links: the reels scraper can't open them
        });
      }
    } else if (urls.some((u) => /profile\.php/.test(u))) {
      let pool = timeline;
      if (input.onlyPostsOlderThan) pool = timeline.filter((p) => Date.parse(p.time) < Date.parse(input.onlyPostsOlderThan));
      items = pool.length ? pool : [NO_ITEMS(urls[0])];
    } else {
      items = urls.map((u) => (shares[u] ? realShareRead(u, shares[u]) : NO_ITEMS(u)));
    }
    return new Response(JSON.stringify(items), { status: 200 });
  };
  return { calls, fetchMock };
}

test('REAL shapes: a share-link clip is resolved and gets its exact plays from a direct reel read', async () => {
  const { fetchFacebookStats } = await import('../lib/fetchers/facebook.mjs');
  const share = 'https://www.facebook.com/share/r/1ABQdemo45v';
  const reelId = '1590000000000245';
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  const { calls, fetchMock } = realFacebookMock({ shares: { [share]: reelId }, reels: { [reelId]: 2180 } });
  globalThis.fetch = fetchMock;
  try {
    const stats = await fetchFacebookStats([{ url: share, handle: OWNER, handles: [OWNER] }]);
    const s = stats.get(parseClip(share).key);
    assert.ok(s, 'the answer is filed under the share link the clip is stored as');
    assert.equal(s.views, 2180, 'exact play count (not 0, not the rounded 2,100)');
    assert.equal(s.resolvedUrl, `https://www.facebook.com/reel/${reelId}`, 'the clip can be moved onto its real reel address');
    assert.equal(typeof s.caption, 'string');
    assert.match(s.caption, /#Camy/);
    assert.ok(s.hashtags.includes('camy'));
    assert.equal(s.postedAt, '2026-11-28T19:16:48.000Z');
    assert.deepEqual(calls.map((c) => c.actor), ['posts', 'reels'], 'two cheap runs — no page scan needed');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('REAL shapes: reel-link clips are read in ONE direct run; a deleted reel simply has no answer', async () => {
  const { fetchFacebookStats } = await import('../lib/fetchers/facebook.mjs');
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  const { calls, fetchMock } = realFacebookMock({ reels: { 1346000000000439: 19506, 1034000000000773: 69 } });
  globalThis.fetch = fetchMock;
  try {
    const urls = ['https://www.facebook.com/reel/1346000000000439', 'https://www.facebook.com/reel/1034000000000773/', 'https://www.facebook.com/reel/1999000000000001'];
    const stats = await fetchFacebookStats(urls.map((url) => ({ url, handle: null })));
    assert.equal(stats.get('facebook:1346000000000439').views, 19506);
    assert.equal(stats.get('facebook:1034000000000773').views, 69);
    assert.equal(stats.has('facebook:1999000000000001'), false, 'gone/private reel: no stats, so the checker counts a miss');
    assert.equal(calls[0].actor, 'reels');
    assert.equal(calls[0].urls.length, 3, 'all reels in one run');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('REAL shapes: an account scan merges the Reels tab with the timeline, then reads each reel exactly', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  // What Facebook showed for a real profile: 4 reels on the Reels tab, 4 reels
  // (+1 photo) on the timeline, only 2 of them the same.
  const tab = [
    realTabItem('1106000000000206', 661, '2026-11-16T03:30:44.000Z'),
    realTabItem('1095000000000189', 731, '2026-10-19T23:15:19.000Z'),
    realTabItem('1018000000000650', 141000, '2026-09-22T04:36:22.000Z'),
    realTabItem('1949000000000967', 12000, '2026-08-20T06:12:27.000Z'),
  ];
  const timeline = [
    realTimelineItem('1346000000000439', 19506, '2026-12-14T03:11:38.000Z', 'Camy might have to switch games #camy'),
    realTimelineItem('1106000000000206', 661, '2026-11-16T03:30:49.000Z', 'limited edition #camy'),
    realTimelineItem('1095000000000189', 731, '2026-10-19T23:15:24.000Z', ''),
    realTimelineItem('1034000000000773', 69, '2026-07-14T23:49:26.000Z', 'Swagg jumps back'),
    realTimelinePhoto('2026-05-26T20:26:50.000Z'),
  ];
  const reels = { 1346000000000439: 19506, 1106000000000206: 661, 1095000000000189: 731, 1018000000000650: 141358, 1949000000000967: 12044, 1034000000000773: 69 };
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  const { calls, fetchMock } = realFacebookMock({ tab, timeline, reels });
  globalThis.fetch = fetchMock;
  try {
    const posts = await scanFacebookPage(OWNER, 350);
    assert.equal(posts.length, 6, 'the union: 4 + 4 − 2 shared');
    assert.equal(posts.via, 'both');
    assert.deepEqual(posts.map((p) => p.url.match(/\d{10,}/)[0]).slice(0, 2), ['1346000000000439', '1106000000000206'], 'newest first');
    const byId = Object.fromEntries(posts.map((p) => [p.url.match(/\d{10,}/)[0], p]));
    assert.equal(byId['1018000000000650'].views, 141358, 'the rounded "141K" from the Reels tab is replaced by the exact count');
    assert.ok(byId['1018000000000650'].hashtags.includes('camy'), 'a Reels-tab reel gets its caption (and tags) from the direct read');
    assert.equal(byId['1346000000000439'].likes, 176, 'likes survive from the timeline copy');
    assert.ok(posts.every((p) => !/permalink\.php/.test(p.url)), 'the photo post is not a clip');
    assert.match(posts.warning, /Facebook showed the scan 6 reels on this account \(4 on its Reels tab, 4 on its timeline\)/);
    assert.match(posts.warning, /add those by their link/);
    assert.equal(posts.info, true, 'information, not an error');
    const direct = calls.filter((c) => c.actor === 'reels' && c.urls.every((u) => /\/reel\//.test(u)));
    assert.equal(direct.length, 1, 'one direct run for all six reels');
    assert.equal(direct[0].urls.length, 6);
    assert.equal(posts.billed, 4 + 5 + 1 + 6, 'tab + timeline (incl. the end-of-feed check) + direct reads');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('REAL shapes: the same Facebook account is recognised under any of its names', async () => {
  const { normalizeFacebook, evaluateFlags } = await import('./normalize.mjs');
  const share = normalizeFacebook(realShareRead('https://www.facebook.com/share/r/1ABQdemo45v', '1590000000000245'));
  const reel = normalizeFacebook(realReelRead('1590000000000245', 2180));
  const tl = normalizeFacebook(realTimelineItem('1346000000000439', 19506, '2026-12-14T03:11:38.000Z', 'x #camy'));
  assert.equal(share.caption, 'Last guy alive and Camy throws the knife #Camy #Warzone', 'message.text, never the object itself');
  assert.deepEqual(share.hashtags, ['camy', 'warzone']);
  assert.equal(share.views, 0, 'a single post read carries no plays');
  assert.equal(reel.views, 2180, 'play_count, not the rounded figure');
  assert.equal(reel.thumbnailUrl, 'https://scontent.xx.fbcdn.net/v/t51/thumb.jpg');
  assert.equal(tl.views, 19506, 'viewsCount, not the smaller videoPostViewCount');
  assert.equal(normalizeFacebook(realTabItem('1', 661, '2026-11-16T03:30:44.000Z')).caption, null, 'an empty caption is "unknown", not ""');
  const cycle = { hashtagMode: 'off' };
  // A single post read only knows the numeric id; once merged with the reel
  // read (as every check does) the clip answers to all of the account's names.
  const checked = mergeStats(share, reel);
  for (const linked of [[OWNER], ['Demo-Clipz'], ['democlipz']]) {
    for (const stats of [checked, reel, tl]) {
      assert.ok(!evaluateFlags({ stats, cycle, clipperAccounts: linked }).includes('unknown_account'), `linked as ${linked[0]}`);
    }
  }
  assert.ok(!evaluateFlags({ stats: share, cycle, clipperAccounts: [OWNER] }).includes('unknown_account'));
  assert.ok(evaluateFlags({ stats: reel, cycle, clipperAccounts: ['someoneelse'] }).includes('unknown_account'), 'a different account is still caught');
});

// LISTING actor (thedoor/facebook-page-scraper, onlyReels) — one item, shaped
// like its real answer. Reels from the Videos tab carry an exact playCount;
// the few from the Reels tab carry a rounded one plus playCountText ("141K").
const realListItem = (reelId, plays, createdAt, { caption = 'Clip of the day #Camy #Warzone', text = null, source = 'videos_tab' } = {}) => ({
  reelId, postId: '122162000000000001',
  url: `https://www.facebook.com/reel/${reelId}`,
  caption,
  hashtags: [...caption.matchAll(/#\w+/g)].map((m) => m[0]), // WITH the '#'
  mentions: [],
  createdAt,
  durationSec: 34.4, width: 1080, height: 1920,
  playCount: plays,
  playCountText: text,
  reactions: 14, comments: 4, shares: 0, sharesText: '0',
  ownerId: OWNER, ownerName: 'Demo Clipz', ownerUrl: `https://www.facebook.com/people/Demo-Clipz/${OWNER}/`,
  pageId: '1170000000000001',
  thumbnail: 'https://scontent.xx.fbcdn.net/v/t51/list-thumb.jpg',
  privacy: 'Public',
  source,
  inputUrl: `https://www.facebook.com/profile.php?id=${OWNER}`,
  pageUrl: `https://www.facebook.com/profile.php?id=${OWNER}`,
});

/** Fake Apify with the listing actor in front of the official pair. */
function listingMock({ listing = null, listingStatus = 200, official = {} } = {}) {
  const inner = realFacebookMock(official);
  const calls = [];
  const fetchMock = async (url, init) => {
    const actor = String(url).match(/acts\/([^/]+)\//)[1];
    if (actor.includes('thedoor')) {
      const input = JSON.parse(init.body);
      calls.push({ actor: 'list', input });
      if (listingStatus !== 200) return new Response('{"error":{"type":"actor-not-found","message":"Actor was not found"}}', { status: listingStatus });
      return new Response(JSON.stringify((listing || []).slice(0, input.maxReelsPerRun)), { status: 200 });
    }
    const res = await inner.fetchMock(url, init);
    calls.push(inner.calls[inner.calls.length - 1]);
    return res;
  };
  return { calls, fetchMock };
}

test('account scan: the listing actor returns EVERY reel in one run; only rounded counts are re-read', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  // 120 reels, one every 12 hours, plus two old ones from the Reels tab with rounded counts.
  const t0 = Date.parse('2026-12-25T03:42:00Z');
  const listing = [
    realListItem('1018000000000650', 141000, '2026-09-22T04:36:22.000Z', { text: '141K', source: 'reels_tab' }),
    realListItem('1949000000000967', 12000, '2026-08-20T06:12:27.000Z', { text: '12K', source: 'reels_tab' }),
    ...Array.from({ length: 120 }, (_, i) => realListItem(String(1500000000000000 + i), 400 + i * 37, new Date(t0 - i * 12 * 3600_000).toISOString())),
  ];
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  process.env.APIFY_FACEBOOK_LIST_ACTOR = 'thedoor~facebook-page-scraper';
  const { calls, fetchMock } = listingMock({ listing, official: { reels: { 1018000000000650: 141358, 1949000000000967: 12044 } } });
  globalThis.fetch = fetchMock;
  try {
    const posts = await scanFacebookPage(OWNER, 350);
    assert.equal(posts.length, 122, 'all of them — not the handful a logged-out visitor is shown');
    assert.equal(posts.via, 'list');
    assert.equal(posts[0].postedAt, '2026-12-25T03:42:00.000Z', 'newest first');
    const p = posts[0];
    assert.equal(p.views, 400);
    assert.deepEqual(p.hashtags, ['camy', 'warzone'], "the '#' is stripped");
    assert.equal(p.likes, 14, 'reactions count as likes');
    assert.equal(p.comments, 4);
    assert.equal(p.thumbnailUrl, 'https://scontent.xx.fbcdn.net/v/t51/list-thumb.jpg');
    assert.ok(p.accountAliases.includes(OWNER) && p.accountAliases.includes('demo-clipz'));
    const byId = Object.fromEntries(posts.map((x) => [x.url.match(/\d{10,}/)[0], x]));
    assert.equal(byId['1018000000000650'].views, 141358, '"141K" was re-read for the exact count');
    assert.equal(byId['1949000000000967'].views, 12044);
    assert.deepEqual(calls.map((c) => c.actor), ['list', 'reels'], 'one listing run + one small exact read; no timeline paging');
    assert.equal(calls[1].urls.length, 2, 'only the two rounded reels were re-read');
    assert.equal(calls[0].input.onlyReels, true);
    assert.equal(calls[0].input.maxReelsPerRun, 360, 'the request, plus a small margin');
    assert.equal(posts.billed, 122 + 2);
    assert.match(posts.warning, /this account has 122 public reels/, 'asked for 350, the account has 122: say that this is all of them');
    assert.equal(posts.info, true);

    // asking for fewer than exist -> the NEWEST ones
    const few = await scanFacebookPage(OWNER, 20);
    assert.equal(few.length, 20);
    assert.equal(few.warning, undefined, 'the request was filled — nothing to explain');
    assert.ok(few.every((x) => x.postedAt >= '2026-12-15'), 'the newest 20');
  } finally {
    globalThis.fetch = realFetch;
    process.env.APIFY_FACEBOOK_LIST_ACTOR = '';
  }
});

test('account scan: if the listing actor is gone or finds nothing, the official actors take over and say so', async () => {
  const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
  const official = {
    tab: [realTabItem('1106000000000206', 661, '2026-11-16T03:30:44.000Z')],
    timeline: [realTimelineItem('1346000000000439', 19506, '2026-12-14T03:11:38.000Z', 'x #camy')],
    reels: { 1106000000000206: 661, 1346000000000439: 19506 },
  };
  const realFetch = globalThis.fetch;
  process.env.APIFY_TOKEN = 'test-token';
  process.env.APIFY_FACEBOOK_LIST_ACTOR = 'thedoor~facebook-page-scraper';
  try {
    // the actor errors (removed from the store, not allowed, …)
    globalThis.fetch = listingMock({ listingStatus: 404, official }).fetchMock;
    const a = await scanFacebookPage(OWNER, 50);
    assert.equal(a.length, 2, 'the two reels Facebook shows publicly');
    assert.equal(a.via, 'both');
    assert.match(a.warning, /The full listing was not available this time/);
    // the actor runs but returns nothing for this account
    globalThis.fetch = listingMock({ listing: [], official }).fetchMock;
    const b = await scanFacebookPage(OWNER, 50);
    assert.equal(b.length, 2);
    assert.doesNotMatch(b.warning, /full listing was not available/);
  } finally {
    globalThis.fetch = realFetch;
    process.env.APIFY_FACEBOOK_LIST_ACTOR = '';
  }
});

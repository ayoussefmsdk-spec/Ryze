// Hashtag scraping + hashtag rules in account scans, on ALL four platforms.
// Each platform's REAL scan function runs against a fake API answer shaped
// like the real one; the posts then go through the same selection the scan
// uses, under every hashtag rule the scan panel offers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installApifyAdapter } from './_apify-adapter.mjs';
import { parseClip } from './platform.mjs';
import { selectScanCandidates, resolveScanHashtags } from './scan.mjs';
import { parseHashtags, mergeHashtags, normalizeTikTok, normalizeInstagram, normalizeFacebook, normalizeYouTube } from './normalize.mjs';

installApifyAdapter();
// These tests cover the official actors (the fallback path); the listing
// actor has its own tests, which switch it back on.
process.env.APIFY_FACEBOOK_LIST_ACTOR = '';
process.env.APIFY_TOKEN = 'test-token';
process.env.YOUTUBE_API_KEY = 'test-key';

// The six kinds of post every platform gets (name -> caption):
//   tagged      the campaign tag, written with a capital letter
//   textOnly    the tag is in the caption, but the scraper's own tag list missed it
//   otherTag    a different tag only
//   noTag       no tags at all
//   lookalike   a LONGER tag that merely starts with the campaign tag
//   twoTags     the campaign tag plus a second one
const CAPTIONS = {
  tagged: 'insane play #Camy',
  textOnly: 'brand new tag #camy',
  otherTag: 'just vibes #fyp',
  noTag: 'no tags here',
  lookalike: 'not ours #camyclips',
  twoTags: 'double #camy #COD',
};
const KINDS = Object.keys(CAPTIONS);
const day = (i) => new Date(Date.parse('2026-12-20T12:00:00Z') - i * 3600_000).toISOString();

// ---- one fake API per platform; each returns the six posts ----
const scans = {
  async tiktok() {
    const { scanTikTokProfile } = await import('../lib/fetchers/apify.mjs');
    const items = KINDS.map((k, i) => ({
      webVideoUrl: `https://www.tiktok.com/@clipper/video/${7300000000000000000n + BigInt(i)}`,
      text: CAPTIONS[k], playCount: 100 + i, createTimeISO: day(i), authorMeta: { name: 'clipper' },
      // TikTok lists a tag only when it has a tag page; here the list is
      // complete for "tagged"/"twoTags", EMPTY for "textOnly", and holds a
      // blank entry for "lookalike" (seen in real answers).
      hashtags: k === 'textOnly' ? [] : k === 'lookalike' ? [{ name: '' }, { name: 'camyclips' }]
        : parseHashtags(CAPTIONS[k]).map((name) => ({ name })),
    }));
    return withFetch(async () => new Response(JSON.stringify(items), { status: 200 }), () => scanTikTokProfile('clipper', 50));
  },
  async instagram() {
    const { scanInstagramProfile } = await import('../lib/fetchers/apify.mjs');
    const code = (i) => `IGhash${i}AbC`;
    const full = KINDS.map((k, i) => ({
      url: `https://www.instagram.com/reel/${code(i)}/`, shortCode: code(i), type: 'Video',
      caption: CAPTIONS[k], videoPlayCount: 500 + i, likesCount: 5, timestamp: day(i), ownerUsername: 'clipper',
      // The reels feed: "textOnly" arrives with an EMPTY tag list next to its caption.
      hashtags: k === 'textOnly' ? [] : parseHashtags(CAPTIONS[k]),
    }));
    // The grid feed shows the same reels, but with no caption and no tags for
    // "tagged" — the two copies must be merged, not first-one-wins.
    const grid = full.map((it, i) => (KINDS[i] === 'tagged' ? { ...it, caption: null, hashtags: [], videoPlayCount: 0 } : it));
    return withFetch(async (url) => {
      const actor = String(url).match(/acts\/([^/]+)\//)[1];
      return new Response(JSON.stringify(actor.includes('reel') ? full : grid), { status: 200 });
    }, () => scanInstagramProfile('clipper', 50));
  },
  async facebook() {
    const { scanFacebookPage } = await import('../lib/fetchers/facebook.mjs');
    // Facebook actors name the caption differently — use a different field per post.
    const FIELD = { tagged: 'text', textOnly: 'message', otherTag: 'text', noTag: 'text', lookalike: 'description', twoTags: 'title' };
    const items = KINDS.map((k, i) => ({
      url: `https://www.facebook.com/reel/${8800000000000 + i}`, [FIELD[k]]: CAPTIONS[k],
      viewsCount: 300 + i, time: day(i),
    }));
    return withFetch(async () => new Response(JSON.stringify(items), { status: 200 }), () => scanFacebookPage('clipperpage', 50));
  },
  async youtube() {
    const { fetchChannelRecent } = await import('../lib/fetchers/youtube.mjs');
    const id = (i) => `ytHash${i}AbCd`.slice(0, 11);
    const vids = KINDS.map((k, i) => ({
      id: id(i),
      // YouTube has no tag field: tags live in the title or the description.
      snippet: k === 'textOnly'
        ? { title: 'a short', description: `line one\n${CAPTIONS[k]}`, publishedAt: day(i), channelId: 'UCx', channelTitle: 'Clipper' }
        : { title: CAPTIONS[k], description: '', publishedAt: day(i), channelId: 'UCx', channelTitle: 'Clipper' },
      statistics: { viewCount: String(900 + i) },
    }));
    return withFetch(async (url) => {
      const u = String(url);
      if (u.includes('/channels?part=contentDetails')) return Response.json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'UU1' } } }] });
      if (u.includes('/playlistItems')) return Response.json({ items: vids.map((v) => ({ contentDetails: { videoId: v.id } })) });
      if (u.includes('/videos?')) return Response.json({ items: vids });
      return Response.json({ items: [] }); // channel-handle lookup
    }, () => fetchChannelRecent('clipper', 50));
  },
};

async function withFetch(mock, run) {
  const real = globalThis.fetch;
  globalThis.fetch = mock;
  try { return await run(); } finally { globalThis.fetch = real; }
}

// Same mapping lib/scan.mjs applies to a scraped post.
const toCandidates = (posts, platform) => posts.map((p) => ({
  key: parseClip(p.url).key, platform, url: p.url, postedAt: p.postedAt || null, hashtags: p.hashtags || [], stat: p,
}));
const kindOf = (c) => KINDS.find((k) => (c.stat.caption || '').includes(CAPTIONS[k]) || c.stat.caption === CAPTIONS[k]) || 'textOnly';
function pick(posts, platform, rule) {
  const { accept, reject } = selectScanCandidates({
    candidates: toCandidates(posts, platform),
    requiredHashtags: resolveScanHashtags(rule),
    startsOn: '2026-12-01', endsOn: '2026-12-31', enforceWindow: true,
  });
  return {
    taken: accept.map(kindOf).sort(),
    skipped: reject.map((r) => `${kindOf(r)}:${r.reason}`).sort(),
  };
}

const CYCLE = { hashtagMode: 'flag', requiredHashtags: ['camy'] };
const WITH_TAG = ['tagged', 'textOnly', 'twoTags'];
const WITHOUT = ['lookalike:missing_hashtag', 'noTag:missing_hashtag', 'otherTag:missing_hashtag'];

for (const platform of ['youtube', 'tiktok', 'instagram', 'facebook']) {
  test(`${platform} scan: hashtags are read correctly and every hashtag rule picks the right posts`, async () => {
    const posts = await scans[platform]();
    assert.equal(posts.length, KINDS.length, 'all six posts came back, none doubled');
    const tagsOf = Object.fromEntries(toCandidates(posts, platform).map((c) => [kindOf(c), c.hashtags]));
    assert.deepEqual(tagsOf.tagged, ['camy'], 'capital letters do not matter');
    assert.deepEqual(tagsOf.textOnly, ['camy'], 'a tag the scraper left out of its list is still found in the caption');
    assert.deepEqual(tagsOf.twoTags, ['camy', 'cod']);
    assert.deepEqual(tagsOf.noTag, []);
    assert.deepEqual(tagsOf.lookalike, ['camyclips'], 'no blank entries, no partial matches');

    // 1) "Use the cycle's hashtag rule" (#camy)
    assert.deepEqual(pick(posts, platform, CYCLE), { taken: WITH_TAG, skipped: WITHOUT });
    // 2) "No hashtag needed — take everything"
    assert.deepEqual(pick(posts, platform, { ...CYCLE, scanHashtags: [] }), { taken: [...KINDS].sort(), skipped: [] });
    // 3) "Custom hashtag for this scan" — typed with a # and capitals
    assert.deepEqual(pick(posts, platform, { ...CYCLE, scanHashtags: ['#COD'] }).taken, ['twoTags']);
    assert.deepEqual(pick(posts, platform, { ...CYCLE, scanHashtags: ['fyp'] }).taken, ['otherTag']);
    //    several custom tags = ALL of them are needed
    assert.deepEqual(pick(posts, platform, { ...CYCLE, scanHashtags: ['camy', 'cod'] }).taken, ['twoTags']);
    assert.deepEqual(pick(posts, platform, { ...CYCLE, scanHashtags: ['camy', 'fyp'] }).taken, []);
    // 4) the cycle's own hashtag rule switched off -> nothing is required
    assert.deepEqual(pick(posts, platform, { hashtagMode: 'off', requiredHashtags: ['camy'] }).taken, [...KINDS].sort());
    // 5) a cycle needing TWO tags
    assert.deepEqual(pick(posts, platform, { hashtagMode: 'auto_reject', requiredHashtags: ['camy', 'cod'] }).taken, ['twoTags']);
  });
}

test('instagram scan: the same reel from both feeds is merged (tags, caption and plays survive)', async () => {
  const posts = await scans.instagram();
  const tagged = posts.find((p) => (p.caption || '') === CAPTIONS.tagged);
  assert.ok(tagged, 'the caption from the reels feed fills in for the caption-less grid copy');
  assert.deepEqual(tagged.hashtags, ['camy']);
  assert.equal(tagged.views, 500, 'the higher play count wins over the grid copy\'s 0');
  assert.ok(!tagged.addedFlags.includes('ig_suspect'), 'the 0-plays warning of the weaker copy is dropped');
});

test('hashtag reading: edge cases', () => {
  assert.deepEqual(parseHashtags('#Camy, #camy! (#CAMY) #cod_2 ＃wide #été #日本語 # alone #'), ['camy', 'cod_2', 'wide', 'été', '日本語']);
  assert.deepEqual(parseHashtags('email@site.com/#anchor and price #1'), ['anchor', '1']);
  assert.deepEqual(mergeHashtags([{ name: 'Camy' }, { name: '' }, null, '#FYP', { title: 'Viral' }], 'text #camy #new', undefined, 5), ['camy', 'fyp', 'viral', 'new']);
  assert.deepEqual(mergeHashtags(undefined), []);
  // The scrapers' own lists stay first, caption-only tags are appended.
  assert.deepEqual(normalizeTikTok({ text: 'x #camy #fresh', hashtags: [{ name: 'fyp' }] }).hashtags, ['fyp', 'camy', 'fresh']);
  assert.deepEqual(normalizeInstagram({ caption: 'x #camy', hashtags: [] }).hashtags, ['camy']);
  assert.deepEqual(normalizeInstagram({ caption: null, hashtags: ['Camy'] }).hashtags, ['camy']);
  assert.deepEqual(normalizeFacebook({ message: 'x #camy', title: 'y #cod' }).hashtags, ['camy', 'cod']);
  assert.equal(normalizeFacebook({ message: 'x #camy' }).caption, 'x #camy');
  assert.deepEqual(normalizeYouTube({ snippet: { title: 'no tag', description: 'desc ＃Camy' }, statistics: {} }).hashtags, ['camy']);
});

test('which hashtags a scan requires', () => {
  assert.deepEqual(resolveScanHashtags({ hashtagMode: 'flag', requiredHashtags: ['camy'] }), ['camy']);
  assert.deepEqual(resolveScanHashtags({ hashtagMode: 'auto_reject', requiredHashtags: ['Camy', '#cod', ' ', 'camy'] }), ['camy', 'cod']);
  assert.deepEqual(resolveScanHashtags({ hashtagMode: 'off', requiredHashtags: ['camy'] }), []);
  assert.deepEqual(resolveScanHashtags({ scanHashtags: [], hashtagMode: 'flag', requiredHashtags: ['camy'] }), []);
  assert.deepEqual(resolveScanHashtags({ scanHashtags: ['#Other'], hashtagMode: 'off', requiredHashtags: [] }), ['other']);
  assert.deepEqual(resolveScanHashtags({ scanHashtags: null, hashtagMode: 'flag', requiredHashtags: ['camy'] }), []);
  assert.deepEqual(resolveScanHashtags({}), []);
  // a required tag typed with '#' in the rule still matches
  const { accept } = selectScanCandidates({ candidates: [{ key: 'k', hashtags: ['camy'] }], requiredHashtags: ['#Camy'] });
  assert.equal(accept.length, 1);
});

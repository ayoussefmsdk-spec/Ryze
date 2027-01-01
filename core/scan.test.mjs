import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectScanCandidates, estimateScanCostCents } from './scan.mjs';

const base = {
  requiredHashtags: ['camy'],
  startsOn: '2026-08-01',
  endsOn: '2026-08-31',
  enforceWindow: true,
  existingKeys: new Set(['tiktok:already1']),
};

test('accepts a tagged, in-window, new post', () => {
  const { accept } = selectScanCandidates({
    ...base,
    candidates: [{ key: 'tiktok:new1', hashtags: ['camy', 'fyp'], postedAt: '2026-08-10T00:00:00Z' }],
  });
  assert.equal(accept.length, 1);
  assert.equal(accept[0].key, 'tiktok:new1');
});

test('skips already-ingested posts', () => {
  const { accept, reject } = selectScanCandidates({
    ...base,
    candidates: [{ key: 'tiktok:already1', hashtags: ['camy'], postedAt: '2026-08-10T00:00:00Z' }],
  });
  assert.equal(accept.length, 0);
  assert.equal(reject[0].reason, 'duplicate');
});

test('drops posts missing the required hashtag', () => {
  const { accept, reject } = selectScanCandidates({
    ...base,
    candidates: [{ key: 'tiktok:new2', hashtags: ['fyp'], postedAt: '2026-08-10T00:00:00Z' }],
  });
  assert.equal(accept.length, 0);
  assert.equal(reject[0].reason, 'missing_hashtag');
});

test('drops posts outside the cycle window', () => {
  const { accept, reject } = selectScanCandidates({
    ...base,
    candidates: [{ key: 'tiktok:new3', hashtags: ['camy'], postedAt: '2026-07-15T00:00:00Z' }],
  });
  assert.equal(accept.length, 0);
  assert.equal(reject[0].reason, 'outside_dates');
});

test('dedupes within the same scan batch', () => {
  const { accept } = selectScanCandidates({
    ...base,
    candidates: [
      { key: 'tiktok:dup', hashtags: ['camy'], postedAt: '2026-08-05T00:00:00Z' },
      { key: 'tiktok:dup', hashtags: ['camy'], postedAt: '2026-08-05T00:00:00Z' },
    ],
  });
  assert.equal(accept.length, 1);
});

test('no hashtag requirement accepts untagged posts', () => {
  const { accept } = selectScanCandidates({
    candidates: [{ key: 'yt:x', hashtags: [], postedAt: '2026-08-05T00:00:00Z' }],
    requiredHashtags: [], enforceWindow: false, existingKeys: new Set(),
  });
  assert.equal(accept.length, 1);
});

test('cost estimate: 30 paid posts ≈ 5 cents', () => {
  assert.equal(estimateScanCostCents({ paidPosts: 30 }), 5); // 30*160/1000 = 4.8 -> 5
});

test('posts tracked in another campaign are separated with their location', () => {
  const { accept, reject } = selectScanCandidates({
    candidates: [
      { key: 'tiktok:reused', url: 'u1', hashtags: [], postedAt: '2026-09-05T00:00:00Z' },
      { key: 'tiktok:fresh', url: 'u2', hashtags: [], postedAt: '2026-09-05T00:00:00Z' },
      { key: 'tiktok:mine', url: 'u3', hashtags: [], postedAt: '2026-09-05T00:00:00Z' },
    ],
    requiredHashtags: [], enforceWindow: false,
    existingKeys: new Set(['tiktok:mine']), // this cycle wins over "elsewhere"
    otherCycleKeys: new Map([['tiktok:reused', 'ClientB · September'], ['tiktok:mine', 'ClientB · September']]),
  });
  assert.deepEqual(accept.map((c) => c.key), ['tiktok:fresh']);
  const reused = reject.find((r) => r.key === 'tiktok:reused');
  assert.equal(reused.reason, 'in_other_campaign');
  assert.equal(reused.elsewhere, 'ClientB · September');
  assert.equal(reject.find((r) => r.key === 'tiktok:mine').reason, 'duplicate');
});

test('deleted-before posts are separated from real already-ins', () => {
  const { accept, reject } = selectScanCandidates({
    candidates: [
      { key: 'yt:live', url: 'u1', hashtags: [], postedAt: '2026-09-05T00:00:00Z' },
      { key: 'yt:tombstone', url: 'u2', hashtags: [], postedAt: '2026-09-05T00:00:00Z' },
      { key: 'yt:fresh', url: 'u3', hashtags: [], postedAt: '2026-09-05T00:00:00Z' },
      { key: 'yt:both', url: 'u4', hashtags: [], postedAt: '2026-09-05T00:00:00Z' },
    ],
    requiredHashtags: [], enforceWindow: false,
    existingKeys: new Set(['yt:live', 'yt:both']),      // actually in the cycle
    deletedKeys: new Set(['yt:tombstone']),             // removed by the manager
  });
  assert.deepEqual(accept.map((c) => c.key), ['yt:fresh']);
  assert.equal(reject.find((r) => r.key === 'yt:live').reason, 'duplicate');
  assert.equal(reject.find((r) => r.key === 'yt:both').reason, 'duplicate'); // in-cycle wins
  assert.equal(reject.find((r) => r.key === 'yt:tombstone').reason, 'deleted_before');
});

test('a repeated tombstoned key gets ONE deleted_before row, never a fake "already in"', () => {
  const { accept, reject } = selectScanCandidates({
    candidates: [
      { key: 'yt:gone', url: 'u1', hashtags: [], postedAt: '2026-09-05T00:00:00Z' },
      { key: 'yt:gone', url: 'u1', hashtags: [], postedAt: '2026-09-05T00:00:00Z' }, // same channel linked twice
    ],
    requiredHashtags: [], enforceWindow: false,
    existingKeys: new Set(),
    deletedKeys: new Set(['yt:gone']),
  });
  assert.equal(accept.length, 0);
  assert.deepEqual(reject.map((r) => r.reason), ['deleted_before']); // exactly one row, honest reason
});

test('cross-campaign warning outranks this cycle\'s tombstone', () => {
  const { reject } = selectScanCandidates({
    candidates: [{ key: 'tt:v', url: 'u', hashtags: [], postedAt: '2026-09-05T00:00:00Z' }],
    requiredHashtags: [], enforceWindow: false,
    existingKeys: new Set(),
    deletedKeys: new Set(['tt:v']),
    otherCycleKeys: new Map([['tt:v', 'ClientB · September']]),
  });
  assert.equal(reject[0].reason, 'in_other_campaign');
  assert.equal(reject[0].elsewhere, 'ClientB · September');
});

test('scan cost ceiling: Instagram reads two feeds, YouTube is free', async () => {
  const { scanBilledPostsCeiling, estimateScanCostCents, MAX_SCAN_POSTS } = await import('./scan.mjs');
  assert.equal(scanBilledPostsCeiling(['youtube'], 350), 0);
  assert.equal(scanBilledPostsCeiling(['tiktok'], 350), 350);
  assert.equal(scanBilledPostsCeiling(['facebook'], 350), 350);
  assert.equal(scanBilledPostsCeiling(['instagram'], 350), 700);
  assert.equal(scanBilledPostsCeiling(['youtube', 'tiktok', 'instagram', 'facebook'], 350), 1400);
  assert.equal(estimateScanCostCents({ paidPosts: 1400, perThousand: 420 }), 588); // $5.88
  assert.ok(MAX_SCAN_POSTS >= 400, 'a 300–400 post scan per account must be allowed');
});

test('a finished scan can always be stored: NULs and half emoji are cleaned', async () => {
  const { toStorableJson } = await import('../lib/scanRuns.mjs');
  const half = '😀'.slice(0, 1); // a caption cut in the middle of an emoji
  const json = toStorableJson({ skipped: [{ caption: `ok\u0000 ${half} end 😀` }] });
  assert.ok(!json.includes('\\u0000'));
  assert.ok(!/\\ud[89ab][0-9a-f]{2}(?!\\ud[c-f])/i.test(json), 'no lone surrogate escapes');
  assert.equal(JSON.parse(json).skipped[0].caption, 'ok \uFFFD end 😀');
});

test('scan coverage: was an account read back far enough to miss nothing in the cycle?', async () => {
  const { scanCoverage } = await import('./scan.mjs');
  const days = (from, n, stepDays = 1) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) - i * stepDays * 86_400_000).toISOString());
  // 40 posts, one a day back from Dec 30; asked for 100 -> the account ran out: complete
  let c = scanCoverage({ postedAts: days('2026-12-30T10:00:00Z', 40), asked: 100, startsOn: '2026-12-01' });
  assert.deepEqual({ pulled: c.pulled, hitLimit: c.hitLimit, complete: c.complete }, { pulled: 40, hitLimit: false, complete: true });
  // asked for 20, got 20, oldest is Dec 11 -> the first ten days of the cycle were NOT read
  c = scanCoverage({ postedAts: days('2026-12-30T10:00:00Z', 20), asked: 20, startsOn: '2026-12-01' });
  assert.equal(c.complete, false);
  assert.equal(c.backTo, '2026-12-14', 'ignores the 3 oldest (possible pins)');
  // asked for 40, got 40, reaching back into November -> the whole cycle is covered
  c = scanCoverage({ postedAts: days('2026-12-30T10:00:00Z', 40), asked: 40, startsOn: '2026-12-01' });
  assert.equal(c.complete, true);
  assert.equal(c.hitLimit, true);
  // three PINNED posts from last year must not fake "reached the start"
  const pinned = ['2025-03-01T10:00:00Z', '2025-06-01T10:00:00Z', '2025-09-01T10:00:00Z'];
  c = scanCoverage({ postedAts: [...pinned, ...days('2026-12-30T10:00:00Z', 17)], asked: 20, startsOn: '2026-12-01' });
  assert.equal(c.complete, false, 'pins are old, the feed itself only reaches mid-December');
  assert.equal(c.backTo, '2026-12-14');
  // no date window on the cycle: complete only when the account ran out
  assert.equal(scanCoverage({ postedAts: days('2026-12-30T10:00:00Z', 20), asked: 20, startsOn: '2026-12-01', enforceWindow: false }).complete, false);
  assert.equal(scanCoverage({ postedAts: days('2026-12-30T10:00:00Z', 19), asked: 20, startsOn: '2026-12-01', enforceWindow: false }).complete, true);
  assert.deepEqual(scanCoverage({ postedAts: [], asked: 20, startsOn: '2026-12-01' }), { pulled: 0, backTo: null, hitLimit: false, complete: true });
});

test('shared pages: a marked clip is tucked in a little below the middle, in every ordering, with no mark passed on', async () => {
  const { sharedOrder, tuckedByViews, tuckedIndex, topClip, SHARED_SORTS } = await import('./showcase.mjs');
  // 40 ordinary clips + one marked 2,000,000-view clip that would otherwise be first.
  const plain = Array.from({ length: 40 }, (_, i) => ({
    id: `c${i}`, views: 90_000 - i * 2_000, likes: 10 + ((i * 7) % 40), comments: 0,
    posted_at: new Date(Date.parse('2026-12-28T10:00:00Z') - ((i * 13) % 40) * 86_400_000).toISOString(),
  }));
  const big = { id: 'big', views: 2_000_000, likes: 10, comments: 0, posted_at: '2026-12-20T10:00:00Z', show_last: true };
  const clips = [plain[0], big, ...plain.slice(1)];
  const out = sharedOrder(clips);
  assert.equal(out.length, 41);
  assert.ok(out.every((c) => !('show_last' in c) && !('__i' in c)), 'the mark itself never reaches the page');
  assert.equal(out.find((c) => c.id === 'big').views, 2_000_000, 'its numbers are untouched');
  for (const [i, key] of SHARED_SORTS.entries()) {
    const ordered = [...out].sort((x, y) => x.o[i] - y.o[i]).map((c) => c.id);
    const at = ordered.indexOf('big');
    assert.ok(at >= 22 && at <= 28, `sorted by ${key}: sits at ${at} of 41 — between 55% and 70% of the way down`);
    assert.deepEqual(ordered.filter((id) => id !== 'big').slice(0, 3), [...plain].sort((a, b) => (
      key === 'views' ? b.views - a.views : key === 'engagement' ? (b.likes / b.views) - (a.likes / a.views) : b.posted_at.localeCompare(a.posted_at)
    )).slice(0, 3).map((c) => c.id), `the other clips keep their real ${key} order`);
  }
  // the same spot on every visit — a card that moved would draw the eye
  assert.deepEqual(sharedOrder(clips).map((c) => c.o), out.map((c) => c.o));
  // different clips land on different spots; two marked clips both end up mid-list
  const two = sharedOrder([...clips, { id: 'big2', views: 1_500_000, likes: 1, comments: 0, posted_at: '2026-12-21T10:00:00Z', show_last: true }]);
  const ids = two.map((c) => c.id);
  for (const id of ['big', 'big2']) assert.ok(ids.indexOf(id) >= 20 && ids.indexOf(id) <= 31, `${id} at ${ids.indexOf(id)} of 42`);
  assert.equal(new Set(two.map((c) => c.o[0])).size, 42, 'every clip has its own position');
  // tiny lists: never first; with one other clip, after it
  assert.equal(tuckedIndex(big, 'views', 0), 0);
  assert.equal(tuckedIndex(big, 'views', 1), 1);
  assert.deepEqual(sharedOrder([big, plain[0]]).map((c) => c.id), ['c0', 'big']);
  assert.deepEqual(sharedOrder([plain[0], plain[1], plain[2], big]).map((c) => c.id), ['c0', 'c1', 'big', 'c2']);
  // the single-order list used on a clipper's own link
  const mine = tuckedByViews(clips);
  assert.ok(mine.indexOf(mine.find((c) => c.id === 'big')) >= 22 && !('show_last' in mine[0]));
  // the "top clip" is the best one that is not marked
  assert.equal(topClip(clips).id, 'c0');
  assert.equal(topClip([{ id: 'x', views: 5, show_last: true }]), null);
  assert.deepEqual(sharedOrder([]), []);
  // nothing marked -> exactly the plain orderings
  assert.deepEqual(sharedOrder(clips.map(({ show_last, ...c }) => c)).slice(0, 3).map((c) => c.id), ['big', 'c0', 'c1']);
});

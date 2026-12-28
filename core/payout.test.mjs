import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeClipPayoutCents,
  computeClipperCycleTotalCents,
  computeEngagement,
  budgetStatus,
  formatCents,
  formatEngagement,
} from './payout.mjs';

test('basic payout: 10,300 views at $2 CPM = $20.60', () => {
  // cpm $2 => 200 cents per 1000 views
  assert.equal(computeClipPayoutCents({ views: 10300, cpmCents: 200 }), 2060);
});

test('payout rounds to the nearest cent', () => {
  // 1234 views * 150 / 1000 = 185.1 -> 185 cents
  assert.equal(computeClipPayoutCents({ views: 1234, cpmCents: 150 }), 185);
  // 1237 * 150 / 1000 = 185.55 -> 186 cents
  assert.equal(computeClipPayoutCents({ views: 1237, cpmCents: 150 }), 186);
});

test('min-view floor forces $0 below the threshold, pays at/above', () => {
  assert.equal(computeClipPayoutCents({ views: 900, cpmCents: 300, minViewFloor: 1000 }), 0);
  assert.equal(computeClipPayoutCents({ views: 1000, cpmCents: 300, minViewFloor: 1000 }), 300);
});

test('max-per-clip cap limits a viral clip', () => {
  // would be $100, capped at $25
  assert.equal(
    computeClipPayoutCents({ views: 500000, cpmCents: 200, maxPerClipCents: 2500 }),
    2500,
  );
});

test('clipper total sums rounded clips and applies per-clipper cap', () => {
  assert.equal(computeClipperCycleTotalCents([2060, 185, 300]), 2545);
  assert.equal(computeClipperCycleTotalCents([2060, 185, 300], 2000), 2000);
});

test('engagement = (likes + comments) / views, matches clipping.net example', () => {
  // 10,300 views, 62 likes, 2 comments -> 0.62% -> fraction 0.0062
  const e = computeEngagement({ views: 10300, likes: 62, comments: 2 });
  assert.equal(e, 0.0062);
  assert.equal(formatEngagement(e), '0.6%');
});

test('engagement is null when both likes and comments are unknown', () => {
  assert.equal(computeEngagement({ views: 10300, likes: null, comments: null }), null);
  assert.equal(formatEngagement(null), '—');
});

test('engagement uses only the known count when one is hidden', () => {
  // likes hidden (null), 2 comments -> 2/10300
  const e = computeEngagement({ views: 10300, likes: null, comments: 2 });
  assert.equal(e, Math.round((2 / 10300) * 10000) / 10000);
});

test('engagement is null when views are zero', () => {
  assert.equal(computeEngagement({ views: 0, likes: 5, comments: 5 }), null);
});

test('budget status bands: ok / warn / critical / over', () => {
  assert.equal(budgetStatus(0, 350000).band, 'ok');
  assert.equal(budgetStatus(280000, 350000).band, 'warn'); // 80%
  assert.equal(budgetStatus(320000, 350000).band, 'critical'); // ~91%
  const over = budgetStatus(360000, 350000);
  assert.equal(over.band, 'over');
  assert.equal(over.over, true);
  assert.equal(budgetStatus(175000, 350000).pct, 50);
});

test('formatCents renders money correctly', () => {
  assert.equal(formatCents(2060), '$20.60');
  assert.equal(formatCents(5), '$0.05');
  assert.equal(formatCents(0), '$0.00');
  assert.equal(formatCents(350000), '$3500.00');
});

test('maxPaidViews: pays only capped views, full views still reported', () => {
  // 1.2M views, $0.50 CPM, cap paid views at 700k -> pays 700k * 50 / 1000 = $350.00
  assert.equal(
    computeClipPayoutCents({ views: 1_200_000, cpmCents: 50, maxPaidViews: 700_000 }),
    35000,
  );
  // under the cap -> unchanged
  assert.equal(
    computeClipPayoutCents({ views: 500_000, cpmCents: 50, maxPaidViews: 700_000 }),
    25000,
  );
  // same views cap is fair across CPMs: cheap platform pays less money, same view ceiling
  assert.equal(
    computeClipPayoutCents({ views: 2_000_000, cpmCents: 20, maxPaidViews: 700_000 }),
    14000,
  );
  // money cap still applies after the views cap
  assert.equal(
    computeClipPayoutCents({ views: 1_200_000, cpmCents: 50, maxPaidViews: 700_000, maxPerClipCents: 10000 }),
    10000,
  );
});

test('bounty: multiplier and fixed CPM, labels', async () => {
  const { effectiveCpmCents, bountyRuleLabel } = await import('./payout.mjs');
  assert.equal(effectiveCpmCents({ baseCpmCents: 70 }), 70);
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: { mode: 'multiplier', multiplier: 2 } }), 140);
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: { mode: 'multiplier', multiplier: 1.5 } }), 105);
  // No rounding at the rate: 35¢ × 1.5 = 52.5¢, and 1M views pay exactly $525.00 (not $530).
  assert.equal(effectiveCpmCents({ baseCpmCents: 35, bounty: { mode: 'multiplier', multiplier: 1.5 } }), 52.5);
  const { computeClipPayoutCents } = await import('./payout.mjs');
  assert.equal(computeClipPayoutCents({ views: 1_000_000, cpmCents: 52.5 }), 52500);
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: { mode: 'fixed', cpmCents: 150 } }), 150);
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: { mode: 'multiplier', multiplier: 0 } }), 70); // nonsense → base
  assert.equal(bountyRuleLabel({ mode: 'multiplier', multiplier: 2 }), '×2');
  assert.equal(bountyRuleLabel({ mode: 'multiplier', multiplier: 1.5 }), '×1.5');
  assert.equal(bountyRuleLabel({ mode: 'fixed', cpm_cents: 150 }), '$1.50 CPM');
});

test('bounty: per-platform overrides on top of the default', async () => {
  const { effectiveCpmCents, bountyRuleLabel } = await import('./payout.mjs');
  const mult = { mode: 'multiplier', multiplier: 2, platformValues: { youtube: 1.5 } };
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: mult, platform: 'tiktok' }), 140);  // default ×2
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: mult, platform: 'youtube' }), 105); // override ×1.5
  const fixed = { mode: 'fixed', cpm_cents: 150, platform_values: { youtube: 120 } };
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: fixed, platform: 'tiktok' }), 150);
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: fixed, platform: 'youtube' }), 120);
  assert.equal(bountyRuleLabel(mult), '×2 · per platform');
  assert.equal(bountyRuleLabel(mult, 'youtube'), '×1.5');
  assert.equal(bountyRuleLabel(fixed, 'youtube'), '$1.20 CPM');
  assert.equal(bountyRuleLabel({ mode: 'fixed', cpm_cents: 150 }), '$1.50 CPM');
});

test('bounty: no default + per-platform values → unlisted platforms stay on the normal rate', async () => {
  const { effectiveCpmCents, bountyRuleLabel } = await import('./payout.mjs');
  const b = { mode: 'fixed', cpm_cents: 0, platform_values: { youtube: 200, tiktok: 200, twitter: 140 } };
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: b, platform: 'youtube' }), 200);
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: b, platform: 'twitter' }), 140);
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: b, platform: 'other' }), 70); // not boosted
  assert.equal(bountyRuleLabel(b, 'other'), 'normal rate');
  assert.equal(bountyRuleLabel(b), 'per platform');
  const m = { mode: 'multiplier', multiplier: 1, platform_values: { tiktok: 2 } };
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: m, platform: 'tiktok' }), 140);
  assert.equal(effectiveCpmCents({ baseCpmCents: 70, bounty: m, platform: 'youtube' }), 70);
});

test('a clip\'s own CPM wins over the platform rate and over its bounty', async () => {
  const { effectiveCpmCents, ownCpmCents, computeClipPayoutCents } = await import('./payout.mjs');
  const double = { mode: 'multiplier', multiplier: 2 };
  const fixed = { mode: 'fixed', cpmCents: 300 };
  // no own rate -> exactly as before
  assert.equal(effectiveCpmCents({ baseCpmCents: 100 }), 100);
  assert.equal(effectiveCpmCents({ baseCpmCents: 100, bounty: double, clipCpmCents: null }), 200);
  assert.equal(effectiveCpmCents({ baseCpmCents: 100, bounty: fixed, clipCpmCents: undefined }), 300);
  // own rate set -> that, whatever else applies
  assert.equal(effectiveCpmCents({ baseCpmCents: 100, clipCpmCents: 250 }), 250);
  assert.equal(effectiveCpmCents({ baseCpmCents: 100, bounty: double, clipCpmCents: 250 }), 250);
  assert.equal(effectiveCpmCents({ baseCpmCents: 100, bounty: fixed, clipCpmCents: 50 }), 50);
  assert.equal(effectiveCpmCents({ baseCpmCents: 0, clipCpmCents: 175, platform: 'facebook' }), 175, 'works on a platform whose normal CPM is $0');
  // $0 is a real choice ("counts, but pays nothing") — not "unset"
  assert.equal(effectiveCpmCents({ baseCpmCents: 100, bounty: double, clipCpmCents: 0 }), 0);
  assert.equal(ownCpmCents(null), null);
  assert.equal(ownCpmCents(''), null);
  assert.equal(ownCpmCents(-5), null);
  assert.equal(ownCpmCents('abc'), null);
  assert.equal(ownCpmCents('250'), 250);
  assert.equal(ownCpmCents(0), 0);
  // money: 40,000 views at an own rate of $2.50 = $100.00; cycle caps still apply
  const cpm = effectiveCpmCents({ baseCpmCents: 100, clipCpmCents: 250 });
  assert.equal(computeClipPayoutCents({ views: 40000, cpmCents: cpm }), 10000);
  assert.equal(computeClipPayoutCents({ views: 40000, cpmCents: cpm, maxPerClipCents: 5000 }), 5000);
  assert.equal(computeClipPayoutCents({ views: 400, cpmCents: cpm, minViewFloor: 1000 }), 0);
});

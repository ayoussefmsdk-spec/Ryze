// ============================================================================
// ClipHive — payout + engagement math (pure, no I/O)
// ============================================================================
// All money is in integer CENTS. CPM is dollars-per-1000-views, also stored in
// cents (cpm_cents). Rounding rule: each clip's payout is rounded to the nearest
// cent, and totals are the sum of those rounded per-clip amounts — so the number
// you see per clip is exactly what adds up, with no penny drift.
// ============================================================================

/**
 * computeClipPayoutCents({ views, cpmCents, minViewFloor, maxPerClipCents, maxPaidViews })
 *   payout = round(paidViews / 1000 * cpmCents), where paidViews = min(views, maxPaidViews):
 *     - 0 if views are below an enabled floor
 *     - maxPaidViews caps how many views get PAID (fair across platforms with
 *       different CPMs — a $ cap would need 3× the views on a cheap platform).
 *       The clip still counts its FULL views everywhere else.
 *     - maxPerClipCents (money cap) still applies afterwards when set.
 */
export function computeClipPayoutCents({ views, cpmCents, minViewFloor = 0, maxPerClipCents = null, maxPaidViews = null }) {
  const v = toNonNegInt(views);
  // cpmCents may be fractional (a ×1.5 bounty on a 35¢ CPM = 52.5¢): the ONLY
  // rounding happens below, once per clip — never at the rate.
  const cpm = Math.max(0, Number(cpmCents) || 0);
  if (minViewFloor && v < minViewFloor) return 0;
  const cap = maxPaidViews != null ? toNonNegInt(maxPaidViews) : 0;
  const paidViews = cap > 0 && v > cap ? cap : v;
  // paidViews * cpm / 1000, rounded to the nearest cent.
  let cents = Math.round((paidViews * cpm) / 1000);
  if (maxPerClipCents != null && cents > maxPerClipCents) cents = maxPerClipCents;
  return cents;
}

/**
 * effectiveCpmCents({ baseCpmCents, bounty }) — the CPM a clip actually pays.
 * bounty: null | { mode: 'multiplier', multiplier } | { mode: 'fixed', cpmCents }
 *   multiplier → base × multiplier (e.g. 2 = "double CPM"); NOT rounded here
 *   fixed      → that CPM regardless of platform/base
 */
/** The bounty's value for a platform: its per-platform override when set,
 *  else its default. (multiplier → a factor; fixed → cents) */
export function bountyValueFor(bounty, platform = null) {
  const pv = bounty?.platformValues ?? bounty?.platform_values ?? null;
  const override = platform && pv && pv[platform] != null ? Number(pv[platform]) : null;
  if (bounty?.mode === 'fixed') {
    if (override != null && override > 0) return override;
    const d = toNonNegInt(bounty.cpmCents ?? bounty.cpm_cents);
    return d > 0 ? d : null; // null = no bounty value → the platform's normal CPM
  }
  if (override != null && override > 0) return override;
  const m = Number(bounty?.multiplier);
  return Number.isFinite(m) && m > 1 ? m : null; // ×1 / unset = normal rate
}

/** A clip's own CPM, when the manager set one on the clip card: cents per
 *  1,000 views, 0 allowed ("counts, but pays nothing"). null = none set. */
export function ownCpmCents(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null;
}

/** clipCpmCents: the clip's OWN rate — wins over the bounty and the platform
 *  rate (the manager chose it for this one clip). */
export function effectiveCpmCents({ baseCpmCents, bounty = null, platform = null, clipCpmCents = null }) {
  const own = ownCpmCents(clipCpmCents);
  if (own != null) return own;
  const base = toNonNegInt(baseCpmCents);
  if (!bounty) return base;
  const v = bountyValueFor(bounty, platform);
  if (v == null) return base; // this platform isn't boosted by the bounty
  if (bounty.mode === 'fixed') return v;
  return base * v; // may be fractional — computeClipPayoutCents rounds once per clip
}

/** Human rule for a bounty: "×2" or "$1.50 CPM" — for a platform when given
 *  (its own value), else the default plus "· per platform" if overrides exist. */
export function bountyRuleLabel(bounty, platform = null) {
  if (!bounty) return '';
  const fmtM = (m) => `×${Number.isInteger(m) ? m : m.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}`;
  const v = bountyValueFor(bounty, platform);
  const pv = bounty.platformValues ?? bounty.platform_values ?? null;
  const hasOverrides = pv && Object.keys(pv).length > 0;
  if (v == null) return platform ? 'normal rate' : (hasOverrides ? 'per platform' : 'normal rate');
  const core = bounty.mode === 'fixed' ? `${formatCents(v)} CPM` : fmtM(v);
  return !platform && hasOverrides ? `${core} · per platform` : core;
}

/**
 * computeClipperCycleTotalCents(clipPayoutCents[], maxPerClipperCents)
 * Sum of already-rounded per-clip payouts, capped per clipper if set.
 */
export function computeClipperCycleTotalCents(clipPayoutCents, maxPerClipperCents = null) {
  let sum = 0;
  for (const c of clipPayoutCents) sum += toNonNegInt(c);
  if (maxPerClipperCents != null && sum > maxPerClipperCents) sum = maxPerClipperCents;
  return sum;
}

/**
 * computeEngagement({ views, likes, comments }) -> fraction | null
 * (likes + comments) / views. Missing likes/comments are treated as UNKNOWN,
 * not zero: if both are unknown, engagement is null (rendered as "—"); if only
 * one is known, the other is left out rather than assumed 0-and-counted.
 * Returns a fraction rounded to 4 dp (e.g. 0.0062 -> show as 0.62%).
 */
export function computeEngagement({ views, likes, comments }) {
  const v = toNonNegInt(views);
  if (!v) return null;
  const l = numOrNull(likes);
  const c = numOrNull(comments);
  if (l == null && c == null) return null;
  const numerator = (l ?? 0) + (c ?? 0);
  return Math.round((numerator / v) * 10000) / 10000;
}

/** Budget helper: percent of cap consumed (0..∞), plus a status band for the UI. */
export function budgetStatus(totalPayoutCents, capCents) {
  const total = toNonNegInt(totalPayoutCents);
  const cap = toNonNegInt(capCents);
  if (!cap) return { pct: 0, band: 'ok', over: false };
  const pct = Math.round((total / cap) * 1000) / 10; // one decimal
  let band = 'ok';
  if (pct >= 100) band = 'over';
  else if (pct >= 90) band = 'critical';
  else if (pct >= 80) band = 'warn';
  return { pct, band, over: total > cap };
}

/** Format integer cents as a plain money string, e.g. 2060 -> "$20.60". */
export function formatCents(cents, symbol = '$') {
  const c = Math.round(Number(cents) || 0);
  const sign = c < 0 ? '-' : '';
  const abs = Math.abs(c);
  return `${sign}${symbol}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Format an engagement fraction as a percent string, "—" when null. */
export function formatEngagement(fraction) {
  if (fraction == null) return '—';
  return `${(fraction * 100).toFixed(1)}%`;
}

// ============================================================================
// Alternative payout models (per-cycle choice). Each takes already-aggregated
// "entries" — [{ key, views }] where key identifies a clipper (or a clip, for
// flat_per_clip) — and returns a Map(key -> cents). The manager picks the model
// per cycle and can change it (and its params) mid-cycle; payouts recalc live.
// ============================================================================

/** True when an entry meets the qualifying view threshold (and has >0 views). */
export function qualifies(views, qualifyMinViews = 0) {
  const v = toNonNegInt(views);
  return v > 0 && v >= (qualifyMinViews || 0);
}

/**
 * distributePot(totalCents, weights[]) -> cents[]
 * Splits a fixed pot proportionally to weights, using largest-remainder rounding
 * so the parts sum to EXACTLY totalCents (no lost or phantom pennies).
 */
export function distributePot(totalCents, weights) {
  const total = weights.reduce((a, b) => a + (b > 0 ? b : 0), 0);
  const pot = toNonNegInt(totalCents);
  if (total <= 0 || pot <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (pot * (w > 0 ? w : 0)) / total);
  const out = raw.map((x) => Math.floor(x));
  let remainder = pot - out.reduce((a, b) => a + b, 0);
  const byFrac = raw
    .map((x, i) => ({ i, f: x - Math.floor(x) }))
    .sort((a, b) => b.f - a.f);
  for (let k = 0; k < remainder; k++) out[byFrac[k % byFrac.length].i] += 1;
  return out;
}

/** pot_proportional — split the pot by each qualifier's share of total views. */
export function computePotProportional({ potCents, entries, qualifyMinViews = 0, maxPerClipperCents = null }) {
  const weights = entries.map((e) => (qualifies(e.views, qualifyMinViews) ? toNonNegInt(e.views) : 0));
  let cents = distributePot(potCents, weights);
  if (maxPerClipperCents != null) cents = cents.map((c) => Math.min(c, maxPerClipperCents));
  return new Map(entries.map((e, i) => [e.key, cents[i]]));
}

/** pot_equal — split the pot equally among all qualifiers. */
export function computePotEqual({ potCents, entries, qualifyMinViews = 0 }) {
  const weights = entries.map((e) => (qualifies(e.views, qualifyMinViews) ? 1 : 0));
  const cents = distributePot(potCents, weights);
  return new Map(entries.map((e, i) => [e.key, cents[i]]));
}

/** placement — fixed prizes to the top qualifiers, ranked by views (desc). */
export function computePlacement({ prizesCents, entries, qualifyMinViews = 0 }) {
  const ranked = entries
    .filter((e) => qualifies(e.views, qualifyMinViews))
    .sort((a, b) => toNonNegInt(b.views) - toNonNegInt(a.views));
  const result = new Map(entries.map((e) => [e.key, 0]));
  ranked.forEach((e, rank) => {
    if (rank < prizesCents.length) result.set(e.key, toNonNegInt(prizesCents[rank]));
  });
  return result;
}

/** flat_per_clip — fixed amount per qualifying clip (entries are clips here). */
export function computeFlatPerClip({ amountCents, entries, qualifyMinViews = 0 }) {
  const amt = toNonNegInt(amountCents);
  return new Map(entries.map((e) => [e.key, qualifies(e.views, qualifyMinViews) ? amt : 0]));
}

/** Apply signed manual adjustments (bonuses/deductions), never below $0. */
export function applyAdjustments(baseCentsByKey, adjustmentsByKey = {}) {
  const out = new Map(baseCentsByKey);
  for (const [key, delta] of Object.entries(adjustmentsByKey)) {
    const base = out.get(key) ?? 0;
    out.set(key, Math.max(0, base + Math.trunc(Number(delta) || 0)));
  }
  return out;
}

// ---- helpers ----------------------------------------------------------------
function toNonNegInt(x) {
  const n = Math.trunc(Number(x));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
function numOrNull(x) {
  if (x == null) return null;
  const n = Number(x);
  if (!Number.isFinite(n) || n < 0) return null; // -1 (hidden) / NaN => unknown
  return Math.trunc(n);
}

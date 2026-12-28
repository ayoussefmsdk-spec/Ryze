// Computes what everyone is owed for a cycle, under whichever payout model the
// cycle uses. Reads approved clips only. All amounts in integer cents.
import { query } from './db.mjs';
import {
  computeClipPayoutCents,
  effectiveCpmCents,
  ownCpmCents,
  computeClipperCycleTotalCents,
  computePotProportional,
  computePotEqual,
  computePlacement,
  computeFlatPerClip,
  applyAdjustments,
  budgetStatus,
} from '../core/payout.mjs';

/**
 * computeCyclePayouts(cycleId) -> {
 *   cycle, perClipper: [{clipperId, name, paymentHandle, views, clipCount, payoutCents, byPlatform}],
 *   perPlatform: [{platform, views, payoutCents}],
 *   totalViews, totalPayoutCents, budget: {pct, band, over}
 * }
 */
export async function computeCyclePayouts(cycleId) {
  const cycle = (await query(`select * from cycles where id = $1`, [cycleId])).rows[0];
  if (!cycle) throw new Error('Cycle not found');
  const cfg = cycle.payout_config || {};

  const { rows: clips } = await query(
    `select c.*, cl.name as clipper_name, cl.payment_handle
       from clips c join clippers cl on cl.id = c.clipper_id
      where c.cycle_id = $1 and c.status = 'approved'`,
    [cycleId],
  );
  const { rows: cpmRows } = await query(`select platform, cpm_cents from cycle_cpm where cycle_id = $1`, [cycleId]);
  const cpm = Object.fromEntries(cpmRows.map((r) => [r.platform, Number(r.cpm_cents)]));
  const { rows: adjRows } = await query(
    `select clipper_id, sum(amount_cents)::bigint as delta from payout_adjustments
      where cycle_id = $1 group by clipper_id`,
    [cycleId],
  );
  const adjustments = Object.fromEntries(adjRows.map((r) => [r.clipper_id, Number(r.delta)]));

  const minFloor = cycle.min_view_enabled ? Number(cycle.min_view_floor) : 0;

  // Bounties (CPM cycles): a tagged clip pays at the bounty's rate instead of
  // its platform's. Views are untouched — a bounty only changes money.
  const { rows: bountyRows } = await query(
    `select id, name, mode, multiplier, cpm_cents, platform_values from bounties where cycle_id = $1 order by created_at`,
    [cycleId],
  );
  const bountyMap = new Map(bountyRows.map((b) => [b.id, { ...b, multiplier: Number(b.multiplier), cpmCents: Number(b.cpm_cents), platformValues: b.platform_values || {} }]));
  // Applies to every platform, Facebook included: untagged FB clips keep
  // paying the cycle's Facebook CPM ($0 unless set); a bounty is the manager
  // deliberately giving chosen FB clips a rate.
  // A clip with its OWN rate (set on the clip card, CPM cycles) pays that and
  // nothing else — it is reported in its own group, never under a bounty or
  // "normal rate", so every group's money matches its label.
  const isCpmCycle = cycle.payout_model === 'cpm';
  const ownRate = (c) => (isCpmCycle ? ownCpmCents(c.cpm_override_cents) : null);
  const bountyOf = (c) => (ownRate(c) == null && c.bounty_id && bountyMap.get(c.bounty_id)) || null;
  // clips -> { clips, views, payoutCents, byPlatform } (money from clipPayouts
  // once computed; used for bounty splits per cycle and per clipper).
  let clipPayoutsRef = null;
  const sumUp = (group) => {
    const byPlatform = {};
    for (const c of group) {
      byPlatform[c.platform] ??= { clips: 0, views: 0, payoutCents: 0 };
      byPlatform[c.platform].clips += 1;
      byPlatform[c.platform].views += Number(c.views);
      byPlatform[c.platform].payoutCents += clipPayoutsRef?.get(c.id) ?? 0;
    }
    return {
      clips: group.length,
      views: group.reduce((a, c) => a + Number(c.views), 0),
      payoutCents: group.reduce((a, c) => a + (clipPayoutsRef?.get(c.id) ?? 0), 0),
      byPlatform,
    };
  };
  const bountyShape = (b) => ({ id: b.id, name: b.name, mode: b.mode, multiplier: Number(b.multiplier), cpmCents: Number(b.cpm_cents), platformValues: b.platform_values || {} });

  // Group clips per clipper.
  const byClipper = new Map();
  for (const c of clips) {
    if (!byClipper.has(c.clipper_id)) {
      byClipper.set(c.clipper_id, { name: c.clipper_name, paymentHandle: c.payment_handle, clips: [] });
    }
    byClipper.get(c.clipper_id).clips.push(c);
  }

  // Per-clip payouts (CPM & flat show per-clip amounts; pot/placement are per-clipper).
  const clipPayouts = new Map(); // clipId -> cents
  let totals = new Map(); // clipperId -> cents

  if (cycle.payout_model === 'cpm') {
    for (const [clipperId, g] of byClipper) {
      const per = g.clips.map((c) => {
        const cents = computeClipPayoutCents({
          views: Number(c.views),
          cpmCents: effectiveCpmCents({ baseCpmCents: cpm[c.platform] ?? 0, bounty: bountyOf(c), platform: c.platform, clipCpmCents: ownRate(c) }),
          minViewFloor: minFloor,
          maxPerClipCents: cfg.maxPerClipCents ?? null,
          maxPaidViews: cfg.maxPaidViewsPerClip ?? null,
        });
        clipPayouts.set(c.id, cents);
        return cents;
      });
      totals.set(clipperId, computeClipperCycleTotalCents(per, cfg.maxPerClipperCents ?? null));
    }
  } else if (cycle.payout_model === 'flat_per_clip') {
    for (const [clipperId, g] of byClipper) {
      const entries = g.clips.map((c) => ({ key: c.id, views: Number(c.views) }));
      const out = computeFlatPerClip({
        amountCents: cfg.amountCents ?? 0,
        entries,
        qualifyMinViews: minFloor,
      });
      let sum = 0;
      for (const c of g.clips) { const v = out.get(c.id) ?? 0; clipPayouts.set(c.id, v); sum += v; }
      totals.set(clipperId, sum);
    }
  } else {
    // Pot / placement models operate on per-clipper totals. FACEBOOK views are
    // EXCLUDED from the money math here: FB is a free, track-only platform
    // (CPM 0 by design), and in share-based models its views would otherwise
    // silently shift pot money between clippers. Reach totals still count FB.
    const entries = [...byClipper.entries()].map(([clipperId, g]) => ({
      key: clipperId,
      views: g.clips.reduce((a, c) => a + (c.platform === 'facebook' ? 0 : Number(c.views)), 0),
    }));
    const qualify = cfg.qualifyMinViews ?? minFloor ?? 0;
    let out;
    if (cycle.payout_model === 'pot_proportional') {
      out = computePotProportional({
        potCents: cfg.potCents ?? Number(cycle.budget_cap_cents),
        entries,
        qualifyMinViews: qualify,
        maxPerClipperCents: cfg.maxPerClipperCents ?? null,
      });
    } else if (cycle.payout_model === 'pot_equal') {
      out = computePotEqual({
        potCents: cfg.potCents ?? Number(cycle.budget_cap_cents),
        entries,
        qualifyMinViews: qualify,
      });
    } else {
      out = computePlacement({
        prizesCents: cfg.prizesCents ?? [],
        entries,
        qualifyMinViews: qualify,
      });
    }
    totals = out;
  }

  totals = applyAdjustments(totals, adjustments);

  // Assemble result rows.
  clipPayoutsRef = clipPayouts;
  const perClipper = [...byClipper.entries()].map(([clipperId, g]) => {
    const views = g.clips.reduce((a, c) => a + Number(c.views), 0);
    const byPlatform = {};
    for (const c of g.clips) {
      byPlatform[c.platform] ??= { views: 0, payoutCents: 0, clips: 0 };
      byPlatform[c.platform].views += Number(c.views);
      byPlatform[c.platform].clips += 1;
      byPlatform[c.platform].payoutCents += clipPayouts.get(c.id) ?? 0;
    }
    // Earned on bountied clips — never more than the clipper's actual (capped,
    // adjusted) payout, so the two numbers can't contradict each other.
    const rawBounty = g.clips.reduce((a, c) => a + (bountyOf(c) ? (clipPayouts.get(c.id) ?? 0) : 0), 0);
    const bountyCents = Math.min(rawBounty, totals.get(clipperId) ?? 0);
    return {
      clipperId,
      name: g.name,
      paymentHandle: g.paymentHandle,
      views,
      clipCount: g.clips.length,
      payoutCents: totals.get(clipperId) ?? 0,
      bountyCents, // part of payoutCents earned on bountied clips (CPM cycles; pre-cap, clamped to payout)
      byPlatform,
      // This clipper's split: each bounty they have clips in, and their
      // normal-rate clips — per platform (same shape as the cycle's perBounty).
      perBounty: bountyRows
        .map((b) => ({ ...bountyShape(b), ...sumUp(g.clips.filter((c) => bountyOf(c)?.id === b.id)) }))
        .filter((b) => b.clips > 0),
      noBounty: sumUp(g.clips.filter((c) => !bountyOf(c) && ownRate(c) == null)),
      ownRate: sumUp(g.clips.filter((c) => ownRate(c) != null)),
    };
  }).sort((a, b) => b.payoutCents - a.payoutCents || b.views - a.views);

  const perPlatformMap = new Map();
  for (const c of clips) {
    const p = perPlatformMap.get(c.platform) || { platform: c.platform, views: 0, payoutCents: 0, clips: 0 };
    p.views += Number(c.views);
    p.clips += 1;
    p.payoutCents += clipPayouts.get(c.id) ?? 0;
    perPlatformMap.set(c.platform, p);
  }

  // Per-bounty totals (leaderboard header, report, pitch) — with the split
  // per platform, and the same for clips on the normal rate, so "how much of
  // each platform is in the bounty vs normal" is always answerable.
  clipPayoutsRef = clipPayouts;
  const perBounty = bountyRows.map((b) => ({
    ...bountyShape(b),
    ...sumUp(clips.filter((c) => bountyOf(c)?.id === b.id)),
  }));
  // Everything on the normal rate, and the clips that carry their own rate.
  const noBounty = sumUp(clips.filter((c) => !bountyOf(c) && ownRate(c) == null));
  const ownRateGroup = sumUp(clips.filter((c) => ownRate(c) != null));

  const totalViews = clips.reduce((a, c) => a + Number(c.views), 0);
  const totalPayoutCents = [...totals.values()].reduce((a, b) => a + b, 0);

  return {
    cycle,
    perClipper,
    perPlatform: [...perPlatformMap.values()].sort((a, b) => b.views - a.views),
    clipPayouts: Object.fromEntries(clipPayouts),
    bounties: [...bountyMap.values()].map((b) => ({ id: b.id, name: b.name, mode: b.mode, multiplier: b.multiplier, cpmCents: b.cpmCents, platformValues: b.platformValues })),
    perBounty,
    noBounty,
    ownRate: ownRateGroup, // clips paid at a rate set on the clip itself
    totalViews,
    totalPayoutCents,
    budget: budgetStatus(totalPayoutCents, Number(cycle.budget_cap_cents)),
  };
}

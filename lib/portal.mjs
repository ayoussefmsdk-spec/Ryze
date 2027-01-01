// Data for the public per-clipper portal (their private magic link).
// STRICT rule: expose ONLY the clipper's own clips and numbers — the sole
// cross-clipper facts allowed out are their rank and the roster size.
import { tuckedByViews } from '../core/showcase.mjs';
import { query } from './db.mjs';
import { resolveToken, resolveStatsToken } from './clips.mjs';
import { computeCyclePayouts } from './payouts.mjs';

export async function clipperPortal(token, { kind = 'submission' } = {}) {
  const resolved = kind === 'stats' ? await resolveStatsToken(token) : await resolveToken(token);
  if (!resolved) return null;
  const { cycle, clipperId, clipperName } = resolved;

  // Facebook is the manager's private month-end tracking — clippers never see
  // those clips or their views on their links, and no total counts them.
  const { rows: rawClips } = await query(
    `select c.id, c.platform, c.url, c.status, c.views, c.likes, c.comments, c.engagement, c.flags,
            c.thumbnail_url, c.account_handle, c.posted_at, c.created_at, c.show_last,
            b.name as bounty_name, b.mode as bounty_mode, b.multiplier as bounty_multiplier, b.cpm_cents as bounty_cpm_cents, b.platform_values as bounty_platform_values
       from clips c
       left join bounties b on b.id = c.bounty_id
      where c.cycle_id = $1 and c.clipper_id = $2 and c.platform <> 'facebook'
      order by c.views desc, c.created_at desc`,
    [cycle.id, clipperId],
  );
  // A clip the manager chose not to feature is tucked in among the others
  // instead of sitting at its rank; the mark is not passed on to the page.
  const clips = tuckedByViews(rawClips);

  // Their standing + estimated earnings, from the same engine the manager sees.
  let mine = null;
  let rank = null;
  let rosterSize = 0;
  try {
    const pay = await computeCyclePayouts(cycle.id);
    rosterSize = pay.perClipper.length;
    const idx = pay.perClipper.findIndex((p) => p.clipperId === clipperId);
    if (idx >= 0) { mine = pay.perClipper[idx]; rank = idx + 1; }
  } catch { /* payouts unavailable — portal still shows clips */ }

  const { rows: paidRows } = await query(
    `select coalesce(sum(amount_cents),0)::bigint as paid from payouts
      where cycle_id = $1 and clipper_id = $2`,
    [cycle.id, clipperId],
  );

  const approved = clips.filter((c) => c.status === 'approved');
  const { facebook: _fb, ...byPlatform } = mine?.byPlatform || {};
  return {
    cycle,
    clipperName,
    clips,
    byPlatform,
    stats: {
      views: approved.reduce((a, c) => a + Number(c.views), 0),
      approved: approved.length,
      pending: clips.filter((c) => c.status === 'pending').length,
      estimatedCents: mine?.payoutCents ?? 0,
      paidCents: Number(paidRows[0].paid),
      rank,
      rosterSize,
    },
  };
}

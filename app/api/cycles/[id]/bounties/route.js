import { NextResponse } from 'next/server';
import { hasSession } from '../../../../../lib/auth.mjs';
import { query } from '../../../../../lib/db.mjs';
import { bountyRuleLabel } from '../../../../../core/payout.mjs';

export const dynamic = 'force-dynamic';

const clean = (b) => {
  const name = String(b.name || '').trim();
  const mode = b.mode === 'fixed' ? 'fixed' : 'multiplier';
  const mRaw = Number(b.multiplier);
  const multiplier = Math.round(mRaw * 100) / 100;
  const cpmCents = Math.max(0, Math.round((Number(b.cpmDollars) || 0) * 100));
  if (!name) return { error: 'Give the bounty a name (e.g. "great clips").' };
  if (name.length > 40) return { error: 'Keep the name under 40 characters.' };
  if (mode === 'multiplier' && !(Number.isFinite(mRaw) && mRaw >= 1.01 && mRaw <= 10)) {
    return { error: 'The multiplier must be between 1.01 and 10 (2 = double the CPM).' };
  }
  if (mode === 'fixed' && cpmCents <= 0) return { error: 'A fixed-rate bounty needs a CPM above $0.' };
  // Per-platform overrides: blank = use the default. Values are multipliers
  // (1.01–10) or dollars (>0, stored as cents) depending on the mode.
  const PLATFORMS = ['youtube', 'tiktok', 'instagram', 'twitter', 'other'];
  const platformValues = {};
  for (const [plat, raw] of Object.entries(b.platformValues && typeof b.platformValues === 'object' ? b.platformValues : {})) {
    if (!PLATFORMS.includes(plat)) continue;
    const str = String(raw ?? '').trim();
    if (str === '') continue;
    const n = Number(str);
    if (mode === 'multiplier') {
      if (!(Number.isFinite(n) && n >= 1.01 && n <= 10)) return { error: `${plat}: the multiplier must be between 1.01 and 10.` };
      platformValues[plat] = Math.round(n * 100) / 100;
    } else {
      const c = Math.round(n * 100);
      if (!(Number.isFinite(n) && c > 0)) return { error: `${plat}: the CPM must be above $0.` };
      platformValues[plat] = c;
    }
  }
  return { name, mode, multiplier: mode === 'multiplier' ? multiplier : 2, cpmCents, platformValues };
};
/** Bounties only make sense on CPM cycles (pot/placement have no CPM). */
const cpmCycle = async (cycleId) => {
  const { rows } = await query(`select payout_model from cycles where id = $1`, [cycleId]);
  if (!rows[0]) return { error: 'Cycle not found', status: 404 };
  if (rows[0].payout_model !== 'cpm') return { error: 'Bounties work on CPM (pay per 1,000 views) cycles only.', status: 400 };
  return {};
};
const log = (cycleId, field, oldV, newV, note) => query(
  `insert into cycle_changes (cycle_id, field, old_value, new_value, note) values ($1, $2, $3, $4, $5)`,
  [cycleId, field, oldV, newV, note],
);

/** GET — the cycle's bounties with how many clips each has. */
export async function GET(_req, { params }) {
  if (!hasSession()) return NextResponse.json({ ok: false }, { status: 401 });
  const { rows } = await query(
    `select b.id, b.name, b.mode, b.multiplier, b.cpm_cents, b.platform_values, count(c.id)::int as clips
       from bounties b left join clips c on c.bounty_id = b.id
      where b.cycle_id = $1 group by b.id order by b.created_at`,
    [params.id],
  );
  return NextResponse.json({ ok: true, bounties: rows.map((r) => ({ ...r, multiplier: Number(r.multiplier), cpmCents: Number(r.cpm_cents), platformValues: r.platform_values || {} })) });
}

/** POST { name, mode: 'multiplier'|'fixed', multiplier?, cpmDollars? } — create. */
export async function POST(req, { params }) {
  if (!hasSession()) return NextResponse.json({ ok: false }, { status: 401 });
  const v = clean(await req.json().catch(() => ({})));
  if (v.error) return NextResponse.json({ ok: false, error: v.error }, { status: 400 });
  const ok = await cpmCycle(params.id);
  if (ok.error) return NextResponse.json({ ok: false, error: ok.error }, { status: ok.status });
  const { rows } = await query(
    `insert into bounties (cycle_id, name, mode, multiplier, cpm_cents, platform_values) values ($1, $2, $3, $4, $5, $6) returning *`,
    [params.id, v.name, v.mode, v.multiplier, v.cpmCents, JSON.stringify(v.platformValues)],
  );
  await log(params.id, 'bounty', '', `${v.name} ${bountyRuleLabel(v)}`, 'Bounty created');
  return NextResponse.json({ ok: true, bounty: rows[0] });
}

/** PATCH { id, name, mode, multiplier?, cpmDollars? } — edit the rule. */
export async function PATCH(req, { params }) {
  if (!hasSession()) return NextResponse.json({ ok: false }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const v = clean(b);
  if (v.error) return NextResponse.json({ ok: false, error: v.error }, { status: 400 });
  const { rows: before } = await query(`select * from bounties where id = $1 and cycle_id = $2`, [b.id, params.id]);
  if (!before[0]) return NextResponse.json({ ok: false, error: 'Bounty not found' }, { status: 404 });
  await query(
    `update bounties set name = $1, mode = $2, multiplier = $3, cpm_cents = $4, platform_values = $7 where id = $5 and cycle_id = $6`,
    [v.name, v.mode, v.multiplier, v.cpmCents, b.id, params.id, JSON.stringify(v.platformValues)],
  );
  await log(params.id, 'bounty', `${before[0].name} ${bountyRuleLabel(before[0])}`, `${v.name} ${bountyRuleLabel(v)}`, 'Bounty changed — payouts recalculated');
  return NextResponse.json({ ok: true });
}

/** DELETE { id } — remove the bounty; its clips simply go back to the normal rate. */
export async function DELETE(req, { params }) {
  if (!hasSession()) return NextResponse.json({ ok: false }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const { rows } = await query(`delete from bounties where id = $1 and cycle_id = $2 returning name, mode, multiplier, cpm_cents`, [b.id, params.id]);
  if (!rows[0]) return NextResponse.json({ ok: false, error: 'Bounty not found' }, { status: 404 });
  await log(params.id, 'bounty', `${rows[0].name} ${bountyRuleLabel(rows[0])}`, '', 'Bounty removed — its clips pay the normal rate again');
  return NextResponse.json({ ok: true });
}

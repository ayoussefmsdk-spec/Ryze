import { NextResponse } from 'next/server';
import { hasSession } from '../../../../../../lib/auth.mjs';
import { query } from '../../../../../../lib/db.mjs';

export const dynamic = 'force-dynamic';

/** POST { clipIds: [uuid], bountyId: uuid | null } — tag clips with a bounty
 *  (or untag with null). Only clips of THIS cycle; the bounty must be this
 *  cycle's too. Views untouched; money recalculates live. */
export async function POST(req, { params }) {
  if (!hasSession()) return NextResponse.json({ ok: false }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const ids = (Array.isArray(b.clipIds) ? b.clipIds : []).map(String).filter((x) => UUID.test(x)).slice(0, 5000);
  if (!ids.length) return NextResponse.json({ ok: false, error: 'No clips selected' }, { status: 400 });
  const bountyId = b.bountyId ? String(b.bountyId) : null;
  if (bountyId && !UUID.test(bountyId)) return NextResponse.json({ ok: false, error: 'Bounty not found in this cycle' }, { status: 404 });
  let bounty = null;
  if (bountyId) {
    const { rows } = await query(`select id, name from bounties where id = $1 and cycle_id = $2`, [bountyId, params.id]);
    if (!rows[0]) return NextResponse.json({ ok: false, error: 'Bounty not found in this cycle' }, { status: 404 });
    bounty = rows[0];
  }
  const { rowCount } = await query(
    `update clips set bounty_id = $1 where cycle_id = $2 and id = any($3::uuid[])`,
    [bountyId, params.id, ids],
  );
  await query(
    `insert into cycle_changes (cycle_id, field, old_value, new_value, note) values ($1, 'bounty_clips', '', $2, $3)`,
    [params.id, String(rowCount), bounty ? `${rowCount} clip${rowCount === 1 ? '' : 's'} added to bounty “${bounty.name}”` : `${rowCount} clip${rowCount === 1 ? '' : 's'} removed from their bounty`],
  );
  return NextResponse.json({ ok: true, updated: rowCount });
}

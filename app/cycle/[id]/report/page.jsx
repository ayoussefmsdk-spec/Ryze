import { notFound } from 'next/navigation';
import { requireSession } from '../../../../lib/auth.mjs';
import { query } from '../../../../lib/db.mjs';
import { computeCyclePayouts } from '../../../../lib/payouts.mjs';
import { formatCents, bountyRuleLabel } from '../../../../core/payout.mjs';
import PrintButton from '../../../../components/PrintButton.jsx';

export const dynamic = 'force-dynamic';

function nfmt(n) { return Number(n || 0).toLocaleString('en-US'); }

/** Clean printable cycle report — use the button (or Ctrl/Cmd+P) → Save as PDF. */
export default async function ReportPage({ params }) {
  requireSession();

  const cycle = (await query(
    `select cy.*, ca.name as campaign_name from cycles cy
       join campaigns ca on ca.id = cy.campaign_id where cy.id = $1`,
    [params.id],
  )).rows[0];
  if (!cycle) notFound();

  const p = await computeCyclePayouts(params.id);
  // Clips that carry their own rate get no line of their own: they are part of
  // "other clips" in the bounty table.
  const rest = (() => {
    if (!p.noBounty) return null;
    if (!(p.ownRate?.clips > 0)) return p.noBounty;
    const byPlatform = {};
    for (const g of [p.noBounty, p.ownRate]) {
      for (const [pl, d] of Object.entries(g.byPlatform || {})) {
        byPlatform[pl] ??= { clips: 0, views: 0, payoutCents: 0 };
        byPlatform[pl].clips += d.clips; byPlatform[pl].views += d.views; byPlatform[pl].payoutCents += d.payoutCents;
      }
    }
    return { clips: p.noBounty.clips + p.ownRate.clips, views: p.noBounty.views + p.ownRate.views, payoutCents: p.noBounty.payoutCents + p.ownRate.payoutCents, byPlatform };
  })();
  // Partial payouts are normal: sum ALL installments per clipper so the report
  // says exactly how much was paid, not just that "a" payment exists.
  const paid = new Map(
    (await query(
      `select clipper_id, coalesce(sum(amount_cents),0)::bigint as paid_cents, max(paid_at) as last_paid_at
         from payouts where cycle_id = $1 group by clipper_id`,
      [params.id],
    )).rows.map((r) => [r.clipper_id, { paidCents: Number(r.paid_cents), lastAt: r.last_paid_at }]),
  );

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '40px 24px', background: '#fff', color: '#111', minHeight: '100vh' }}>
      <style>{`
        @media print { .no-print { display: none !important; } body { background: #fff; } }
        .rpt-table { border-collapse: collapse; width: 100%; font-size: 14px; }
        .rpt-table th, .rpt-table td { border-bottom: 1px solid #ddd; text-align: left; padding: 8px 10px; }
        .rpt-table th { font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #666; }
        .rpt-num { text-align: right !important; font-variant-numeric: tabular-nums; }
      `}</style>

      <div className="no-print" style={{ marginBottom: 20 }}>
        <PrintButton />
      </div>

      <h1 style={{ margin: '0 0 4px', fontSize: 26 }}>{cycle.campaign_name} — {cycle.name}</h1>
      <div style={{ color: '#555', fontSize: 14, marginBottom: 26 }}>
        {cycle.starts_on} → {cycle.ends_on} · {cycle.status === 'frozen' ? 'Final numbers (tracking stopped)' : 'Interim numbers (cycle still active)'} · Generated {new Date().toLocaleDateString()}
      </div>

      <h2 style={{ fontSize: 17 }}>Summary</h2>
      <table className="rpt-table" style={{ marginBottom: 26 }}>
        <tbody>
          <tr><td>Total views</td><td className="rpt-num">{nfmt(p.totalViews)}</td></tr>
          <tr><td>Total payout</td><td className="rpt-num">{formatCents(p.totalPayoutCents)}</td></tr>
          {Number(cycle.budget_cap_cents) > 0 && (
            <tr><td>Budget / pot</td><td className="rpt-num">{formatCents(cycle.budget_cap_cents)} ({p.budget.pct}% used)</td></tr>
          )}
          <tr><td>Clippers</td><td className="rpt-num">{p.perClipper.length}</td></tr>
          <tr><td>Approved clips</td><td className="rpt-num">{p.perClipper.reduce((a, c) => a + c.clipCount, 0)}</td></tr>
        </tbody>
      </table>

      <h2 style={{ fontSize: 17 }}>By platform</h2>
      <table className="rpt-table" style={{ marginBottom: 26 }}>
        <thead><tr><th>Platform</th><th className="rpt-num">Clips</th><th className="rpt-num">Views</th><th className="rpt-num">Payout</th></tr></thead>
        <tbody>
          {p.perPlatform.map((r) => (
            <tr key={r.platform}>
              <td style={{ textTransform: 'capitalize' }}>{r.platform}</td>
              <td className="rpt-num">{r.clips}</td>
              <td className="rpt-num">{nfmt(r.views)}</td>
              <td className="rpt-num">{r.payoutCents ? formatCents(r.payoutCents) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {(p.perBounty || []).some((b) => b.clips > 0) && (
        <>
          <h2 style={{ fontSize: 17 }}>Bounties</h2>
          <table className="rpt-table" style={{ marginBottom: 26 }}>
            <thead><tr><th>Bounty</th><th>Rule</th><th className="rpt-num">Clips</th><th className="rpt-num">Views</th><th className="rpt-num">Payout</th></tr></thead>
            <tbody>
              {[...p.perBounty.filter((b) => b.clips > 0), ...(rest ? [{ id: 'none', name: 'Other clips (no bounty)', mode: null, byPlatform: rest.byPlatform, clips: rest.clips, views: rest.views, payoutCents: rest.payoutCents }] : [])].map((b) => (
                <tr key={b.id}>
                  <td>
                    {b.mode ? `🏆 ${b.name}` : b.name}
                    {Object.keys(b.byPlatform || {}).length > 0 && (
                      <div style={{ color: '#666', fontSize: 12, marginTop: 2 }}>
                        {Object.entries(b.byPlatform).map(([pl, d]) => `${pl}: ${d.clips} clips · ${nfmt(d.views)} views · ${formatCents(d.payoutCents)}`).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td>
                    {b.mode == null ? 'platform CPM' : bountyRuleLabel(b)}
                    {Object.keys(b.platformValues || {}).length > 0 && (
                      <span style={{ color: '#666' }}> ({Object.keys(b.platformValues).map((pl) => `${pl}: ${bountyRuleLabel(b, pl)}`).join(', ')})</span>
                    )}
                  </td>
                  <td className="rpt-num">{b.clips}</td>
                  <td className="rpt-num">{nfmt(b.views)}</td>
                  <td className="rpt-num">{formatCents(b.payoutCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2 style={{ fontSize: 17 }}>By clipper</h2>
      <table className="rpt-table">
        <thead><tr><th>#</th><th>Clipper</th><th className="rpt-num">Clips</th><th className="rpt-num">Views</th><th className="rpt-num">Payout</th><th>Status</th></tr></thead>
        <tbody>
          {p.perClipper.map((c, i) => {
            const pd = paid.get(c.clipperId);
            return (
              <tr key={c.clipperId}>
                <td>{i + 1}</td>
                <td>{c.name}{c.paymentHandle ? ` (${c.paymentHandle})` : ''}</td>
                <td className="rpt-num">{c.clipCount}</td>
                <td className="rpt-num">{nfmt(c.views)}</td>
                <td className="rpt-num">{formatCents(c.payoutCents)}</td>
                <td>
                  {!pd || pd.paidCents <= 0
                    ? 'unpaid'
                    : pd.paidCents >= c.payoutCents
                      ? `paid ${formatCents(pd.paidCents)} · ${new Date(pd.lastAt).toLocaleDateString()}`
                      : `paid ${formatCents(pd.paidCents)} of ${formatCents(c.payoutCents)} · ${new Date(pd.lastAt).toLocaleDateString()}`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

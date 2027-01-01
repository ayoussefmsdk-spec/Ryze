import { formatCents, bountyRuleLabel } from '../core/payout.mjs';

const PLAT_LABEL = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook', twitter: 'X', other: 'Other' };
const nf = (n) => Number(n || 0).toLocaleString('en-US');
const ruleOf = (b, plat = null) => bountyRuleLabel(b, plat);

/** Two { clips, views, payoutCents, byPlatform } groups added together. */
function addGroups(a, b) {
  const byPlatform = {};
  for (const g of [a, b]) {
    for (const [p, d] of Object.entries(g.byPlatform || {})) {
      byPlatform[p] ??= { clips: 0, views: 0, payoutCents: 0 };
      byPlatform[p].clips += d.clips; byPlatform[p].views += d.views; byPlatform[p].payoutCents += d.payoutCents;
    }
  }
  return { clips: a.clips + b.clips, views: a.views + b.views, payoutCents: a.payoutCents + b.payoutCents, byPlatform };
}

/** Server-safe: each bounty's clips / views / payout per platform, plus the
 *  same for clips on the normal rate — so bounty reach vs normal reach is
 *  always exact. Views are never changed by a bounty; only the rate is. */
export default function BountyBreakdown({ perBounty = [], noBounty = null, ownRate = null, isPot = false, title = '🏆 Bounty breakdown' }) {
  const rows = perBounty.filter((b) => b.clips > 0);
  // Shown only when there are bounties. Clips that carry their own rate are
  // not given a line of their own — they are part of "everything else".
  if (!rows.length || !noBounty) return null;
  const rest = ownRate && ownRate.clips > 0 ? addGroups(noBounty, ownRate) : noBounty;
  const platforms = [...new Set([...rows, rest].flatMap((r) => Object.keys(r.byPlatform || {})))];
  const all = [...rows.map((b) => ({ ...b, label: `🏆 ${b.name}`, rule: ruleOf(b), isBounty: true })),
    { ...rest, label: 'Other clips (no bounty)', rule: '', isBounty: false }];
  const total = {
    clips: all.reduce((a, r) => a + r.clips, 0),
    views: all.reduce((a, r) => a + r.views, 0),
    payoutCents: all.reduce((a, r) => a + r.payoutCents, 0),
  };
  const cell = { padding: '7px 10px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', fontSize: 13 };
  const num = { ...cell, textAlign: 'right' };

  return (
    <div className="card grid" style={{ gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <span className="muted" style={{ fontSize: 12.5 }}>
          clips · views{isPot ? '' : ' · payout'} per platform, by rate — views are the same either way, only the rate differs
        </span>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--line-2)' }}>
              <th style={{ ...cell, textAlign: 'left' }} className="eyebrow">Group</th>
              {platforms.map((p) => <th key={p} style={num} className="eyebrow">{PLAT_LABEL[p] || p}</th>)}
              <th style={num} className="eyebrow">Total</th>
            </tr>
          </thead>
          <tbody>
            {all.map((r) => (
              <tr key={r.label} style={{ borderBottom: '1px solid var(--line)' }}>
                <td style={{ ...cell, fontWeight: 650 }}>
                  {r.label}{r.rule && <span className="muted" style={{ fontWeight: 400, marginLeft: 8, fontFamily: 'var(--mono)', fontSize: 12 }}>{r.rule}</span>}
                </td>
                {platforms.map((p) => {
                  const d = r.byPlatform?.[p];
                  return (
                    <td key={p} style={num}>
                      {d ? (
                        <div className="grid" style={{ gap: 1, justifyItems: 'end' }}>
                          <span>{nf(d.views)} <span className="muted" style={{ fontSize: 11 }}>views</span></span>
                          <span className="muted" style={{ fontSize: 11.5 }}>
                            {d.clips} clip{d.clips === 1 ? '' : 's'}{!isPot && ` · ${formatCents(d.payoutCents)}`}
                            {r.isBounty && ` · ${ruleOf(r, p)}`}
                          </span>
                        </div>
                      ) : <span className="muted">—</span>}
                    </td>
                  );
                })}
                <td style={{ ...num, fontWeight: 650 }}>
                  <div className="grid" style={{ gap: 1, justifyItems: 'end' }}>
                    <span style={{ color: r.isBounty ? 'var(--honey)' : 'var(--text)' }}>{nf(r.views)} <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>views</span></span>
                    <span className="muted" style={{ fontSize: 11.5, fontWeight: 400 }}>{r.clips} clip{r.clips === 1 ? '' : 's'}{!isPot && ` · ${formatCents(r.payoutCents)}`}</span>
                  </div>
                </td>
              </tr>
            ))}
            <tr>
              <td style={{ ...cell, fontWeight: 700 }}>Everything</td>
              {platforms.map((p) => {
                const v = all.reduce((a, r) => a + (r.byPlatform?.[p]?.views || 0), 0);
                const c = all.reduce((a, r) => a + (r.byPlatform?.[p]?.clips || 0), 0);
                return <td key={p} style={{ ...num, fontWeight: 650 }}>{nf(v)} <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>· {c} clip{c === 1 ? '' : 's'}</span></td>;
              })}
              <td style={{ ...num, fontWeight: 700 }}>{nf(total.views)} <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>· {total.clips} clips{!isPot && ` · ${formatCents(total.payoutCents)}`}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

import Link from 'next/link';
import { requireSession } from '../../lib/auth.mjs';
import { getSystemStatus } from '../../lib/system.mjs';
import Shell from '../../components/Shell.jsx';
import ApifyCapEditor from '../../components/ApifyCapEditor.jsx';
import ApifyRateEditor from '../../components/ApifyRateEditor.jsx';
import ScraperTest from '../../components/ScraperTest.jsx';
import BackupPanel from '../../components/BackupPanel.jsx';

export const dynamic = 'force-dynamic';

function Dot({ ok, label, warn }) {
  const color = warn ? 'var(--warn)' : ok ? 'var(--good)' : 'var(--crit)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 2px', borderTop: '1px solid var(--line)' }}>
      <span style={{ width: 9, height: 9, borderRadius: 999, background: color, flexShrink: 0 }} />
      <span>{label}</span>
      <span style={{ marginLeft: 'auto', color, fontFamily: 'var(--mono)', fontSize: 13 }}>
        {warn ? 'check' : ok ? 'connected' : 'missing'}
      </span>
    </div>
  );
}

export default async function SystemPage() {
  requireSession();
  let s = null; let error = null;
  try { s = await getSystemStatus(); } catch (e) { error = e.message; }

  const capPct = s ? Math.min(100, Math.round((s.paidChecksToday / Math.max(1, s.apifyDailyCap)) * 100)) : 0;

  return (
    <Shell breadcrumb={<span style={{ fontSize: 14, fontWeight: 600 }}>System</span>}>
      <div className="grid" style={{ gap: 20, maxWidth: 720 }}>
        <div>
          <div className="eyebrow">Health &amp; controls</div>
          <h1>System</h1>
          <p className="muted" style={{ fontSize: 14, margin: '4px 0 0' }}>Integrations, spend guard, and the automatic checker at a glance.</p>
        </div>

        {error && <div className="card" style={{ borderColor: 'var(--crit)' }}><p className="muted">{error}</p></div>}

        {s && <BackupPanel lastBackupAt={s.lastBackupAt} />}

        <ScraperTest />

        {s && (
          <>
            <div className="card grid" style={{ gap: 0 }}>
              <h2 style={{ margin: '0 0 4px' }}>Integrations</h2>
              <Dot ok={s.dbOk} label="Database (Postgres)" />
              <Dot ok={s.youtubeKey} label="YouTube Data API key" />
              <Dot ok={s.apifyToken && !s.apifyFailing} warn={s.apifyToken && s.apifyFailing} label="Apify token (TikTok / Instagram)" />
              {s.apifyFailing && (
                <div style={{ borderTop: '1px solid var(--line)', padding: '10px 2px', fontSize: 13 }}>
                  <span style={{ color: 'var(--crit)', fontWeight: 650 }}>⚠ Apify's last call failed</span>
                  <span className="muted"> ({new Date(s.apifyErrorAt).toLocaleString()})</span>
                  <div className="muted" style={{ marginTop: 4 }}>{s.apifyError}</div>
                  <div className="muted" style={{ marginTop: 4 }}>
                    TikTok/IG numbers may be stale until it recovers — clips are never zeroed: bad fetches are
                    caught, last good numbers are kept, and affected clips get a "stats glitch" flag.
                  </div>
                </div>
              )}
              {!s.apifyFailing && s.apifyOkAt && (
                <div className="muted" style={{ borderTop: '1px solid var(--line)', padding: '8px 2px', fontSize: 12.5 }}>
                  Last successful Apify call: {new Date(s.apifyOkAt).toLocaleString()}
                </div>
              )}
            </div>

            <div className="card grid" style={{ gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0 }}>Apify spend guard</h2>
                <span className="muted" style={{ fontSize: 13, marginLeft: 'auto' }}>{s.paidChecksToday} / {s.apifyDailyCap} paid checks today</span>
              </div>
              <div style={{ height: 9, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden' }}>
                <div style={{ width: `${capPct}%`, height: '100%', background: capPct >= 90 ? 'var(--crit)' : 'var(--honey)' }} />
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="muted" style={{ fontSize: 13 }}>Daily cap (hard stop on paid TikTok/IG checks):</span>
                <ApifyCapEditor current={s.apifyDailyCap} />
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                <span className="muted" style={{ fontSize: 13 }}>Cost per 1,000 paid checks (for Spending estimates):</span>
                <ApifyRateEditor currentCents={s.apifyCentsPer1k} />
              </div>
              <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
                Tune the rate to match your real bill: open your Apify console, divide what it says you've
                spent by the paid checks the <Link href="/spending">Spending hub</Link> counted for the same
                period, and save the result here. Small runs cost more per check (startup overhead), big
                daily batches cost less — re-check after a week of real usage.
              </p>
            </div>

            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
              {[
                ['Active cycles', s.activeCycles],
                ['On auto-check', s.scheduledCycles],
                ['Live viewer codes', s.liveViewerCodes],
                ['Last check', s.lastCheckAt ? new Date(s.lastCheckAt).toLocaleString() : 'never'],
              ].map(([k, v]) => (
                <div key={k} className="card" style={{ padding: '13px 16px' }}>
                  <div className="eyebrow" style={{ letterSpacing: '0.08em' }}>{k}</div>
                  <div style={{ fontSize: 18, fontWeight: 680, marginTop: 4 }}>{v}</div>
                </div>
              ))}
            </div>

            <div className="card grid" style={{ gap: 8 }}>
              <h2 style={{ margin: 0 }}>Automatic checker</h2>
              <p className="muted" style={{ fontSize: 14, margin: 0 }}>
                YOU decide how many checks run and when — per cycle, per platform, in the cycle's timezone
                (e.g. 10× a day for YouTube, 1× a day at 18:00 for TikTok/IG). Set it when creating a cycle
                or any time in <Link href="/campaigns">Cycle settings</Link>. The "every 5 minutes" part is
                just the alarm clock: the app wakes up, looks at each cycle's schedule, and only actually
                checks when one of YOUR scheduled times has arrived. Frozen cycles are skipped.
              </p>
              <p className="muted" style={{ fontSize: 14, margin: 0 }}>
                <strong style={{ color: 'var(--text)' }}>What's a “paid check”?</strong> One TikTok or Instagram
                clip having its views fetched once through Apify — currently estimated at
                ${(s.apifyCentsPer1k / 100).toFixed(2)} per 1,000 checks (editable above, so the estimate always
                matches your real Apify bill). YouTube checks are free through Google's API. The daily cap above
                is a hard stop so a busy cycle can never run up a surprise bill; see
                the <Link href="/spending">Spending hub</Link> for exact numbers.
              </p>
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}

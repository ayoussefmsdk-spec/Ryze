'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { bountyRuleLabel } from '../core/payout.mjs';

/** Bounties for a CPM cycle: a named rate boost ("great clips ×2", or a
 *  fixed CPM). Tag clips from the gallery; money recalculates live. */
export default function BountyEditor({ cycleId, bounties = [] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [mode, setMode] = useState('multiplier');
  const [multiplier, setMultiplier] = useState('2');
  const [cpm, setCpm] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function call(method, body) {
    setBusy(true); setMsg('');
    try {
      const r = await fetch(`/api/cycles/${cycleId}/bounties`, {
        method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(`✗ ${d.error || 'Failed'}`); setBusy(false); return false; }
      router.refresh();
      setBusy(false);
      return true;
    } catch {
      setMsg('✗ Lost the connection — try again.');
      setBusy(false);
      return false;
    }
  }

  async function add() {
    if (await call('POST', { name, mode, multiplier, cpmDollars: cpm })) {
      setName(''); setMultiplier('2'); setCpm('');
      setMsg('✓ Bounty created — tag clips from the gallery (Select → 🏆 Add to bounty).');
    }
  }

  async function remove(b) {
    if (!window.confirm(`Remove bounty “${b.name}”? Its ${b.clips ?? ''} clips go back to the normal rate (views untouched).`)) return;
    await call('DELETE', { id: b.id });
  }

  return (
    <div className="grid" style={{ gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span className="muted" style={{ fontSize: 13 }}>🏆 Bounties — a better rate for chosen clips (views count as normal)</span>
      </div>
      {bounties.length > 0 && (
        <div className="grid" style={{ gap: 4 }}>
          {bounties.map((b) => (
            <div key={b.id} style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13, padding: '6px 10px', borderRadius: 9, background: 'var(--surface-2)' }}>
              <span style={{ fontWeight: 650 }}>🏆 {b.name}</span>
              <span style={{ fontFamily: 'var(--mono)', color: 'var(--honey)' }}>{bountyRuleLabel(b)}</span>
              {b.clips != null && <span className="muted">{b.clips} clip{b.clips === 1 ? '' : 's'}</span>}
              <button className="btn secondary" disabled={busy} onClick={() => remove(b)}
                style={{ marginLeft: 'auto', padding: '2px 9px', fontSize: 12, color: 'var(--crit)' }}>Remove</button>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input className="field" style={{ width: 170, padding: '7px 10px', fontSize: 13 }} placeholder="Name, e.g. great clips"
          value={name} onChange={(e) => setName(e.target.value)} />
        <select className="field" style={{ width: 150, padding: '7px 10px', fontSize: 13 }} value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="multiplier">× the platform CPM</option>
          <option value="fixed">fixed CPM ($)</option>
        </select>
        {mode === 'multiplier'
          ? <input className="field" style={{ width: 80, padding: '7px 10px', fontSize: 13 }} inputMode="decimal" title="multiplier, e.g. 2 = double" value={multiplier} onChange={(e) => setMultiplier(e.target.value)} />
          : <input className="field" style={{ width: 90, padding: '7px 10px', fontSize: 13 }} inputMode="decimal" placeholder="$ / 1,000" value={cpm} onChange={(e) => setCpm(e.target.value)} />}
        <button className="btn secondary" disabled={busy || !name.trim()} onClick={add} style={{ padding: '6px 12px', fontSize: 13 }}>
          {busy ? '…' : '+ Add bounty'}
        </button>
      </div>
      {msg && <div style={{ fontSize: 12.5, color: msg.startsWith('✓') ? 'var(--good)' : 'var(--crit)' }}>{msg}</div>}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { bountyRuleLabel } from '../core/payout.mjs';

// Facebook included on purpose: untagged FB clips pay the cycle's Facebook
// CPM (usually $0), but a bounty can give chosen FB clips a real rate.
const PLATFORMS = ['youtube', 'tiktok', 'instagram', 'facebook', 'twitter', 'other'];
const PLAT_LABEL = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook', twitter: 'X', other: 'Other' };

/** One bounty's form (create or edit): default rule + optional per-platform values. */
function BountyForm({ initial = null, busy, onSave, onCancel }) {
  const [name, setName] = useState(initial?.name || '');
  const [mode, setMode] = useState(initial?.mode || 'multiplier');
  const [multiplier, setMultiplier] = useState(initial ? (Number(initial.multiplier) > 1 ? String(initial.multiplier) : '') : '2');
  const [cpm, setCpm] = useState(initial?.mode === 'fixed' && initial.cpmCents > 0 ? String(initial.cpmCents / 100) : '');
  const [perPlatform, setPerPlatform] = useState(Object.keys(initial?.platformValues || {}).length > 0);
  const [pv, setPv] = useState(() => Object.fromEntries(PLATFORMS.map((p) => {
    const v = initial?.platformValues?.[p];
    return [p, v == null ? '' : String(initial.mode === 'fixed' ? v / 100 : v)];
  })));
  const isFixed = mode === 'fixed';

  function submit() {
    onSave({
      name, mode, multiplier, cpmDollars: cpm,
      platformValues: perPlatform ? pv : {},
    });
  }

  return (
    <div className="grid" style={{ gap: 8, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--line-2)' }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input className="field" style={{ width: 170, padding: '7px 10px', fontSize: 13 }} placeholder="Name, e.g. great clips"
          value={name} onChange={(e) => setName(e.target.value)} />
        <select className="field" style={{ width: 160, padding: '7px 10px', fontSize: 13 }} value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="multiplier">× the platform CPM</option>
          <option value="fixed">fixed CPM ($)</option>
        </select>
        {isFixed
          ? <input className="field" style={{ width: 110, padding: '7px 10px', fontSize: 13 }} inputMode="decimal" placeholder={perPlatform ? 'default (optional)' : '$ / 1,000'} title="default fixed CPM — optional when per-platform values are set" value={cpm} onChange={(e) => setCpm(e.target.value)} />
          : <input className="field" style={{ width: 110, padding: '7px 10px', fontSize: 13 }} inputMode="decimal" placeholder={perPlatform ? 'default (optional)' : '×, e.g. 2'} title="default multiplier, e.g. 2 = double — optional when per-platform values are set" value={multiplier} onChange={(e) => setMultiplier(e.target.value)} />}
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12.5, whiteSpace: 'nowrap' }}>
          <input type="checkbox" checked={perPlatform} onChange={(e) => setPerPlatform(e.target.checked)} /> different per platform
        </label>
      </div>
      {perPlatform && (
        <div className="grid" style={{ gap: 5 }}>
          <span className="muted" style={{ fontSize: 12 }}>
            {isFixed ? 'CPM per platform ($ / 1,000 views)' : 'Multiplier per platform'} — blank or 0 = the default above; with no default, that platform just pays its normal rate.
          </span>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 6 }}>
            {PLATFORMS.map((p) => (
              <label key={p} className="grid" style={{ gap: 2 }}>
                <span className="muted" style={{ fontSize: 11 }}>{PLAT_LABEL[p]}</span>
                <input className="field" style={{ padding: '5px 8px', fontSize: 12.5 }} inputMode="decimal"
                  placeholder={isFixed ? (cpm || 'default') : (multiplier || 'default')}
                  value={pv[p]} onChange={(e) => setPv({ ...pv, [p]: e.target.value })} />
              </label>
            ))}
          </div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn" disabled={busy || !name.trim()} onClick={submit} style={{ padding: '6px 12px', fontSize: 13 }}>
          {busy ? '…' : initial ? 'Save changes' : '+ Add bounty'}
        </button>
        {onCancel && <button className="btn secondary" disabled={busy} onClick={onCancel} style={{ padding: '6px 12px', fontSize: 13 }}>Cancel</button>}
      </div>
    </div>
  );
}

/** Bounties for a CPM cycle: a named rate boost ("great clips ×2", or a fixed
 *  CPM, optionally different per platform). Tag clips from the gallery. */
export default function BountyEditor({ cycleId, bounties = [] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(null); // bounty id being edited
  const [adding, setAdding] = useState(false);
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

  async function create(form) {
    if (await call('POST', form)) { setAdding(false); setMsg('✓ Bounty created — tag clips from the gallery (☐ Select → 🏆 Add to bounty).'); }
  }
  async function save(id, form) {
    if (await call('PATCH', { id, ...form })) { setEditing(null); setMsg('✓ Saved — payouts recalculated.'); }
  }
  async function remove(b) {
    if (!window.confirm(`Remove bounty “${b.name}”? Its live clips go back to the normal rate (views untouched).`)) return;
    await call('DELETE', { id: b.id });
  }

  const perPlatformText = (b) => {
    const pv = b.platformValues || {};
    const keys = Object.keys(pv);
    if (!keys.length) return null;
    return PLATFORMS.map((p) => `${PLAT_LABEL[p]} ${bountyRuleLabel(b, p)}`).join(' · ');
  };

  return (
    <div className="grid" style={{ gap: 8 }}>
      <span className="muted" style={{ fontSize: 13 }}>🏆 Bounties — a better rate for chosen clips (views count as normal)</span>
      {bounties.length > 0 && (
        <div className="grid" style={{ gap: 5 }}>
          {bounties.map((b) => (
            editing === b.id ? (
              <BountyForm key={b.id} initial={b} busy={busy} onSave={(f) => save(b.id, f)} onCancel={() => setEditing(null)} />
            ) : (
              <div key={b.id} className="grid" style={{ gap: 2, padding: '6px 10px', borderRadius: 9, background: 'var(--surface-2)' }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 650 }}>🏆 {b.name}</span>
                  <span style={{ fontFamily: 'var(--mono)', color: 'var(--honey)' }}>{bountyRuleLabel(b)}</span>
                  {b.clips != null && <span className="muted">{b.clips} live clip{b.clips === 1 ? '' : 's'}</span>}
                  <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 6 }}>
                    <button className="btn secondary" disabled={busy} onClick={() => { setEditing(b.id); setAdding(false); setMsg(''); }} style={{ padding: '2px 9px', fontSize: 12 }}>Edit</button>
                    <button className="btn secondary" disabled={busy} onClick={() => remove(b)} style={{ padding: '2px 9px', fontSize: 12, color: 'var(--crit)' }}>Remove</button>
                  </span>
                </div>
                {perPlatformText(b) && <div className="muted" style={{ fontSize: 11.5 }}>{perPlatformText(b)}</div>}
              </div>
            )
          ))}
        </div>
      )}
      {adding
        ? <BountyForm busy={busy} onSave={create} onCancel={() => setAdding(false)} />
        : <div><button className="btn secondary" disabled={busy} onClick={() => { setAdding(true); setEditing(null); setMsg(''); }} style={{ padding: '6px 12px', fontSize: 13 }}>+ Add bounty</button></div>}
      {msg && <div style={{ fontSize: 12.5, color: msg.startsWith('✓') ? 'var(--good)' : 'var(--crit)' }}>{msg}</div>}
    </div>
  );
}

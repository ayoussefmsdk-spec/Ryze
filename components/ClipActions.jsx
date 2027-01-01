'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** allowCpm: the cycle pays per 1,000 views, so one clip can carry its own CPM. */
export default function ClipActions({ clip, compact = false, allowCpm = false }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [editingViews, setEditingViews] = useState(false);
  const [views, setViews] = useState(String(clip.views ?? 0));
  const [likes, setLikes] = useState(clip.likes == null ? '' : String(clip.likes));
  const [comments, setComments] = useState(clip.comments == null ? '' : String(clip.comments));
  const [lock, setLock] = useState(Boolean(clip.views_locked));
  const [editingCpm, setEditingCpm] = useState(false);
  const [cpm, setCpm] = useState(clip.cpm_override_cents == null ? '' : (Number(clip.cpm_override_cents) / 100).toFixed(2));
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const locked = Boolean(clip.views_locked);
  const hasOwnCpm = clip.cpm_override_cents != null;

  function saveCpm(clear = false) {
    if (clear) { setCpm(''); setEditingCpm(false); return act({ action: 'setCpm', cpmCents: null }); }
    const dollars = Number(String(cpm).replace(',', '.').replace(/[^0-9.]/g, ''));
    if (String(cpm).trim() === '' || !Number.isFinite(dollars)) { setErr('Type the CPM in dollars, e.g. 2.50'); return undefined; }
    setEditingCpm(false);
    return act({ action: 'setCpm', cpmCents: Math.round(dollars * 100) });
  }

  async function act(body) {
    setBusy(true);
    setErr('');
    setNote('');
    const res = await fetch(`/api/clips/${clip.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) setErr(d.error || 'Failed');
    else if (body.action === 'recheck' && d.clip) {
      // A recheck must never be silent — and never claim the source "answered"
      // when the fetch actually FAILED (fetch_failed / removed flag came back).
      const nv = Number(d.clip.views);
      const ov = Number(clip.views);
      const failedFlag = (d.clip.flags || []).find((f) => f === 'fetch_failed' || f === 'removed');
      if (failedFlag && nv === ov) {
        setErr(failedFlag === 'removed'
          ? '✗ the source says this post doesn’t exist (anymore) — check the link.'
          : '✗ check FAILED — the source didn’t return this post. Numbers are unchanged, not confirmed.');
      } else if (nv === ov && clip.platform === 'facebook' && nv === 0) {
        // The reel was read but came back without a play count.
        setErr('⚠ Facebook returned this post without a play count. If it is a reel, open the link to check it still plays; if the number is visible there, type it with Set stats.');
      } else {
        setNote(nv === ov
          ? `✓ checked — the source reported ${nv.toLocaleString('en-US')} views again (no change). If the real number is higher, the fetch source is under-reporting this post.`
          : `✓ updated: ${ov.toLocaleString('en-US')} → ${nv.toLocaleString('en-US')} views`);
      }
    }
    router.refresh();
  }

  async function del() {
    if (!window.confirm('Delete this clip entirely?')) return;
    setBusy(true);
    await fetch(`/api/clips/${clip.id}`, { method: 'DELETE' });
    setBusy(false);
    router.refresh();
  }

  const btn = { padding: '4px 10px', fontSize: 12.5 };

  return (
    <div className="grid" style={{ gap: 6 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {clip.status === 'pending' && (
          <>
            <button className="btn" style={btn} disabled={busy} onClick={() => act({ action: 'approve' })}>Approve</button>
            <button className="btn secondary" style={btn} disabled={busy} onClick={() => act({ action: 'reject' })}>Reject</button>
          </>
        )}
        {clip.status === 'approved' && !compact && (
          <button className="btn secondary" style={btn} disabled={busy} onClick={() => act({ action: 'reject' })}>Un-approve</button>
        )}
        {clip.status === 'rejected' && (
          <button className="btn secondary" style={btn} disabled={busy} onClick={() => act({ action: 'approve' })}>Approve after all</button>
        )}
        {['tiktok', 'instagram', 'facebook', 'youtube'].includes(clip.platform) && !locked && (
          <button className="btn secondary" style={btn} disabled={busy} onClick={() => act({ action: 'recheck' })}>
            {busy ? '…' : 'Recheck'}
          </button>
        )}
        {clip.flags?.includes('unknown_account') && clip.account_handle && (
          <button className="btn secondary" style={{ ...btn, color: 'var(--good)' }} disabled={busy}
            title={`Link @${clip.account_handle} to this clipper and clear the flag`}
            onClick={() => act({ action: 'trustAccount' })}>
            ✓ Trust @{clip.account_handle}
          </button>
        )}
        {editingViews ? (
          <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <input className="field" style={{ width: 96, padding: '4px 8px' }} inputMode="numeric" placeholder="views" title="views" value={views} onChange={(e) => setViews(e.target.value)} />
            <input className="field" style={{ width: 76, padding: '4px 8px' }} inputMode="numeric" placeholder="likes" title="likes (optional)" value={likes} onChange={(e) => setLikes(e.target.value)} />
            <input className="field" style={{ width: 86, padding: '4px 8px' }} inputMode="numeric" placeholder="comments" title="comments (optional)" value={comments} onChange={(e) => setComments(e.target.value)} />
            <label style={{ display: 'inline-flex', gap: 5, alignItems: 'center', fontSize: 12.5, whiteSpace: 'nowrap' }}
              title="Locked views are final: checks and scans never change them until you unlock">
              <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} /> 🔒 lock
            </label>
            <button className="btn" style={btn} disabled={busy} onClick={() => { act({ action: 'setViews', views: Number(views), likes, comments, lock }); setEditingViews(false); }}>Save</button>
            <button className="btn secondary" style={btn} onClick={() => setEditingViews(false)}>×</button>
          </span>
        ) : (
          <button className="btn secondary" style={btn} onClick={() => { setLock(locked); setEditingViews(true); }}>Set stats</button>
        )}
        {!compact && !editingViews && (
          <button className="btn secondary" style={{ ...btn, color: locked ? 'var(--honey)' : undefined }} disabled={busy}
            title={locked ? 'Let checks and scans update this clip’s views again' : 'Keep the views exactly as they are now — checks and scans will never change them'}
            onClick={() => act({ action: 'lockViews', locked: !locked })}>
            {locked ? '🔓 Unlock views' : '🔒 Lock views'}
          </button>
        )}
        {allowCpm && !compact && (editingCpm ? (
          <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: 12.5 }}>$</span>
            <input className="field" style={{ width: 80, padding: '4px 8px' }} inputMode="decimal" placeholder="2.50" title="this clip's own CPM, in dollars per 1,000 views"
              value={cpm} onChange={(e) => setCpm(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') saveCpm(); }} autoFocus />
            <span className="muted" style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>per 1,000 views</span>
            <button className="btn" style={btn} disabled={busy} onClick={() => saveCpm()}>Save</button>
            {hasOwnCpm && <button className="btn secondary" style={btn} disabled={busy} onClick={() => saveCpm(true)}>Back to normal rate</button>}
            <button className="btn secondary" style={btn} onClick={() => setEditingCpm(false)}>×</button>
          </span>
        ) : (
          <button className="btn secondary" style={{ ...btn, color: hasOwnCpm ? 'var(--honey)' : undefined }} disabled={busy}
            title="Pay THIS clip at its own CPM instead of the platform's rate or its bounty"
            onClick={() => { setErr(''); setEditingCpm(true); }}>
            {hasOwnCpm ? `💲 Own CPM $${(Number(clip.cpm_override_cents) / 100).toFixed(2)}` : '💲 Own CPM'}
          </button>
        ))}
        {!compact && (
          <button className="btn secondary" style={{ ...btn, color: clip.show_last ? 'var(--honey)' : undefined }} disabled={busy}
            title={clip.show_last
              ? 'List this clip by its real rank again on the links you share'
              : 'On the links you share (viewer room, clipper links), place this clip among the others a little below the middle instead of at its rank, and never name it as the top clip. It is still shown and still counted.'}
            onClick={() => act({ action: 'showLast', on: !clip.show_last })}>
            {clip.show_last ? '↑ Show by rank on shared links' : '↓ Mix into the list on shared links'}
          </button>
        )}
        <button className="btn secondary" style={{ ...btn, color: 'var(--crit)' }} disabled={busy} onClick={del}>Delete</button>
      </div>
      {locked && !compact && (
        <div className="muted" style={{ fontSize: 12.5 }}>
          🔒 Views locked at {Number(clip.views || 0).toLocaleString('en-US')} — checks and scans skip this clip (no cost) until you unlock it. To change the number, use Set stats.
        </div>
      )}
      {clip.show_last && !compact && (
        <div className="muted" style={{ fontSize: 12.5 }}>
          ↓ On the links you share, this clip sits among the others a little below the middle (the same spot on every visit) instead of at its rank, and is never named as the top clip. Nothing marks it there; its view count shows on its card and it still counts in every total. Only you see this note.
        </div>
      )}
      {hasOwnCpm && allowCpm && !compact && (
        <div className="muted" style={{ fontSize: 12.5 }}>
          💲 This clip pays its own rate (${(Number(clip.cpm_override_cents) / 100).toFixed(2)} per 1,000 views) instead of the platform rate{clip.bounty_name ? ' or its bounty' : ''}. Its views still count everywhere as usual.
        </div>
      )}
      {err && <div style={{ color: 'var(--crit)', fontSize: 12.5 }}>{err}</div>}
      {note && <div style={{ color: 'var(--good)', fontSize: 12.5 }}>{note}</div>}
    </div>
  );
}

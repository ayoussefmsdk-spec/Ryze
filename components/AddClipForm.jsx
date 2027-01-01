'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { extractClipLinks, MAX_BULK_LINKS } from '../core/platform.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function AddClipForm({ cycleId, members }) {
  const router = useRouter();
  const [clipperId, setClipperId] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // {kind, text}
  // "Paste several links": many clips in one go (a clipper's whole list).
  const [bulk, setBulk] = useState(false);
  const [text, setText] = useState('');
  const [bulkRes, setBulkRes] = useState(null); // { added, skipped: [{url, reason}], checkBusy, overLimit }
  const [reading, setReading] = useState(null); // progress text while the numbers are read
  const [readDone, setReadDone] = useState(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const links = useMemo(() => extractClipLinks(text), [text]);
  const sending = links.slice(0, MAX_BULK_LINKS);

  // The numbers are read by a background run on the server; this only watches it.
  async function follow(runId) {
    setReading('Reading their views…');
    for (let i = 0; i < 600 && alive.current; i++) {
      await sleep(3000);
      let run = null;
      try {
        const r = await fetch(`/api/cycles/${cycleId}/check?run=${runId}`, { cache: 'no-store' });
        run = (await r.json()).run;
      } catch { /* keep trying — the run carries on regardless */ }
      if (!alive.current) return;
      if (!run) continue;
      if (run.status === 'running') { setReading(run.progress || 'Reading their views…'); continue; }
      setReading(null);
      setReadDone(run.status === 'done'
        ? { ok: true, ...run.result }
        : { ok: false, error: run.error || 'The read was interrupted — press “Check now” on the cycle to finish it.' });
      router.refresh();
      return;
    }
  }

  async function submitBulk() {
    if (!clipperId || !sending.length || busy) return;
    setBusy(true);
    setMsg(null); setBulkRes(null); setReadDone(null);
    let d = null;
    try {
      const res = await fetch(`/api/cycles/${cycleId}/clips`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ clipperId, urls: sending }),
      });
      d = await res.json().catch(() => null);
      if (!res.ok || !d?.ok) {
        setMsg({ kind: 'err', text: d?.error || 'Could not add the links.' });
        setBusy(false);
        return;
      }
    } catch {
      setMsg({ kind: 'err', text: 'Lost the connection while adding. Refresh the page to see what made it in, then paste the list again — links already in are skipped, never doubled.' });
      setBusy(false);
      router.refresh();
      return;
    }
    setBusy(false);
    setBulkRes(d);
    if (d.added) setText('');
    router.refresh();
    if (d.run) follow(d.run.id);
  }

  async function submit(e, confirmDuplicate = false) {
    e?.preventDefault();
    if (!clipperId || !url.trim()) return;
    setBusy(true);
    if (!confirmDuplicate) setMsg(null);
    const res = await fetch(`/api/cycles/${cycleId}/clips`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clipperId, url, confirmDuplicate }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) {
      setUrl('');
      setMsg({ kind: 'ok', text: '✓ Clip added to Pending.' });
      router.refresh();
    } else if (d.code === 'duplicate') {
      const st = d.existing?.status ? ` — status: ${d.existing.status}` : '';
      setMsg({
        kind: 'dup',
        link: d.existing?.url || null,
        text: d.existing?.sameClipper
          ? `This clipper already submitted this clip${st}. Add anyway?`
          : `⚠️ Already submitted by ${d.existing?.clipperName || 'another clipper'}${st}. Add anyway (it will be flagged)?`,
      });
    } else if (d.code === 'deleted_before') {
      setMsg({
        kind: 'dup',
        text: '⚠️ You deleted this exact clip from this cycle before. Add it back (it will be flagged)?',
      });
    } else {
      setMsg({ kind: 'err', text: d.error || 'Could not add the clip.' });
    }
  }

  return (
    <form className="grid" style={{ gap: 8 }} onSubmit={submit}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <select className="field" style={{ maxWidth: 200 }} value={clipperId} onChange={(e) => setClipperId(e.target.value)}>
          <option value="">Clipper…</option>
          {members.map((m) => <option key={m.clipper_id} value={m.clipper_id}>{m.name}</option>)}
        </select>
        <input className="field" style={{ flex: 1, minWidth: 220 }} placeholder="Paste a clip link (platform auto-detected)" value={url} onChange={(e) => { setUrl(e.target.value); setMsg(null); }} />
        <button className="btn" type="submit" disabled={busy || !clipperId || !url.trim()}>
          {busy && !bulk ? 'Adding…' : '+ Add clip'}
        </button>
      </div>
      <div>
        <button type="button" onClick={() => setBulk((v) => !v)}
          style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'var(--honey)', fontSize: 13 }}>
          {bulk ? '− Hide' : '+ Paste several links at once'}
        </button>
      </div>
      {bulk && (
        <div className="grid" style={{ gap: 8 }}>
          <textarea className="field" rows={6} value={text} onChange={(e) => setText(e.target.value)}
            style={{ width: '100%', fontSize: 13, fontFamily: 'var(--mono)', resize: 'vertical' }}
            placeholder={'Paste all the links here — one per line, or a whole message from the clipper: the links are picked out automatically.\nWorks for every platform, including Facebook share links (facebook.com/share/r/…).'} />
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn" type="button" onClick={submitBulk} disabled={busy || !clipperId || !sending.length}>
              {busy ? 'Adding…' : `+ Add ${sending.length || ''} clip${sending.length === 1 ? '' : 's'}`}
            </button>
            <span className="muted" style={{ fontSize: 12.5 }}>
              {!clipperId ? 'Pick the clipper above first.'
                : links.length ? `${links.length} link${links.length === 1 ? '' : 's'} found${links.length > MAX_BULK_LINKS ? ` — the first ${MAX_BULK_LINKS} are added; paste the rest after` : ''}. They go to Pending and their views are read right away.`
                  : 'No links yet.'}
            </span>
          </div>
          {bulkRes && (
            <div className="grid" style={{ gap: 6, fontSize: 13.5 }}>
              <div>
                <b style={{ color: bulkRes.added ? 'var(--good)' : 'var(--text)' }}>✓ {bulkRes.added} added to Pending</b>
                {bulkRes.skipped?.length > 0 && <span> · {bulkRes.skipped.length} not added</span>}
                {bulkRes.checkBusy && <span className="muted"> · a check is already running on this cycle — their views come with the next check</span>}
              </div>
              {reading && <div className="muted" style={{ fontSize: 12.5 }}>⏳ {reading} You can keep working — this runs on the server.</div>}
              {readDone && (
                <div style={{ fontSize: 12.5, color: readDone.ok ? 'var(--good)' : 'var(--crit)' }}>
                  {readDone.ok
                    ? `✓ Views read for ${readDone.checked ?? 0} clip${readDone.checked === 1 ? '' : 's'}${readDone.failed ? ` · ${readDone.failed} could not be read (flagged — open them to see why)` : ''}${readDone.skipped ? ` · ${readDone.skipped} waiting (daily paid-check cap)` : ''}`
                    : `✗ ${readDone.error}`}
                </div>
              )}
              {bulkRes.skipped?.length > 0 && (
                <details>
                  <summary style={{ cursor: 'pointer', fontSize: 12.5 }} className="muted">Show the {bulkRes.skipped.length} that were not added, and why</summary>
                  <div className="grid" style={{ gap: 3, marginTop: 6, maxHeight: 220, overflowY: 'auto' }}>
                    {bulkRes.skipped.map((x) => (
                      <div key={x.url} style={{ fontSize: 12.5 }}>
                        <a href={x.url} target="_blank" rel="noreferrer" style={{ fontFamily: 'var(--mono)' }}>{x.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 58)}</a>
                        <span className="muted"> — {x.reason}</span>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
        </div>
      )}
      {msg && (
        <div style={{ fontSize: 13.5, color: msg.kind === 'ok' ? 'var(--good)' : msg.kind === 'err' ? 'var(--crit)' : 'var(--text)' }}>
          {msg.text}
          {msg.kind === 'dup' && msg.link && (
            <a href={msg.link} target="_blank" rel="noreferrer" style={{ marginLeft: 8, fontSize: 12.5 }}>see the existing one ↗</a>
          )}
          {msg.kind === 'dup' && (
            <span style={{ marginLeft: 10, display: 'inline-flex', gap: 8 }}>
              <button className="btn secondary" style={{ padding: '4px 10px' }} type="button" onClick={(e) => submit(e, true)}>Yes, add flagged</button>
              <button className="btn secondary" style={{ padding: '4px 10px' }} type="button" onClick={() => setMsg(null)}>Cancel</button>
            </span>
          )}
        </div>
      )}
    </form>
  );
}

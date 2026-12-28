import { NextResponse } from 'next/server';
import { hasSession } from '../../../../../lib/auth.mjs';
import { ingestScannedClip } from '../../../../../lib/scan.mjs';
import { startScanRun, getScanRun } from '../../../../../lib/scanRuns.mjs';
import { MAX_SCAN_POSTS } from '../../../../../core/scan.mjs';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET — scan status. ?run=ID one run · ?clipper=ID that clipper's latest run ·
 *  no parameter: the scan currently running in this cycle, if any. */
export async function GET(req, { params }) {
  if (!hasSession()) return NextResponse.json({ ok: false }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const runId = q.get('run');
  const clipperId = q.get('clipper');
  try {
    const run = await getScanRun(params.id, {
      runId: runId && /^\d+$/.test(runId) ? Number(runId) : null,
      clipperId: clipperId && UUID.test(clipperId) ? clipperId : null,
    });
    return NextResponse.json({ ok: true, run });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

/** POST — scan a clipper's linked accounts for matching recent posts.
 *  Body: { clipperId, perAccount?, autoApprove?, onlyAccounts?: ["platform:handle"] }
 *  The scan starts in the BACKGROUND and this answers at once; poll GET. */
export async function POST(req, { params }) {
  if (!hasSession()) return NextResponse.json({ ok: false }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!b.clipperId || !UUID.test(String(b.clipperId))) return NextResponse.json({ ok: false, error: 'Pick a clipper first' }, { status: 400 });

  // Rescue MANY skipped posts in one request (the "+ all …" buttons) — one
  // round-trip instead of hundreds; each still reuses its scan-fetched stats.
  if (b.action === 'addSkippedBatch') {
    const candidates = (Array.isArray(b.candidates) ? b.candidates : []).slice(0, 400);
    let added = 0;
    const failed = [];
    for (const candidate of candidates) {
      try {
        const r = await ingestScannedClip({
          cycleId: params.id,
          clipperId: b.clipperId,
          candidate,
          autoApprove: Boolean(b.autoApprove),
        });
        if (r.ok) added++; else failed.push(candidate.url);
      } catch {
        failed.push(candidate.url);
      }
    }
    return NextResponse.json({ ok: true, added, failed });
  }

  // Rescue one skipped post from a previous scan (uses its already-fetched stats).
  if (b.action === 'addSkipped') {
    try {
      const r = await ingestScannedClip({
        cycleId: params.id,
        clipperId: b.clipperId,
        candidate: b.candidate || {},
        autoApprove: Boolean(b.autoApprove),
      });
      return r.ok
        ? NextResponse.json(r)
        : NextResponse.json(r, { status: 400 });
    } catch (err) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
    }
  }

  // Scan-only hashtag rule: 'cycle' (default) follows the cycle's setting,
  // 'none' skips the requirement, 'custom' uses tags from this request only.
  let scanHashtags;
  if (b.hashtagMode === 'none') scanHashtags = [];
  else if (b.hashtagMode === 'custom') {
    scanHashtags = String(b.hashtags || '')
      .split(/[,\s]+/).map((t) => t.replace(/^#/, '').toLowerCase()).filter(Boolean).slice(0, 10);
  }

  try {
    const { run, alreadyRunning } = await startScanRun({
      cycleId: params.id,
      clipperId: b.clipperId,
      perAccount: Math.min(MAX_SCAN_POSTS, Math.max(1, Math.trunc(Number(b.perAccount)) || 20)),
      autoApprove: Boolean(b.autoApprove),
      onlyAccounts: Array.isArray(b.onlyAccounts) ? b.onlyAccounts.map(String).slice(0, 30) : null,
      scanHashtags,
    });
    return NextResponse.json({ ok: true, run, alreadyRunning }, { status: 202 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

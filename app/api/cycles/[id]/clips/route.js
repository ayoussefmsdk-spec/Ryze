import { NextResponse } from 'next/server';
import { hasSession } from '../../../../../lib/auth.mjs';
import { addClip, getCycle } from '../../../../../lib/clips.mjs';
import { fetchSingleClip } from '../../../../../lib/check.mjs';
import { startCheckRun } from '../../../../../lib/checkRuns.mjs';
import { extractClipLinks, MAX_BULK_LINKS } from '../../../../../core/platform.mjs';

/** POST — manager adds a clip manually. Body: { clipperId, url, confirmDuplicate? }
 *  or many at once: { clipperId, urls: string | string[] } (pasted text is fine). */
export async function POST(req, { params }) {
  if (!hasSession()) return NextResponse.json({ ok: false }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!b.clipperId) return NextResponse.json({ ok: false, error: 'Pick a clipper' }, { status: 400 });

  const cycle = await getCycle(params.id);

  // MANY links at once (paste box): add each, then read all their numbers in
  // ONE background run — far faster and cheaper than link by link.
  if (b.urls !== undefined) {
    const links = extractClipLinks(Array.isArray(b.urls) ? b.urls.join('\n') : String(b.urls || ''));
    if (!links.length) return NextResponse.json({ ok: false, error: 'No links found in what you pasted.' }, { status: 400 });
    const list = links.slice(0, MAX_BULK_LINKS);
    const addedIds = [];
    const skipped = []; // [{ url, reason }]
    for (const url of list) {
      let r;
      try { r = await addClip({ cycle, clipperId: b.clipperId, url, addedVia: 'manual', resolveShare: false }); }
      catch (err) { r = { ok: false, code: 'error', error: String(err.message || err).slice(0, 120) }; }
      if (r.ok) { addedIds.push(r.clip.id); continue; }
      const reason = r.code === 'duplicate'
        ? `already in this cycle${r.existing?.sameClipper ? '' : ` (${r.existing?.clipperName || 'another clipper'})`}`
        : r.code === 'deleted_before' ? 'you deleted this clip from this cycle before — add it on its own to bring it back'
          : r.code === 'bad_url' ? 'not a clip link'
            : r.error || 'could not be added';
      skipped.push({ url, reason });
      if (r.code === 'no_cycle' || r.code === 'cycle_closed') break; // the same answer for every link
    }
    let run = null;
    let checkBusy = false;
    if (addedIds.length) {
      try {
        const started = await startCheckRun(params.id, 'clips', { clipIds: addedIds });
        if (started.alreadyRunning) checkBusy = true; else run = started.run;
      } catch { /* the clips are in; their numbers come with the next check */ }
    }
    return NextResponse.json({
      ok: true, added: addedIds.length, skipped, run, checkBusy,
      overLimit: Math.max(0, links.length - list.length),
    });
  }

  const result = await addClip({
    cycle,
    clipperId: b.clipperId,
    url: b.url,
    addedVia: 'manual',
    confirmDuplicate: Boolean(b.confirmDuplicate),
  });

  if (!result.ok) {
    const status = result.code === 'duplicate' ? 409 : 400;
    return NextResponse.json(result, { status });
  }

  // Best effort: fetch stats right away so the pending row shows real numbers
  // and the date/hashtag/account checks can run. Failures are non-fatal.
  try { await fetchSingleClip(result.clip.id); } catch { /* flagged on next check */ }

  return NextResponse.json(result);
}

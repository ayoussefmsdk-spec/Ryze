// Background account scans: a deep scan (hundreds of posts × several accounts)
// takes minutes — longer than a web request may stay open. Start it, answer at
// once, and let the panel poll. One running scan per clipper per cycle.
import { query } from './db.mjs';
import { scanClipper } from './scan.mjs';

// The run beats every 30s while its server is alive, so a silent run this old
// died with its server (a redeploy) — however long a healthy scan takes.
const STALE_MIN = 4;
const BEAT_MS = 30_000;
const KEEP_DAYS = 7;

const COLS = `id, cycle_id, clipper_id, params, started_at, finished_at, progress, result, error,
  extract(epoch from now() - coalesce(heartbeat_at, started_at))::float as idle_sec,
  extract(epoch from coalesce(finished_at, now()) - started_at)::float as elapsed_sec`;

const shape = (r) => {
  if (!r) return null;
  const status = r.finished_at ? (r.error ? 'failed' : 'done')
    : (Number(r.idle_sec) > STALE_MIN * 60 ? 'lost' : 'running');
  return {
    id: Number(r.id),
    clipperId: r.clipper_id,
    params: r.params || {},
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    elapsedSec: Math.max(0, Math.round(Number(r.elapsed_sec) || 0)),
    status,
    progress: r.progress || null,
    result: status === 'done' ? r.result : null,
    error: r.error || null,
  };
};

/** jsonb refuses NUL characters and half surrogate pairs — both turn up in
 *  scraped captions (emoji cut in half). Clean them so a finished scan can
 *  always be saved. */
const cleanText = (v) => (typeof v === 'string'
  ? v.replace(/\u0000/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD')
  : v);
export const toStorableJson = (value) => JSON.stringify(value, (_k, v) => cleanText(v));

export async function startScanRun({ cycleId, clipperId, perAccount, autoApprove, onlyAccounts, scanHashtags }) {
  await query(`delete from scan_runs where started_at < now() - ($1 || ' days')::interval`, [String(KEEP_DAYS)]).catch(() => {});
  const { rows: busy } = await query(
    `select ${COLS} from scan_runs
      where cycle_id = $1 and clipper_id = $2 and finished_at is null
        and coalesce(heartbeat_at, started_at) > now() - ($3 || ' minutes')::interval
      order by started_at desc limit 1`,
    [cycleId, clipperId, String(STALE_MIN)],
  );
  if (busy[0]) return { run: shape(busy[0]), alreadyRunning: true };

  const params = { perAccount, autoApprove: Boolean(autoApprove), onlyAccounts: onlyAccounts || null };
  const { rows } = await query(
    `insert into scan_runs (cycle_id, clipper_id, params, heartbeat_at)
     values ($1, $2, $3, now()) returning ${COLS}`,
    [cycleId, clipperId, JSON.stringify(params)],
  );
  const run = rows[0];

  const beat = setInterval(() => {
    query(`update scan_runs set heartbeat_at = now() where id = $1 and finished_at is null`, [run.id]).catch(() => {});
  }, BEAT_MS);
  beat.unref?.();
  const onProgress = (text) => query(
    `update scan_runs set progress = $1, heartbeat_at = now() where id = $2 and finished_at is null`,
    [String(text).slice(0, 300), run.id],
  );
  const finish = (result) => query(
    `update scan_runs set finished_at = now(), result = $1 where id = $2`,
    [toStorableJson(result), run.id],
  );
  // Deliberately NOT awaited: the server keeps working after the request ends.
  scanClipper({ cycleId, clipperId, perAccount, autoApprove, onlyAccounts, scanHashtags, onProgress })
    .then(async (result) => {
      try { await finish(result); } catch {
        // The clips ARE saved at this point — never let an unstorable list of
        // skipped posts turn a finished scan into a "failed" one.
        await finish({
          ...result,
          skipped: [],
          issues: [...(result.issues || []), { account: 'scan', note: 'the list of skipped posts could not be kept — scan fewer accounts at a time to see it' }],
        });
      }
    })
    .catch((err) => query(`update scan_runs set finished_at = now(), error = $1 where id = $2`, [String(err?.message || err).slice(0, 1000), run.id]))
    .catch(() => { /* DB unreachable — the run will read as 'lost' later */ })
    .finally(() => clearInterval(beat));
  return { run: shape(run), alreadyRunning: false };
}

/** One run by id; or the latest run of one clipper; or (neither given) the
 *  scan currently RUNNING in the cycle, if any — so a reopened panel resumes. */
export async function getScanRun(cycleId, { runId = null, clipperId = null } = {}) {
  let rows;
  if (runId) {
    ({ rows } = await query(`select ${COLS} from scan_runs where cycle_id = $1 and id = $2`, [cycleId, runId]));
  } else if (clipperId) {
    ({ rows } = await query(
      `select ${COLS} from scan_runs where cycle_id = $1 and clipper_id = $2 order by started_at desc limit 1`,
      [cycleId, clipperId],
    ));
  } else {
    ({ rows } = await query(
      `select ${COLS} from scan_runs
        where cycle_id = $1 and finished_at is null
          and coalesce(heartbeat_at, started_at) > now() - ($2 || ' minutes')::interval
        order by started_at desc limit 1`,
      [cycleId, String(STALE_MIN)],
    ));
  }
  return shape(rows[0]);
}

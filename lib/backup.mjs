// Full-database backup as one downloadable file — the manager's own safety
// net (the hosting plan has no scheduled backups).
//
// Format: gzip'd JSON Lines.
//   line 1   {"format":"cliphive-backup","version":1,"createdAt":…,"tables":{name:[columns…]}}
//   then     {"t":"<table>","r":{…row…}}      one line per row, tables in FK-safe order
//   last     {"end":true,"counts":{table:n}}  — a file without this line is INCOMPLETE
//
// Rows are serialized by Postgres itself (to_jsonb), and restored by Postgres
// (jsonb_populate_recordset in scripts/restore.mjs), so every column type —
// enums, arrays, jsonb, timestamps, numerics — round-trips exactly.
import { Readable, pipeline } from 'node:stream';
import { createGzip } from 'node:zlib';
import { getPool } from './db.mjs';

const FETCH = 1000;
const ident = (name) => `"${String(name).replace(/"/g, '""')}"`;

/** Public tables in FK-safe order (parents before children). */
export async function tablesInDependencyOrder(client) {
  const { rows: tables } = await client.query(
    `select tablename as name from pg_tables where schemaname = 'public' order by tablename`,
  );
  const { rows: fks } = await client.query(
    `select child.relname as child, parent.relname as parent
       from pg_constraint c
       join pg_class child on child.oid = c.conrelid
       join pg_class parent on parent.oid = c.confrelid
       join pg_namespace n on n.oid = c.connamespace
      where c.contype = 'f' and n.nspname = 'public' and child.relname <> parent.relname`,
  );
  const names = tables.map((t) => t.name);
  const deps = new Map(names.map((n) => [n, new Set()]));
  for (const { child, parent } of fks) if (deps.has(child) && deps.has(parent)) deps.get(child).add(parent);
  const out = [];
  const done = new Set();
  while (out.length < names.length) {
    const ready = names.filter((n) => !done.has(n) && [...deps.get(n)].every((p) => done.has(p)));
    if (!ready.length) throw new Error('Circular foreign keys — cannot order tables for backup');
    for (const n of ready) { done.add(n); out.push(n); }
  }
  return out;
}

/** Async generator of the backup's lines (uncompressed). One read-only
 *  repeatable-read transaction = a consistent snapshot across all tables,
 *  even while checks are writing. */
async function* backupLines({ onDone = null } = {}) {
  const client = await getPool().connect();
  try {
    await client.query('begin transaction isolation level repeatable read read only');
    const tables = await tablesInDependencyOrder(client);
    const { rows: cols } = await client.query(
      `select table_name, column_name from information_schema.columns
        where table_schema = 'public' order by table_name, ordinal_position`,
    );
    const columns = Object.fromEntries(tables.map((t) => [t, cols.filter((c) => c.table_name === t).map((c) => c.column_name)]));
    yield `${JSON.stringify({ format: 'cliphive-backup', version: 1, createdAt: new Date().toISOString(), tables: columns })}\n`;

    const counts = {};
    for (const t of tables) {
      counts[t] = 0;
      const cur = `bk_${t.replace(/\W/g, '_')}`;
      await client.query(`declare ${cur} no scroll cursor for select to_jsonb(x)::text as j from ${ident(t)} x`);
      for (;;) {
        const { rows } = await client.query(`fetch ${FETCH} from ${cur}`);
        if (!rows.length) break;
        counts[t] += rows.length;
        const prefix = `{"t":${JSON.stringify(t)},"r":`;
        yield `${rows.map((r) => `${prefix}${r.j}}`).join('\n')}\n`;
      }
      await client.query(`close ${cur}`);
    }
    yield `${JSON.stringify({ end: true, counts })}\n`;
    await client.query('commit');
    if (onDone) await onDone(counts).catch(() => {});
  } finally {
    await client.query('rollback').catch(() => {});
    client.release();
  }
}

/** -> { stream: Node Readable (gzip), filename }. Destroying the stream
 *  (download cancelled) releases the database connection. */
export function createBackupStream({ onDone = null } = {}) {
  const gzip = createGzip({ level: 6 });
  pipeline(Readable.from(backupLines({ onDone })), gzip, () => { /* errors surface on the gzip stream */ });
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  return { stream: gzip, filename: `cliphive-backup-${stamp}.jsonl.gz` };
}

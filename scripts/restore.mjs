#!/usr/bin/env node
// Restore a ClipHive backup file (downloaded from System → "Download full
// backup") into a database.
//
//   1. Point DATABASE_URL at the target database (a NEW/empty Postgres, or the
//      existing one if you really mean to roll it back).
//   2. node scripts/migrate.mjs                      # create the tables
//   3. node scripts/restore.mjs <file>               # DRY RUN: checks the file, changes nothing
//   4. node scripts/restore.mjs <file> --yes-wipe    # REPLACES everything in the database
//
// The restore runs in ONE transaction: it either fully succeeds or leaves the
// database exactly as it was.
import fs from 'node:fs';
import readline from 'node:readline';
import { createGunzip } from 'node:zlib';
import pg from 'pg';

const BATCH = 500;
const ident = (name) => `"${String(name).replace(/"/g, '""')}"`;

const [file, ...flags] = process.argv.slice(2);
const wipe = flags.includes('--yes-wipe');
if (!file) {
  console.error('usage: node scripts/restore.mjs <backup.jsonl.gz> [--yes-wipe]');
  process.exit(2);
}

function lines(path) {
  const raw = fs.createReadStream(path);
  const input = path.endsWith('.gz') ? raw.pipe(createGunzip()) : raw;
  return readline.createInterface({ input, crlfDelay: Infinity });
}

/** Pass 1 — read the whole file, verify it is complete and self-consistent. */
async function inspect(path) {
  let header = null;
  let footer = null;
  const counts = {};
  let n = 0;
  for await (const line of lines(path)) {
    if (!line) continue;
    n++;
    if (n === 1) {
      header = JSON.parse(line);
      if (header.format !== 'cliphive-backup') throw new Error('Not a ClipHive backup file');
      continue;
    }
    if (line.startsWith('{"end":true')) { footer = JSON.parse(line); continue; }
    // Row lines start {"t":"<table>","r":… — read the table name without parsing the row.
    const m = line.match(/^\{"t":"([^"]+)","r":/);
    if (!m) throw new Error(`Unreadable line ${n}`);
    counts[m[1]] = (counts[m[1]] || 0) + 1;
  }
  if (!header) throw new Error('Empty file');
  if (!footer) throw new Error('INCOMPLETE backup — the file has no end marker (the download was cut off). Do not restore from it.');
  for (const [t, c] of Object.entries(footer.counts)) {
    if ((counts[t] || 0) !== c) throw new Error(`Row count mismatch in ${t}: file has ${counts[t] || 0}, backup recorded ${c}`);
  }
  return { header, counts: footer.counts };
}

let header;
let counts;
try {
  ({ header, counts } = await inspect(file));
} catch (err) {
  console.error(`✗ ${err.code === 'Z_BUF_ERROR' || /unexpected end of file/i.test(err.message) ? 'INCOMPLETE backup — the file is cut off (the download did not finish). Do not restore from it.' : err.message}`);
  console.error('Nothing was changed.');
  process.exit(1);
}
const total = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`Backup from ${header.createdAt} — ${Object.keys(counts).length} tables, ${total.toLocaleString('en-US')} rows — file is complete.`);
for (const [t, c] of Object.entries(counts)) if (c) console.log(`  ${t.padEnd(22)} ${c.toLocaleString('en-US')}`);

if (!wipe) {
  console.log('\nDRY RUN — nothing was changed. To REPLACE the database contents with this backup, add --yes-wipe');
  process.exit(0);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) { console.error('DATABASE_URL is not set'); process.exit(2); }
const isLocal = /localhost|127\.0\.0\.1/.test(connectionString);
const client = new pg.Client({ connectionString, ssl: isLocal ? false : { rejectUnauthorized: false } });
await client.connect();

try {
  await client.query('begin');
  const { rows: live } = await client.query(
    `select table_name, column_name from information_schema.columns
      where table_schema = 'public' and is_generated = 'NEVER'`,
  );
  const liveCols = new Map();
  for (const r of live) liveCols.set(r.table_name, [...(liveCols.get(r.table_name) || []), r.column_name]);

  const tables = Object.keys(header.tables);
  const missing = tables.filter((t) => counts[t] > 0 && !liveCols.has(t));
  if (missing.length) throw new Error(`The database has no table(s): ${missing.join(', ')} — run "node scripts/migrate.mjs" first.`);
  const present = tables.filter((t) => liveCols.has(t));

  await client.query(`truncate ${present.map(ident).join(', ')} restart identity cascade`);

  // Columns to load per table = what the backup has ∩ what the table has now
  // (new columns added since the backup keep their defaults).
  const insertSql = new Map();
  for (const t of present) {
    const cols = header.tables[t].filter((c) => liveCols.get(t).includes(c)).map(ident).join(', ');
    // OVERRIDING SYSTEM VALUE: keep the backup's own ids even on identity
    // ("generated always") columns — harmless on tables without one.
    insertSql.set(t, `insert into ${ident(t)} (${cols}) overriding system value select ${cols} from jsonb_populate_recordset(null::${ident(t)}, $1::jsonb)`);
  }

  let cur = null;
  let batch = [];
  let done = 0;
  const flush = async () => {
    if (!batch.length) return;
    await client.query(insertSql.get(cur), [`[${batch.join(',')}]`]);
    done += batch.length;
    batch = [];
  };
  let first = true;
  for await (const line of lines(file)) {
    if (!line) continue;
    if (first) { first = false; continue; }
    if (line.startsWith('{"end":true')) continue;
    const m = line.match(/^\{"t":"([^"]+)","r":/);
    const t = m[1];
    if (t !== cur) { await flush(); cur = t; }
    if (!insertSql.has(t)) continue;
    batch.push(line.slice(m[0].length, -1)); // the row's JSON, exactly as Postgres wrote it
    if (batch.length >= BATCH) await flush();
  }
  await flush();

  // Serial / identity columns: continue numbering after the restored rows.
  const { rows: serials } = await client.query(
    `select c.table_name, c.column_name, pg_get_serial_sequence(quote_ident(c.table_name), c.column_name) as seq
       from information_schema.columns c
      where c.table_schema = 'public' and (c.column_default like 'nextval(%' or c.is_identity = 'YES')`,
  );
  for (const s of serials) {
    if (!s.seq) continue;
    await client.query(`select setval($1, (select coalesce(max(${ident(s.column_name)}), 0) + 1 from ${ident(s.table_name)}), false)`, [s.seq]);
  }

  // Verify before committing.
  for (const t of present) {
    const { rows } = await client.query(`select count(*)::bigint as n from ${ident(t)}`);
    if (Number(rows[0].n) !== (counts[t] || 0)) throw new Error(`After restore, ${t} has ${rows[0].n} rows — expected ${counts[t] || 0}`);
  }
  await client.query('commit');
  console.log(`\n✓ Restored ${done.toLocaleString('en-US')} rows. The database now matches the backup from ${header.createdAt}.`);
} catch (err) {
  await client.query('rollback').catch(() => {});
  console.error(`\n✗ Restore FAILED — nothing was changed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}

import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import { hasSession } from '../../../../lib/auth.mjs';
import { query } from '../../../../lib/db.mjs';
import { createBackupStream } from '../../../../lib/backup.mjs';

export const dynamic = 'force-dynamic';

/** GET — download the whole database as one gzip'd file (see lib/backup.mjs).
 *  Streams, so it works at any size; records the time once it completes. */
export async function GET() {
  if (!hasSession()) return NextResponse.json({ ok: false }, { status: 401 });
  const { stream, filename } = createBackupStream({
    onDone: () => query(`update app_settings set last_backup_at = now() where id = 1`),
  });
  return new Response(Readable.toWeb(stream), {
    headers: {
      'content-type': 'application/gzip',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'no-store',
    },
  });
}

/** Server-safe panel: one-click full backup download + how fresh the last one is. */
export default function BackupPanel({ lastBackupAt }) {
  const last = lastBackupAt ? new Date(lastBackupAt) : null;
  const days = last ? Math.floor((Date.now() - last.getTime()) / 86_400_000) : null;
  const stale = days == null || days >= 7;
  return (
    <div className="card grid" style={{ gap: 10, borderColor: stale ? 'var(--warn, #f6a64b)' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>Backup</h2>
        <a className="btn" href="/api/system/backup" download style={{ marginLeft: 'auto', textDecoration: 'none' }}>
          ⬇ Download full backup
        </a>
      </div>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        One file with EVERYTHING: campaigns, cycles, clippers, every clip and its view history, payouts, bounties,
        links and settings. Keep it somewhere safe (your PC, Google Drive). It contains your clippers' private links,
        so don't share it. Downloading changes nothing in the app.
      </p>
      <div style={{ fontSize: 13, color: stale ? 'var(--warn, #f6a64b)' : 'var(--good)' }}>
        {last
          ? `${stale ? '⚠' : '✓'} Last backup downloaded ${last.toLocaleString()} (${days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'} ago`})${stale ? ' — time for a fresh one.' : ''}`
          : '⚠ No backup has been downloaded yet — your hosting plan keeps none, so this file is your only safety net.'}
      </div>
      <div className="muted" style={{ fontSize: 11.5 }}>
        Aim for once a week, and before any big change. To restore from a file: <span style={{ fontFamily: 'var(--mono)' }}>node scripts/restore.mjs &lt;file&gt;</span> (a
        dry run that checks the file), then add <span style={{ fontFamily: 'var(--mono)' }}>--yes-wipe</span> to load it.
      </div>
    </div>
  );
}

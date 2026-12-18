import { OrphanCleanup } from "@/components/admin/OrphanCleanup";
import { BACKUP_EXCLUDED, BACKUP_TABLES } from "@/lib/admin/backup-tables";

export default function BackupPage() {
  return (
    <div className="admin-page">
      <header className="admin-head">
        <p className="eyebrow">Backup</p>
        <h1>Backup database</h1>
        <p className="muted">Unduh salinan manual data situs dalam format JSON. Berkas bisa disimpan untuk pemulihan manual.</p>
      </header>

      <section className="admin-panel" aria-labelledby="included-title">
        <h2 id="included-title">Yang disertakan</h2>
        <ul className="backup-list">
          {BACKUP_TABLES.map((t) => (
            <li key={t.table}>
              <code>{t.table}</code>
              <span className="muted">{t.description}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-panel" aria-labelledby="excluded-title">
        <h2 id="excluded-title">Yang tidak disertakan</h2>
        <ul className="backup-list">
          {BACKUP_EXCLUDED.map((e) => (
            <li key={e.name}>
              <strong>{e.name}</strong>
              <span className="muted">{e.reason}</span>
            </li>
          ))}
        </ul>
        <div className="cta-row">
          <a className="btn btn-primary" href="/admin/backup/download" download>
            Unduh backup (JSON)
          </a>
        </div>
      </section>

      <section className="admin-panel" aria-labelledby="orphan-title">
        <h2 id="orphan-title">Pembersihan Storage</h2>
        <OrphanCleanup />
      </section>
    </div>
  );
}

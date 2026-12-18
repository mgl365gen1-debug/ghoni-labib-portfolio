// Tes untuk logika admin yang baru: orphan Storage, cakupan backup, skema Homepage, dan CTA.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const require = createRequire(import.meta.url);
const base = resolve(process.env.UNIT_DIR ?? ".tmp-unit");
const { findOrphans, isManagedPath } = require(`${base}/lib/admin/orphans.js`);
const { BACKUP_TABLES, BACKUP_EXCLUDED_TABLES } = require(`${base}/lib/admin/backup-tables.js`);
const { parseSetting } = require(`${base}/lib/admin/schemas.js`);
const { defaultSettings } = require(`${base}/lib/settings.js`);
const { ctaHref, CTA_TARGETS } = require(`${base}/lib/cta.js`);

const PID = "11111111-1111-4111-8111-111111111111";
const F1 = "22222222-2222-4222-8222-222222222222";
const F2 = "33333333-3333-4333-8333-333333333333";
const HOUR = 60 * 60 * 1000;
const now = Date.parse("2026-12-18T12:00:00Z");
const old = new Date(now - 5 * HOUR).toISOString();
const fresh = new Date(now - 10 * 60 * 1000).toISOString();

test("findOrphans: hanya berkas terkelola, tidak dirujuk DB, dan cukup tua", () => {
  const files = [
    { path: `projects/${PID}/cover/${F1}.jpg`, createdAt: old },   // dirujuk DB -> aman
    { path: `projects/${PID}/process/${F2}.png`, createdAt: old }, // yatim -> hapus
    { path: `projects/${PID}/process/${F1}.webp`, createdAt: fresh }, // yatim tapi baru -> aman
    { path: `projects/${PID}/mockup/${F2}.jpg`, createdAt: null }, // tanpa tanggal -> aman
    { path: `site/logo.png`, createdAt: old },                      // di luar pola -> aman
    { path: `projects/${PID}/../../${F2}.jpg`, createdAt: old },   // traversal -> aman
  ];
  const db = new Set([`projects/${PID}/cover/${F1}.jpg`]);
  const orphans = findOrphans(files, db, now, HOUR);
  assert.deepEqual(orphans, [`projects/${PID}/process/${F2}.png`]);
});

test("isManagedPath menolak nama di luar pola", () => {
  assert.equal(isManagedPath(`projects/${PID}/concept/${F1}.gif`), true);
  assert.equal(isManagedPath(`projects/${PID}/evil/${F1}.gif`), false);
  assert.equal(isManagedPath(`projects/${PID}/cover/${F1}.svg`), false, "SVG tidak diizinkan");
});

test("backup mencakup seluruh tabel publik kecuali yang dikecualikan secara sengaja", () => {
  const dir = resolve("supabase/migrations");
  const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
  const tables = new Set([...sql.matchAll(/create table public\.(\w+)/g)].map((m) => m[1]));
  const included = new Set(BACKUP_TABLES.map((t) => t.table));
  const excluded = new Set(BACKUP_EXCLUDED_TABLES);
  const missing = [...tables].filter((t) => !included.has(t) && !excluded.has(t));
  assert.deepEqual(missing, [], "tabel di migrasi tidak ada di backup");
  for (const t of included) assert.ok(tables.has(t), `${t} di backup tetapi tidak ada di migrasi`);
});

test("setiap tabel backup memakai kolom urutan yang unik", () => {
  const keys = { categories: "id", subcategories: "id", projects: "id", project_images: "id", project_drafts: "project_id", site_settings: "key", setting_drafts: "key", visitor_events: "id" };
  for (const { table, orderBy } of BACKUP_TABLES) assert.equal(orderBy, keys[table], table);
});

test("nilai default Homepage lolos validasi (publikasi pertama harus berhasil)", () => {
  const res = parseSetting("home", defaultSettings.home);
  assert.equal(res.ok, true, res.error);
});

test("skema Homepage menolak data yang tidak valid", () => {
  const base = defaultSettings.home;
  assert.equal(parseSetting("home", { ...base, primaryCtaTarget: "https://evil.example" }).ok, false, "tujuan CTA bebas ditolak");
  assert.equal(parseSetting("home", { ...base, headline: "   " }).ok, false, "judul kosong ditolak");
  assert.equal(parseSetting("home", { ...base, primaryCtaLabel: "" }).ok, false, "label CTA kosong ditolak");
  const dup = [{ id: "a", project_id: F1 }, { id: "b", project_id: F1 }];
  assert.equal(parseSetting("home", { ...base, collage: dup }).ok, false, "proyek dobel di collage ditolak");
  const five = [1, 2, 3, 4, 5].map((n) => ({ id: `s${n}`, project_id: `${n}1111111-1111-4111-8111-111111111111`.slice(0, 36) }));
  assert.equal(parseSetting("home", { ...base, collage: five }).ok, false, "collage maksimal 4");
  assert.equal(parseSetting("home", { ...base, collage: [{ id: "a", project_id: F1 }] }).ok, true);
  assert.equal(parseSetting("home", { ...base, collage: [{ id: "a", project_id: "bukan-uuid" }] }).ok, false);
});

test("tujuan CTA hanya dari daftar tetap", () => {
  assert.equal(ctaHref("portfolio"), "/portfolio");
  assert.equal(ctaHref("about"), "/about");
  assert.equal(ctaHref("contact"), "/contact");
  assert.equal(ctaHref("https://evil.example"), "/portfolio", "nilai tak dikenal jatuh ke default");
  assert.equal(ctaHref(undefined), "/portfolio");
  assert.deepEqual([...CTA_TARGETS], ["portfolio", "about", "contact"]);
});

const backupMod = require(`${base}/lib/admin/backup-tables.js`);
test("setiap tabel backup dan setiap pengecualian punya penjelasan", () => {
  for (const t of backupMod.BACKUP_TABLES) assert.ok(t.description && t.description.length > 10, `deskripsi ${t.table}`);
  for (const e of backupMod.BACKUP_EXCLUDED) assert.ok(e.name && e.reason && e.reason.length > 10, `alasan ${e.name}`);
  assert.ok(backupMod.BACKUP_EXCLUDED.some((e) => e.name === "admins"), "admins wajib tercantum sebagai pengecualian");
  assert.ok(backupMod.BACKUP_EXCLUDED.some((e) => /Storage/.test(e.name)), "berkas Storage wajib tercantum");
  const visitors = backupMod.BACKUP_TABLES.find((t) => t.table === "visitor_events");
  assert.match(visitors.description, /tanpa IP|Tidak menyimpan IP/i, "kunjungan harus menyebut tidak menyimpan IP");
});

// Tes unit untuk logika murni. Dijalankan setelah kompilasi ke CJS (lihat skrip di bawah).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { resolve } from "node:path";
const base = resolve(process.env.UNIT_DIR ?? ".tmp-unit");
const { slugify } = require(`${base}/lib/slug.js`);
const { moveItem } = require(`${base}/lib/admin/reorder.js`);
const schemas = require(`${base}/lib/admin/schemas.js`);
const { formFromDraft, formFromRow } = require(`${base}/lib/admin/project-state.js`);
const { mapDbError } = require(`${base}/lib/admin/errors.js`);
const { safeUrl, whatsappUrl } = require(`${base}/lib/urls.js`);

const PID = "11111111-1111-4111-8111-111111111111";
const IMG = "22222222-2222-4222-8222-222222222222";

test("slugify menghasilkan slug yang valid", () => {
  assert.equal(slugify("Logo Kopi Senja!"), "logo-kopi-senja");
  assert.equal(slugify("Café Résumé"), "cafe-resume");
  assert.equal(slugify("   "), "");
  assert.equal(slugify("Branding & Logo"), "branding-logo");
  const long = slugify("a ".repeat(100));
  assert.ok(long.length <= 80 && !long.endsWith("-"));
});

test("isOwnedImagePath hanya menerima path di folder proyek sendiri", () => {
  const { isOwnedImagePath } = schemas;
  assert.equal(isOwnedImagePath(`projects/${PID}/cover/${IMG}.jpg`, PID), true);
  assert.equal(isOwnedImagePath(`projects/${PID}/process/${IMG}.PNG`, PID), true);
  assert.equal(isOwnedImagePath(`projects/${IMG}/cover/${IMG}.jpg`, PID), false, "proyek lain");
  assert.equal(isOwnedImagePath(`projects/${PID}/cover/${IMG}.exe`, PID), false, "ekstensi");
  assert.equal(isOwnedImagePath(`projects/${PID}/../${IMG}.jpg`, PID), false, "traversal");
  assert.equal(isOwnedImagePath(`site/${IMG}.jpg`, PID), false, "di luar projects/");
  assert.equal(isOwnedImagePath(`projects/${PID}/Cover/${IMG}.jpg`, PID), false, "kind huruf besar");
});

test("moveItem memindahkan item tanpa mengubah array asal", () => {
  const src = ["a", "b", "c", "d"];
  assert.deepEqual(moveItem(src, 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moveItem(src, 3, 0), ["d", "a", "b", "c"]);
  assert.deepEqual(moveItem(src, 1, 1), ["a", "b", "c", "d"]);
  assert.deepEqual(moveItem(src, 0, 9), ["a", "b", "c", "d"], "indeks di luar batas diabaikan");
  assert.deepEqual(src, ["a", "b", "c", "d"], "array asal tidak berubah");
});

test("projectFieldsSchema: validasi dan normalisasi", () => {
  const { projectFieldsSchema } = schemas;
  const base = { slug: "logo-kopi", title: "  Logo Kopi  ", client: "", category_id: "", subcategory_id: null,
    summary: "", background: null, challenge: null, goal: null, process: null, concepts: null, result: null, software: ["Figma", "Figma", " "] };
  const ok = projectFieldsSchema.safeParse(base);
  assert.equal(ok.success, true);
  assert.equal(ok.data.title, "Logo Kopi", "judul di-trim");
  assert.equal(ok.data.client, null, "string kosong menjadi null");
  assert.equal(ok.data.category_id, null);
  assert.deepEqual(ok.data.software, ["Figma"], "software tanpa duplikat dan kosong");

  assert.equal(projectFieldsSchema.safeParse({ ...base, slug: "Logo Kopi" }).success, false, "slug huruf besar ditolak");
  assert.equal(projectFieldsSchema.safeParse({ ...base, slug: "-awal" }).success, false, "slug diawali tanda hubung");
  assert.equal(projectFieldsSchema.safeParse({ ...base, title: "   " }).success, false, "judul kosong ditolak");
  assert.equal(projectFieldsSchema.safeParse({ ...base, category_id: "bukan-uuid" }).success, false, "UUID tidak valid");
  assert.equal(projectFieldsSchema.safeParse({ ...base, summary: "x".repeat(401) }).success, false, "ringkasan terlalu panjang");
});

test("parseSetting: setiap kunci dan transformasi layanan", () => {
  const { parseSetting } = schemas;
  assert.equal(parseSetting("nope", {}).ok, false, "kunci tidak dikenal");

  const svc = parseSetting("services", [
    { id: "a", title: "Branding", description: "" },
    { id: "b", title: "Poster", description: "x" },
  ]);
  assert.equal(svc.ok, true);
  assert.deepEqual(svc.data.map((s) => s.sort_order), [0, 1], "sort_order dihitung dari indeks");
  assert.equal(parseSetting("services", [{ id: "a", title: " ", description: "" }]).ok, false, "judul layanan wajib");

  assert.equal(parseSetting("contact", { email: "", location: "", whatsapp: "" }).ok, true, "kontak kosong diizinkan");
  assert.equal(parseSetting("contact", { email: "", location: "", whatsapp: "+62 812" }).ok, false, "nomor harus angka");
  assert.equal(parseSetting("contact", { email: "", location: "", whatsapp: "6281234567890" }).ok, true);
  assert.equal(parseSetting("contact", { email: "bukan-email", location: "", whatsapp: "" }).ok, false);

  assert.equal(parseSetting("socials", { instagram: "javascript:alert(1)", behance: "", linkedin: "", whatsapp: "" }).ok, false, "URL javascript: ditolak");
  assert.equal(parseSetting("socials", { instagram: "https://instagram.com/x", behance: "", linkedin: "", whatsapp: "" }).ok, true);

  assert.equal(parseSetting("about", { intro: "", paragraphs: ["", "x"] }).ok, false, "paragraf kosong ditolak");
  assert.equal(parseSetting("seo", { siteTitle: "", description: "" }).ok, false, "judul situs wajib");
  assert.equal(parseSetting("home", { headline: "Hai", intro: "" }).ok, false, "home parsial ditolak");
});

test("formFromDraft menimpa kolom dengan draft, dan memakai kolom bila draft kosong", () => {
  const row = { id: PID, slug: "lama", title: "Lama", client: "A", category_id: null, subcategory_id: null, summary: null,
    background: null, challenge: null, goal: null, process: null, concepts: null, result: null, software: ["X"], status: "published" };
  assert.equal(formFromDraft(row, null).title, "Lama");
  const merged = formFromDraft(row, { title: "Baru", slug: "baru" });
  assert.equal(merged.title, "Baru");
  assert.equal(merged.slug, "baru");
  assert.equal(merged.client, "A", "kolom yang tidak ada di draft tetap");
  assert.deepEqual(formFromRow({ ...row, software: null }).software, [], "software null menjadi array kosong");
});

test("mapDbError menerjemahkan kode error tanpa membocorkan detail", () => {
  assert.match(mapDbError({ code: "23505" }), /duplikat/);
  assert.match(mapDbError({ code: "23514" }), /validasi/);
  assert.match(mapDbError({ code: "42501" }), /Akses ditolak/);
  assert.match(mapDbError({ code: "XX000", message: "rahasia internal" }), /Terjadi kesalahan/);
  assert.doesNotMatch(mapDbError({ code: "XX000", message: "rahasia internal" }), /rahasia/);
});

test("safeUrl dan whatsappUrl", () => {
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(safeUrl("https://behance.net/x"), "https://behance.net/x");
  assert.equal(safeUrl(""), null);
  assert.equal(whatsappUrl("+62 812-3456"), "https://wa.me/628123456");
  assert.equal(whatsappUrl(""), null);
  assert.match(whatsappUrl("6281", "Halo & salam"), /text=Halo%20%26%20salam$/);
});

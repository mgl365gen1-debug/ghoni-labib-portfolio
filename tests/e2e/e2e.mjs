import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const BASE = "http://localhost:3102";
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log((ok ? "PASS " : "FAIL ") + name + (detail && !ok ? `  -> ${detail}` : "")); };
const sql = (q) => execFileSync("su", ["postgres", "-c", "psql -h /tmp -d ghoni_api -t -A -F '|'"], { input: q }).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (page, name) => page.screenshot({ path: `/tmp/e2e/shots/${name}.png`, fullPage: false });

async function waitText(page, text, timeout = 15000) {
  await page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, text);
}
async function clickButton(page, text, timeout = 10000) {
  const handle = await page.waitForFunction((t) => {
    const el = [...document.querySelectorAll("button, a")].find((b) => b.innerText.trim() === t && !b.disabled);
    if (el) { el.click(); return true; }
    return false;
  }, { timeout }, text);
  await handle.dispose();
}
async function setValue(page, selector, text) {
  await page.click(selector);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await page.type(selector, text);
}
async function overflowX(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1366, height: 860 });
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e)));

try {
  // ---------- 1. Login & tema ----------
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle0" });
  const bg = await page.evaluate(() => getComputedStyle(document.querySelector(".admin-theme")).backgroundColor);
  const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  check("1a tema admin terang (background login)", lum(bg) > 0.85, bg);
  await shot(page, "01-login");

  await page.type("#email", "admin@ghoni.test");
  await page.type("#password", "password-salah-123");
  await clickButton(page, "Masuk");
  await waitText(page, "Email atau password salah.");
  check("1b password salah ditolak dengan pesan generik", true);

  await page.$eval("#password", (el) => (el.value = ""));
  await page.type("#password", "PasswordAdmin123!");
  await clickButton(page, "Masuk");
  await page.waitForFunction(() => location.pathname === "/admin", { timeout: 20000 });
  check("1c login admin berhasil -> /admin", true);

  // ---------- 2. Dashboard & topbar ----------
  await waitText(page, "Quick Actions");
  const email = await page.$eval(".profile-email", (el) => el.textContent.trim()).catch(() => "");
  check("2a profil admin tampil di topbar", email === "admin@ghoni.test", email);
  const statCount = await page.$$eval(".stat", (els) => els.length);
  check("2b enam kartu statistik", statCount === 6, String(statCount));
  const quick = await page.$$eval(".quick-card", (els) => els.map((e) => e.getAttribute("href")));
  check("2c Quick Actions mengarah ke halaman yang ada", quick.length === 6 && quick.includes("/admin/projects/new"), JSON.stringify(quick));
  check("2d desktop tanpa overflow horizontal", (await overflowX(page)) <= 0);
  await shot(page, "02-dashboard-desktop");

  // ---------- 3. Mobile: drawer & responsif ----------
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" });
  check("3a mobile tanpa overflow horizontal (dashboard)", (await overflowX(page)) <= 0, String(await overflowX(page)));
  const sidebarHiddenBefore = await page.$eval(".admin-sidebar", (el) => getComputedStyle(el).visibility === "hidden");
  check("3b sidebar tersembunyi di mobile", sidebarHiddenBefore);
  await page.click(".menu-btn");
  await sleep(350);
  const sidebarVisible = await page.$eval(".admin-sidebar", (el) => getComputedStyle(el).visibility === "visible");
  check("3c tombol menu membuka drawer", sidebarVisible);
  await shot(page, "03-mobile-drawer");
  await page.keyboard.press("Escape");
  await sleep(350);
  const closedByEsc = await page.$eval(".admin-sidebar", (el) => getComputedStyle(el).visibility === "hidden");
  check("3d Escape menutup drawer", closedByEsc);
  await page.goto(`${BASE}/admin/projects`, { waitUntil: "networkidle0" });
  check("3e mobile tanpa overflow (daftar proyek)", (await overflowX(page)) <= 0, String(await overflowX(page)));
  await shot(page, "04-mobile-projects");

  // kembali ke desktop untuk alur editor
  await page.setViewport({ width: 1366, height: 860 });

  // ---------- 4. Project Editor: buat, auto-save ----------
  await page.goto(`${BASE}/admin/projects/new`, { waitUntil: "networkidle0" });
  await page.type("#new-title", "Poster Uji E2E");
  await clickButton(page, "Buat draft");
  await page.waitForFunction(() => /\/admin\/projects\/[0-9a-f-]{36}$/.test(location.pathname), { timeout: 20000 });
  const pid = (await page.evaluate(() => location.pathname.split("/").pop()));
  check("4a buat proyek -> editor", /^[0-9a-f-]{36}$/.test(pid), pid);
  await waitText(page, "Editor proyek".length ? "Poster Uji E2E" : "");

  // ubah ringkasan -> auto-save
  await page.click("#summary");
  await page.type("#summary", "Ringkasan otomatis tersimpan.");
  await waitText(page, "Draft tersimpan pukul", 15000);
  const draftRow = sql(`select data->>'summary' from public.project_drafts where project_id='${pid}';`);
  check("4b auto-save menulis draft ke Supabase", draftRow === "Ringkasan otomatis tersimpan.", draftRow);
  const liveSummary = sql(`select coalesce(summary,'') from public.projects where id='${pid}';`);
  check("4c perubahan draft belum mengubah kolom publik", liveSummary === "", liveSummary);

  // slug dibuat dari judul
  const slug = sql(`select slug from public.projects where id='${pid}';`);
  check("4d slug dibuat otomatis dari judul (unik bila duplikat)", /^poster-uji-e2e(-\d+)?$/.test(slug), slug);

  // ---------- 5. Multi-upload ----------
  const fileInput = await page.$(".image-manager input[type=file]");
  await fileInput.uploadFile("/tmp/e2e/img1.png", "/tmp/e2e/img2.png");
  await page.waitForFunction(() => document.querySelectorAll(".image-thumb").length === 2, { timeout: 30000 });
  check("5a multi-upload menampilkan 2 gambar", true);
  const dbImgs = sql(`select storage_path, sort_order from public.project_images where project_id='${pid}' order by sort_order;`).split("\n").filter(Boolean);
  check("5b kedua gambar tercatat di project_images", dbImgs.length === 2, dbImgs.join(" ; "));
  const onDisk = dbImgs.every((line) => existsSync("/tmp/storage/portfolio/" + line.split("|")[0]));
  check("5c kedua berkas ada di Storage", onDisk);
  await shot(page, "05-editor-images");

  // ---------- 6. Reorder: keyboard & drag-and-drop ----------
  const before = sql(`select storage_path from public.project_images where project_id='${pid}' order by sort_order;`).split("\n");
  await page.click('.sortable-item:first-child button[aria-label$="ke bawah"]');
  await sleep(1200);
  const afterKb = sql(`select storage_path from public.project_images where project_id='${pid}' order by sort_order;`).split("\n");
  check("6a tombol panah menukar urutan dan tersimpan", afterKb[0] === before[1] && afterKb[1] === before[0]);

  // drag-and-drop: seretan HTML5 native tidak dapat dikirim oleh mouse di Chromium headless,
  // jadi urutan DnD dikirim sebagai event sintetis (dragstart -> dragover -> drop) pada handler yang sama.
  await page.evaluate(() => {
    const handles = document.querySelectorAll(".drag-handle");
    const items = document.querySelectorAll(".sortable-item");
    const dt = new DataTransfer();
    handles[1].dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
    items[0].dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    items[0].dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    handles[1].dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
  });
  await sleep(1500);
  const afterDnd = sql(`select storage_path from public.project_images where project_id='${pid}' order by sort_order;`).split("\n");
  check("6b drag-and-drop (event sintetis) mengubah urutan dan tersimpan", afterDnd[0] === afterKb[1], `${afterDnd[0]} vs ${afterKb[1]}`);

  // ---------- 7. Publikasi ----------
  await clickButton(page, "Publikasikan");
  await waitText(page, "Proyek dipublikasikan");
  const status = sql(`select status from public.projects where id='${pid}';`);
  const draftLeft = sql(`select count(*) from public.project_drafts where project_id='${pid}';`);
  check("7a publish mengubah status ke published", status === "published", status);
  check("7b draft dihapus setelah publish", draftLeft === "0", draftLeft);
  const pub = await page.goto(`${BASE}/projects/${slug}`, { waitUntil: "networkidle0" });
  check("7c halaman publik proyek tampil (200)", pub.status() === 200, String(pub.status()));
  const publicText = await page.evaluate(() => document.body.innerText);
  check("7d ringkasan dari draft tampil di publik", publicText.includes("Ringkasan otomatis tersimpan."));

  // ---------- 8. Featured ----------
  await page.goto(`${BASE}/admin/featured`, { waitUntil: "networkidle0" });
  await waitText(page, "Poster Uji E2E");
  await page.evaluate(() => {
    const row = [...document.querySelectorAll(".project-row")].find((r) => r.innerText.includes("Poster Uji E2E"));
    [...row.querySelectorAll("button")].find((b) => b.innerText.trim() === "Tambahkan").click();
  });
  await page.waitForFunction(() => document.body.innerText.includes("Featured di beranda (1)"), { timeout: 15000 });
  await sleep(500);
  check("8a tambah ke featured", true);
  const featuredDb = sql(`select is_featured from public.projects where id='${pid}';`);
  check("8b is_featured tersimpan", featuredDb === "t", featuredDb);

  // ---------- 9. Kategori & subkategori ----------
  await page.goto(`${BASE}/admin/categories`, { waitUntil: "networkidle0" });
  await page.type("#new-cat", "Uji Kategori E2E");
  await clickButton(page, "Tambah");
  await waitText(page, "Uji Kategori E2E");
  const catId = sql(`select id from public.categories where slug='uji-kategori-e2e';`);
  check("9a kategori dibuat", /^[0-9a-f-]{36}$/.test(catId), catId);
  await page.type(`#sub-${catId}`, "Sub Uji");
  await page.evaluate((id) => document.querySelector(`#sub-${id}`).form.querySelector("button[type=submit]").click(), catId);
  await page.waitForFunction(() => [...document.querySelectorAll("input[aria-label='Nama subkategori']")].some((i) => i.value === "Sub Uji"), { timeout: 15000 });
  check("9b subkategori dibuat", sql(`select count(*) from public.subcategories where slug='sub-uji';`) === "1");

  // assign kategori ke proyek lewat editor
  await page.goto(`${BASE}/admin/projects/${pid}`, { waitUntil: "networkidle0" });
  await page.select("#category", catId);
  await waitText(page, "Draft tersimpan pukul", 15000);
  await page.waitForFunction(() => document.querySelector("#subcategory") && !document.querySelector("#subcategory").disabled);
  await page.select("#subcategory", sql(`select id from public.subcategories where slug='sub-uji';`));
  await waitText(page, "Draft tersimpan pukul", 15000);
  await clickButton(page, "Publikasikan perubahan");
  await waitText(page, "Proyek dipublikasikan");
  const catOnProject = sql(`select category_id from public.projects where id='${pid}';`);
  check("9c kategori tersimpan di proyek setelah publish", catOnProject === catId, catOnProject);
  await page.goto(`${BASE}/portfolio`, { waitUntil: "networkidle0" });
  const filterVisible = await page.evaluate(() => [...document.querySelectorAll("[aria-pressed]")].some((b) => b.innerText.trim() === "Uji Kategori E2E"));
  check("9d filter kategori publik menampilkan kategori baru", filterVisible);
  await page.evaluate(() => [...document.querySelectorAll("[aria-pressed]")].find((b) => b.innerText.trim() === "Uji Kategori E2E").click());
  await sleep(300);
  check("9e filter menampilkan proyek di kategori", (await page.evaluate(() => document.body.innerText)).includes("Poster Uji E2E"));

  // ---------- 10. Homepage Content Manager ----------
  await page.goto(`${BASE}/admin/content/home`, { waitUntil: "networkidle0" });
  await setValue(page, "#headline", "Judul Uji E2E");
  await setValue(page, "#pcLabel", "Mulai Lihat");
  await page.select("#pcTarget", "contact");
  await page.select("#collage-add", pid);
  await waitText(page, "Draft tersimpan pukul", 15000);
  await clickButton(page, "Publikasikan");
  await waitText(page, "Dipublikasikan. Perubahan sudah tampil di situs.");
  const homeVal = JSON.parse(sql(`select value::text from public.site_settings where key='home';`));
  check("10a homepage tersimpan di site_settings", homeVal.headline === "Judul Uji E2E" && homeVal.primaryCtaTarget === "contact");
  check("10b collage menyimpan proyek", homeVal.collage.length === 1 && homeVal.collage[0].project_id === pid);
  await page.goto(BASE, { waitUntil: "networkidle0" });
  const home = await page.evaluate(() => document.body.textContent);
  check("10c beranda publik menampilkan judul baru", home.includes("Judul Uji E2E"));
  check("10d beranda menampilkan CTA baru", home.includes("Mulai Lihat"));
  const collageLink = await page.$eval(".hero-collage a", (a) => a.getAttribute("href")).catch(() => "");
  check("10e collage mengarah ke proyek", collageLink === `/projects/${slug}`, collageLink);
  await shot(page, "06-home-public");

  // ---------- 11. Hapus gambar: yatim & Storage ----------
  await page.goto(`${BASE}/admin/projects/${pid}`, { waitUntil: "networkidle0" });
  const victim = sql(`select storage_path from public.project_images where project_id='${pid}' order by sort_order limit 1;`);
  await page.evaluate(() => {
    window.confirm = () => true;
    [...document.querySelectorAll(".image-row button")].find((b) => b.innerText.trim() === "Hapus").click();
  });
  await page.waitForFunction(() => document.querySelectorAll(".image-thumb").length === 1, { timeout: 15000 });
  check("11a hapus gambar mengurangi daftar", true);
  check("11b baris gambar terhapus dari DB", sql(`select count(*) from public.project_images where storage_path='${victim}';`) === "0");
  check("11c berkas terhapus dari Storage", !existsSync("/tmp/storage/portfolio/" + victim));

  // ---------- 12. Pembersihan berkas yatim ----------
  // Berkas yatim: diunggah langsung ke Storage tanpa catatan di DB, lalu dibuat "lama" (>1 jam).
  const orphanPath = `projects/${pid}/process/99999999-8888-4777-8666-555555555555.png`;
  const tok = await page.evaluate(() => Object.keys(localStorage).find((k) => k.includes("auth-token")) ? "" : "");
  const adminToken = await page.evaluate(async () => {
    const raw = document.cookie.split("; ").find((c) => c.startsWith("sb-127-auth-token="));
    if (!raw) return null;
    const value = decodeURIComponent(raw.split("=").slice(1).join("="));
    const json = JSON.parse(atob(value.replace("base64-", "").replace(/-/g, "+").replace(/_/g, "/")));
    return json.access_token;
  });
  const up = await fetch("http://127.0.0.1:3001/storage/v1/object/portfolio/" + orphanPath, { method: "POST", headers: { Authorization: `Bearer ${adminToken}`, "Content-Type": "image/png" }, body: readFileSync("/tmp/e2e/img2.png") });
  check("12a unggahan yatim ke Storage (simulasi)", up.status === 200, String(up.status));
  sql(`update storage.objects set created_at = now() - interval '5 hours' where name='${orphanPath}';`);
  await page.goto(`${BASE}/admin/backup`, { waitUntil: "networkidle0" });
  await page.evaluate(() => (window.confirm = () => true));
  await clickButton(page, "Periksa dan bersihkan berkas yatim");
  await waitText(page, "Dihapus 1 berkas yatim", 20000).catch(() => {});
  const orphanStillOnDisk = existsSync("/tmp/storage/portfolio/" + orphanPath);
  check("12b pembersihan menghapus berkas yatim", !orphanStillOnDisk);
  check("12c pembersihan tidak menyentuh berkas milik proyek", sql(`select count(*) from public.project_images where project_id='${pid}';`) === "1");
  await shot(page, "07-backup-cleanup");

  // ---------- 13. Backup JSON ----------
  const backup = await page.evaluate(async () => {
    const r = await fetch("/admin/backup/download", { cache: "no-store" });
    return { status: r.status, type: r.headers.get("content-type"), disp: r.headers.get("content-disposition"), body: await r.text() };
  });
  check("13a backup: status 200 dan JSON", backup.status === 200 && backup.type.includes("application/json"), String(backup.status));
  check("13b backup: attachment dengan nama berkas", (backup.disp || "").includes("attachment") && (backup.disp || "").includes("ghoni-labib-backup-"));
  const bj = JSON.parse(backup.body);
  const expected = ["categories", "subcategories", "projects", "project_images", "project_drafts", "site_settings", "setting_drafts", "visitor_events"];
  check("13c backup: semua tabel penting tercakup", expected.every((t) => Array.isArray(bj.tables[t])), JSON.stringify(Object.keys(bj.tables)));
  check("13d backup: tabel admins tidak diekspor", !("admins" in bj.tables));
  check("13e backup: proyek uji ada di backup", bj.tables.projects.some((p) => p.id === pid));

  // ---------- 14. Logout ----------
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" });
  await page.click(".profile-btn");
  await clickButton(page, "Keluar");
  await page.waitForFunction(() => location.pathname === "/admin/login", { timeout: 15000 });
  check("14a logout kembali ke login", true);
  await page.goto(`${BASE}/admin/projects`, { waitUntil: "networkidle0" });
  check("14b setelah logout /admin/projects diblokir", new URL(page.url()).pathname === "/admin/login", page.url());

  // ---------- 15. Non-admin ----------
  await page.type("#email", "user@ghoni.test");
  await page.type("#password", "PasswordUser123!");
  await clickButton(page, "Masuk");
  await waitText(page, "Email atau password salah.");
  check("15a pengguna biasa tidak bisa masuk admin", true);
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" });
  check("15b pengguna biasa diblokir dari /admin", new URL(page.url()).pathname === "/admin/login");

  // ---------- 16. Reset password ----------
  await page.goto(`${BASE}/admin/forgot-password`, { waitUntil: "networkidle0" });
  await page.type("#email", "admin@ghoni.test");
  await clickButton(page, "Kirim tautan");
  await waitText(page, "Periksa email Anda");
  check("16a permintaan reset menampilkan pesan generik", true);
  const mail = readFileSync("/tmp/mail.log", "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((m) => m.to === "admin@ghoni.test").pop();
  check("16b tautan reset terkirim ke admin", !!mail && mail.link.includes("/auth/callback"), mail?.link);
  await page.goto(mail.link, { waitUntil: "networkidle0" });
  await page.waitForFunction(() => location.pathname === "/admin/reset-password", { timeout: 20000 });
  check("16c tautan callback -> halaman password baru", true);
  await page.type("#password", "NewPasswordAdmin456!");
  await page.type("#confirm", "NewPasswordAdmin456!");
  await clickButton(page, "Simpan password");
  await page.waitForFunction(() => location.pathname === "/admin/login" && location.search.includes("reset=1"), { timeout: 20000 });
  check("16d password diperbarui dan diarahkan ke login", true);
  await page.type("#email", "admin@ghoni.test");
  await page.type("#password", "NewPasswordAdmin456!");
  await clickButton(page, "Masuk");
  await page.waitForFunction(() => location.pathname === "/admin", { timeout: 20000 });
  check("16e login dengan password baru berhasil", true);

  // ---------- 17. Publik tidak berubah (tema Experimental) ----------
  await page.goto(BASE, { waitUntil: "networkidle0" });
  const publicBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check("17a situs publik tetap gelap (midnight)", publicBg === "rgb(9, 11, 22)", publicBg);

  // ---------- 18. Keamanan: akses data admin tanpa sesi ----------
  const isolated = await browser.createBrowserContext();
  const anon = await isolated.newPage();
  await anon.goto(BASE + "/admin/login", { waitUntil: "networkidle0" });
  const anonResp = await anon.evaluate(async () => {
    const r = await fetch("/admin/backup/download", { cache: "no-store", redirect: "manual" });
    return { type: r.type, status: r.status };
  });
  check("18a backup tanpa sesi dialihkan (bukan diunduh)", anonResp.type === "opaqueredirect" || anonResp.status === 401 || anonResp.status === 307, JSON.stringify(anonResp));
  const anonBody = await anon.evaluate(async () => (await fetch("/admin/backup/download", { cache: "no-store" })).text());
  check("18b backup tanpa sesi tidak membocorkan data", !anonBody.includes('"tables"') && !anonBody.includes('"projects"'));
  await anon.goto(BASE + "/admin/projects", { waitUntil: "networkidle0" });
  check("18d /admin/projects tanpa sesi ke login", new URL(anon.url()).pathname === "/admin/login");
  await isolated.close();
} catch (err) {
  console.log("ERROR:", err.message);
  await shot(page, "99-error").catch(() => {});
  results.push({ name: "EXCEPTION", ok: false });
} finally {
  await browser.close();
}
const passed = results.filter((r) => r.ok).length;
console.log(`\nHASIL E2E: ${passed}/${results.length} lulus`);
console.log("JS page errors:", pageErrors.length ? pageErrors.slice(0, 5) : "none");

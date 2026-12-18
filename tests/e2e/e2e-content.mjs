// E2E: Content Manager (About, Services, Contact, Media Sosial, SEO) dan operasi Project Editor/list.
// Prasyarat: aplikasi di localhost:3102, proxy di 127.0.0.1:3001 (password admin awal), database bersih (reset.sh).
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { execFileSync } from "node:child_process";

const BASE = "http://localhost:3102";
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log((ok ? "PASS " : "FAIL ") + name + (detail && !ok ? `  -> ${detail}` : "")); };
const sql = (q) => execFileSync("su", ["postgres", "-c", "psql -h /tmp -d ghoni_api -t -A -F '|'"], { input: q }).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function clickButton(page, text, timeout = 10000) {
  const h = await page.waitForFunction((t) => {
    const el = [...document.querySelectorAll("button, a")].find((b) => b.innerText.trim() === t && !b.disabled);
    if (el) { el.click(); return true; } return false;
  }, { timeout }, text);
  await h.dispose();
}
async function waitText(page, text, timeout = 15000) {
  await page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, text);
}
async function setValue(page, selector, text) {
  await page.waitForSelector(selector);
  await page.click(selector);
  await page.keyboard.down("Control"); await page.keyboard.press("KeyA"); await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await page.type(selector, text);
}
const publishedNotice = (page) => waitText(page, "Dipublikasikan.", 15000);

const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1366, height: 860 });
page.setDefaultNavigationTimeout(45000);
const origGoto = page.goto.bind(page);
page.goto = async (url, opts) => { console.log("  goto", url.replace(BASE, "")); try { return await origGoto(url, opts); } catch (e) { console.log("  GOTO FAILED", url, "url now:", page.url()); throw e; } };
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e)));
const dialogs = [];
page.on("dialog", (d) => { dialogs.push(d.type() + ": " + d.message().slice(0, 80)); d.accept(); });

try {
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle0" });
  await page.type("#email", "admin@ghoni.test"); await page.type("#password", "PasswordAdmin123!");
  await clickButton(page, "Masuk");
  await page.waitForFunction(() => location.pathname === "/admin", { timeout: 20000 });

  // ---- About ----
  await page.goto(`${BASE}/admin/content/about`, { waitUntil: "networkidle0" });
  await setValue(page, "#about-intro", "Intro about uji");
  await clickButton(page, "Tambah paragraf");
  await page.waitForSelector('textarea[aria-label="Paragraf 1"]');
  await page.type('textarea[aria-label="Paragraf 1"]', "Paragraf pertama uji.");
  await clickButton(page, "Tambah paragraf");
  await page.waitForSelector('textarea[aria-label="Paragraf 2"]');
  await page.type('textarea[aria-label="Paragraf 2"]', "Paragraf kedua uji.");
  await waitText(page, "Draft tersimpan pukul", 15000);
  await clickButton(page, "Publikasikan");
  await publishedNotice(page);
  const about = JSON.parse(sql("select value::text from public.site_settings where key='about';"));
  check("A1 About: intro dan dua paragraf tersimpan", about.intro === "Intro about uji" && about.paragraphs.length === 2, JSON.stringify(about).slice(0, 120));
  await page.goto(`${BASE}/about`, { waitUntil: "networkidle0" });
  check("A2 About publik menampilkan paragraf", (await page.evaluate(() => document.body.textContent)).includes("Paragraf kedua uji."));

  // ---- Services ----
  await page.goto(`${BASE}/admin/content/services`, { waitUntil: "networkidle0" });
  await clickButton(page, "Tambah layanan");
  await page.waitForSelector('input[aria-label="Judul layanan 1"]');
  await page.type('input[aria-label="Judul layanan 1"]', "Layanan Pertama Uji");
  await clickButton(page, "Tambah layanan");
  await page.waitForSelector('input[aria-label="Judul layanan 2"]');
  await page.type('input[aria-label="Judul layanan 2"]', "Layanan Kedua Uji");
  await waitText(page, "Draft tersimpan pukul", 15000);
  await clickButton(page, "Publikasikan");
  await publishedNotice(page);
  let services = JSON.parse(sql("select value::text from public.site_settings where key='services';"));
  check("A3 Services: dua layanan tersimpan", services.length === 2 && services[0].title === "Layanan Pertama Uji", JSON.stringify(services).slice(0, 120));
  await page.click('button[aria-label="Pindahkan layanan 2 ke atas"]');
  await sleep(600);
  await clickButton(page, "Publikasikan");
  await publishedNotice(page);
  services = JSON.parse(sql("select value::text from public.site_settings where key='services';"));
  check("A4 Services: urutan berubah dan sort_order tersimpan", services[0].title === "Layanan Kedua Uji" && services[0].sort_order === 0, JSON.stringify(services[0]));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  check("A5 Services tampil di beranda", (await page.evaluate(() => document.body.textContent)).includes("Layanan Kedua Uji"));

  // ---- Contact ----
  await page.goto(`${BASE}/admin/content/contact`, { waitUntil: "networkidle0" });
  await setValue(page, "#email", "halo@uji.test");
  await setValue(page, "#location", "Jakarta");
  await setValue(page, "#whatsapp", "+62 812-3456-7890");
  await waitText(page, "Draft tersimpan pukul", 15000);
  await clickButton(page, "Publikasikan");
  await publishedNotice(page);
  const contact = JSON.parse(sql("select value::text from public.site_settings where key='contact';"));
  check("A6 Contact: nomor WhatsApp hanya angka", contact.whatsapp === "6281234567890" && contact.email === "halo@uji.test", JSON.stringify(contact));

  // ---- Media Sosial: URL berbahaya ditolak ----
  await page.goto(`${BASE}/admin/content/socials`, { waitUntil: "networkidle0" });
  await setValue(page, "#instagram", "javascript:alert(1)");
  await waitText(page, "Draft tersimpan pukul", 15000).catch(() => {});
  await sleep(400);
  await clickButton(page, "Publikasikan");
  await waitText(page, "URL tidak valid.", 10000);
  const socialsDb = sql("select value::text from public.site_settings where key='socials';");
  check("A7 Media Sosial: URL javascript: ditolak dan tidak tersimpan", !socialsDb.includes("javascript"), socialsDb);
  await setValue(page, "#instagram", "https://instagram.com/ghoniuji");
  await setValue(page, "#ws", "628123456789");
  await waitText(page, "Draft tersimpan pukul", 15000);
  await clickButton(page, "Publikasikan");
  await publishedNotice(page);
  await page.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  const footerLinks = await page.evaluate(() => [...document.querySelectorAll(".footer-links a")].map((a) => a.getAttribute("href")));
  check("A8 Media Sosial tampil di footer", footerLinks.includes("https://instagram.com/ghoniuji") && footerLinks.some((h) => h.includes("wa.me/628123456789")), JSON.stringify(footerLinks));

  // ---- SEO ----
  await page.goto(`${BASE}/admin/content/seo`, { waitUntil: "networkidle0" });
  await setValue(page, "#siteTitle", "Judul SEO Uji");
  await waitText(page, "Draft tersimpan pukul", 15000);
  await clickButton(page, "Publikasikan");
  await publishedNotice(page);
  await page.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  check("A9 SEO: title beranda berubah", (await page.title()) === "Judul SEO Uji", await page.title());

  // ---- Buang draft ----
  await page.goto(`${BASE}/admin/content/about`, { waitUntil: "networkidle0" });
  await setValue(page, "#about-intro", "Draft yang akan dibuang");
  await waitText(page, "Draft tersimpan pukul", 15000);
  await page.evaluate(() => (window.confirm = () => true));
  await clickButton(page, "Buang draft");
  await page.waitForFunction(() => document.querySelector("#about-intro").value === "Intro about uji", { timeout: 15000 });
  check("B1 Buang draft mengembalikan nilai yang dipublikasikan", true);
  check("B2 draft dihapus dari setting_drafts", sql("select count(*) from public.setting_drafts where key='about';") === "0");

  // ---- Proyek: buat, arsipkan, pulihkan, hapus ----
  await page.goto(`${BASE}/admin/projects/new`, { waitUntil: "networkidle0" });
  await page.type("#new-title", "Konten Uji Proyek");
  await clickButton(page, "Buat draft");
  await page.waitForFunction(() => /\/admin\/projects\/[0-9a-f-]{36}$/.test(location.pathname), { timeout: 20000 });
  const pid = await page.evaluate(() => location.pathname.split("/").pop());
  check("C1 proyek dibuat dari form", /^[0-9a-f-]{36}$/.test(pid));

  await page.goto(`${BASE}/admin/projects?q=Konten`, { waitUntil: "networkidle0" });
  await page.waitForFunction(() => document.body.textContent.includes("Konten Uji Proyek"), { timeout: 15000 });
  await page.evaluate(() => { const row = [...document.querySelectorAll(".project-row")].find((r) => r.textContent.includes("Konten Uji Proyek")); [...row.querySelectorAll("button")].find((b) => b.textContent.trim() === "Arsipkan").click(); });
  await page.waitForFunction(() => document.querySelector(".project-row") && [...document.querySelectorAll(".project-row")].some((r) => r.textContent.includes("Pulihkan")), { timeout: 15000 });
  check("C2 arsipkan dari daftar", sql(`select status from public.projects where id='${pid}';`) === "archived");
  await page.evaluate(() => { const row = [...document.querySelectorAll(".project-row")].find((r) => r.textContent.includes("Konten Uji Proyek")); [...row.querySelectorAll("button")].find((b) => b.textContent.trim() === "Pulihkan").click(); });
  await page.waitForFunction(() => [...document.querySelectorAll(".project-row")].some((r) => r.textContent.includes("Konten Uji Proyek") && r.textContent.includes("Arsipkan")), { timeout: 15000 });
  check("C3 pulihkan ke draft", sql(`select status from public.projects where id='${pid}';`) === "draft");

  // ---- Kategori: ganti nama ----
  await page.goto(`${BASE}/admin/categories`, { waitUntil: "networkidle0" });
  await page.type("#new-cat", "Konten Uji Kategori");
  await clickButton(page, "Tambah");
  await waitText(page, "Konten Uji Kategori");
  const cid = sql("select id from public.categories where slug='konten-uji-kategori';");
  await page.evaluate((id) => {
    const inputs = [...document.querySelectorAll('input[aria-label="Nama kategori"]')];
    const input = inputs.find((i) => i.value === "Konten Uji Kategori");
    input.focus();
  }, cid);
  await page.evaluate(() => {
    const input = [...document.querySelectorAll('input[aria-label="Nama kategori"]')].find((i) => i.value === "Konten Uji Kategori");
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, "Konten Uji Kategori Baru");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.blur();
  });
  await page.waitForFunction(() => document.body.textContent.includes("Konten Uji Kategori Baru"), { timeout: 15000 });
  await sleep(800);
  check("C4 ganti nama kategori tersimpan", sql(`select name from public.categories where id='${cid}';`) === "Konten Uji Kategori Baru");

  // ---- Hapus proyek ----
  await page.goto(`${BASE}/admin/projects?q=Konten`, { waitUntil: "networkidle0" });
  await page.waitForFunction(() => document.body.textContent.includes("Konten Uji Proyek"), { timeout: 15000 });
  await page.evaluate(() => (window.confirm = () => true));
  await page.evaluate(() => { const row = [...document.querySelectorAll(".project-row")].find((r) => r.textContent.includes("Konten Uji Proyek")); [...row.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hapus").click(); });
  await page.waitForFunction(() => ![...document.querySelectorAll(".project-row")].some((r) => r.textContent.includes("Konten Uji Proyek")), { timeout: 15000 });
  check("C5 hapus proyek dari daftar", sql(`select count(*) from public.projects where id='${pid}';`) === "0");
} catch (err) {
  console.log("ERROR:", err.message);
  results.push({ name: "EXCEPTION", ok: false });
} finally {
  await browser.close();
}
console.log(`\nHASIL E2E KONTEN: ${results.filter((r) => r.ok).length}/${results.length} lulus`);
console.log("JS page errors:", pageErrors.length ? pageErrors.slice(0, 5) : "none");
console.log("dialogs:", dialogs.length ? dialogs : "none");

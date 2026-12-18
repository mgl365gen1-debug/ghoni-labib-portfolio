// Audit halaman desktop (1366px) dan mobile (390px): overflow horizontal, error JavaScript,
// dan halaman yang gagal dirender (sesi/konfigurasi). Prasyarat sama dengan e2e.mjs.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { execFileSync } from "node:child_process";

const BASE = "http://localhost:3102";
const sql = (q) => execFileSync("su", ["postgres", "-c", "psql -h /tmp -d ghoni_api -t -A"], { input: q }).toString().trim();
// Siapkan proyek draft dan published agar editor dan halaman publik ikut diaudit.
sql("insert into public.projects (slug,title,status,sort_order) values ('audit-draft','Audit Draft','draft',90) on conflict do nothing; insert into public.projects (slug,title,summary,status,sort_order) values ('audit-published','Audit Published','Ringkasan audit.','published',91) on conflict do nothing;");
const pid = sql("select id from public.projects where slug='audit-draft';");
const slug = sql("select slug from public.projects where slug='audit-published';");

const publicPages = ["/", "/portfolio", "/about", "/contact", slug ? `/projects/${slug}` : null, "/no-such-page"].filter(Boolean);
const adminPages = ["/admin", "/admin/projects", "/admin/projects?status=draft", "/admin/projects/new", `/admin/projects/${pid}`,
  "/admin/featured", "/admin/categories", "/admin/content", "/admin/content/home", "/admin/content/about",
  "/admin/content/contact", "/admin/content/socials", "/admin/content/seo", "/admin/content/services", "/admin/backup"];
const loginPages = ["/admin/login", "/admin/forgot-password"];
const VIEWPORTS = [{ name: "desktop", width: 1366, height: 860, isMobile: false }, { name: "mobile", width: 390, height: 844, isMobile: true }];
const IGNORE_CONSOLE = [/Failed to load resource: the server responded with a status of 404/, /status of 307/];

const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const rows = [];

async function measure(page, path, vp) {
  const errors = [];
  const onErr = (e) => errors.push(String(e.message ?? e).slice(0, 120));
  const onConsole = (m) => { if (m.type() === "error" && !IGNORE_CONSOLE.some((r) => r.test(m.text()))) errors.push(m.text().slice(0, 120)); };
  // Catat URL setiap response >= 400 (kecuali 404 yang memang diuji pada /no-such-page).
  const onResponse = (r) => { if (r.status() >= 400 && !(r.status() === 404 && path === "/no-such-page")) errors.push(`HTTP ${r.status()} ${r.request().method()} ${r.url().slice(0, 140)}`); };
  page.on("pageerror", onErr); page.on("console", onConsole); page.on("response", onResponse);
  let resp;
  try {
    resp = await page.goto(BASE + path, { waitUntil: "load", timeout: 30000 });
  } catch (e) {
    page.off("pageerror", onErr); page.off("console", onConsole); page.off("response", onResponse);
    return { path, status: 0, overflow: 0, search: false, bad: ["navigasi gagal: " + e.message.slice(0, 80)] };
  }
  await new Promise((r) => setTimeout(r, 800));
  const info = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    text: document.body.innerText.slice(0, 4000),
    h1: !!document.querySelector("h1"),
    search: !!document.querySelector(".topbar-search input"),
  }));
  page.off("pageerror", onErr); page.off("console", onConsole); page.off("response", onResponse);
  const bad = [];
  if (info.overflow > 0) bad.push(`overflow ${info.overflow}px`);
  if (info.text.includes("Sesi admin tidak valid")) bad.push("sesi tidak valid");
  if (info.text.includes("belum dikonfigurasi")) bad.push("belum dikonfigurasi");
  if (!info.h1 && resp.status() === 200) bad.push("tanpa h1");
  if (path.startsWith("/admin") && !path.startsWith("/admin/login") && !path.startsWith("/admin/forgot") && !info.search) bad.push("pencarian topbar tidak tampil");
  if (errors.length) bad.push("error: " + errors[0]);
  return { path, status: resp.status(), overflow: info.overflow, search: info.search, bad };
}

try {
  for (const vp of VIEWPORTS) {
    // Konteks terisolasi per viewport agar cookie sesi tidak terbawa antar pengujian.
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.isMobile, hasTouch: vp.isMobile });
    for (const p of publicPages) rows.push({ vp: vp.name, area: "publik", ...(await measure(page, p, vp)) });
    for (const p of loginPages) rows.push({ vp: vp.name, area: "login", ...(await measure(page, p, vp)) });
    // Login admin
    await page.goto(`${BASE}/admin/login`, { waitUntil: "load" });
    await page.waitForSelector("#email", { timeout: 30000 });
    await page.type("#email", "admin@ghoni.test"); await page.type("#password", "PasswordAdmin123!");
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.innerText.trim() === "Masuk").click());
    await page.waitForFunction(() => location.pathname === "/admin", { timeout: 20000 });
    for (const p of adminPages) rows.push({ vp: vp.name, area: "admin", ...(await measure(page, p, vp)) });
    await context.close();
  }
} finally {
  await browser.close();
}

const ok = rows.filter((r) => r.bad.length === 0).length;
for (const r of rows) console.log(`${r.bad.length ? "FAIL" : "OK  "} [${r.vp}] ${r.area.padEnd(6)} ${r.path.padEnd(34)} http=${r.status} overflow=${r.overflow}px${r.bad.length ? "  -> " + r.bad.join("; ") : ""}`);
console.log(`\nHASIL AUDIT: ${ok}/${rows.length} halaman lulus`);

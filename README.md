# GHONI LABIB — Portfolio

Website portfolio Graphic Designer. Stack: Next.js 15 (App Router) + TypeScript + React 19, Supabase (PostgreSQL, Storage, Auth), hosting Netlify.

## Tema

- **Situs publik: Experimental Creative (gelap).** Warna Midnight `#090B16`, Deep Navy `#20243A`, Electric Blue `#285BFF`, White. Tipografi Space Grotesk dan Inter (self-hosted via `@fontsource`). Didefinisikan di `app/globals.css`.
- **Admin Dashboard: Clean Professional (terang).** Latar abu-abu terang, kartu putih dengan border halus, aksen Electric Blue, dan teks berkontras tinggi. Semua aturannya berada di `app/admin/admin.css` dan dibatasi dengan selector `.admin-theme`, sehingga tidak memengaruhi situs publik. Stylesheet ini hanya dimuat pada rute `/admin`.
- **Shell admin:** topbar sticky dengan pencarian judul proyek, tautan "Lihat situs", dan menu profil (email admin, tombol keluar). Sidebar dapat diciutkan di desktop. Di layar di bawah 1024 px, sidebar menjadi drawer dengan backdrop; drawer tertutup dengan tombol tutup, Escape, atau saat berpindah halaman.

## Fitur

**Publik**
- Home: hero dengan dua CTA, collage karya (dipilih admin, maks. 4), Featured Projects, About Preview, Services, Contact CTA.
- Portfolio dengan filter kategori, Project Detail (full case study), About Me, Contact (formulir menghasilkan pesan WhatsApp untuk ditinjau dan dikirim manual).

**Admin**
- **Dashboard:** Quick Actions, enam kartu (total proyek, published, draft, featured, kunjungan 7 dan 30 hari), Basic Analytics (grafik 30 hari dan halaman teratas), Recent Projects, Website Overview.
- **Proyek:** daftar dengan filter status, pencarian, dan urutan manual (seret atau tombol panah). Arsipkan, pulihkan, hapus.
- **Editor proyek:** informasi dasar, kategori dan subkategori, full case study, software. Perubahan disimpan otomatis sebagai draft. Tombol Publikasikan menerapkan draft ke situs. Tarik ke draft dan arsipkan tersedia.
- **Gambar:** upload banyak berkas (JPG, PNG, WebP, GIF, maks. 10 MB) dengan drag-and-drop, jenis (cover, konsep, mockup, proses, hasil), keterangan, urutan, dan hapus.
- **Featured:** pilih proyek published untuk beranda dan atur urutannya.
- **Kategori:** tambah, ganti nama, hapus, dan urutkan kategori dan subkategori.
- **Konten:** Homepage (semua teks, CTA, collage, About Preview, Services, Contact CTA), About Me (ringkasan dan paragraf yang bisa diurutkan), Services (kartu yang bisa diurutkan), Contact (email, lokasi, WhatsApp), Media Sosial, dan SEO. Semuanya memakai draft dan publish.
- **Backup:** unduh JSON, daftar yang disertakan dan tidak disertakan, serta pembersihan berkas yatim di Storage.

## Keamanan

**Autentikasi dan sesi**
- Login email dan password lewat Supabase Auth. Sesi disimpan di cookie yang dikelola `@supabase/ssr`.
- Pemeriksaan berlapis: middleware (sesi wajib untuk `/admin` selain halaman login, lupa password, dan reset password), layout `(panel)` (sesi valid dan `is_admin()`), dan **setiap server action** memanggil `requireAdmin()` lagi.
- Akun admin tunggal dijamin oleh trigger database. Login non-admin langsung dikeluarkan dengan pesan generik.
- Lupa password tidak membocorkan apakah email terdaftar. Tautan reset memakai PKCE dan callback hanya mengizinkan tujuan `/admin/reset-password`.
- Password di-hash oleh Supabase Auth. Batas percobaan login mengikuti rate limit bawaan Supabase.

**RLS (Row Level Security)**

| Tabel | Publik (anon) | Admin |
|---|---|---|
| `projects` | hanya `status = 'published'` | penuh |
| `project_images` | hanya milik proyek published | penuh |
| `project_drafts`, `setting_drafts` | tidak ada akses | penuh |
| `categories`, `subcategories`, `site_settings` | baca | penuh |
| `visitor_events` | catat (insert) saja | baca |
| `admins` | tidak ada akses | hanya baris sendiri |

- Insert `visitor_events` divalidasi (path `/…`, bukan `/admin`) dan dibatasi 600 baris per menit untuk seluruh situs (migrasi 0004).
- Fungsi statistik (`admin_visits_daily`, `admin_top_paths`) memeriksa `is_admin()` di dalam fungsi.

**Storage (bucket `portfolio`)**
- Bucket publik untuk membaca gambar. Anon **tidak bisa mendaftar isi bucket** (policy `select` hanya untuk admin, migrasi 0003).
- Upload hanya oleh admin, hanya ke `projects/…`, dibatasi 10 MB dan tipe JPG, PNG, WebP, GIF.
- Server action memverifikasi bahwa path gambar berada di folder proyek yang benar dan bahwa berkasnya benar-benar ada di Storage sebelum baris dicatat.

**Penghapusan file**
- Menghapus gambar atau proyek menghapus baris lebih dulu, lalu berkasnya. Jika penghapusan berkas gagal, berkas menjadi yatim dan bukan baris rusak.
- Upload yang gagal sebelum tercatat dibersihkan otomatis oleh klien.
- Tombol "Periksa dan bersihkan berkas yatim" (Backup) menghapus berkas `projects/…` yang tidak dirujuk tabel `project_images` dan berumur minimal 1 jam.

**Lain-lain**
- URL di Media Sosial hanya http/https (`javascript:` ditolak). Tujuan CTA dipilih dari daftar tetap.
- Header keamanan: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.
- Pencatatan kunjungan menghormati Do Not Track dan tidak menyimpan IP.

## Setup Supabase

1. Buat proyek Supabase.
2. Jalankan migrasi secara berurutan di SQL Editor (atau `supabase db push`):
   `0001_init.sql`, `0002_admin_features.sql`, `0003_storage_hardening.sql`, `0004_visitor_throttle.sql`.
   Migrasi 0001 juga membuat bucket `portfolio`.
3. Authentication > Users: buat akun admin. Authentication > Providers > Email: matikan public signup.
4. Daftarkan admin (hanya satu akun diizinkan):
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'email-admin@contoh.com';
   ```
5. Authentication > URL Configuration: Site URL `https://domain-anda`, Redirect URL `https://domain-anda/auth/callback`.
6. Authentication > Email Templates > Reset Password: tautan memakai `{{ .ConfirmationURL }}` (bawaan).

## Gambar dan konfigurasi build

- `next/image` hanya mengoptimasi gambar dari jalur Storage publik (`/storage/v1/object/public/**`) milik host `*.supabase.co` dan host dari `NEXT_PUBLIC_SUPABASE_URL`. Pola ini dibaca saat build, jadi variabel tersebut harus sudah tersedia ketika `npm run build` dijalankan (Netlify: Site configuration).
- Lockfile (`package-lock.json`) dan `npm ci` menjadi sumber instalasi yang deterministik. Dua paket opsional WASM (`@img/sharp-wasm32`, `@emnapi/runtime`) tercatat di lockfile dan muncul sebagai `extraneous` di `npm ls`; ini tidak memengaruhi instalasi atau build.

## Menjalankan dan deploy

```bash
npm ci
cp .env.example .env.local   # NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SITE_URL
npm run dev
```

Netlify: hubungkan repository. Build command dan versi Node ada di `netlify.toml`. Isi tiga variabel `NEXT_PUBLIC_*` di Site configuration. Halaman publik di-revalidate; perubahan yang dipublikasikan langsung memicu pembaruan.

## Backup

Unduhan JSON memuat tabel berikut, masing-masing disertai deskripsi di dalam berkas: `categories`, `subcategories`, `projects`, `project_images`, `project_drafts`, `site_settings`, `setting_drafts`, `visitor_events` (hanya path dan waktu).

**Tidak disertakan:** berkas gambar di Storage (path-nya ada di `project_images`), tabel `admins`, dan kata sandi atau token sesi. Daftar pengecualian ini juga tertulis di dalam berkas JSON (`excluded`).

Berkas dihasilkan dalam satu permintaan dan dibaca dengan paginasi berurutan berdasarkan kunci unik. Batas per tabel 500.000 baris.

## Pengujian

```bash
npm run typecheck
npm run test:unit      # 16 tes: validasi, slug, urutan, orphan Storage, cakupan backup, skema Homepage, CTA
npm run build          # production build (tanpa variabel uji)
```

- `supabase/tests/`: tes RLS untuk migrasi 0001–0004 (SQL) dan tes API PostgREST (`api_smoke.py`, butuh database bersih).
- `tests/e2e/`: harness E2E Chromium headless. Proxy lokal meniru Auth dan Storage; lihat `tests/e2e/README.md`.
  Terdiri dari alur utama (`e2e.mjs`), operasi Content Manager dan Project Editor (`e2e-content.mjs`), dan audit desktop serta mobile (`audit-pages.mjs`). Audit mencatat URL setiap response >= 400 agar sumber error mudah dilacak.

Apa yang sudah dijalankan dan hasilnya dicatat di laporan terpisah. Pengujian ini **tidak** menggantikan pengujian pada proyek Supabase sungguhan.

## Batasan yang diketahui

- Seretan HTML5 native dengan mouse tidak bisa diotomatisasi di Chromium headless. DnD diuji dengan event sintetis pada handler yang sama.
- Gambar pada proyek yang sudah published langsung tampil; gambar tidak mengikuti sistem draft.
- Auto-save memakai aturan last-write-wins jika dua tab diedit bersamaan.
- Pembatasan laju kunjungan bersifat global (600 per menit), bukan per IP.
- Drag-and-drop daftar proyek hanya aktif di tampilan lengkap tanpa filter atau pencarian. Di tampilan lain, gunakan editor.
- Halaman publik diam-diam menampilkan kondisi kosong atau 404 bila Supabase tidak terjangkau. Error hanya tercatat di log server.

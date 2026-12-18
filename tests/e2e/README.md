# Pengujian E2E lokal (Chromium headless)

Harness ini menjalankan alur admin dan publik dengan browser sungguhan terhadap aplikasi yang sudah dibangun.
Ia **meniru** Supabase secara lokal, sehingga BUKAN pengganti pengujian di proyek Supabase sungguhan.

## Komponen

- PostgreSQL 16 dengan database `ghoni_api`, sudah berisi migrasi 0001–0003 dan simulasi skema Supabase
  (`supabase/tests/00_supabase_simulation.sql`).
- PostgREST (`db-schemas = "public,storage"`, `db-anon-role = "anon"`, JWT secret uji) di `127.0.0.1:3000`.
- `proxy.py` di `127.0.0.1:3001`: meniru `/rest/v1`, `/auth/v1` (login, logout, lupa password, PKCE, ubah password),
  dan `/storage/v1` (upload multipart, URL publik, list, hapus). Penulisan Storage lewat PostgREST sehingga RLS berlaku.
- Aplikasi di `localhost:3102`, dibangun dengan `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3001`.

## Menjalankan

```bash
# 1. Database & migrasi
su postgres -c "psql -c 'create database ghoni_api;'"
su postgres -c "psql -d ghoni_api -f supabase/tests/00_supabase_simulation.sql"
su postgres -c "psql -d ghoni_api -f supabase/migrations/0001_init.sql"
su postgres -c "psql -d ghoni_api -f supabase/migrations/0002_admin_features.sql"
su postgres -c "psql -d ghoni_api -f supabase/migrations/0003_storage_hardening.sql"
# Daftarkan admin uji (user_id 1111...) dan user biasa (2222...) di auth.users, lalu insert ke public.admins.

# 2. PostgREST & proxy
postgrest postgrest.conf &
python3 tests/e2e/proxy.py &

# 3. Build & jalankan aplikasi
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3001 NEXT_PUBLIC_SUPABASE_ANON_KEY=<jwt anon uji> \
NEXT_PUBLIC_SITE_URL=http://localhost:3102 npm run build
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3001 NEXT_PUBLIC_SUPABASE_ANON_KEY=<jwt anon uji> \
NEXT_PUBLIC_SITE_URL=http://localhost:3102 npx next start -p 3102 &

# 4. E2E (paket terpisah, lihat dependensi di bawah). Urutan yang direkomendasikan:
#    reset.sh -> e2e-content.mjs -> reset.sh -> restart proxy -> e2e.mjs -> restart proxy -> audit-pages.mjs
python3 tests/e2e/make-images.py
bash tests/e2e/reset.sh          # wajib: bersihkan data uji dan Storage
# Restart proxy sebelum tiap run: password uji (hasil reset) disimpan di memori proxy.
node tests/e2e/e2e.mjs            # alur utama: upload, reorder, publish, featured, kategori, homepage, backup, auth
node tests/e2e/e2e-content.mjs    # Content Manager (About, Services, Contact, Media Sosial, SEO) dan operasi proyek
node tests/e2e/audit-pages.mjs    # audit overflow dan error pada halaman desktop 1366px dan mobile 390px
```

Catatan: `e2e.mjs` mengubah password admin di proxy (alur reset password); karena itu proxy harus direstart
sebelum skrip berikutnya. Setiap skrip mengandalkan data bersih dari `reset.sh`.

Dependensi E2E: `npm i @sparticuz/chromium puppeteer-core` di folder terpisah. Skrip memakai `su postgres`
dan path `/tmp`, jadi hanya cocok untuk lingkungan Linux.

## Batasan

- Seretan HTML5 native lewat mouse tidak dapat dikirim oleh Chromium headless. DnD diuji dengan event sintetis
  (`dragstart`/`dragover`/`drop`) yang melewati handler yang sama.
- Password uji ada di `proxy.py`. Jangan pakai di lingkungan mana pun selain uji lokal.

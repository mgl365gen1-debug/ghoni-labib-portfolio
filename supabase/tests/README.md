# Tes Supabase (lokal)

Tes ini meniru lingkungan Supabase (role anon dan authenticated, fungsi auth.uid(), skema storage) di PostgreSQL biasa.

1. Buat database uji, lalu jalankan berurutan:
   - `00_supabase_simulation.sql`
   - `../migrations/0001_init.sql`
   - `../migrations/0002_admin_features.sql`
2. Jalankan `01_rls_0001.sql` dan `02_rls_0002.sql` dengan psql, lalu periksa setiap hasil sesuai komentar "harus ...".
3. Tes API (`api_smoke.py`) membutuhkan PostgREST yang menunjuk ke database yang sama, dengan JWT secret
   `test-jwt-secret-yang-panjangnya-lebih-dari-32-karakter`. Jalankan `python3 api_smoke.py`.

Tes ini tidak menggantikan pengujian pada proyek Supabase sungguhan: Auth, pengiriman email reset password,
dan API Storage yang sebenarnya perlu diuji di proyek Anda.

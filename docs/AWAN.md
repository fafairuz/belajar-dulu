# Pasang di internet

Satu Cloudflare Worker menghidangkan web app dan API. Data keluarga disimpan dalam Supabase.
Jangan letak key, password atau email keluarga dalam git atau chat AI.

## 1. Supabase
1. Daftar di https://supabase.com/dashboard (boleh guna GitHub).
2. **New project**: nama `belajar-dulu`, region Singapore. Simpan password database dalam password manager.
3. **SQL Editor**: tampal seluruh `supabase/migrations/20270102000000_asas.sql`, kemudian **Run**.
4. Dalam query baharu, tukar kedua-dua email kepada akaun Google ibu dan ayah, kemudian **Run**:

   ```sql
   with k as (insert into public.keluarga default values returning id)
   insert into public.ahli (email, keluarga_id)
   select lower(e), k.id from k, unnest(array['ibu@contoh.com', 'ayah@contoh.com']) e;
   ```

   Jalankan sekali sahaja. Dua kali akan gagal kerana email sudah ada.

## 2. Login Google
1. Dalam Supabase, buka **Authentication > Sign In / Providers > Google** dan salin **Callback URL**.
2. Buka https://console.cloud.google.com/auth, cipta project, pilih audience **External**, dan tambah kedua-dua email sebagai **Test users**.
3. **Clients > Create client > Web application**. Tampal Callback URL tadi dalam **Authorized redirect URIs**.
4. Salin Client ID dan Client secret ke halaman Google dalam Supabase, hidupkan, kemudian simpan.
5. Matikan provider **Email**, kerana app ini tidak menggunakannya.

## 3. Cloudflare
1. Daftar di https://dash.cloudflare.com dan sahkan email. Buka **Workers & Pages** sekali untuk memilih subdomain `workers.dev`.
2. Dalam folder projek:

   ```
   npm install
   npx wrangler login
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_SECRET_KEY
   node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64'))" | npx wrangler secret put KUNCI_INDUK
   npm run pasang
   ```

   - `SUPABASE_URL`: bentuknya `https://xxxx.supabase.co`.
   - `SUPABASE_SECRET_KEY`: **Settings > API Keys > Secret keys**, bermula dengan `sb_secret_`.
   - `KUNCI_INDUK` menyulitkan key AI. Jika ditukar, key AI perlu diisi semula; kemajuan anak tidak terjejas.
3. Salin alamat `https://belajar-dulu.<subdomain>.workers.dev` yang dipaparkan.
4. Dalam Supabase, **Authentication > URL Configuration**: isi alamat itu sebagai **Site URL**, dan alamat yang sama dengan `/auth/balik` di hujung dalam **Redirect URLs**.

Buka alamat itu, login Google, kemudian tetapkan kata laluan ibu bapa sebelum anak menggunakannya.

## 4. Pemasangan automatik
1. Dalam Cloudflare: **My Profile > API Tokens > Create Token**, templat **Edit Cloudflare Workers**. Hadkan kepada akaun ini sahaja.
2. Dalam GitHub: **Settings > Environments > cloudflare**, tambah secret `CLOUDFLARE_API_TOKEN`.
3. Variable `CLOUDFLARE_ACCOUNT_ID` menyimpan ID akaun Cloudflare (bukan rahsia).

Secret Supabase dan `KUNCI_INDUK` kekal dalam Cloudflare; GitHub tidak memerlukannya.

## Selepas itu
- Update: merge PR ke `main`. GitHub Actions menguji dan memasangnya. Jalankan fail baharu dalam `supabase/migrations/` sebelum merge, jika ada.
- Kecemasan, jika GitHub tidak boleh digunakan: `npm run pasang` dari PC yang sudah `npx wrangler login`.
- Peranti hilang: dalam SQL Editor, `delete from public.peranti;`. Semua peranti perlu login semula.
- Lupa kata laluan ibu bapa: `update public.keluarga set kata = null;`, kemudian terus tetapkan yang baharu.
- Pelan percuma Supabase menjeda projek selepas seminggu tanpa aktiviti. Buka dashboard untuk sambung semula.
- Uji pada PC tanpa akaun: `npm test` menjalankan migrasi pada Postgres sebenar dalam memori.

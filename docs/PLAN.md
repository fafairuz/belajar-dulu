# Plan

## Keputusan
- Mula dengan kelas virtual berbantukan AI. Lock PC dibuat kemudian.
- Repo public, format SHA-1. Keselamatan tidak bergantung pada kod yang disembunyikan.
- Yang tidak masuk repo: key, signing key, private key CA, data anak, halaman buku teks.
- Pelajaran dan jawapan masuk git supaya semua laptop keluarga dapat kandungan yang sama.
  Risiko diterima: sesiapa yang membaca repo public boleh melihat jawapan.
- Stack: React dan API dalam satu Cloudflare Worker, Supabase (Postgres dan login Google), agent C#/.NET.
- Browser tidak pernah bercakap terus dengan database. Hanya Worker ada kunci Supabase, dan semua jadual
  tertutup kepada `anon` dan `authenticated`.
- Ibu bapa login Google sekali pada setiap peranti (90 hari); hanya email dalam jadual `ahli` diterima.
  Anak tidak perlu email. Ruang ibu bapa masih ada kata laluan sendiri, sah 2 jam pada peranti itu sahaja.
- Versi PC (`npm start`) kekal untuk guna tanpa internet; datanya tidak disegerakkan dengan versi internet.
- API key AI hanya di server; web app tidak memanggil penyedia AI terus.
- Jam belajar dan jawapan disahkan di server.

## Fasa
- [x] 1. Repo asas dan GitHub
- [ ] 2. Kelas virtual: pelajaran, latihan, tutor AI
  - [x] Versi tempatan: latihan, karangan, tutor contoh, panel ibu bapa
  - [x] Profil anak (nama panggilan, tahun, wau) dengan kemajuan berasingan
  - [x] Buku teks BM Tahun 4 lengkap: 27 unit ikut turutan, 351 soalan (243 Tahun 4, 108 Tahun 5),
        satu petikan asli dan satu karangan setiap unit
  - [x] Logo, favicon dan nota jenama (`docs/JENAMA.md`)
  - [ ] Bahagian buku yang belum ada: lisan dan dengar, tulisan Jawi, nyanyian dan lakonan
  - [ ] Semak bahagian Tahun 5 dengan buku teks sebenar apabila tersedia
  - [ ] Pelajaran Tahun 3
  - [ ] Semak syarat penyedia AI, kemudian uji dengan key sebenar
  - [ ] Semakan kandungan oleh ibu bapa dan tambah pelajaran
- [ ] 3. Login dan profil dalam talian, rekod jam, dashboard ibu bapa dari telefon
  - [x] Skema Supabase, Worker dan login Google; diuji tempatan dengan Postgres sebenar dan login palsu
  - [x] Akaun didaftarkan dan app dipasang di Cloudflare (`docs/AWAN.md`)
  - [ ] Uji login Google sebenar pada telefon dan laptop kedua
  - [x] Rekod masa belajar dan minit wajib bagi setiap anak: jadual mingguan dan tarikh khas
  - [x] CI/CD: PR diuji, `main` dipasang automatik
- [ ] 4. Agent PC: lock/unlock
- [ ] 5. Auto-update, offline, notifikasi

## Kelas virtual (fasa 2)
- Sasaran: Tahun 3-6. Subjek pertama: Bahasa Malaysia.
- Murid Tahun 5 yang lemah asas bermula dengan kebanyakan soalan Tahun 4. Apabila sekurang-kurangnya
  80% asas betul pada cubaan pertama, set seterusnya separuh soalan Tahun 5.
- Tutor menerangkan dalam BM, dengan bantuan English bila perlu.
- Aliran: pelajaran pendek, latihan, maklum balas, tutor AI.
- Tutor beri petunjuk dahulu, bukan terus jawapan.
- Sengaja salah tidak memberi kelebihan: jawapan tidak pernah ditunjukkan, soalan berehat 5 minit
  selepas 3 kali salah, dan markah cubaan pertama kekal walaupun latihan diulang.
- Masa belajar dikira oleh server hanya apabila jawapan betul: masa sejak jawapan betul sebelumnya, paling banyak
  2 minit. Meneka, berehat, terbiar atau dua peranti serentak tidak menambah masa. Masa membaca nota dan menulis
  karangan belum dikira sepenuhnya kerana server tidak dapat mengesahkannya.
- Unit 18-27 dalam buku banyak mengulang kemahiran Unit 1-17, jadi beberapa pelajaran bertajuk "Ulang kaji".
- Latihan sebenar ikut topik buku teks sekolah anak, dengan ayat dan soalan asli. Disimpan di `content/`.
- Jawapan objektif disemak oleh kod server, bukan AI. AI beri komen untuk karangan.
- Kelas tetap berfungsi bila AI dimatikan atau gagal.

### Penyedia AI
- OpenAI dahulu, Claude pilihan kemudian, melalui satu antara muka yang sama.
- Ibu bapa boleh isi key, hidup/matikan setiap penyedia, dan susun keutamaan.
- Jika penyedia pertama gagal, cuba yang seterusnya yang dihidupkan.
- Key disulitkan di server dan tidak dipaparkan semula selepas disimpan.
- Ada had guna harian. Jangan hantar nama atau data peribadi anak kepada AI.
- Tutor terhad kepada pelajaran semasa, maksud perkataan dan pengetahuan am sekolah rendah. Soalan luar topik
  atau yang menyebut bahaya dibalas dengan teks tetap daripada server, bukan ayat AI.
- Model OpenAI: `gpt-6-luna` (Januari 2027). `gpt-4o` dan `gpt-4o-mini` ditutup pada 14 Januari 2027.
- Key diisi sekali dalam versi internet dan dipakai oleh semua peranti keluarga. Key tidak dihantar ke peranti.
- Semak syarat penyedia tentang pengguna bawah umur sebelum guna API sebenar.

## Nota untuk fasa 4 (belum dibina)
- TLS antara agent dan server guna CA sendiri. Private key CA disimpan offline;
  setiap PC ada sijil sendiri yang boleh dibatalkan.
- Web app untuk browser kekal guna sijil awam biasa.
- PIN kecemasan dijana automatik dan di-email kepada kedua-dua ibu bapa:
  sekali guna, ada tarikh luput dan had cubaan.
- Ibu bapa boleh unlock dari jauh untuk tempoh tertentu; PC lock semula bila tamat.
- Akaun Windows anak mesti Standard, bukan Administrator.
- Update agent mesti bertandatangan dan boleh rollback.

## Belum diputuskan
- Sama ada masa lebih boleh dibawa ke hari lain

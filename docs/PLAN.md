# Plan

## Keputusan
- Mula dengan kelas virtual berbantukan AI. Lock PC dibuat kemudian.
- Repo public, format SHA-1. Keselamatan tidak bergantung pada kod yang disembunyikan.
- Yang tidak masuk repo: key, signing key, private key CA, data anak, halaman buku teks.
- Pelajaran dan jawapan masuk git supaya semua laptop keluarga dapat kandungan yang sama.
  Risiko diterima: sesiapa yang membaca repo public boleh melihat jawapan.
- Cadangan stack: React PWA di Cloudflare Pages, Supabase, agent C#/.NET.
- API key AI hanya di server; web app tidak memanggil penyedia AI terus.
- Jam belajar dan jawapan disahkan di server.

## Fasa
- [x] 1. Repo asas dan GitHub
- [ ] 2. Kelas virtual: pelajaran, latihan, tutor AI
  - [x] Versi tempatan: 3 pelajaran BM contoh, latihan, karangan, tutor contoh, panel ibu bapa
  - [ ] Semak syarat penyedia AI, kemudian uji dengan key sebenar
  - [ ] Semakan kandungan oleh ibu bapa dan tambah pelajaran
- [ ] 3. Login, profil anak, rekod jam, dashboard ibu bapa
- [ ] 4. Agent PC: lock/unlock
- [ ] 5. Auto-update, offline, notifikasi

## Kelas virtual (fasa 2)
- Sasaran: Tahun 4-6. Subjek pertama: Bahasa Malaysia.
- Tutor menerangkan dalam BM, dengan bantuan English bila perlu.
- Aliran: pelajaran pendek, latihan, maklum balas, tutor AI.
- Tutor beri petunjuk dahulu, bukan terus jawapan.
- Sengaja salah tidak memberi kelebihan: jawapan tidak pernah ditunjukkan, soalan berehat 5 minit
  selepas 3 kali salah, dan markah cubaan pertama kekal walaupun latihan diulang.
- Fasa 3: jam belajar dikira daripada kemajuan sebenar; masa meneka atau berehat tidak dikira.
- Latihan sebenar ikut topik buku teks sekolah anak, dengan ayat dan soalan asli. Disimpan di `content/`.
- Jawapan objektif disemak oleh kod server, bukan AI. AI beri komen untuk karangan.
- Kelas tetap berfungsi bila AI dimatikan atau gagal.

### Penyedia AI
- OpenAI dahulu, Claude pilihan kemudian, melalui satu antara muka yang sama.
- Ibu bapa boleh isi key, hidup/matikan setiap penyedia, dan susun keutamaan.
- Jika penyedia pertama gagal, cuba yang seterusnya yang dihidupkan.
- Key disulitkan di server dan tidak dipaparkan semula selepas disimpan.
- Ada had guna harian. Jangan hantar nama atau data peribadi anak kepada AI.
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
- Jam wajib sehari dan cara kesan anak aktif belajar

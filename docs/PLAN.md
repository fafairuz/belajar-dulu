# Plan

## Keputusan
- Mula dengan kelas virtual berbantukan AI. Lock PC dibuat kemudian.
- Repo public, format SHA-1. Keselamatan tidak bergantung pada kod yang disembunyikan.
- Yang tidak masuk repo: key, signing key, private key CA, skema jawapan, data anak.
- Cadangan stack: React PWA di Cloudflare Pages, Supabase, agent C#/.NET.
- API key AI hanya di server; web app tidak memanggil penyedia AI terus.
- Jam belajar dan jawapan disahkan di server.

## Fasa
- [x] 1. Repo asas dan GitHub
- [ ] 2. Kelas virtual: pelajaran, latihan, tutor AI
- [ ] 3. Login, profil anak, rekod jam, dashboard ibu bapa
- [ ] 4. Agent PC: lock/unlock
- [ ] 5. Auto-update, offline, notifikasi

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
- Tahap anak, subjek pertama, bahasa, penyedia AI
- Jam wajib sehari dan cara kesan anak aktif belajar

## Sebelum bina web app
- Pasang Node LTS semasa (PC utama masih v14).

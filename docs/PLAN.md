# Plan

## Keputusan
- Mula dari kosong.
- Cadangan stack: React PWA di Cloudflare Pages, Supabase, agent C#/.NET, GitHub private repo.
- Bukan AWS: elak kos selepas free tier dan kerja menjaga server.
- Agent yang menghubungi Supabase; tiada port router dibuka.
- Akaun Windows anak mesti Standard, bukan Administrator.
- Bila offline, agent guna status terakhir; ibu bapa ada PIN kecemasan.
- Update agent hanya dari release yang diluluskan, dan boleh rollback.

## Andaian (belum disahkan)
- "Jam" bermaksud jam belajar dalam app ini.
- PC anak guna Windows.

## Fasa
- [ ] 1. Repo asas dan GitHub
- [ ] 2. Login, profil anak, dashboard ibu bapa
- [ ] 3. Modul belajar dan kiraan jam
- [ ] 4. Agent: lock/unlock dan tambah masa
- [ ] 5. Auto-update, offline, notifikasi

## Belum diputuskan
- Umur anak, subjek, dan jam wajib sehari
- Cara kesan anak aktif belajar

## Sebelum fasa 2
- Pasang versi Node LTS semasa (PC utama masih v14).

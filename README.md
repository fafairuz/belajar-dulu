# Belajar Dulu

App keluarga: cukupkan jam belajar, baru PC dibuka untuk bermain.

- Pasang di internet: [docs/AWAN.md](docs/AWAN.md)
- Arahan untuk AI dan penyumbang: [AGENTS.md](AGENTS.md)
- Plan dan status: [docs/PLAN.md](docs/PLAN.md)

## Jalankan

Perlu Node 24 atau lebih baharu.

```
npm install
npm start
```

Buka http://localhost:8787. Ibu bapa tetapkan kata laluan di **Ibu bapa** dahulu.
Server hanya boleh dicapai dari PC yang sama.

- Semakan: `npm run typecheck`, `npm test`, `npm run build`
- Semasa mengubah kod: jalankan `npm run dev:server` dan `npm run dev:web` serentak.
- Data, kata laluan (hash) dan key AI (disulitkan) ada dalam `data/`, yang tidak masuk git.
  Sandarkan `stor.json` dan `induk.key` bersama.
- Pelajaran baharu: tambah fail JSON dalam `content/` ikut bentuk `content/bm-4-tema-1.json` (satu fail bagi satu tema buku), import dalam `awan/kandungan.ts`, kemudian mulakan semula server.
  Fail dalam `data/content/` juga dibaca, tetapi tidak masuk git.
- Lupa kata laluan: hentikan server, tukar `ibuBapa` dalam `data/stor.json` kepada `null`, kemudian tetapkan semula.

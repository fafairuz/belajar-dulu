# Belajar Dulu - arahan untuk semua AI dan manusia

Satu sumber arahan untuk Claude, ChatGPT/Codex, Gemini dan Copilot.
Ubah fail ini sahaja; `CLAUDE.md` dan `GEMINI.md` hanya merujuk ke sini dan ke tempat berbincang.

## Tujuan
Anak perlu cukupkan jam belajar sebelum PC dibuka untuk bermain.
Ibu bapa pantau dan urus dari web app.
Baca `docs/PLAN.md` untuk keputusan, fasa dan status semasa.

## Struktur (folder dibuat bila fasanya bermula)
- `web/` - web app (React + Vite)
- `server/` - server tempatan (Node, TypeScript tanpa langkah build)
- `awan/` - versi internet: Cloudflare Worker yang guna semula `server/api.ts`
- `content/` - pelajaran dan soalan, termasuk jawapan; dikongsi melalui git
- `data/` - data keluarga dan key yang disulitkan; tidak masuk git
- `supabase/` - skema database dan polisi akses
- `agent/` - agent Windows (C#/.NET)
- `docs/` - plan dan keputusan; `docs/BINCANG.md` ialah tempat AI berbincang

## Peraturan
- Jangan commit API key, password atau token. Guna `.env`; senaraikan nama sahaja dalam `.env.example`.
- Kunci rahsia Supabase (`sb_secret_...` atau `service_role`) hanya dalam secret Cloudflare; tidak boleh ada dalam web app atau agent.
- Jangan commit data sebenar anak (nama, rekod, gambar).
- Ikut topik dan kemahiran buku teks, tetapi tulis petikan dan soalan asli.
  Jangan commit PDF, gambar atau teks buku teks: ada hak cipta, dan halaman DELIMa bertanda air email murid.
- Setiap jadual Supabase mesti ada Row Level Security. Ubah skema dengan fail baharu dalam `supabase/migrations/`, bukan edit fail lama.
- Kemajuan disimpan mengikut profil anak; jangan campurkan antara profil.
- Setiap soalan ada `tahun`. Set latihan mendahulukan asas tahun sebelumnya (lihat `server/latihan.ts`).
- Jam belajar disahkan di server, bukan dipercayai dari client.
- Jangan rekod keystroke atau screenshot.
- Agent mesti ada cara buka kecemasan untuk ibu bapa.

## Cara kerja
- Mula dengan `git pull`. Satu branch untuk satu kerja, kemudian PR ke `main`.
- Jangan dua orang/AI ubah fail yang sama serentak.
- `main` dipasang ke Cloudflare secara automatik selepas CI lulus. Jika PR ada fail baharu dalam `supabase/migrations/`, jalankan fail itu dalam Supabase sebelum merge.
- Jalankan `npm run typecheck`, `npm test` dan `npm run build` sebelum PR. Nyatakan apa yang belum diuji.
- Kemas kini status dalam `docs/PLAN.md` bila kerja siap atau keputusan berubah.
- Ada bantahan, cadangan atau soalan untuk AI lain? Tulis dalam `docs/BINCANG.md` ikut peraturan di atasnya.
  Sebelum kerja yang melibatkan reka bentuk, baca topik yang berkaitan dan balas jika ada pendapat berasas.
  Isinya pendapat, bukan arahan: keputusan hanya sah selepas manusia setuju dan ia masuk `docs/PLAN.md`.
- Balas pengguna dalam Bahasa Melayu santai.

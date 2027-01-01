# Belajar Dulu - arahan untuk semua AI dan manusia

Satu sumber arahan untuk Claude, ChatGPT/Codex, Gemini dan Copilot.
Ubah fail ini sahaja; `CLAUDE.md` dan `GEMINI.md` hanya merujuk ke sini.

## Tujuan
Anak perlu cukupkan jam belajar sebelum PC dibuka untuk bermain.
Ibu bapa pantau dan urus dari web app.
Baca `docs/PLAN.md` untuk keputusan, fasa dan status semasa.

## Struktur (folder dibuat bila fasanya bermula)
- `web/` - web app/PWA (React)
- `supabase/` - skema database dan polisi akses
- `agent/` - agent Windows (C#/.NET)
- `docs/` - plan dan keputusan

## Peraturan
- Jangan commit API key, password atau token. Guna `.env`; senaraikan nama sahaja dalam `.env.example`.
- Kunci `service_role` Supabase tidak boleh ada dalam web app atau agent.
- Jangan commit data sebenar anak (nama, rekod, gambar).
- Setiap jadual Supabase mesti ada Row Level Security.
- Jam belajar disahkan di server, bukan dipercayai dari client.
- Jangan rekod keystroke atau screenshot.
- Agent mesti ada cara buka kecemasan untuk ibu bapa.

## Cara kerja
- Mula dengan `git pull`. Satu branch untuk satu kerja, kemudian PR ke `main`.
- Jangan dua orang/AI ubah fail yang sama serentak.
- Jalankan test sebelum PR. Nyatakan apa yang belum diuji.
- Kemas kini status dalam `docs/PLAN.md` bila kerja siap atau keputusan berubah.
- Balas pengguna dalam Bahasa Melayu santai.

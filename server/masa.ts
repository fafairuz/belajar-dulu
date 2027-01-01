import { tarikh, type Data, type Profil } from './data.ts';

/** Minit wajib jika ibu bapa belum menetapkan jadual. */
export const ASAL_MINIT = 30;
export const MAKS_MINIT = 600;
/** Masa paling lama yang dikira bagi satu jawapan betul, supaya masa terbiar tidak menjadi masa belajar. */
const MAKS_JAWAPAN_MS = 2 * 60_000;
const SIMPAN_HARI = 60;
const SEHARI = 86_400_000;

/** 0 = Ahad. `t` ialah tarikh YYYY-MM-DD. */
const hariMinggu = (t: string) => new Date(`${t}T00:00:00Z`).getUTCDay();
export const tarikhSah = (t: unknown): t is string =>
  typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) && new Date(t).toISOString().startsWith(t);

/** Tarikh khas mengatasi jadual mingguan. */
export const sasaran = (p: Profil, t: string) => p.khas?.[t] ?? p.jadual?.[hariMinggu(t)] ?? ASAL_MINIT;

export function masaHari(d: Data, p: Profil, t: string) {
  const saat = d.masa[p.id]?.hari[t] ?? 0;
  const minit = sasaran(p, t);
  return { tarikh: t, saat, sasaran: minit, cukup: saat >= minit * 60 };
}
export const masaKini = (d: Data, p: Profil, kini: number) => masaHari(d, p, tarikh(kini));
export const tujuhHari = (d: Data, p: Profil, kini: number) =>
  Array.from({ length: 7 }, (_, i) => masaHari(d, p, tarikh(kini - (6 - i) * SEHARI)));

/**
 * Dipanggil hanya selepas jawapan betul. Masa dikira dari jawapan betul sebelumnya mengikut jam server,
 * jadi meneka, berehat atau membuka dua peranti serentak tidak menambah masa.
 */
export function tambahMasa(d: Data, p: Profil, kini: number) {
  const m = (d.masa[p.id] ??= { akhir: 0, hari: {} });
  const t = tarikh(kini);
  m.hari[t] = (m.hari[t] ?? 0) + Math.round(Math.min(Math.max(kini - m.akhir, 0), MAKS_JAWAPAN_MS) / 1000);
  m.akhir = kini;
  const lama = tarikh(kini - SIMPAN_HARI * SEHARI);
  for (const k of Object.keys(m.hari)) if (k < lama) delete m.hari[k];
}

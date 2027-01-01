import type { Pelajaran, Soalan } from './kandungan.ts';
import type { RekodPelajaran } from './data.ts';

export const SAIZ_SET = 8;
export const MIN_SOALAN = 5;

export const sesuai = (p: Pelajaran, tahun: number) => p.soalan.filter((s) => s.tahun <= tahun);

/**
 * Pilih satu set: soalan asas (tahun lebih rendah) dahulu, kemudian soalan tahun semasa.
 * Selagi asas belum kukuh, kebanyakan soalan ialah soalan asas.
 */
export function pilihSet(p: Pelajaran, tahun: number, rekod: RekodPelajaran | undefined, rawak: () => number = Math.random): string[] {
  const r = (s: Soalan) => rekod?.soalan[s.id];
  // Belum pernah dijawab, kemudian yang lemah, kemudian yang sudah dikuasai.
  const utamakan = (senarai: Soalan[]) =>
    senarai
      .map((s) => ({ s, k: !r(s)?.cubaan ? 0 : !r(s)!.pertama ? 1 : 2, x: rawak() }))
      .sort((a, b) => a.k - b.k || a.x - b.x)
      .map((x) => x.s);
  const semua = sesuai(p, tahun);
  const asas = utamakan(semua.filter((s) => s.tahun < tahun));
  const semasa = utamakan(semua.filter((s) => s.tahun === tahun));
  const dijawab = asas.filter((s) => r(s)?.cubaan);
  const kukuh = dijawab.length >= 4 && dijawab.filter((s) => r(s)!.pertama).length / dijawab.length >= 0.8;
  const nAsas = Math.max(SAIZ_SET - semasa.length, Math.min(asas.length, kukuh ? 4 : 6));
  const set = [...asas.slice(0, nAsas), ...semasa.slice(0, SAIZ_SET - Math.min(nAsas, asas.length))];
  return set.map((s) => s.id);
}

/** 1 bintang untuk menyiapkan set, 2 dan 3 untuk jawapan betul pada cubaan pertama dalam set itu. */
export const kiraBintang = (pertama: number, jumlah: number) => (pertama / jumlah >= 0.85 ? 3 : pertama / jumlah >= 0.6 ? 2 : 1);

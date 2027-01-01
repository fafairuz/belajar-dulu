import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Soalan = {
  id: string;
  jenis: 'pilih' | 'isi';
  teks: string;
  pilihan?: string[];
  jawapan: string[];
  petunjuk: string;
  terang: string;
};
export type Pelajaran = {
  id: string;
  tajuk: string;
  ringkas: string;
  nota: { tajuk: string; isi: string; contoh: string[] }[];
  soalan: Soalan[];
  karangan: string;
};

export const normal = (s: string) =>
  s.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?,]+$/, '').trim();

export const betulkah = (s: Soalan, jawapan: string) =>
  s.jawapan.some((j) => normal(j) === normal(jawapan));

function semak(p: Pelajaran, fail: string) {
  const gagal = (sebab: string): never => {
    throw new Error(`${fail}: pelajaran "${p.id}": ${sebab}`);
  };
  if (!/^[a-z0-9-]+$/.test(p.id ?? '')) gagal('id tidak sah');
  if (!p.tajuk || !p.ringkas || !p.karangan || !p.nota?.length || !p.soalan?.length) gagal('medan tidak lengkap');
  if (new Set(p.soalan.map((s) => s.id)).size !== p.soalan.length) gagal('id soalan berulang');
  for (const s of p.soalan) {
    if (!s.teks || !s.petunjuk || !s.terang || !s.jawapan?.length) gagal(`soalan ${s.id} tidak lengkap`);
    if (s.jenis === 'pilih' && !s.pilihan?.some((x) => betulkah(s, x))) gagal(`soalan ${s.id}: jawapan tiada dalam pilihan`);
  }
}

/** Contoh awam dari content/, dan kandungan keluarga dari data/content/ (tidak masuk git). */
export function muatPelajaran(folders: string[]): Map<string, Pelajaran> {
  const hasil = new Map<string, Pelajaran>();
  for (const folder of folders) {
    if (!existsSync(folder)) continue;
    for (const nama of readdirSync(folder).filter((n) => n.endsWith('.json')).sort()) {
      for (const p of JSON.parse(readFileSync(join(folder, nama), 'utf8')) as Pelajaran[]) {
        semak(p, nama);
        hasil.set(p.id, p);
      }
    }
  }
  return hasil;
}

/** Buang jawapan, petunjuk dan penerangan sebelum dihantar ke browser. */
export const untukMurid = (p: Pelajaran) => ({
  id: p.id,
  tajuk: p.tajuk,
  ringkas: p.ringkas,
  nota: p.nota,
  karangan: p.karangan,
  soalan: p.soalan.map(({ id, jenis, teks, pilihan }) => ({ id, jenis, teks, pilihan })),
});

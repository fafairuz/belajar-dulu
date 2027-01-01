import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Soalan = {
  id: string;
  tahun: number;
  jenis: 'pilih' | 'isi';
  teks: string;
  pilihan?: string[];
  jawapan: string[];
  petunjuk: string;
  terang: string;
  /** Soalan pemahaman: petikan pelajaran dipaparkan bersama soalan. */
  petikan?: boolean;
};
export type Pelajaran = {
  id: string;
  unit: number;
  tema: string;
  tajuk: string;
  ringkas: string;
  rujukan: string;
  nota: { tahun: number; tajuk: string; isi: string; contoh: string[] }[];
  petikan?: { tajuk: string; isi: string };
  soalan: Soalan[];
  karangan: string;
};

export const normal = (s: string) =>
  s.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?,]+$/, '').trim();

/** Pilihan dibandingkan tepat kerana ada soalan yang hanya berbeza pada huruf besar atau tanda baca. */
export const betulkah = (s: Soalan, jawapan: string) =>
  s.jenis === 'pilih' ? s.jawapan.includes(jawapan.trim()) : s.jawapan.some((j) => normal(j) === normal(jawapan));

function semak(p: Pelajaran, fail: string) {
  const gagal = (sebab: string): never => {
    throw new Error(`${fail}: pelajaran "${p.id}": ${sebab}`);
  };
  if (!/^[a-z0-9-]+$/.test(p.id ?? '')) gagal('id tidak sah');
  if (!Number.isInteger(p.unit) || !p.tema) gagal('unit atau tema tiada');
  if (!p.tajuk || !p.ringkas || !p.karangan || !p.nota?.length || !p.soalan?.length) gagal('medan tidak lengkap');
  if (new Set(p.soalan.map((s) => s.id)).size !== p.soalan.length) gagal('id soalan berulang');
  for (const s of p.soalan) {
    if (!Number.isInteger(s.tahun)) gagal(`soalan ${s.id}: tahun tidak sah`);
    if (!s.teks || !s.petunjuk || !s.terang || !s.jawapan?.length) gagal(`soalan ${s.id} tidak lengkap`);
    if (s.petikan && !p.petikan?.isi) gagal(`soalan ${s.id}: petikan tiada`);
    if (s.jenis === 'pilih' && !s.pilihan?.some((x) => betulkah(s, x))) gagal(`soalan ${s.id}: jawapan tiada dalam pilihan`);
  }
}

/** content/ dikongsi melalui git; data/content/ kekal pada PC ini. */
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
export const untukMurid = (p: Pelajaran, tahun: number, set: string[]) => ({
  id: p.id,
  unit: p.unit,
  tema: p.tema,
  tajuk: p.tajuk,
  ringkas: p.ringkas,
  rujukan: p.rujukan,
  karangan: p.karangan,
  nota: p.nota.filter((n) => n.tahun <= tahun),
  petikan: p.petikan,
  soalan: set.map((id) => {
    const s = p.soalan.find((x) => x.id === id)!;
    return { id, tahun: s.tahun, jenis: s.jenis, teks: s.teks, pilihan: s.pilihan, petikan: s.petikan };
  }),
});

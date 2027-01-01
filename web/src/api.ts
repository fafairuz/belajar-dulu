export type RekodSoalan = { cubaan: number; betul: boolean; pertama: boolean; rehatHingga: number; rehatKali: number };
export type Kemajuan = { soalan: Record<string, RekodSoalan>; betul: number; pertama: number; jumlah: number };
export type Soalan = { id: string; jenis: 'pilih' | 'isi'; teks: string; pilihan?: string[] };
export type Pelajaran = {
  id: string; tajuk: string; ringkas: string; karangan: string;
  nota: { tajuk: string; isi: string; contoh: string[] }[];
  soalan: Soalan[]; kemajuan: Kemajuan;
};
export type Balasan = { teks: string; sumber: 'ai' | 'contoh' };
export type IdPenyedia = 'openai' | 'claude';
export type Tetapan = {
  aktif: boolean; susunan: IdPenyedia[]; hadHarian: number; gunaHariIni: number; ralatAkhir: string | null;
  penyedia: Record<IdPenyedia, { aktif: boolean; model: string; adaKey: boolean }>;
  kemajuan: (Kemajuan & { id: string; tajuk: string })[];
};

export async function api<T>(laluan: string, badan?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/${laluan}`, badan === undefined ? undefined : {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(badan),
    });
  } catch {
    throw new Error('Server tidak dapat dihubungi. Semak sama ada ia masih berjalan.');
  }
  const isi = await r.json().catch(() => null);
  if (!r.ok) throw new Error(isi?.ralat ?? 'Ada masalah. Cuba lagi.');
  return isi as T;
}
export const mesejRalat = (e: unknown) => (e instanceof Error ? e.message : 'Ada masalah. Cuba lagi.');

export type RekodSoalan = { cubaan: number; betul: boolean; rehatHingga: number };
type Ringkasan = { betul: number; jumlah: number; siap: number; bintang: number; dijawab: number; pertama: number; rehat: number };
export type Kemajuan = Ringkasan & { soalan: Record<string, RekodSoalan> };
export type Soalan = { id: string; tahun: number; jenis: 'pilih' | 'isi'; teks: string; pilihan?: string[]; petikan?: boolean };
export type Pelajaran = {
  id: string; unit: number; tema: string; tajuk: string; ringkas: string; rujukan: string; karangan: string;
  nota: { tahun: number; tajuk: string; isi: string; contoh: string[] }[];
  petikan?: { tajuk: string; isi: string };
  soalan: Soalan[]; kemajuan: Kemajuan;
};
export type Masa = { tarikh: string; saat: number; sasaran: number; cukup: boolean };
export type ProfilAsas = { id: string; nama: string; tahun: number; wau: number };
export type Profil = ProfilAsas & { masa: Masa };
export type Balasan = { teks: string; sumber: 'ai' | 'contoh' };
export type IdPenyedia = 'openai' | 'claude';
export type Tetapan = {
  aktif: boolean; susunan: IdPenyedia[]; hadHarian: number; gunaHariIni: number; ralatAkhir: string | null;
  penyedia: Record<IdPenyedia, { aktif: boolean; model: string; adaKey: boolean }>;
  profil: (ProfilAsas & { jadual: number[]; khas: Record<string, number>; minggu: Masa[]; kemajuan: (Ringkasan & { id: string; unit: number; tajuk: string })[] })[];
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
  // Login tamat: muat semula supaya skrin login dipaparkan.
  if (r.status === 401 && isi?.perluMasuk) location.replace('/');
  if (!r.ok) throw new Error(isi?.ralat ?? 'Ada masalah. Cuba lagi.');
  return isi as T;
}
export const mesejRalat = (e: unknown) => (e instanceof Error ? e.message : 'Ada masalah. Cuba lagi.');

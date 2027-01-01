import { Buffer } from 'node:buffer';
import { isDeepStrictEqual } from 'node:util';
import { asal, type Data, type Simpanan } from '../server/data.ts';

/** `fetch` ialah pembalut: Worker menolak fetch yang dipanggil sebagai kaedah objek. */
export type Supabase = { url: string; kunci: string; fetch: typeof fetch };

export async function rpc(s: Supabase, nama: string, hujah: object): Promise<any> {
  const f = s.fetch;
  const r = await f(`${s.url}/rest/v1/rpc/${nama}`, {
    method: 'POST',
    headers: { apikey: s.kunci, 'content-type': 'application/json' },
    body: JSON.stringify(hujah),
    signal: AbortSignal.timeout(15_000),
  });
  // Badan ralat tidak dimasukkan dalam log: ia mungkin mengandungi data keluarga.
  if (!r.ok) throw new Error(`Supabase ${nama}: HTTP ${r.status}`);
  const teks = await r.text();
  return teks ? JSON.parse(teks) : null;
}

type Baris = { keluarga: string; versi: number; data: Partial<Data>; adaKata: boolean; ibuBapa: boolean; kemajuan: Data['kemajuan'] };
const jadiData = (b: Baris): Data => ({ ...asal(), ...b.data, kemajuan: b.kemajuan });

/** Simpanan satu keluarga untuk satu permintaan daripada peranti yang sudah login. */
export class StorAwan implements Simpanan {
  kunci: Buffer;
  ibuBapa: boolean;
  private s: Supabase;
  private token: string;
  private keluarga: string;
  private ada: boolean;

  private constructor(s: Supabase, kunci: Buffer, token: string, b: Baris) {
    this.s = s;
    this.token = token;
    this.kunci = kunci;
    this.keluarga = b.keluarga;
    this.ada = b.adaKata;
    this.ibuBapa = b.ibuBapa;
  }

  /** null jika peranti tidak dikenali atau sudah luput. */
  static async buka(s: Supabase, kunci: Buffer, token: string) {
    const b = await rpc(s, 'bd_muat', { p_hash: token, p_profil: [] });
    return b ? new StorAwan(s, kunci, token, b) : null;
  }

  private async muat(profil?: string[]): Promise<Baris> {
    const b = await rpc(this.s, 'bd_muat', { p_hash: this.token, p_profil: profil ?? null });
    if (!b) throw new Error('Peranti dibuang semasa permintaan.');
    return b;
  }

  baca = async (profil?: string[]) => jadiData(await this.muat(profil));

  ubah = async <T>(f: (d: Data) => T, profil?: string[]): Promise<T> => {
    for (let i = 0; i < 6; i++) {
      const b = await this.muat(profil);
      const lama = jadiData(b);
      const baru = structuredClone(lama);
      const hasil = f(baru);
      if (isDeepStrictEqual(lama, baru)) return hasil;
      const { kemajuan, ibuBapa: _, ...data } = baru;
      const berubah = Object.fromEntries(Object.entries(kemajuan).filter(([id, k]) => !isDeepStrictEqual(k, lama.kemajuan[id])));
      const buang = Object.keys(lama.kemajuan).filter((id) => !kemajuan[id]);
      if (await rpc(this.s, 'bd_simpan', { p_keluarga: this.keluarga, p_versi: b.versi, p_data: data, p_kemajuan: berubah, p_buang: buang })) return hasil;
      await new Promise((r) => setTimeout(r, Math.random() * 60 * (i + 1)));
    }
    throw new Error('Terlalu banyak simpanan serentak.');
  };

  adaKata = async () => this.ada;
  tetapKata = (kata: string): Promise<boolean> => rpc(this.s, 'bd_kata_tetap', { p_keluarga: this.keluarga, p_kata: kata });
  semakKata = (kata: string): Promise<boolean> => rpc(this.s, 'bd_kata_semak', { p_keluarga: this.keluarga, p_kata: kata });
  modIbuBapa = (minit: number): Promise<void> => rpc(this.s, 'bd_ibubapa', { p_hash: this.token, p_minit: minit });
  buangPeranti = (): Promise<void> => rpc(this.s, 'bd_keluar', { p_hash: this.token });
}

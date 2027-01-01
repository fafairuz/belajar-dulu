import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export const PENYEDIA = ['openai', 'claude'] as const;
export type IdPenyedia = (typeof PENYEDIA)[number];
export type Penyedia = { aktif: boolean; model: string; key: string | null };
export type RekodSoalan = {
  cubaan: number;
  /** Cubaan dalam set semasa sahaja. */
  cubaanSet: number;
  betul: boolean;
  /** Keputusan cubaan pertama sekali. Kekal walaupun latihan diulang. */
  pertama: boolean;
  /** Salah berturut-turut sejak rehat terakhir. */
  salah: number;
  rehatHingga: number;
  rehatKali: number;
};

export type RekodPelajaran = { soalan: Record<string, RekodSoalan>; set: string[]; siap: number; bintang: number };
export type Profil = {
  id: string; nama: string; tahun: number; wau: number;
  /** Minit wajib bagi setiap hari, bermula Ahad. */
  jadual?: number[];
  /** Minit wajib pada tarikh tertentu sahaja, contohnya hari ada kelas petang. */
  khas?: Record<string, number>;
};
/** Masa belajar yang disahkan: jawapan betul terakhir (ms) dan jumlah saat setiap hari. */
export type Masa = { akhir: number; hari: Record<string, number> };
/** Tarikh Malaysia (UTC+8). Dikira terus kerana Intl lambat pada panggilan pertama dalam Worker. */
export const tarikh = (ms: number) => new Date(ms + 8 * 3_600_000).toISOString().slice(0, 10);

export type Data = {
  ibuBapa: { garam: string; hash: string } | null;
  ai: {
    aktif: boolean;
    susunan: IdPenyedia[];
    hadHarian: number;
    penyedia: Record<IdPenyedia, Penyedia>;
    guna: { tarikh: string; kali: number };
    ralatAkhir: string | null;
  };
  /** Kata laluan salah berturut-turut. */
  log?: { gagal: number; kunciHingga: number };
  profil: Profil[];
  masa: Record<string, Masa>;
  /** id profil, kemudian id pelajaran. */
  kemajuan: Record<string, Record<string, RekodPelajaran>>;
};

export const asal = (): Data => ({
  ibuBapa: null,
  ai: {
    aktif: false,
    susunan: ['openai', 'claude'],
    hadHarian: 50,
    penyedia: {
      openai: { aktif: false, model: '', key: null },
      claude: { aktif: false, model: '', key: null },
    },
    guna: { tarikh: '', kali: 0 },
    ralatAkhir: null,
  },
  profil: [],
  masa: {},
  kemajuan: {},
});

/** Tempat simpanan data satu keluarga: fail pada PC atau Supabase di internet. */
export interface Simpanan {
  /** Profil yang kemajuannya diperlukan. Tanpa nilai bermaksud semua. */
  baca(profil?: string[]): Promise<Data>;
  /** Jalankan `f` pada salinan terkini dan simpan. `f` mungkin diulang jika ada orang lain menyimpan serentak. */
  ubah<T>(f: (d: Data) => T, profil?: string[]): Promise<T>;
  adaKata(): Promise<boolean>;
  /** Palsu jika kata laluan sudah ditetapkan. */
  tetapKata(kata: string): Promise<boolean>;
  semakKata(kata: string): Promise<boolean>;
  kunci: Buffer;
}

export function sulit(kunci: Buffer, id: IdPenyedia, teks: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', kunci, iv).setAAD(Buffer.from(id));
  const isi = Buffer.concat([c.update(teks, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), isi]).toString('base64');
}

export function buka(kunci: Buffer, id: IdPenyedia, sulit: string): string {
  const b = Buffer.from(sulit, 'base64');
  const d = createDecipheriv('aes-256-gcm', kunci, b.subarray(0, 12)).setAAD(Buffer.from(id));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}

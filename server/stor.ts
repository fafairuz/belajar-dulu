import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const PENYEDIA = ['openai', 'claude'] as const;
export type IdPenyedia = (typeof PENYEDIA)[number];
export type Penyedia = { aktif: boolean; model: string; key: string | null };
export type RekodSoalan = { cubaan: number; betul: boolean; ditunjuk: boolean };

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
  kemajuan: Record<string, { soalan: Record<string, RekodSoalan>; terbaik: number }>;
};

const asal = (): Data => ({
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
  kemajuan: {},
});

export class Stor {
  data: Data;
  private fail: string;
  private kunci: Buffer;

  constructor(folder: string) {
    mkdirSync(folder, { recursive: true });
    this.fail = join(folder, 'stor.json');
    const failKunci = join(folder, 'induk.key');
    if (!existsSync(failKunci)) {
      // Jangan jana kunci baru jika data lama ada: key AI yang disulitkan akan hilang senyap-senyap.
      if (existsSync(this.fail)) throw new Error('induk.key hilang tetapi stor.json masih ada. Pulihkan sandaran dahulu.');
      writeFileSync(failKunci, randomBytes(32), { mode: 0o600, flag: 'wx' });
    }
    this.kunci = readFileSync(failKunci);
    this.data = existsSync(this.fail) ? (JSON.parse(readFileSync(this.fail, 'utf8')) as Data) : asal();
  }

  simpan() {
    writeFileSync(`${this.fail}.tmp`, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    renameSync(`${this.fail}.tmp`, this.fail);
  }

  sulit(id: IdPenyedia, teks: string): string {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.kunci, iv).setAAD(Buffer.from(id));
    const isi = Buffer.concat([c.update(teks, 'utf8'), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), isi]).toString('base64');
  }

  buka(id: IdPenyedia, sulit: string): string {
    const b = Buffer.from(sulit, 'base64');
    const d = createDecipheriv('aes-256-gcm', this.kunci, b.subarray(0, 12)).setAAD(Buffer.from(id));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  }
}

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { asal, type Data, type RekodSoalan, type Simpanan } from './data.ts';

const hash = (kata: string, garam: string) => scryptSync(kata, Buffer.from(garam, 'hex'), 32);

export class Stor implements Simpanan {
  data: Data;
  private fail: string;
  kunci: Buffer;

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
    this.data.masa ??= {};
    // Versi sebelum profil menyimpan kemajuan terus mengikut pelajaran. Simpan sebagai profil supaya tidak hilang.
    if (!this.data.profil) {
      const lama = this.data.kemajuan as unknown as Record<string, { soalan: Record<string, Partial<RekodSoalan>> }>;
      this.data.profil = [];
      this.data.kemajuan = {};
      if (Object.keys(lama).length) {
        this.data.profil.push({ id: 'lama', nama: 'Rekod lama', tahun: 5, wau: 0 });
        this.data.kemajuan.lama = Object.fromEntries(Object.entries(lama).map(([id, k]) => [id, {
          set: [], siap: 0, bintang: 0,
          soalan: Object.fromEntries(Object.entries(k.soalan).map(([s, r]) => [s, {
            cubaan: r.cubaan ?? 0, cubaanSet: 0, betul: false, pertama: r.pertama ?? (!!r.betul && r.cubaan === 1),
            salah: 0, rehatHingga: 0, rehatKali: r.rehatKali ?? 0,
          }])),
        }]));
      }
    }
  }

  simpan() {
    writeFileSync(`${this.fail}.tmp`, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    renameSync(`${this.fail}.tmp`, this.fail);
  }

  baca = async () => structuredClone(this.data);
  ubah = async <T>(f: (d: Data) => T): Promise<T> => {
    const baru = structuredClone(this.data);
    const hasil = f(baru);
    if (!isDeepStrictEqual(baru, this.data)) {
      this.data = baru;
      this.simpan();
    }
    return hasil;
  };
  adaKata = async () => !!this.data.ibuBapa;
  tetapKata = async (kata: string) => {
    if (this.data.ibuBapa) return false;
    const garam = randomBytes(16).toString('hex');
    this.data.ibuBapa = { garam, hash: hash(kata, garam).toString('hex') };
    this.simpan();
    return true;
  };
  semakKata = async (kata: string) => {
    const akaun = this.data.ibuBapa;
    return !!akaun && timingSafeEqual(hash(kata, akaun.garam), Buffer.from(akaun.hash, 'hex'));
  };
}

import { randomBytes } from 'node:crypto';
import { buka, PENYEDIA, sulit, tarikh, type Data, type IdPenyedia, type Profil, type Simpanan } from './data.ts';
import { betulkah, untukMurid, type Pelajaran } from './kandungan.ts';
import { kiraBintang, MIN_SOALAN, pilihSet, sesuai } from './latihan.ts';
import { ASAL_MINIT, MAKS_MINIT, masaKini, tambahMasa, tarikhSah, tujuhHari } from './masa.ts';
import { gunaHariIni, senaraiModel, tanyaTutor, ulasKarangan, type Mesej } from './tutor.ts';

export class Ralat extends Error {
  kod: number;
  constructor(kod: number, mesej: string) {
    super(mesej);
    this.kod = kod;
  }
}

const MAKS_SALAH = 3;
const REHAT_MS = 5 * 60 * 1000;
/** bcrypt dalam Supabase hanya membaca 72 bait pertama. */
const MAKS_KATA = 72;

const teks = (v: unknown, nama: string, maks: number): string => {
  if (typeof v !== 'string' || !v.trim()) throw new Ralat(400, `${nama} kosong.`);
  if (v.length > maks) throw new Ralat(400, `${nama} terlalu panjang (maksimum ${maks} aksara).`);
  return v;
};

/** Perkara yang berbeza antara server pada PC dengan Worker di internet. */
export type Konteks = {
  stor: Simpanan;
  awan: boolean;
  /** Ibu bapa sudah mengisi kata laluan pada peranti ini. */
  ibuBapa(): Promise<boolean>;
  bukaSesi(): Promise<void>;
  tutupSesi(): Promise<void>;
};

export function buatApi({ pelajaran, f = fetch, sekarang = Date.now }: { pelajaran: Map<string, Pelajaran>; f?: typeof fetch; sekarang?: () => number }) {
  const cari = (id: unknown) => {
    const p = typeof id === 'string' ? pelajaran.get(id) : undefined;
    if (!p) throw new Ralat(404, 'Pelajaran tidak dijumpai.');
    return p;
  };
  const cariProfil = (d: Data, id: unknown) => {
    const p = d.profil.find((x) => x.id === id);
    if (!p) throw new Ralat(404, 'Profil tidak dijumpai.');
    return p;
  };
  const untuk = (profil: Profil) => [...pelajaran.values()].filter((p) => sesuai(p, profil.tahun).length >= MIN_SOALAN);
  /** Rekod pelajaran dengan set yang sah. Set baharu dipilih jika tiada atau kandungan telah berubah. */
  const rekod = (d: Data, profil: Profil, p: Pelajaran) => {
    const k = ((d.kemajuan[profil.id] ??= {})[p.id] ??= { soalan: {}, set: [], siap: 0, bintang: 0 });
    const ada = new Set(sesuai(p, profil.tahun).map((s) => s.id));
    if (!k.set.length || !k.set.every((id) => ada.has(id))) {
      k.set = pilihSet(p, profil.tahun, k);
    }
    return k;
  };
  const kemajuan = (d: Data, profil: Profil, p: Pelajaran) => {
    const k = rekod(d, profil, p);
    const semua = Object.values(k.soalan);
    return {
      soalan: Object.fromEntries(k.set.filter((id) => k.soalan[id]).map((id) => [id, k.soalan[id]])),
      betul: k.set.filter((id) => k.soalan[id]?.betul).length,
      jumlah: k.set.length,
      siap: k.siap,
      bintang: k.bintang,
      dijawab: semua.filter((r) => r.cubaan).length,
      pertama: semua.filter((r) => r.pertama).length,
      rehat: semua.reduce((n, r) => n + r.rehatKali, 0),
    };
  };
  const hantarPelajaran = (d: Data, profil: Profil, p: Pelajaran) => ({ ...untukMurid(p, profil.tahun, rekod(d, profil, p).set), kemajuan: kemajuan(d, profil, p) });
  const tetapan = (d: Data) => {
    const { ai } = d;
    return {
      aktif: ai.aktif, susunan: ai.susunan, hadHarian: ai.hadHarian, gunaHariIni: gunaHariIni(d), ralatAkhir: ai.ralatAkhir,
      penyedia: Object.fromEntries(PENYEDIA.map((id) => {
        const p = ai.penyedia[id];
        return [id, { aktif: p.aktif, model: p.model, adaKey: !!p.key }];
      })),
      profil: d.profil.map((x) => ({
        ...x,
        jadual: x.jadual ?? Array(7).fill(ASAL_MINIT),
        khas: x.khas ?? {},
        minggu: tujuhHari(d, x, sekarang()),
        kemajuan: untuk(x).map((p) => {
          const { soalan, ...k } = kemajuan(d, x, p);
          return { id: p.id, unit: p.unit, tajuk: p.tajuk, ...k };
        }),
      })),
    };
  };

  return async function api(k: Konteks, kaedah: string, url: URL, bacaJson: () => Promise<any>): Promise<unknown> {
    const { stor } = k;
    const laluan = url.pathname;
    const arah = `${kaedah} ${laluan}`;
    if (arah === 'GET /api/status') return { adaIbuBapa: await stor.adaKata(), ibuBapa: await k.ibuBapa(), awan: k.awan };
    if (arah === 'GET /api/profil') {
      const d = await stor.baca([]);
      return d.profil.map(({ id, nama, tahun, wau }, i) => ({ id, nama, tahun, wau, masa: masaKini(d, d.profil[i], sekarang()) }));
    }
    if (arah === 'GET /api/pelajaran') {
      const id = url.searchParams.get('profil') ?? '';
      return stor.ubah((d) => {
        const profil = cariProfil(d, id);
        return untuk(profil).map((p) => hantarPelajaran(d, profil, p));
      }, [id]);
    }

    if (arah === 'GET /api/tetapan') {
      if (!(await k.ibuBapa())) throw new Ralat(401, 'Sila log masuk sebagai ibu bapa.');
      return stor.ubah(tetapan);
    }
    if (kaedah !== 'POST') throw new Ralat(404, 'Tidak dijumpai.');
    const b = await bacaJson();

    switch (laluan) {
      case '/api/jawab': {
        return stor.ubah((d) => {
          const profil = cariProfil(d, b.profil);
          const p = cari(b.pelajaran);
          const k = rekod(d, profil, p);
          const s = p.soalan.find((x) => x.id === b.soalan);
          if (!s || !k.set.includes(s.id)) throw new Ralat(404, 'Soalan tiada dalam set ini.');
          const jawapan = teks(b.jawapan, 'Jawapan', 300);
          const r = (k.soalan[s.id] ??= { cubaan: 0, cubaanSet: 0, betul: false, pertama: false, salah: 0, rehatHingga: 0, rehatKali: 0 });
          // Semasa rehat, jawapan tidak disemak langsung supaya cubaan tidak boleh membocorkan apa-apa.
          if (!r.betul && r.rehatHingga <= sekarang()) {
            r.cubaan++;
            r.cubaanSet++;
            r.betul = betulkah(s, jawapan);
            if (r.cubaan === 1) r.pertama = r.betul;
            r.salah = r.betul ? 0 : r.salah + 1;
            if (r.betul) tambahMasa(d, profil, sekarang());
            if (r.salah >= MAKS_SALAH) Object.assign(r, { salah: 0, rehatHingga: sekarang() + REHAT_MS, rehatKali: r.rehatKali + 1 });
            if (r.betul && k.set.every((id) => k.soalan[id]?.betul)) {
              k.siap++;
              k.bintang = Math.max(k.bintang, kiraBintang(k.set.filter((id) => k.soalan[id].cubaanSet === 1).length, k.set.length));
            }
          }
          // Penerangan mengandungi jawapan, jadi hanya dihantar selepas murid menjawab dengan betul.
          return { betul: r.betul, mesej: r.betul ? s.terang : s.petunjuk, kemajuan: kemajuan(d, profil, p), masa: masaKini(d, profil, sekarang()) };
        }, [String(b.profil)]);
      }
      case '/api/ulang': {
        return stor.ubah((d) => {
          const profil = cariProfil(d, b.profil);
          const p = cari(b.pelajaran);
          const k = rekod(d, profil, p);
          if (!k.set.every((id) => k.soalan[id]?.betul)) throw new Ralat(409, 'Siapkan semua soalan dahulu.');
          k.set = pilihSet(p, profil.tahun, k);
          for (const id of k.set) if (k.soalan[id]) Object.assign(k.soalan[id], { betul: false, salah: 0, cubaanSet: 0 });
          return hantarPelajaran(d, profil, p);
        }, [String(b.profil)]);
      }
      case '/api/tutor': {
        const { tahun } = cariProfil(await stor.baca([]), b.profil);
        const p = cari(b.pelajaran);
        const s = p.soalan.find((x) => x.id === b.soalan);
        const mesej = teks(b.mesej, 'Soalan', 500);
        if (!Array.isArray(b.sejarah)) throw new Ralat(400, 'Sejarah tidak sah.');
        const sejarah: Mesej[] = b.sejarah.slice(-8).map((m: any) => ({
          dari: m?.dari === 'tutor' ? 'tutor' : 'murid',
          teks: teks(m?.teks, 'Mesej', 4000),
        }));
        return tanyaTutor(stor, f, p, tahun, s, sejarah, mesej);
      }
      case '/api/karangan':
        return ulasKarangan(stor, f, cari(b.pelajaran), cariProfil(await stor.baca([]), b.profil).tahun, teks(b.karangan, 'Karangan', 2000));

      case '/api/ibubapa/mula': {
        const kata = teks(b.kata, 'Kata laluan', MAKS_KATA);
        if (kata.length < 8) throw new Ralat(400, 'Guna sekurang-kurangnya 8 aksara.');
        if (!(await stor.tetapKata(kata))) throw new Ralat(409, 'Kata laluan sudah ditetapkan.');
        await k.bukaSesi();
        return { ok: true };
      }
      case '/api/ibubapa/masuk': {
        const kata = teks(b.kata, 'Kata laluan', MAKS_KATA);
        if (!(await stor.adaKata())) throw new Ralat(409, 'Kata laluan belum ditetapkan.');
        // Kira cubaan sebelum menyemak supaya permintaan serentak tidak dapat melepasi had.
        await stor.ubah((d) => {
          const log = (d.log ??= { gagal: 0, kunciHingga: 0 });
          if (sekarang() < log.kunciHingga) throw new Ralat(429, 'Terlalu banyak cubaan. Tunggu satu minit.');
          if (++log.gagal >= 5) Object.assign(log, { gagal: 0, kunciHingga: sekarang() + 60_000 });
        }, []);
        if (!(await stor.semakKata(kata))) throw new Ralat(401, 'Kata laluan salah.');
        await stor.ubah((d) => { d.log = { gagal: 0, kunciHingga: 0 }; }, []);
        await k.bukaSesi();
        return { ok: true };
      }
    }

    if (!(await k.ibuBapa())) throw new Ralat(401, 'Sila log masuk sebagai ibu bapa.');
    switch (laluan) {
      case '/api/ibubapa/keluar':
        await k.tutupSesi();
        return { ok: true };
      case '/api/profil': {
        return stor.ubah((d) => {
          const nama = teks(b.nama, 'Nama panggilan', 20).trim();
          if (!Number.isInteger(b.tahun) || b.tahun < 1 || b.tahun > 6) throw new Ralat(400, 'Pilih Tahun 1 hingga 6.');
          if (!Number.isInteger(b.wau) || b.wau < 0 || b.wau > 5) throw new Ralat(400, 'Pilih satu wau.');
          const isi = { nama, tahun: b.tahun as number, wau: b.wau as number };
          if (b.id) Object.assign(cariProfil(d, b.id), isi);
          else if (d.profil.length >= 12) throw new Ralat(400, 'Maksimum 12 profil.');
          else d.profil.push({ id: randomBytes(6).toString('hex'), ...isi });
          return tetapan(d);
        });
      }
      case '/api/jadual': {
        return stor.ubah((d) => {
          const p = cariProfil(d, b.id);
          const minit = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAKS_MINIT;
          if (!Array.isArray(b.jadual) || b.jadual.length !== 7 || !b.jadual.every(minit)) throw new Ralat(400, `Minit setiap hari mesti antara 0 hingga ${MAKS_MINIT}.`);
          if (!b.khas || typeof b.khas !== 'object' || Array.isArray(b.khas)) throw new Ralat(400, 'Tarikh khas tidak sah.');
          const khas = Object.entries(b.khas);
          if (khas.length > 100 || !khas.every(([t, m]) => tarikhSah(t) && minit(m))) throw new Ralat(400, `Semak tarikh khas dan minitnya (0 hingga ${MAKS_MINIT}).`);
          p.jadual = b.jadual;
          // Tujuh hari lepas disimpan supaya ringkasan minggu masih menunjukkan sasaran yang betul.
          const lama = tarikh(sekarang() - 7 * 86_400_000);
          p.khas = Object.fromEntries(khas.filter(([t]) => t >= lama)) as Record<string, number>;
          return tetapan(d);
        });
      }
      case '/api/profil/buang': {
        return stor.ubah((d) => {
          const { id } = cariProfil(d, b.id);
          d.profil = d.profil.filter((x) => x.id !== id);
          delete d.kemajuan[id];
          delete d.masa[id];
          return tetapan(d);
        });
      }
      case '/api/tetapan': {
        return stor.ubah((d) => {
          const { ai } = d;
          const susunan = b.susunan as IdPenyedia[];
          if (!Array.isArray(susunan) || susunan.length !== PENYEDIA.length || !PENYEDIA.every((id) => susunan.includes(id)))
            throw new Ralat(400, 'Susunan penyedia tidak sah.');
          if (!Number.isInteger(b.hadHarian) || b.hadHarian < 0 || b.hadHarian > 1000)
            throw new Ralat(400, 'Had harian mesti antara 0 hingga 1000.');
          const baru = structuredClone(ai.penyedia);
          for (const id of PENYEDIA) {
            const masuk = b.penyedia?.[id];
            if (!masuk || typeof masuk.model !== 'string' || masuk.model.length > 100) throw new Ralat(400, `Tetapan ${id} tidak sah.`);
            baru[id].model = masuk.model.trim();
            if (masuk.buangKey === true) baru[id].key = null;
            else if (masuk.key) baru[id].key = sulit(stor.kunci, id, teks(masuk.key, 'API key', 500).trim());
            baru[id].aktif = masuk.aktif === true;
            if (baru[id].aktif && (!baru[id].key || !baru[id].model))
              throw new Ralat(400, `Isi API key dan model ${id === 'openai' ? 'OpenAI' : 'Claude'} sebelum hidupkan.`);
          }
          Object.assign(ai, { aktif: b.aktif === true, susunan, hadHarian: b.hadHarian, penyedia: baru });
          return tetapan(d);
        });
      }
      case '/api/model': {
        const id = b.id as IdPenyedia;
        if (!PENYEDIA.includes(id)) throw new Ralat(400, 'Penyedia tidak sah.');
        const tersimpan = (await stor.baca([])).ai.penyedia[id].key;
        const key = b.key ? teks(b.key, 'API key', 500).trim() : tersimpan && buka(stor.kunci, id, tersimpan);
        if (!key) throw new Ralat(400, 'Isi API key dahulu.');
        try {
          return { model: await senaraiModel(f, id, key) };
        } catch (e) {
          const kod = /^HTTP (\d+)$/.exec(e instanceof Error ? e.message : '')?.[1];
          throw new Ralat(502, kod === '401' ? 'API key ditolak oleh penyedia.' : `Sambungan gagal${kod ? ` (HTTP ${kod})` : ''}.`);
        }
      }
    }
    throw new Ralat(404, 'Tidak dijumpai.');
  };
}

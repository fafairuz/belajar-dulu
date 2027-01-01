import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { betulkah, muatPelajaran, untukMurid, type Pelajaran } from './kandungan.ts';
import { kiraBintang, MIN_SOALAN, pilihSet, sesuai } from './latihan.ts';
import { PENYEDIA, Stor, type IdPenyedia, type Profil } from './stor.ts';
import { gunaHariIni, senaraiModel, tanyaTutor, ulasKarangan, type Mesej } from './tutor.ts';

class Ralat extends Error {
  kod: number;
  constructor(kod: number, mesej: string) {
    super(mesej);
    this.kod = kod;
  }
}

const SESI_MS = 2 * 60 * 60 * 1000;
const MAKS_SALAH = 3;
const REHAT_MS = 5 * 60 * 1000;
const HOS = new Set(['localhost', '127.0.0.1']);
const JENIS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
};

const hosDari = (url: string) => {
  try { return new URL(url).hostname; } catch { return ''; }
};
const hash = (kata: string, garam: string) => scryptSync(kata, Buffer.from(garam, 'hex'), 32);
const teks = (v: unknown, nama: string, maks: number): string => {
  if (typeof v !== 'string' || !v.trim()) throw new Ralat(400, `${nama} kosong.`);
  if (v.length > maks) throw new Ralat(400, `${nama} terlalu panjang (maksimum ${maks} aksara).`);
  return v;
};

async function bacaJson(req: IncomingMessage): Promise<any> {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Ralat(415, 'Perlu JSON.');
  const bahagian: Buffer[] = [];
  let saiz = 0;
  for await (const b of req) {
    saiz += (b as Buffer).length;
    if (saiz > 64_000) throw new Ralat(413, 'Permintaan terlalu besar.');
    bahagian.push(b as Buffer);
  }
  try {
    const v = JSON.parse(Buffer.concat(bahagian).toString('utf8'));
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch { /* jatuh ke ralat di bawah */ }
  throw new Ralat(400, 'JSON tidak sah.');
}

export function buatApp(opt: { data: string; kandungan: string; web: string; fetch?: typeof fetch; sekarang?: () => number }) {
  const stor = new Stor(opt.data);
  const f = opt.fetch ?? fetch;
  const sekarang = opt.sekarang ?? Date.now;
  const pelajaran = muatPelajaran([opt.kandungan, join(opt.data, 'content')]);
  const sesi = new Map<string, number>();
  const log = { gagal: 0, kunciHingga: 0 };

  const token = (req: IncomingMessage) => /(?:^|;\s*)sesi=([a-f0-9]{64})/.exec(req.headers.cookie ?? '')?.[1];
  const ibuBapa = (req: IncomingMessage) => {
    const t = token(req);
    return !!t && (sesi.get(t) ?? 0) > Date.now();
  };
  const bukaSesi = (res: ServerResponse) => {
    for (const [t, luput] of sesi) if (luput <= Date.now()) sesi.delete(t);
    const t = randomBytes(32).toString('hex');
    sesi.set(t, Date.now() + SESI_MS);
    res.setHeader('set-cookie', `sesi=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESI_MS / 1000}`);
  };
  const cari = (id: unknown) => {
    const p = typeof id === 'string' ? pelajaran.get(id) : undefined;
    if (!p) throw new Ralat(404, 'Pelajaran tidak dijumpai.');
    return p;
  };
  const cariProfil = (id: unknown) => {
    const p = stor.data.profil.find((x) => x.id === id);
    if (!p) throw new Ralat(404, 'Profil tidak dijumpai.');
    return p;
  };
  const untuk = (profil: Profil) => [...pelajaran.values()].filter((p) => sesuai(p, profil.tahun).length >= MIN_SOALAN);
  /** Rekod pelajaran dengan set yang sah. Set baharu dipilih jika tiada atau kandungan telah berubah. */
  const rekod = (profil: Profil, p: Pelajaran) => {
    const k = ((stor.data.kemajuan[profil.id] ??= {})[p.id] ??= { soalan: {}, set: [], siap: 0, bintang: 0 });
    const ada = new Set(sesuai(p, profil.tahun).map((s) => s.id));
    if (!k.set.length || !k.set.every((id) => ada.has(id))) {
      k.set = pilihSet(p, profil.tahun, k);
      stor.simpan();
    }
    return k;
  };
  const kemajuan = (profil: Profil, p: Pelajaran) => {
    const k = rekod(profil, p);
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
  const hantarPelajaran = (profil: Profil, p: Pelajaran) => ({ ...untukMurid(p, profil.tahun, rekod(profil, p).set), kemajuan: kemajuan(profil, p) });
  const tetapan = () => {
    const { ai } = stor.data;
    return {
      aktif: ai.aktif, susunan: ai.susunan, hadHarian: ai.hadHarian, gunaHariIni: gunaHariIni(stor), ralatAkhir: ai.ralatAkhir,
      penyedia: Object.fromEntries(PENYEDIA.map((id) => {
        const p = ai.penyedia[id];
        return [id, { aktif: p.aktif, model: p.model, adaKey: !!p.key }];
      })),
      profil: stor.data.profil.map((x) => ({
        ...x,
        kemajuan: untuk(x).map((p) => {
          const { soalan, ...k } = kemajuan(x, p);
          return { id: p.id, unit: p.unit, tajuk: p.tajuk, ...k };
        }),
      })),
    };
  };

  async function api(req: IncomingMessage, res: ServerResponse, laluan: string): Promise<unknown> {
    const arah = `${req.method} ${laluan}`;
    if (arah === 'GET /api/status') return { adaIbuBapa: !!stor.data.ibuBapa, ibuBapa: ibuBapa(req) };
    if (arah === 'GET /api/profil') return stor.data.profil;
    if (arah === 'GET /api/pelajaran') {
      const profil = cariProfil(new URL(req.url!, 'http://x').searchParams.get('profil'));
      return untuk(profil).map((p) => hantarPelajaran(profil, p));
    }

    if (arah === 'GET /api/tetapan') {
      if (!ibuBapa(req)) throw new Ralat(401, 'Sila log masuk sebagai ibu bapa.');
      return tetapan();
    }
    if (req.method !== 'POST') throw new Ralat(404, 'Tidak dijumpai.');
    const b = await bacaJson(req);

    switch (laluan) {
      case '/api/jawab': {
        const profil = cariProfil(b.profil);
        const p = cari(b.pelajaran);
        const k = rekod(profil, p);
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
          if (r.salah >= MAKS_SALAH) Object.assign(r, { salah: 0, rehatHingga: sekarang() + REHAT_MS, rehatKali: r.rehatKali + 1 });
          if (r.betul && k.set.every((id) => k.soalan[id]?.betul)) {
            k.siap++;
            k.bintang = Math.max(k.bintang, kiraBintang(k.set.filter((id) => k.soalan[id].cubaanSet === 1).length, k.set.length));
          }
          stor.simpan();
        }
        // Penerangan mengandungi jawapan, jadi hanya dihantar selepas murid menjawab dengan betul.
        return { betul: r.betul, mesej: r.betul ? s.terang : s.petunjuk, kemajuan: kemajuan(profil, p) };
      }
      case '/api/ulang': {
        const profil = cariProfil(b.profil);
        const p = cari(b.pelajaran);
        const k = rekod(profil, p);
        if (!k.set.every((id) => k.soalan[id]?.betul)) throw new Ralat(409, 'Siapkan semua soalan dahulu.');
        k.set = pilihSet(p, profil.tahun, k);
        for (const id of k.set) if (k.soalan[id]) Object.assign(k.soalan[id], { betul: false, salah: 0, cubaanSet: 0 });
        stor.simpan();
        return hantarPelajaran(profil, p);
      }
      case '/api/tutor': {
        const { tahun } = cariProfil(b.profil);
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
        return ulasKarangan(stor, f, cari(b.pelajaran), cariProfil(b.profil).tahun, teks(b.karangan, 'Karangan', 2000));

      case '/api/ibubapa/mula': {
        if (stor.data.ibuBapa) throw new Ralat(409, 'Kata laluan sudah ditetapkan.');
        const kata = teks(b.kata, 'Kata laluan', 200);
        if (kata.length < 8) throw new Ralat(400, 'Guna sekurang-kurangnya 8 aksara.');
        const garam = randomBytes(16).toString('hex');
        stor.data.ibuBapa = { garam, hash: hash(kata, garam).toString('hex') };
        stor.simpan();
        bukaSesi(res);
        return { ok: true };
      }
      case '/api/ibubapa/masuk': {
        if (Date.now() < log.kunciHingga) throw new Ralat(429, 'Terlalu banyak cubaan. Tunggu satu minit.');
        const akaun = stor.data.ibuBapa;
        if (!akaun) throw new Ralat(409, 'Kata laluan belum ditetapkan.');
        if (!timingSafeEqual(hash(teks(b.kata, 'Kata laluan', 200), akaun.garam), Buffer.from(akaun.hash, 'hex'))) {
          if (++log.gagal >= 5) Object.assign(log, { gagal: 0, kunciHingga: Date.now() + 60_000 });
          throw new Ralat(401, 'Kata laluan salah.');
        }
        log.gagal = 0;
        bukaSesi(res);
        return { ok: true };
      }
    }

    if (!ibuBapa(req)) throw new Ralat(401, 'Sila log masuk sebagai ibu bapa.');
    switch (laluan) {
      case '/api/ibubapa/keluar':
        sesi.delete(token(req)!);
        return { ok: true };
      case '/api/profil': {
        const nama = teks(b.nama, 'Nama panggilan', 20).trim();
        if (!Number.isInteger(b.tahun) || b.tahun < 1 || b.tahun > 6) throw new Ralat(400, 'Pilih Tahun 1 hingga 6.');
        if (!Number.isInteger(b.wau) || b.wau < 0 || b.wau > 5) throw new Ralat(400, 'Pilih satu wau.');
        const isi = { nama, tahun: b.tahun as number, wau: b.wau as number };
        if (b.id) Object.assign(cariProfil(b.id), isi);
        else if (stor.data.profil.length >= 12) throw new Ralat(400, 'Maksimum 12 profil.');
        else stor.data.profil.push({ id: randomBytes(6).toString('hex'), ...isi });
        stor.simpan();
        return tetapan();
      }
      case '/api/profil/buang': {
        const { id } = cariProfil(b.id);
        stor.data.profil = stor.data.profil.filter((x) => x.id !== id);
        delete stor.data.kemajuan[id];
        stor.simpan();
        return tetapan();
      }
      case '/api/tetapan': {
        const { ai } = stor.data;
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
          else if (masuk.key) baru[id].key = stor.sulit(id, teks(masuk.key, 'API key', 500).trim());
          baru[id].aktif = masuk.aktif === true;
          if (baru[id].aktif && (!baru[id].key || !baru[id].model))
            throw new Ralat(400, `Isi API key dan model ${id === 'openai' ? 'OpenAI' : 'Claude'} sebelum hidupkan.`);
        }
        Object.assign(ai, { aktif: b.aktif === true, susunan, hadHarian: b.hadHarian, penyedia: baru });
        stor.simpan();
        return tetapan();
      }
      case '/api/model': {
        const id = b.id as IdPenyedia;
        if (!PENYEDIA.includes(id)) throw new Ralat(400, 'Penyedia tidak sah.');
        const tersimpan = stor.data.ai.penyedia[id].key;
        const key = b.key ? teks(b.key, 'API key', 500).trim() : tersimpan && stor.buka(id, tersimpan);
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
  }

  function fail(res: ServerResponse, laluan: string) {
    const akar = resolve(opt.web);
    let sasaran = resolve(akar, `.${laluan === '/' ? '/index.html' : laluan}`);
    if (!sasaran.startsWith(akar + sep) || !existsSync(sasaran) || !statSync(sasaran).isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Tidak dijumpai. Jalankan "npm run build" jika ini halaman utama.');
      return;
    }
    res.writeHead(200, { 'content-type': JENIS[extname(sasaran)] ?? 'application/octet-stream' });
    createReadStream(sasaran).pipe(res);
  }

  return createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('cache-control', 'no-store');
    res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");
    try {
      // Halang laman lain daripada menggunakan browser keluarga untuk mencapai server ini.
      const asalUrl = req.headers.origin;
      if (!HOS.has(hosDari(`http://${req.headers.host}`)) || (asalUrl && !HOS.has(hosDari(asalUrl)))) throw new Ralat(403, 'Hos tidak dibenarkan.');
      const laluan = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
      if (!laluan.startsWith('/api/')) return fail(res, laluan);
      const hasil = await api(req, res, laluan);
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(hasil));
    } catch (e) {
      const kod = e instanceof Ralat ? e.kod : e instanceof URIError ? 400 : 500;
      if (kod === 500) console.error(e);
      if (res.headersSent) return void res.destroy();
      res.writeHead(kod, { 'content-type': 'application/json' }).end(JSON.stringify({ ralat: kod === 500 ? 'Ada masalah pada server.' : (e as Error).message }));
    }
  });
}

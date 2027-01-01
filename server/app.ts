import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { buatApi, Ralat, type Konteks } from './api.ts';
import { kumpul } from './kandungan.ts';
import { Stor } from './stor.ts';

const SESI_MS = 2 * 60 * 60 * 1000;
const HOS = new Set(['localhost', '127.0.0.1']);
const JENIS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
};

const hosDari = (url: string) => {
  try { return new URL(url).hostname; } catch { return ''; }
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

/** content/ dikongsi melalui git; data/content/ kekal pada PC ini. */
const muatPelajaran = (folders: string[]) =>
  kumpul(folders.filter((f) => existsSync(f)).flatMap((folder) =>
    readdirSync(folder).filter((n) => n.endsWith('.json')).sort().map((nama) => ({ nama, isi: JSON.parse(readFileSync(join(folder, nama), 'utf8')) }))));

export function buatApp(opt: { data: string; kandungan: string; web: string; fetch?: typeof fetch; sekarang?: () => number }) {
  const stor = new Stor(opt.data);
  const api = buatApi({ pelajaran: muatPelajaran([opt.kandungan, join(opt.data, 'content')]), f: opt.fetch, sekarang: opt.sekarang });
  const sesi = new Map<string, number>();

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
  const konteks = (req: IncomingMessage, res: ServerResponse): Konteks => ({
    stor,
    awan: false,
    ibuBapa: async () => ibuBapa(req),
    bukaSesi: async () => bukaSesi(res),
    tutupSesi: async () => { sesi.delete(token(req)!); },
  });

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
      const url = new URL(laluan + new URL(req.url!, 'http://x').search, 'http://x');
      const hasil = await api(konteks(req, res), req.method!, url, () => bacaJson(req));
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(hasil));
    } catch (e) {
      const kod = e instanceof Ralat ? e.kod : e instanceof URIError ? 400 : 500;
      if (kod === 500) console.error(e);
      if (res.headersSent) return void res.destroy();
      res.writeHead(kod, { 'content-type': 'application/json' }).end(JSON.stringify({ ralat: kod === 500 ? 'Ada masalah pada server.' : (e as Error).message }));
    }
  });
}

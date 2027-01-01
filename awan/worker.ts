import { Buffer } from 'node:buffer';
import { createHash, randomBytes } from 'node:crypto';
import { buatApi, Ralat, type Konteks } from '../server/api.ts';
import { pelajaran } from './kandungan.ts';
import { rpc, StorAwan, type Supabase } from './stor.ts';

/** Semua nilai ini disimpan sebagai secret Cloudflare, bukan dalam git. */
export type Env = { SUPABASE_URL: string; SUPABASE_SECRET_KEY: string; KUNCI_INDUK: string };

const HARI_PERANTI = 90;
const MINIT_IBUBAPA = 120;
const MAKS_BADAN = 64_000;
const PERANTI = '__Host-peranti';
const PENGESAH = '__Host-pengesah';
const KEPALA = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
};

const sha256 = (s: string) => createHash('sha256').update(s);
const bacaCookie = (req: Request, nama: string) =>
  new RegExp(`(?:^|;\\s*)${nama}=([A-Za-z0-9_-]{43})(?:;|$)`).exec(req.headers.get('cookie') ?? '')?.[1];
const cookie = (nama: string, nilai: string, saat: number, samesite: 'Strict' | 'Lax') =>
  `${nama}=${nilai}; HttpOnly; Secure; SameSite=${samesite}; Path=/; Max-Age=${saat}`;
const json = (isi: unknown, kod = 200, lain: HeadersInit = {}) =>
  new Response(JSON.stringify(isi), { status: kod, headers: { ...KEPALA, 'content-type': 'application/json', ...lain } });
const pergi = (ke: string, cookies: string[] = []) => {
  const h = new Headers({ ...KEPALA, location: ke });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status: 302, headers: h });
};

async function bacaJson(req: Request): Promise<any> {
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new Ralat(415, 'Perlu JSON.');
  if (Number(req.headers.get('content-length') ?? 0) > MAKS_BADAN) throw new Ralat(413, 'Permintaan terlalu besar.');
  const teks = await req.text();
  if (teks.length > MAKS_BADAN) throw new Ralat(413, 'Permintaan terlalu besar.');
  try {
    const v = JSON.parse(teks);
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch { /* jatuh ke ralat di bawah */ }
  throw new Ralat(400, 'JSON tidak sah.');
}

/** Email yang disahkan oleh Google, atau null. */
const emailGoogle = (u: any): string | null => {
  const g = (u?.identities ?? []).find((i: any) => i?.provider === 'google')?.identity_data;
  return g?.email_verified === true && typeof g.email === 'string' && g.email.toLowerCase() === u.email?.toLowerCase() ? u.email : null;
};

export function buatWorker(f: typeof fetch = (a, b) => fetch(a, b)) {
  const api = buatApi({ pelajaran, f });

  /** Login Google melalui Supabase (PKCE). Pengesah kekal dalam cookie, jadi kod yang dicuri tidak berguna. */
  function masuk(s: Supabase, url: URL) {
    const pengesah = randomBytes(32).toString('base64url');
    const ke = new URL(`${s.url}/auth/v1/authorize`);
    ke.search = new URLSearchParams({
      provider: 'google', redirect_to: `${url.origin}/auth/balik`,
      code_challenge: sha256(pengesah).digest('base64url'), code_challenge_method: 's256',
    }).toString();
    return pergi(ke.href, [cookie(PENGESAH, pengesah, 600, 'Lax')]);
  }

  async function balik(req: Request, s: Supabase, url: URL) {
    const habis = cookie(PENGESAH, '', 0, 'Lax');
    const pengesah = bacaCookie(req, PENGESAH);
    const kod = url.searchParams.get('code');
    if (!pengesah || !kod) return pergi('/?masuk=gagal', [habis]);
    const r = await f(`${s.url}/auth/v1/token?grant_type=pkce`, {
      method: 'POST', headers: { apikey: s.kunci, 'content-type': 'application/json' },
      body: JSON.stringify({ auth_code: kod, code_verifier: pengesah }), signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) {
      console.error(`Login: HTTP ${r.status}`);
      return pergi('/?masuk=gagal', [habis]);
    }
    const email = emailGoogle(((await r.json()) as any).user);
    const token = randomBytes(32).toString('base64url');
    // Hanya hash token disimpan, supaya salinan database tidak boleh digunakan untuk login.
    if (!email || !(await rpc(s, 'bd_masuk', { p_email: email, p_hash: sha256(token).digest('hex'), p_hari: HARI_PERANTI })))
      return pergi('/?masuk=ditolak', [habis]);
    return pergi('/', [habis, cookie(PERANTI, token, HARI_PERANTI * 86_400, 'Strict')]);
  }

  async function urus(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const s: Supabase = { url: env.SUPABASE_URL.trim().replace(/\/$/, ''), kunci: env.SUPABASE_SECRET_KEY.trim(), fetch: f };
    if (req.method === 'GET' && url.pathname === '/auth/masuk') return masuk(s, url);
    if (req.method === 'GET' && url.pathname === '/auth/balik') return balik(req, s, url);
    if (!url.pathname.startsWith('/api/')) return json({ ralat: 'Tidak dijumpai.' }, 404);
    if (req.method !== 'GET' && req.headers.get('origin') !== url.origin) throw new Ralat(403, 'Asal permintaan tidak dibenarkan.');

    const kunci = Buffer.from(env.KUNCI_INDUK.trim(), 'base64');
    if (kunci.length !== 32) throw new Error('KUNCI_INDUK mesti 32 bait base64.');
    const token = bacaCookie(req, PERANTI);
    const stor = token ? await StorAwan.buka(s, kunci, sha256(token).digest('hex')) : null;
    if (!stor) {
      if (url.pathname === '/api/status') return json({ perluMasuk: true });
      return json({ ralat: 'Sila login dahulu.', perluMasuk: true }, 401);
    }
    if (req.method === 'POST' && url.pathname === '/api/peranti/keluar') {
      // Ruang ibu bapa diperlukan supaya anak tidak dapat mengeluarkan peranti ini.
      if (!stor.ibuBapa) throw new Ralat(401, 'Sila log masuk sebagai ibu bapa.');
      await stor.buangPeranti();
      return json({ ok: true }, 200, { 'set-cookie': cookie(PERANTI, '', 0, 'Strict') });
    }
    const k: Konteks = {
      stor, awan: true,
      ibuBapa: async () => stor.ibuBapa,
      bukaSesi: () => stor.modIbuBapa(MINIT_IBUBAPA),
      tutupSesi: () => stor.modIbuBapa(0),
    };
    return json(await api(k, req.method, url, () => bacaJson(req)));
  }

  return {
    async fetch(req: Request, env: Env): Promise<Response> {
      try {
        return await urus(req, env);
      } catch (e) {
        if (e instanceof Ralat) return json({ ralat: e.message }, e.kod);
        console.error(e instanceof Error ? e.message : 'ralat');
        return json({ ralat: 'Ada masalah pada server.' }, 500);
      }
    },
  };
}

export default buatWorker();

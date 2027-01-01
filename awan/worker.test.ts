import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pelajaran } from './kandungan.ts';
import { supabasePalsu } from './supabase-palsu.ts';
import { buatWorker, type Env } from './worker.ts';

const env: Env = { SUPABASE_URL: 'https://ujian.test', SUPABASE_SECRET_KEY: 'kunci-ujian\n', KUNCI_INDUK: Buffer.alloc(32, 7).toString('base64') };
const ASAL = 'https://bd.test';
const KANDUNGAN = join(import.meta.dirname, '..', 'content');

async function mula() {
  const sb = await supabasePalsu();
  const ai: any[] = [];
  const w = buatWorker((async (u: string, o: any) => {
    if (u.startsWith('https://ujian.test')) return sb.fetch(u, o);
    ai.push({ u, o });
    return Response.json({ output: [{ content: [{ type: 'output_text', text: 'Cuba lihat kata nama dahulu.' }] }] });
  }) as unknown as typeof fetch);
  const peranti = () => {
    const balang = new Map<string, string>();
    const hantar = async (laluan: string, badan?: unknown, kepala: Record<string, string> = {}) => {
      const r = await w.fetch(new Request(ASAL + laluan, {
        method: badan ? 'POST' : 'GET', body: badan ? JSON.stringify(badan) : undefined,
        headers: { ...(badan ? { 'content-type': 'application/json', origin: ASAL } : {}), cookie: [...balang].map(([a, b]) => `${a}=${b}`).join('; '), ...kepala },
      }), env);
      for (const c of r.headers.getSetCookie()) {
        const [, n, v] = /^([^=]+)=([^;]*)/.exec(c)!;
        if (v) balang.set(n, v); else balang.delete(n);
      }
      const teks = await r.text();
      return { kod: r.status, ke: r.headers.get('location'), cookies: r.headers.getSetCookie(), isi: teks ? JSON.parse(teks) : null };
    };
    const login = async (email: string) => {
      const a = await hantar('/auth/masuk');
      return { ...(await hantar(`/auth/balik?code=${encodeURIComponent(email)}`)), mula: a };
    };
    return { hantar, login, balang };
  };
  return { sb, ai, peranti };
}
const betul = (p: string, s: string) => (pelajaran.get(p)!.soalan.find((x) => x.id === s)!.jawapan[0]);

test('Worker memuatkan semua pelajaran dalam content/', () => {
  const ada = readdirSync(KANDUNGAN).flatMap((n) => JSON.parse(readFileSync(join(KANDUNGAN, n), 'utf8')).map((p: any) => p.id));
  assert.deepEqual([...pelajaran.keys()].sort(), ada.sort());
});

test('hanya email Google yang disahkan dan disenaraikan boleh masuk', async () => {
  const { sb, peranti } = await mula();
  await sb.keluarga('ibu@contoh.test', 'palsu@contoh.test');
  const a = peranti();
  assert.deepEqual((await a.hantar('/api/status')).isi, { perluMasuk: true });
  assert.equal((await a.hantar('/api/profil')).kod, 401);
  assert.equal((await a.hantar('/favicon.ico')).kod, 404);
  assert.equal((await a.login('orang-lain@contoh.test')).ke, '/?masuk=ditolak');
  assert.equal((await a.login('palsu@contoh.test')).ke, '/?masuk=ditolak');
  assert.equal((await a.login('kod-salah')).ke, '/?masuk=gagal');
  assert.equal((await a.hantar('/auth/balik?code=ibu@contoh.test')).ke, '/?masuk=gagal', 'tanpa pengesah');
  assert.equal((await a.hantar('/api/profil')).kod, 401);

  const r = await a.login('Ibu@Contoh.test');
  const ke = new URL(r.mula.ke!);
  assert.equal(ke.searchParams.get('redirect_to'), `${ASAL}/auth/balik`);
  assert.equal(ke.searchParams.get('code_challenge')!.length, 43);
  assert.equal(r.ke, '/');
  const c = r.cookies.find((x) => x.startsWith('__Host-peranti'))!;
  for (const x of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(c.includes(x));
  assert.deepEqual((await a.hantar('/api/status')).isi, { adaIbuBapa: false, ibuBapa: false, awan: true });
  const { rows } = await sb.db.query<any>('select token_hash from public.peranti');
  assert.ok(!rows.some((x: any) => a.balang.get('__Host-peranti') === x.token_hash), 'token tidak disimpan terus');
  await sb.db.exec('update public.peranti set luput = now()');
  assert.equal((await a.hantar('/api/profil')).kod, 401);
});

test('anon dan authenticated tidak dapat membaca jadual atau memanggil fungsi', async () => {
  const { sb } = await mula();
  await sb.keluarga('ibu@contoh.test');
  const { rows } = await sb.db.query<any>("select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'");
  assert.equal(rows.length, 4);
  for (const r of rows) assert.ok(r.relrowsecurity, r.relname);
  for (const peranan of ['anon', 'authenticated']) {
    await sb.db.exec(`set role ${peranan}`);
    for (const r of rows) await assert.rejects(sb.db.query(`select * from public.${r.relname}`), /permission denied/);
    for (const q of ["bd_masuk('ibu@contoh.test', 'x', 1)", "bd_muat('x', null)", "bd_keluar('x')", "bd_ibubapa('x', 1)", "bd_kata_tetap(gen_random_uuid(), 'x')", "bd_kata_semak(gen_random_uuid(), 'x')", "bd_simpan(gen_random_uuid(), 0, '{}', '{}', '{}')"])
      await assert.rejects(sb.db.query(`select public.${q}`), /permission denied/, q);
    await sb.db.exec('reset role');
  }
});

test('kelas penuh: kata laluan, profil, jawapan, peranti kedua dan keluarga lain', async () => {
  const { sb, peranti, ai } = await mula();
  await sb.keluarga('ibu@contoh.test', 'ayah@contoh.test');
  await sb.keluarga('jiran@contoh.test');
  const ibu = peranti(), ayah = peranti(), jiran = peranti();
  await ibu.login('ibu@contoh.test'); await ayah.login('ayah@contoh.test'); await jiran.login('jiran@contoh.test');

  assert.equal((await ibu.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' })).kod, 200);
  assert.equal((await ayah.hantar('/api/ibubapa/mula', { kata: 'rahsia-lain1' })).kod, 409);
  assert.equal((await ayah.hantar('/api/status')).isi.ibuBapa, false, 'ruang ibu bapa mengikut peranti');
  assert.equal((await ayah.hantar('/api/profil', { nama: 'X', tahun: 5, wau: 1 })).kod, 401);
  const id = (await ibu.hantar('/api/profil', { nama: 'Ujian', tahun: 5, wau: 1 })).isi.profil[0].id;

  const semua = (await ayah.hantar(`/api/pelajaran?profil=${id}`)).isi;
  assert.equal(semua.length, 27);
  assert.ok(!JSON.stringify(semua).includes('"jawapan"'));
  const p = semua[0];
  for (const s of p.soalan) {
    const r = await ayah.hantar('/api/jawab', { profil: id, pelajaran: p.id, soalan: s.id, jawapan: betul(p.id, s.id) });
    assert.equal(r.isi.betul, true);
  }
  const lihat = (await ibu.hantar('/api/tetapan')).isi.profil[0].kemajuan[0];
  assert.deepEqual([lihat.siap, lihat.bintang], [1, 3]);
  assert.equal((await ayah.hantar('/api/profil')).isi[0].masa.saat >= 120, true, 'masa disimpan dalam Supabase');

  assert.deepEqual((await jiran.hantar('/api/profil')).isi, []);
  assert.equal((await jiran.hantar(`/api/pelajaran?profil=${id}`)).kod, 404);

  const t = { aktif: true, susunan: ['openai', 'claude'], hadHarian: 2, penyedia: { openai: { aktif: true, model: 'm', key: 'kunci-openai' }, claude: { aktif: false, model: '' } } };
  assert.ok(!JSON.stringify((await ibu.hantar('/api/tetapan', t)).isi).includes('kunci-openai'));
  const { rows } = await sb.db.query<any>('select data::text as d from public.keluarga');
  assert.ok(!rows.some((r: any) => r.d.includes('kunci-openai')), 'key disulitkan');
  const tanya = () => ayah.hantar('/api/tutor', { profil: id, pelajaran: p.id, soalan: p.soalan[0].id, mesej: 'Tolong', sejarah: [] });
  assert.deepEqual((await Promise.all([tanya(), tanya(), tanya()])).map((r) => r.isi.sumber).sort(), ['ai', 'ai', 'contoh'], 'had harian walaupun serentak');
  assert.equal(ai[0].o.headers.authorization, 'Bearer kunci-openai');

  await ibu.hantar('/api/profil/buang', { id });
  assert.equal((await sb.db.query('select * from public.kemajuan')).rows.length, 0);
  await ibu.hantar('/api/ibubapa/keluar', {});
  assert.equal((await ibu.hantar('/api/tetapan')).kod, 401);
  assert.equal((await ibu.hantar('/api/peranti/keluar', {})).kod, 401);
  await ibu.hantar('/api/ibubapa/masuk', { kata: 'rahsia-ujian' });
  assert.equal((await ibu.hantar('/api/peranti/keluar', {})).kod, 200);
  assert.equal((await ibu.hantar('/api/profil')).kod, 401);
});

test('simpanan serentak tidak hilang', async () => {
  const { sb, peranti } = await mula();
  await sb.keluarga('ibu@contoh.test');
  const a = peranti();
  await a.login('ibu@contoh.test');
  await a.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' });
  const r = await Promise.all([1, 2, 3, 4].map((n) => a.hantar('/api/profil', { nama: `M${n}`, tahun: 4, wau: 0 })));
  assert.deepEqual(r.map((x) => x.kod), [200, 200, 200, 200]);
  assert.equal((await a.hantar('/api/profil')).isi.length, 4);
});

test('cubaan kata laluan dihadkan dan asal lain ditolak', async () => {
  const { sb, peranti } = await mula();
  await sb.keluarga('ibu@contoh.test');
  const a = peranti();
  await a.login('ibu@contoh.test');
  await a.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' });
  const kod = [];
  for (let i = 0; i < 6; i++) kod.push((await a.hantar('/api/ibubapa/masuk', { kata: 'salah-salah' })).kod);
  assert.deepEqual(kod, [401, 401, 401, 401, 401, 429]);
  assert.equal((await a.hantar('/api/ibubapa/masuk', { kata: 'rahsia-ujian' })).kod, 429);
  assert.equal((await a.hantar('/api/profil', { nama: 'X' }, { origin: 'https://jahat.test' })).kod, 403);
});

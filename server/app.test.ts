import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { buatApp } from './app.ts';
import { Stor } from './stor.ts';
import { tapis } from './tutor.ts';

const KANDUNGAN = join(import.meta.dirname, '..', 'content');
type Panggilan = { url: string; badan: any; kepala: Record<string, string> };

async function mula(t: TestContext, balas: (p: Panggilan) => Response = () => new Response('{}', { status: 500 }), sekarang?: () => number) {
  const data = mkdtempSync(join(tmpdir(), 'bd-'));
  const panggilan: Panggilan[] = [];
  const palsu = (async (url: string, o: any) => {
    const p = { url, badan: o.body && JSON.parse(o.body), kepala: o.headers };
    panggilan.push(p);
    return balas(p);
  }) as unknown as typeof fetch;
  const app = buatApp({ data, kandungan: KANDUNGAN, web: join(data, 'web'), fetch: palsu, sekarang });
  await new Promise<void>((r) => app.listen(0, '127.0.0.1', r));
  t.after(() => { app.closeAllConnections(); app.close(); rmSync(data, { recursive: true, force: true }); });
  const port = (app.address() as AddressInfo).port;
  let cookie = '';
  const hantar = async (laluan: string, badan?: unknown, kepala: Record<string, string> = {}) => {
    const r = await fetch(`http://127.0.0.1:${port}${laluan}`, {
      method: badan ? 'POST' : 'GET',
      headers: { ...(badan ? { 'content-type': 'application/json' } : {}), cookie, ...kepala },
      body: badan ? JSON.stringify(badan) : undefined,
    });
    const c = r.headers.get('set-cookie');
    if (c) cookie = c.split(';')[0];
    const teks = await r.text();
    return { kod: r.status, teks, isi: r.headers.get('content-type')?.includes('json') ? JSON.parse(teks) : null };
  };
  return { data, port, hantar, panggilan, tanpaSesi: () => { cookie = ''; } };
}
const openai = (teks: string) => Response.json({ output: [{ type: 'reasoning' }, { content: [{ type: 'output_text', text: teks }] }] });
const claude = (teks: string) => Response.json({ content: [{ type: 'text', text: teks }] });
const tetapan = (lain: object = {}) => ({
  aktif: true, susunan: ['openai', 'claude'], hadHarian: 10,
  penyedia: { openai: { aktif: true, model: 'm-o', key: 'kunci-openai' }, claude: { aktif: true, model: 'm-c', key: 'kunci-claude' } },
  ...lain,
});
const tanya = { pelajaran: 'kata-adjektif', soalan: 'a1', mesej: 'Apa maksudnya?', sejarah: [] };

test('murid tidak menerima jawapan, petunjuk atau penerangan awal', async (t) => {
  const { hantar } = await mula(t);
  const r = await hantar('/api/pelajaran');
  assert.equal(r.isi.length, 3);
  for (const medan of ['"jawapan"', '"petunjuk"', '"terang"']) assert.ok(!r.teks.includes(medan), medan);
});

test('semua soalan contoh boleh dijawab mengikut skema', async (t) => {
  const { hantar } = await mula(t);
  for (const p of JSON.parse(readFileSync(join(KANDUNGAN, 'contoh.json'), 'utf8'))) {
    let akhir;
    for (const s of p.soalan) akhir = await hantar('/api/jawab', { pelajaran: p.id, soalan: s.id, jawapan: `  ${s.jawapan[0].toUpperCase()}. ` });
    assert.equal(akhir!.isi.kemajuan.betul, 5);
  }
});

test('sengaja salah: jawapan tidak ditunjukkan, soalan berehat, rekod pertama kekal', async (t) => {
  let masa = Date.now();
  const { hantar } = await mula(t, undefined, () => masa);
  const j = (jawapan: string, soalan = 'b1') => hantar('/api/jawab', { pelajaran: 'imbuhan-men', soalan, jawapan });
  for (let i = 0; i < 3; i++) assert.ok(!(await j('mensapu')).teks.includes('menyapu'), 'jawapan tidak bocor');

  const semasaRehat = await j('menyapu');
  assert.equal(semasaRehat.isi.betul, false, 'tidak disemak semasa rehat');
  assert.equal(semasaRehat.isi.kemajuan.soalan.b1.cubaan, 3);
  assert.equal((await hantar('/api/ulang', { pelajaran: 'imbuhan-men' })).kod, 409, 'ulang tidak boleh melangkau rehat');

  masa += 5 * 60 * 1000;
  for (let i = 0; i < 3; i++) await j('mensapu');
  assert.equal((await j('x')).isi.kemajuan.soalan.b1.rehatKali, 2);
  masa += 5 * 60 * 1000;
  assert.equal((await j('menyapu')).isi.betul, true);

  for (const [id, jwp] of [['b2', 'menulis'], ['b3', 'membaca'], ['b4', 'mengecat'], ['b5', 'memasak']]) await j(jwp, id);
  const ulang = await hantar('/api/ulang', { pelajaran: 'imbuhan-men' });
  assert.equal(ulang.isi.betul, 0);
  const akhir = await j('menyapu');
  assert.equal(akhir.isi.betul, true);
  assert.equal(akhir.isi.kemajuan.pertama, 4, 'mengulang tidak menaikkan markah cubaan pertama');
});

test('rekod versi lama boleh dibuka', () => {
  const data = mkdtempSync(join(tmpdir(), 'bd-'));
  try {
    const s = new Stor(data);
    (s.data.kemajuan as any).x = { terbaik: 1, soalan: { a: { cubaan: 1, betul: true, ditunjuk: false }, b: { cubaan: 3, betul: false, ditunjuk: true } } };
    s.simpan();
    const r = new Stor(data).data.kemajuan.x.soalan;
    assert.equal(r.a.pertama, true);
    assert.deepEqual(r.b, { cubaan: 3, betul: false, pertama: false, salah: 0, rehatHingga: 0, rehatKali: 0 });
  } finally { rmSync(data, { recursive: true, force: true }); }
});

test('tetapan hanya untuk ibu bapa dan key tidak pernah dipaparkan atau disimpan terbuka', async (t) => {
  const a = await mula(t);
  assert.equal((await a.hantar('/api/tetapan')).kod, 401);
  assert.equal((await a.hantar('/api/tetapan', tetapan())).kod, 401);
  assert.equal((await a.hantar('/api/model', { id: 'openai', key: 'x' })).kod, 401);
  assert.equal((await a.hantar('/api/ibubapa/mula', { kata: 'pendek' })).kod, 400);
  assert.equal((await a.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' })).kod, 200);
  assert.equal((await a.hantar('/api/ibubapa/mula', { kata: 'cuba-rampas' })).kod, 409);
  const r = await a.hantar('/api/tetapan', tetapan());
  assert.equal(r.isi.penyedia.openai.adaKey, true);
  const stor = readFileSync(join(a.data, 'stor.json'), 'utf8');
  for (const x of [r.teks, stor]) assert.ok(!x.includes('kunci-openai') && !x.includes('kunci-claude'));
  assert.ok(!stor.includes('rahsia-ujian'));
  await a.hantar('/api/ibubapa/keluar', {});
  assert.equal((await a.hantar('/api/tetapan')).kod, 401);
});

test('lima kata laluan salah mengunci log masuk', async (t) => {
  const a = await mula(t);
  await a.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' });
  for (let i = 0; i < 5; i++) assert.equal((await a.hantar('/api/ibubapa/masuk', { kata: 'salah-salah' })).kod, 401);
  assert.equal((await a.hantar('/api/ibubapa/masuk', { kata: 'rahsia-ujian' })).kod, 429);
});

test('AI dimatikan: tutor contoh menjawab tanpa memanggil internet', async (t) => {
  const a = await mula(t);
  assert.equal((await a.hantar('/api/tutor', tanya)).isi.sumber, 'contoh');
  assert.equal((await a.hantar('/api/karangan', { pelajaran: 'kata-adjektif', karangan: 'kucing saya comel' })).isi.sumber, 'contoh');
  assert.equal(a.panggilan.length, 0);
});

test('OpenAI digunakan dahulu, jawapan skema dan data hubungan tidak dihantar', async (t) => {
  const a = await mula(t, () => openai('Cuba cari warna.'));
  await a.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' });
  await a.hantar('/api/tetapan', tetapan());
  const r = await a.hantar('/api/tutor', { ...tanya, mesej: 'email saya ali@contoh.my, tel 012-345 6789' });
  assert.deepEqual(r.isi, { teks: 'Cuba cari warna.', sumber: 'ai' });
  const [p] = a.panggilan;
  assert.equal(p.url, 'https://api.openai.com/v1/responses');
  assert.equal(p.kepala.authorization, 'Bearer kunci-openai');
  assert.equal(p.badan.store, false);
  const hantar = JSON.stringify(p.badan);
  assert.ok(!hantar.includes('ali@contoh.my') && !hantar.includes('345 6789'));
  assert.ok(!hantar.includes('kata adjektif warna. Ia'), 'penerangan jawapan tidak dihantar');
});

test('gagal OpenAI beralih ke Claude; susunan boleh diterbalikkan', async (t) => {
  const a = await mula(t, (p) => (p.url.includes('openai') ? new Response('kunci-openai', { status: 429 }) : claude('Dari Claude')));
  await a.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' });
  await a.hantar('/api/tetapan', tetapan());
  assert.equal((await a.hantar('/api/tutor', tanya)).isi.teks, 'Dari Claude');
  assert.equal(a.panggilan.length, 2);
  await a.hantar('/api/tetapan', tetapan({ susunan: ['claude', 'openai'] }));
  await a.hantar('/api/tutor', tanya);
  assert.ok(a.panggilan[2].url.includes('anthropic'));
  assert.equal(a.panggilan.length, 3);
});

test('semua penyedia gagal: kembali ke tutor contoh dan ralat tidak membocorkan key', async (t) => {
  const a = await mula(t, () => new Response('salah: kunci-openai', { status: 401 }));
  await a.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' });
  await a.hantar('/api/tetapan', tetapan());
  assert.equal((await a.hantar('/api/tutor', tanya)).isi.sumber, 'contoh');
  const r = await a.hantar('/api/tetapan');
  assert.equal(r.isi.ralatAkhir, 'claude: HTTP 401');
  assert.ok(!r.teks.includes('kunci-openai'));
});

test('had harian menghentikan panggilan AI', async (t) => {
  const a = await mula(t, () => openai('ok'));
  await a.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' });
  await a.hantar('/api/tetapan', tetapan({ hadHarian: 2 }));
  const r = await Promise.all([1, 2, 3, 4].map(() => a.hantar('/api/tutor', tanya)));
  assert.equal(r.filter((x) => x.isi.sumber === 'ai').length, 2);
  assert.equal(a.panggilan.length, 2);
});

test('penyedia tidak boleh dihidupkan tanpa key', async (t) => {
  const a = await mula(t);
  await a.hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' });
  const s = tetapan();
  s.penyedia.claude.key = '';
  assert.equal((await a.hantar('/api/tetapan', s)).kod, 400);
  assert.equal((await a.hantar('/api/tetapan')).isi.penyedia.openai.adaKey, false, 'tiada perubahan separuh jalan');
});

test('hos dan asal luar ditolak; fail di luar web tidak dihidangkan', async (t) => {
  const a = await mula(t);
  assert.equal((await a.hantar('/api/status', undefined, { origin: 'https://jahat.example' })).kod, 403);
  const mentah = (path: string, host: string) => new Promise<number>((ok, gagal) =>
    request({ port: a.port, host: '127.0.0.1', path, headers: { host } }, (r) => { r.resume(); ok(r.statusCode!); }).on('error', gagal).end());
  assert.equal(await mentah('/api/status', 'jahat.example'), 403);
  assert.equal(await mentah('/%2e%2e%2fstor.json', 'localhost'), 404);
  assert.equal(await mentah('/..%5cinduk.key', 'localhost'), 404);
});

test('tapis tidak mengganggu nombor biasa', () => {
  assert.equal(tapis('Ada 12 biji epal dan 2027 orang'), 'Ada 12 biji epal dan 2027 orang');
});

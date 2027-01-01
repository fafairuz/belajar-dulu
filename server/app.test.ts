import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { buatApp } from './app.ts';
import { betulkah } from './kandungan.ts';
import { pilihSet } from './latihan.ts';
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
  /** Tetapkan ibu bapa, tambah seorang murid dan pulangkan id profilnya. */
  const murid = async (tahun = 5) => {
    await hantar('/api/ibubapa/mula', { kata: 'rahsia-ujian' });
    return (await hantar('/api/profil', { nama: 'Ujian', tahun, wau: 1 })).isi.profil.at(-1).id as string;
  };
  return { data, port, hantar, panggilan, murid };
}
const openai = (teks: string) => Response.json({ output: [{ type: 'reasoning' }, { content: [{ type: 'output_text', text: teks }] }] });
const claude = (teks: string) => Response.json({ content: [{ type: 'text', text: teks }] });
const tetapan = (lain: object = {}) => ({
  aktif: true, susunan: ['openai', 'claude'], hadHarian: 10,
  penyedia: { openai: { aktif: true, model: 'm-o', key: 'kunci-openai' }, claude: { aktif: true, model: 'm-c', key: 'kunci-claude' } },
  ...lain,
});
const SEMUA: any[] = readdirSync(KANDUNGAN).sort().flatMap((n) => JSON.parse(readFileSync(join(KANDUNGAN, n), 'utf8')));
const jawapanBagi = (p: string, s: string): string => SEMUA.find((x) => x.id === p).soalan.find((x: any) => x.id === s).jawapan[0];
const tanya = { pelajaran: 'adjektif-cara-perasaan', soalan: 'u7-1', mesej: 'Apa maksudnya?', sejarah: [] };

test('murid tidak menerima jawapan, petunjuk atau penerangan awal', async (t) => {
  const { hantar, murid } = await mula(t);
  const r = await hantar(`/api/pelajaran?profil=${await murid()}`);
  assert.deepEqual(r.isi.map((p: any) => p.unit), Array.from({ length: 27 }, (_, i) => i + 1), 'ikut turutan buku, tiada unit dilangkau');
  for (const medan of ['"jawapan"', '"petunjuk"', '"terang"']) assert.ok(!r.teks.includes(medan), medan);
});

test('kandungan: jawapan ada dalam pilihan, petunjuk tidak menyebut jawapan isi, tiada id berulang', () => {
  assert.equal(new Set(SEMUA.flatMap((p) => p.soalan.map((s: any) => s.id))).size, SEMUA.flatMap((p) => p.soalan).length);
  for (const p of SEMUA) for (const s of p.soalan) {
    if (s.pilihan) {
      assert.equal(new Set(s.pilihan).size, 4, s.id);
      assert.equal(s.pilihan.filter((x: string) => s.jawapan.includes(x)).length, 1, s.id);
      for (const x of s.pilihan) assert.equal(betulkah(s, x), x === s.jawapan[0], `${s.id}: ${x}`);
    } else assert.ok(!new RegExp(`\\b${s.jawapan[0]}\\b`, 'i').test(s.petunjuk), s.id);
  }
});

test('semua set boleh disiapkan dan memberi tiga bintang jika betul terus', async (t) => {
  const { hantar, murid } = await mula(t);
  const profil = await murid();
  for (const p of (await hantar(`/api/pelajaran?profil=${profil}`)).isi) {
    let akhir;
    for (const s of p.soalan) akhir = await hantar('/api/jawab', { profil, pelajaran: p.id, soalan: s.id, jawapan: s.jenis === 'isi' ? `  ${jawapanBagi(p.id, s.id).toUpperCase()} ` : jawapanBagi(p.id, s.id) });
    assert.deepEqual([akhir!.isi.kemajuan.betul, akhir!.isi.kemajuan.siap, akhir!.isi.kemajuan.bintang], [8, 1, 3], p.id);
  }
});

test('asas dahulu: set pertama banyak soalan Tahun 4, naik selepas asas kukuh, kekal jika lemah', () => {
  const p = SEMUA.find((x) => x.id === 'kata-nama-am');
  const kira = (rekod?: any) => {
    const set = pilihSet(p, 5, rekod).map((id) => p.soalan.find((s: any) => s.id === id).tahun);
    assert.deepEqual(set, [...set].sort(), 'asas didahulukan');
    assert.equal(set.length, 8);
    return set.filter((x) => x === 4).length;
  };
  const rekod = (pertama: boolean) => ({ set: [], siap: 1, bintang: 1, soalan: Object.fromEntries(p.soalan.filter((s: any) => s.tahun === 4).map((s: any) => [s.id, { cubaan: 1, pertama }])) });
  assert.equal(kira(), 6);
  assert.equal(kira(rekod(false)), 6);
  assert.equal(kira(rekod(true)), 4);
});

test('profil berasingan: kemajuan tidak bercampur dan tahun menentukan kandungan', async (t) => {
  const { hantar, murid } = await mula(t);
  const abang = await murid(5);
  const adik = await murid(4);
  const kecil = await murid(3);
  const senarai = async (id: string) => (await hantar(`/api/pelajaran?profil=${id}`)).isi;
  const p = (await senarai(abang))[0];
  await hantar('/api/jawab', { profil: abang, pelajaran: p.id, soalan: p.soalan[0].id, jawapan: jawapanBagi(p.id, p.soalan[0].id) });
  assert.equal((await senarai(abang))[0].kemajuan.betul, 1);
  const milikAdik = await senarai(adik);
  assert.equal(milikAdik[0].kemajuan.betul, 0);
  assert.ok(milikAdik.every((x: any) => x.soalan.every((s: any) => s.tahun === 4) && x.nota.every((n: any) => n.tahun === 4)));
  assert.equal((await senarai(kecil)).length, 0);
  assert.equal((await hantar('/api/pelajaran?profil=tiada')).kod, 404);

  await hantar('/api/profil/buang', { id: abang });
  assert.equal((await hantar(`/api/pelajaran?profil=${abang}`)).kod, 404);
  assert.equal((await hantar('/api/profil')).isi.length, 2);
});

test('hanya ibu bapa boleh menambah, mengubah atau membuang profil', async (t) => {
  const { hantar, murid } = await mula(t);
  const id = await murid();
  assert.equal((await hantar('/api/profil', { nama: 'X', tahun: 9, wau: 0 })).kod, 400);
  await hantar('/api/ibubapa/keluar', {});
  assert.equal((await hantar('/api/profil', { nama: 'X', tahun: 5, wau: 0 })).kod, 401);
  assert.equal((await hantar('/api/profil/buang', { id })).kod, 401);
});

test('sengaja salah: jawapan tidak ditunjukkan, soalan berehat, rekod pertama kekal', async (t) => {
  let masa = Date.now();
  const { hantar, murid } = await mula(t, undefined, () => masa);
  const profil = await murid();
  const ambil = async () => (await hantar(`/api/pelajaran?profil=${profil}`)).isi.find((x: any) => x.id === 'kata-nama-am');
  const set = (await ambil()).soalan.map((s: any) => s.id) as string[];
  const j = (soalan: string, jawapan = jawapanBagi('kata-nama-am', soalan)) => hantar('/api/jawab', { profil, pelajaran: 'kata-nama-am', soalan, jawapan });
  const a = set[0];
  for (let i = 0; i < 3; i++) assert.equal((await j(a, 'salah')).isi.betul, false);
  assert.equal((await j(a)).isi.betul, false, 'tidak disemak semasa rehat');
  assert.equal((await hantar('/api/ulang', { profil, pelajaran: 'kata-nama-am' })).kod, 409, 'ulang tidak boleh melangkau rehat');
  masa += 5 * 60 * 1000;
  let akhir;
  for (const id of set) akhir = await j(id);
  assert.equal(akhir!.isi.kemajuan.siap, 1);
  assert.equal(akhir!.isi.kemajuan.pertama, 7, 'soalan yang sengaja salah tidak dikira cubaan pertama');
  assert.equal(akhir!.isi.kemajuan.rehat, 1);
  const ulang = await hantar('/api/ulang', { profil, pelajaran: 'kata-nama-am' });
  assert.equal(ulang.isi.kemajuan.betul, 0);
  const baru = ulang.isi.soalan.map((s: any) => s.id) as string[];
  assert.ok(SEMUA[0].soalan.map((s: any) => s.id).filter((x: string) => !set.includes(x)).every((x: string) => baru.includes(x)), 'soalan belum dilihat didahulukan');
  assert.equal((await j(set.find((x) => !baru.includes(x))!)).kod, 404, 'soalan luar set ditolak');
});

test('rekod sebelum ada profil dipindahkan, bukan dibuang', () => {
  const data = mkdtempSync(join(tmpdir(), 'bd-'));
  try {
    const s = new Stor(data);
    const d = s.data as any;
    delete d.profil;
    d.kemajuan = { 'kata-adjektif': { soalan: { a1: { cubaan: 1, betul: true }, a2: { cubaan: 3, betul: false } } } };
    s.simpan();
    const baru = new Stor(data).data;
    assert.equal(baru.profil[0].nama, 'Rekod lama');
    assert.equal(baru.kemajuan.lama['kata-adjektif'].soalan.a1.pertama, true);
    assert.equal(baru.kemajuan.lama['kata-adjektif'].soalan.a2.cubaan, 3);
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
  const profil = await a.murid();
  assert.equal((await a.hantar('/api/tutor', { ...tanya, profil })).isi.sumber, 'contoh');
  assert.equal((await a.hantar('/api/karangan', { profil, pelajaran: 'adjektif-cara-perasaan', karangan: 'kucing saya comel' })).isi.sumber, 'contoh');
  assert.equal(a.panggilan.length, 0);
});

test('OpenAI digunakan dahulu, jawapan skema dan data hubungan tidak dihantar', async (t) => {
  const a = await mula(t, () => openai('Cuba cari warna.'));
  const profil = await a.murid();
  await a.hantar('/api/tetapan', tetapan());
  const r = await a.hantar('/api/tutor', { ...tanya, profil, mesej: 'email saya ali@contoh.my, tel 012-345 6789' });
  assert.deepEqual(r.isi, { teks: 'Cuba cari warna.', sumber: 'ai' });
  const [p] = a.panggilan;
  assert.equal(p.url, 'https://api.openai.com/v1/responses');
  assert.equal(p.kepala.authorization, 'Bearer kunci-openai');
  assert.equal(p.badan.store, false);
  const hantar = JSON.stringify(p.badan);
  assert.ok(!hantar.includes('ali@contoh.my') && !hantar.includes('345 6789'));
  assert.ok(!p.badan.instructions.includes(SEMUA[6].soalan[0].terang), 'penerangan jawapan tidak dihantar');
});

test('balasan luar topik atau bahaya digantikan dengan teks tetap', async (t) => {
  let balas = 'LUAR_TOPIK';
  const a = await mula(t, () => openai(balas));
  const profil = await a.murid();
  await a.hantar('/api/tetapan', tetapan());
  const tutor = async () => (await a.hantar('/api/tutor', { ...tanya, profil })).isi.teks as string;
  assert.match(await tutor(), /^Tutor hanya boleh bantu tentang pelajaran ini/);
  assert.match(a.panggilan.at(-1)!.badan.instructions, /LUAR_TOPIK[\s\S]*BAHAYA/);
  balas = 'Jawapannya ialah permainan video. LUAR_TOPIK';
  assert.ok(!(await tutor()).includes('permainan'));
  balas = 'BAHAYA';
  assert.match(await tutor(), /Talian Kasih 15999/);
  balas = 'LUAR_TOPIK';
  assert.match((await a.hantar('/api/karangan', { profil, pelajaran: 'adjektif-cara-perasaan', karangan: 'x' })).isi.teks, /belum ikut tajuk/);
  balas = 'Cuba cari warna.';
  assert.equal(await tutor(), balas);
});

test('gagal OpenAI beralih ke Claude; susunan boleh diterbalikkan', async (t) => {
  const a = await mula(t, (p) => (p.url.includes('openai') ? new Response('kunci-openai', { status: 429 }) : claude('Dari Claude')));
  const profil = await a.murid();
  await a.hantar('/api/tetapan', tetapan());
  assert.equal((await a.hantar('/api/tutor', { ...tanya, profil })).isi.teks, 'Dari Claude');
  assert.equal(a.panggilan.length, 2);
  await a.hantar('/api/tetapan', tetapan({ susunan: ['claude', 'openai'] }));
  await a.hantar('/api/tutor', { ...tanya, profil });
  assert.ok(a.panggilan[2].url.includes('anthropic'));
  assert.equal(a.panggilan.length, 3);
});

test('semua penyedia gagal: kembali ke tutor contoh dan ralat tidak membocorkan key', async (t) => {
  const a = await mula(t, () => new Response('salah: kunci-openai', { status: 401 }));
  const profil = await a.murid();
  await a.hantar('/api/tetapan', tetapan());
  assert.equal((await a.hantar('/api/tutor', { ...tanya, profil })).isi.sumber, 'contoh');
  const r = await a.hantar('/api/tetapan');
  assert.equal(r.isi.ralatAkhir, 'claude: HTTP 401');
  assert.ok(!r.teks.includes('kunci-openai'));
});

test('had harian menghentikan panggilan AI', async (t) => {
  const a = await mula(t, () => openai('ok'));
  const profil = await a.murid();
  await a.hantar('/api/tetapan', tetapan({ hadHarian: 2 }));
  const r = await Promise.all([1, 2, 3, 4].map(() => a.hantar('/api/tutor', { ...tanya, profil })));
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

test('masa belajar: hanya jawapan betul dikira, paling banyak 2 minit, ikut tarikh Malaysia', async (t) => {
  let kini = Date.parse('2027-01-04T15:50:00Z'); // Isnin 11:50 malam di Malaysia
  const a = await mula(t, undefined, () => kini);
  const id = await a.murid();
  const p = (await a.hantar(`/api/pelajaran?profil=${id}`)).isi[0];
  const jawab = async (i: number, betul = true) =>
    (await a.hantar('/api/jawab', { profil: id, pelajaran: p.id, soalan: p.soalan[i].id, jawapan: betul ? jawapanBagi(p.id, p.soalan[i].id) : 'zzz' })).isi.masa;
  assert.deepEqual(await jawab(0), { tarikh: '2027-01-04', saat: 120, sasaran: 30, cukup: false });
  kini += 40_000;
  assert.equal((await jawab(1, false)).saat, 120, 'salah tidak menambah masa');
  kini += 20_000;
  assert.equal((await jawab(1)).saat, 180, 'masa sejak jawapan betul terakhir');
  assert.equal((await jawab(1)).saat, 180, 'soalan siap tidak dikira lagi');
  assert.equal((await jawab(2)).saat, 180, 'jawapan serta-merta tidak menambah masa');
  kini += 3_600_000;
  assert.deepEqual(await jawab(3), { tarikh: '2027-01-05', saat: 120, sasaran: 30, cukup: false });
});

test('jadual: setiap anak berasingan, tarikh khas mengatasi hari, hanya ibu bapa boleh ubah', async (t) => {
  const kini = Date.parse('2027-01-04T04:00:00Z'); // Isnin
  const a = await mula(t, undefined, () => kini);
  const satu = await a.murid(), dua = (await a.hantar('/api/profil', { nama: 'Dua', tahun: 4, wau: 0 })).isi.profil[1].id;
  const masa = async () => (await a.hantar('/api/profil')).isi.map((p: any) => p.masa.sasaran);
  const jadual = [0, 45, 20, 45, 20, 30, 0];
  assert.deepEqual(await masa(), [30, 30]);
  assert.equal((await a.hantar('/api/jadual', { id: satu, jadual, khas: {} })).kod, 200);
  assert.deepEqual(await masa(), [45, 30]);
  const r = await a.hantar('/api/jadual', { id: satu, jadual, khas: { '2027-01-04': 0, '2026-12-01': 10 } });
  assert.deepEqual(r.isi.profil[0].khas, { '2027-01-04': 0 }, 'tarikh lama dibuang');
  assert.deepEqual(r.isi.profil[0].minggu.map((m: any) => m.sasaran), [20, 45, 20, 30, 0, 0, 0]);
  assert.equal(r.isi.profil[0].minggu[6].cukup, true);
  await a.hantar('/api/profil', { id: satu, nama: 'Baru', tahun: 5, wau: 1 });
  assert.deepEqual(await masa(), [0, 30], 'ubah profil mengekalkan jadual');
  assert.ok(!('jadual' in (await a.hantar('/api/profil')).isi[0]));
  for (const salah of [{ jadual: [1, 2], khas: {} }, { jadual: Array(7).fill(-1), khas: {} }, { jadual: Array(7).fill(601), khas: {} }, { jadual, khas: { '2027-02-30': 5 } }, { jadual, khas: { '2027-02-03': '5' } }, { jadual }])
    assert.equal((await a.hantar('/api/jadual', { id: satu, ...salah })).kod, 400);
  await a.hantar('/api/ibubapa/keluar', {});
  assert.equal((await a.hantar('/api/jadual', { id: dua, jadual, khas: {} })).kod, 401);
});

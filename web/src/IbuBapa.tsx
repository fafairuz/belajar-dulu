import { useEffect, useState, type FormEvent } from 'react';
import { api, mesejRalat, type IdPenyedia, type Tetapan } from './api.ts';

const NAMA: Record<IdPenyedia, string> = { openai: 'OpenAI', claude: 'Claude' };
type Borang = { aktif: boolean; susunan: IdPenyedia[]; hadHarian: string; penyedia: Record<IdPenyedia, { aktif: boolean; model: string; key: string; buangKey: boolean }> };
const keBorang = (t: Tetapan): Borang => ({
  aktif: t.aktif, susunan: t.susunan, hadHarian: String(t.hadHarian),
  penyedia: {
    openai: { aktif: t.penyedia.openai.aktif, model: t.penyedia.openai.model, key: '', buangKey: false },
    claude: { aktif: t.penyedia.claude.aktif, model: t.penyedia.claude.model, key: '', buangKey: false },
  },
});

function Masuk({ baru, siap }: { baru: boolean; siap: () => void }) {
  const [kata, setKata] = useState('');
  const [ulang, setUlang] = useState('');
  const [ralat, setRalat] = useState('');
  async function hantar(e: FormEvent) {
    e.preventDefault();
    if (baru && kata !== ulang) return setRalat('Dua kata laluan itu tidak sama.');
    try { await api(baru ? 'ibubapa/mula' : 'ibubapa/masuk', { kata }); siap(); } catch (x) { setRalat(mesejRalat(x)); }
  }
  return (
    <form className="masuk" onSubmit={hantar}>
      <h1>{baru ? 'Tetapkan kata laluan ibu bapa' : 'Log masuk ibu bapa'}</h1>
      {baru && <p>Buat ini sebelum anak menggunakan app. Guna sekurang-kurangnya 8 aksara.</p>}
      <label>Kata laluan<input type="password" required minLength={baru ? 8 : undefined} autoComplete={baru ? 'new-password' : 'current-password'} value={kata} onChange={(e) => setKata(e.target.value)} /></label>
      {baru && <label>Ulang kata laluan<input type="password" required autoComplete="new-password" value={ulang} onChange={(e) => setUlang(e.target.value)} /></label>}
      {ralat && <p className="ralat" role="alert">{ralat}</p>}
      <button className="utama-btn">{baru ? 'Simpan kata laluan' : 'Log masuk'}</button>
    </form>
  );
}

function Panel({ keluar }: { keluar: () => void }) {
  const [t, setT] = useState<Tetapan | null>(null);
  const [b, setB] = useState<Borang | null>(null);
  const [model, setModel] = useState<Partial<Record<IdPenyedia, string[]>>>({});
  const [nota, setNota] = useState<{ teks: string; ralat: boolean } | null>(null);
  const gagal = (x: unknown) => setNota({ teks: mesejRalat(x), ralat: true });
  useEffect(() => { api<Tetapan>('tetapan').then((x) => { setT(x); setB(keBorang(x)); }, gagal); }, []);
  if (!t || !b) return nota ? <p className="ralat" role="alert">{nota.teks}</p> : <p>Memuatkan tetapan…</p>;

  const ubah = (id: IdPenyedia, x: Partial<Borang['penyedia'][IdPenyedia]>) => {
    setNota(null);
    setB({ ...b, penyedia: { ...b.penyedia, [id]: { ...b.penyedia[id], ...x } } });
  };
  async function simpan(e: FormEvent) {
    e.preventDefault();
    try {
      const baru = await api<Tetapan>('tetapan', { ...b, hadHarian: Number(b!.hadHarian) });
      setT(baru); setB(keBorang(baru)); setNota({ teks: 'Tetapan disimpan.', ralat: false });
    } catch (x) { gagal(x); }
  }
  async function muatModel(id: IdPenyedia) {
    setNota(null);
    try {
      const r = await api<{ model: string[] }>('model', { id, key: b!.penyedia[id].key || undefined });
      setModel((m) => ({ ...m, [id]: r.model }));
      setNota({ teks: `Key ${NAMA[id]} diterima. ${r.model.length} model tersedia.`, ralat: false });
    } catch (x) { gagal(x); }
  }
  return (
    <>
      <div className="tajuk-panel"><h1>Panel ibu bapa</h1><button type="button" onClick={() => api('ibubapa/keluar', {}).then(keluar, gagal)}>Log keluar</button></div>
      <section>
        <h2>Kemajuan</h2>
        <div className="jadual"><table>
          <thead><tr><th>Pelajaran</th><th>Betul</th><th>Cubaan pertama betul</th><th>Kali berehat</th></tr></thead>
          <tbody>{t.kemajuan.map((k) => (
            <tr key={k.id}><td>{k.tajuk}</td><td>{k.betul}/{k.jumlah}</td><td>{k.pertama}/{k.jumlah}</td><td>{Object.values(k.soalan).reduce((n, s) => n + s.rehatKali, 0)}</td></tr>
          ))}</tbody>
        </table></div>
        <p className="sub">Soalan berehat 5 minit selepas 3 jawapan salah berturut-turut. Jika kerap, anak mungkin meneka atau perlukan bantuan.</p>
      </section>
      <form onSubmit={simpan}>
        <h2>Tutor AI</h2>
        <label className="suis"><input type="checkbox" checked={b.aktif} onChange={(e) => { setNota(null); setB({ ...b, aktif: e.target.checked }); }} /> Benarkan tutor AI</label>
        <p className="sub">Jika dimatikan, pelajaran dan latihan masih berfungsi dengan tutor contoh.</p>
        {t.ralatAkhir && <p className="ralat">Panggilan AI terakhir gagal. {t.ralatAkhir}</p>}
        {b.susunan.map((id, i) => {
          const p = b.penyedia[id];
          return (
            <fieldset key={id}>
              <legend>{i + 1}. {NAMA[id]}</legend>
              <label className="suis"><input type="checkbox" checked={p.aktif} onChange={(e) => ubah(id, { aktif: e.target.checked })} /> Hidupkan {NAMA[id]}</label>
              <label>API key
                <input type="password" autoComplete="off" value={p.key} disabled={p.buangKey} placeholder={t.penyedia[id].adaKey ? 'Sudah disimpan. Isi untuk menggantikan.' : 'Belum diisi'} onChange={(e) => ubah(id, { key: e.target.value })} />
              </label>
              {t.penyedia[id].adaKey && <label className="suis"><input type="checkbox" checked={p.buangKey} onChange={(e) => ubah(id, { buangKey: e.target.checked, key: '', ...(e.target.checked ? { aktif: false } : {}) })} /> Buang key yang disimpan</label>}
              <label>Model
                <input list={`model-${id}`} value={p.model} maxLength={100} autoComplete="off" placeholder="Semak key, kemudian pilih model" onChange={(e) => ubah(id, { model: e.target.value })} />
              </label>
              <datalist id={`model-${id}`}>{model[id]?.map((m) => <option key={m} value={m} />)}</datalist>
              <button type="button" disabled={p.buangKey || (!p.key && !t.penyedia[id].adaKey)} onClick={() => muatModel(id)}>Semak key dan muat model</button>
            </fieldset>
          );
        })}
        <div className="tindakan">
          <button type="button" onClick={() => { setNota(null); setB({ ...b, susunan: [...b.susunan].reverse() }); }}>Dahulukan {NAMA[b.susunan[1]]}</button>
        </div>
        <label>Had panggilan AI sehari
          <input type="number" min={0} max={1000} required value={b.hadHarian} onChange={(e) => { setNota(null); setB({ ...b, hadHarian: e.target.value }); }} />
        </label>
        <p className="sub">Digunakan hari ini: {t.gunaHariIni}.</p>
        <div role="status">{nota && <p className={nota.ralat ? 'ralat' : 'maklum betul'}>{nota.teks}</p>}</div>
        <button className="utama-btn">Simpan tetapan</button>
      </form>
    </>
  );
}

export function IbuBapa() {
  const [s, setS] = useState<{ adaIbuBapa: boolean; ibuBapa: boolean } | null>(null);
  const [ralat, setRalat] = useState('');
  const muat = () => { api<{ adaIbuBapa: boolean; ibuBapa: boolean }>('status').then(setS, (e) => setRalat(mesejRalat(e))); };
  useEffect(muat, []);
  return (
    <main className="utama panel">
      {ralat ? <p className="ralat" role="alert">{ralat}</p> : !s ? <p>Memuatkan…</p> : s.ibuBapa ? <Panel keluar={muat} /> : <Masuk baru={!s.adaIbuBapa} siap={muat} />}
    </main>
  );
}

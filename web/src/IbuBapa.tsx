import { useEffect, useState, type FormEvent } from 'react';
import { api, mesejRalat, type IdPenyedia, type Tetapan } from './api.ts';
import { Bintang, Logo, NAMA_WAU, Wau } from './Wau.tsx';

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
      <button className="btn utama-btn">{baru ? 'Simpan kata laluan' : 'Log masuk'}</button>
    </form>
  );
}

type Anak = Tetapan['profil'][number];
type Draf = { id?: string; nama: string; tahun: number; wau: number };

function BorangAnak({ mula, simpan, batal }: { mula: Draf; simpan: (d: Draf) => Promise<void>; batal: () => void }) {
  const [d, setD] = useState(mula);
  const [ralat, setRalat] = useState('');
  return (
    <form className="borang-anak" onSubmit={(e) => { e.preventDefault(); simpan(d).catch((x) => setRalat(mesejRalat(x))); }}>
      <label>Nama panggilan<input required maxLength={20} value={d.nama} autoComplete="off" onChange={(e) => setD({ ...d, nama: e.target.value })} /></label>
      <label>Tahun persekolahan
        <select value={d.tahun} onChange={(e) => setD({ ...d, tahun: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>Tahun {n}</option>)}</select>
      </label>
      <fieldset className="pilih-wau"><legend>Wau</legend>
        {NAMA_WAU.map((n, i) => <label key={n} title={n}><input type="radio" name="wau" checked={d.wau === i} onChange={() => setD({ ...d, wau: i })} aria-label={n} /><Wau jenis={i} /></label>)}
      </fieldset>
      {ralat && <p className="ralat" role="alert">{ralat}</p>}
      <div className="tindakan"><button className="btn utama-btn">{d.id ? 'Simpan profil' : 'Tambah profil'}</button><button type="button" className="btn" onClick={batal}>Batal</button></div>
    </form>
  );
}

// Minggu dipaparkan bermula Isnin; nilai disimpan bermula Ahad.
const HARI = [['Isnin', 1], ['Selasa', 2], ['Rabu', 3], ['Khamis', 4], ['Jumaat', 5], ['Sabtu', 6], ['Ahad', 0]] as const;
const teksTarikh = (t: string) => new Date(`${t}T00:00:00`).toLocaleDateString('ms-MY', { weekday: 'long', day: 'numeric', month: 'short' });

function JadualAnak({ a, kemas }: { a: Anak; kemas: (t: Tetapan) => void }) {
  const hariIni = a.minggu[6].tarikh;
  const [buka, setBuka] = useState(false);
  const [minit, setMinit] = useState(() => a.jadual.map(String));
  const [khas, setKhas] = useState(() => Object.entries(a.khas).filter(([t]) => t >= hariIni).sort());
  const [baru, setBaru] = useState({ tarikh: hariIni, minit: '0' });
  const [nota, setNota] = useState<{ teks: string; ralat: boolean } | null>(null);
  async function simpan(e: FormEvent) {
    e.preventDefault();
    const lama = Object.fromEntries(Object.entries(a.khas).filter(([t]) => t < hariIni));
    try {
      kemas(await api<Tetapan>('jadual', { id: a.id, jadual: minit.map(Number), khas: { ...lama, ...Object.fromEntries(khas) } }));
      setNota({ teks: 'Jadual disimpan.', ralat: false });
    } catch (x) { setNota({ teks: mesejRalat(x), ralat: true }); }
  }
  const tambah = () => {
    if (!baru.tarikh || baru.minit === '') return;
    setNota(null);
    setKhas([...khas.filter(([t]) => t !== baru.tarikh), [baru.tarikh, Number(baru.minit)] as [string, number]].sort());
  };
  return (
    <div className="masa-anak">
      <h4>Masa belajar 7 hari ini</h4>
      <ul className="minggu">
        {a.minggu.map((m) => (
          <li key={m.tarikh} className={m.sasaran ? (m.cukup ? 'cukup' : '') : 'bebas'}>
            <span>{m.tarikh === hariIni ? 'Hari ini' : teksTarikh(m.tarikh).split(',')[0]}</span>
            <strong>{Math.floor(m.saat / 60)}{m.sasaran > 0 && `/${m.sasaran}`}</strong>
            <small>{m.sasaran ? (m.cukup ? 'cukup' : 'minit') : 'bebas'}</small>
          </li>
        ))}
      </ul>
      <button type="button" className="btn kecil" aria-expanded={buka} onClick={() => setBuka(!buka)}>{buka ? 'Tutup jadual' : 'Ubah jadual'}</button>
      {buka && (
        <form className="borang-anak" onSubmit={simpan}>
          <p>Minit wajib setiap hari. Isi 0 untuk hari bebas.</p>
          <div className="hari">
            {HARI.map(([n, i]) => (
              <label key={n}>{n}<input type="number" required min={0} max={600} inputMode="numeric" value={minit[i]} onChange={(e) => { setNota(null); setMinit(minit.map((x, j) => (j === i ? e.target.value : x))); }} /></label>
            ))}
          </div>
          <fieldset>
            <legend>Tarikh tertentu sahaja</legend>
            <p className="sub">Contohnya hari ada kelas petang. Tarikh ini mengatasi jadual mingguan.</p>
            {khas.length > 0 && <ul className="khas">{khas.map(([t, m]) => (
              <li key={t}><span>{teksTarikh(t)}: <strong>{m ? `${m} minit` : 'bebas'}</strong></span>
                <button type="button" className="btn kecil" aria-label={`Buang ${teksTarikh(t)}`} onClick={() => { setNota(null); setKhas(khas.filter(([x]) => x !== t)); }}>Buang</button></li>
            ))}</ul>}
            <div className="tambah-khas">
              <label>Tarikh<input type="date" min={hariIni} value={baru.tarikh} onChange={(e) => setBaru({ ...baru, tarikh: e.target.value })} /></label>
              <label>Minit<input type="number" min={0} max={600} inputMode="numeric" value={baru.minit} onChange={(e) => setBaru({ ...baru, minit: e.target.value })} /></label>
              <button type="button" className="btn" onClick={tambah}>Tambah tarikh</button>
            </div>
          </fieldset>
          <div role="status">{nota && <p className={nota.ralat ? 'ralat' : 'maklum betul'}>{nota.teks}</p>}</div>
          <button className="btn utama-btn">Simpan jadual {a.nama}</button>
        </form>
      )}
    </div>
  );
}

function SenaraiAnak({ profil, kemas }: { profil: Anak[]; kemas: (t: Tetapan) => void }) {
  const [draf, setDraf] = useState<Draf | null>(null);
  const [buang, setBuang] = useState<string | null>(null);
  const [ralat, setRalat] = useState('');
  const simpan = async (d: Draf) => { kemas(await api<Tetapan>('profil', d)); setDraf(null); };
  return (
    <section>
      <h2>Anak</h2>
      {profil.length === 0 && !draf && <p>Belum ada profil. Tambah seorang untuk bermula.</p>}
      {profil.map((a) => draf?.id === a.id ? <BorangAnak key={a.id} mula={draf!} simpan={simpan} batal={() => setDraf(null)} /> : (
        <article key={a.id} className="anak">
          <div className="anak-kepala">
            <Wau jenis={a.wau} /><div><h3>{a.nama}</h3><span>Tahun {a.tahun}</span></div>
            <button type="button" className="btn kecil" onClick={() => setDraf({ id: a.id, nama: a.nama, tahun: a.tahun, wau: a.wau })}>Ubah</button>
            <button type="button" className="btn kecil" onClick={() => setBuang(a.id)}>Buang</button>
          </div>
          {buang === a.id && (
            <div className="sahkan" role="alert">
              <p>Buang {a.nama} dan semua kemajuannya? Ini tidak boleh dipulihkan.</p>
              <div className="tindakan">
                <button type="button" className="btn bahaya" onClick={() => api<Tetapan>('profil/buang', { id: a.id }).then((t) => { setBuang(null); kemas(t); }, (x) => setRalat(mesejRalat(x)))}>Buang {a.nama}</button>
                <button type="button" className="btn" onClick={() => setBuang(null)}>Simpan profil</button>
              </div>
            </div>
          )}
          <JadualAnak a={a} kemas={kemas} />
          {a.kemajuan.length === 0 ? <p>Belum ada pelajaran untuk Tahun {a.tahun}.</p> : (
            <><p>{a.kemajuan.filter((k) => k.siap).length} daripada {a.kemajuan.length} unit siap.{a.kemajuan.some((k) => k.dijawab) ? '' : ' Jadual muncul selepas latihan pertama.'}</p>
            {a.kemajuan.some((k) => k.dijawab) && <div className="jadual"><table>
              <thead><tr><th>Unit</th><th>Bintang</th><th>Betul terus</th><th>Rehat</th></tr></thead>
              <tbody>{a.kemajuan.filter((k) => k.dijawab).map((k) => (
                <tr key={k.id}><td>{k.unit}. {k.tajuk}</td><td>{k.siap ? <Bintang n={k.bintang} /> : 'Sedang dibuat'}</td><td>{k.pertama}/{k.dijawab}</td><td>{k.rehat}</td></tr>
              ))}</tbody>
            </table></div>}</>
          )}
        </article>
      ))}
      {ralat && <p className="ralat" role="alert">{ralat}</p>}
      {draf && !draf.id ? <BorangAnak mula={draf} simpan={simpan} batal={() => setDraf(null)} />
        : !draf && <button type="button" className="btn" onClick={() => setDraf({ nama: '', tahun: 5, wau: profil.length % 6 })}>Tambah anak</button>}
      {profil.length > 0 && <p className="sub">"Betul terus" ialah jawapan betul pada cubaan pertama. Soalan berehat 5 minit selepas 3 jawapan salah berturut-turut. Jika kerap, anak mungkin meneka atau perlukan bantuan. Masa belajar dikira hanya apabila jawapan betul, paling banyak 2 minit bagi setiap jawapan.</p>}
    </section>
  );
}

function Panel({ keluar, awan }: { keluar: () => void; awan: boolean }) {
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
      <div className="tajuk-panel"><h1>Panel ibu bapa</h1><button type="button" className="btn kecil" onClick={() => api('ibubapa/keluar', {}).then(keluar, gagal)}>Log keluar</button></div>
      <SenaraiAnak profil={t.profil} kemas={setT} />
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
              <button type="button" className="btn" disabled={p.buangKey || (!p.key && !t.penyedia[id].adaKey)} onClick={() => muatModel(id)}>Semak key dan muat model</button>
            </fieldset>
          );
        })}
        <div className="tindakan">
          <button type="button" className="btn" onClick={() => { setNota(null); setB({ ...b, susunan: [...b.susunan].reverse() }); }}>Dahulukan {NAMA[b.susunan[1]]}</button>
        </div>
        <label>Had panggilan AI sehari
          <input type="number" min={0} max={1000} required value={b.hadHarian} onChange={(e) => { setNota(null); setB({ ...b, hadHarian: e.target.value }); }} />
        </label>
        <p className="sub">Digunakan hari ini: {t.gunaHariIni}.</p>
        <div role="status">{nota && <p className={nota.ralat ? 'ralat' : 'maklum betul'}>{nota.teks}</p>}</div>
        <button className="btn utama-btn">Simpan tetapan</button>
      </form>
      {awan && (
        <section className="peranti">
          <h2>Peranti ini</h2>
          <p className="sub">Selepas dikeluarkan, ibu atau ayah perlu login Google semula di sini. Kemajuan anak tidak hilang.</p>
          <button type="button" className="btn" onClick={() => api('peranti/keluar', {}).then(() => location.replace('/'), gagal)}>Keluarkan peranti ini</button>
        </section>
      )}
    </>
  );
}

type Status = { adaIbuBapa: boolean; ibuBapa: boolean; awan: boolean };

export function IbuBapa() {
  const [s, setS] = useState<Status | null>(null);
  const [ralat, setRalat] = useState('');
  const muat = () => { api<Status>('status').then(setS, (e) => setRalat(mesejRalat(e))); };
  useEffect(muat, []);
  return (
    <main className="panel">
      <div className="bar"><Logo /><a className="btn kecil" href="#/">Kembali ke kelas</a></div>
      {ralat ? <p className="ralat" role="alert">{ralat}</p> : !s ? <p>Memuatkan…</p> : s.ibuBapa ? <Panel keluar={muat} awan={s.awan} /> : <Masuk baru={!s.adaIbuBapa} siap={muat} />}
    </main>
  );
}

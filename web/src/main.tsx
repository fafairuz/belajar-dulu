import { StrictMode, useCallback, useEffect, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/lexend/latin-400.css';
import '@fontsource/lexend/latin-500.css';
import '@fontsource/lexend/latin-600.css';
import { api, mesejRalat, type Kemajuan, type Masa, type Pelajaran, type Profil } from './api.ts';
import { Kelas, teksMasa } from './Kelas.tsx';
import { IbuBapa } from './IbuBapa.tsx';
import { Bintang, Bukit, Logo, Wau } from './Wau.tsx';
import './gaya.css';

const bacaHash = () => location.hash.replace(/^#\/?/, '');
/** Kedudukan tiga unit dalam satu tema: [x, y] pada skrin lebar (% dan px) dan pada telefon (% dan px). */
const TINGGI = 320;
const LEBAR = [[16.5, 128], [50, 158], [83.5, 128]];
const SEMPIT = [[13, 148], [19, 244], [13, 340]];
const TINGGI_SEMPIT = 398;
const lengkung = (titik: number[][]) => titik.slice(1).reduce((d, [x, y], i) => {
  const [x0, y0] = titik[i];
  return Math.abs(x - x0) > 20 ? `${d}C${x0 + (x - x0) / 2} ${y0} ${x0 + (x - x0) / 2} ${y} ${x} ${y}` : `${d}C${x0} ${(y0 + y) / 2} ${x} ${(y0 + y) / 2} ${x} ${y}`;
}, `M${titik[0].join(' ')}`);

function PilihProfil({ senarai, pilih }: { senarai: Profil[]; pilih: (id: string) => void }) {
  return (
    <main className="langit pilih">
      <Logo />
      <h1>{senarai.length ? 'Siapa nak belajar?' : 'Selamat datang'}</h1>
      {senarai.length ? (
        <ul>
          {senarai.map((p) => (
            <li key={p.id}><button onClick={() => pilih(p.id)}><Wau jenis={p.wau} /><strong>{p.nama}</strong><span>Tahun {p.tahun}</span></button></li>
          ))}
        </ul>
      ) : <p className="mula">Ibu atau ayah perlu tambah profil anak dahulu.<br /><a className="btn utama-btn" href="#/ibubapa">Tambah profil</a></p>}
      <a className="pautan-ibubapa" href="#/ibubapa">Ruang ibu bapa</a>
      <Bukit />
    </main>
  );
}

function Tema({ nama, ke, akhir, pelajaran, kini, wau }: { nama: string; ke: number; akhir: boolean; pelajaran: Pelajaran[]; kini?: Pelajaran; wau: number }) {
  // Laluan berpatah balik: tema ganjil ke kanan, tema genap ke kiri.
  const susun = ke % 2 ? [...LEBAR].reverse() : LEBAR;
  const titik = pelajaran.map((_, i) => susun[i % 3]);
  const jalan = (t: number[][], tinggi: number) => lengkung([...(ke ? [[t[0][0], 0]] : []), ...t, ...(akhir ? [] : [[t[t.length - 1][0], tinggi]])]);
  const siap = pelajaran.filter((p) => p.kemajuan.siap).length;
  return (
    <section className="tema" aria-labelledby={`tema-${ke}`}>
      <svg className="lebar" viewBox={`0 0 100 ${TINGGI}`} preserveAspectRatio="none" aria-hidden="true"><path className="tepi" d={jalan(titik, TINGGI)} /><path className="tanah" d={jalan(titik, TINGGI)} /></svg>
      <svg className="sempit" viewBox={`0 0 100 ${TINGGI_SEMPIT}`} preserveAspectRatio="none" aria-hidden="true"><path className="tepi" d={jalan(SEMPIT, TINGGI_SEMPIT)} /><path className="tanah" d={jalan(SEMPIT, TINGGI_SEMPIT)} /></svg>
      <div className="papan"><h2 id={`tema-${ke}`}>{nama}</h2><span>{siap} daripada {pelajaran.length} siap</span></div>
      <ol>
        {pelajaran.map((p, i) => {
          const k = p.kemajuan;
          const letak = { '--x': `${titik[i][0]}%`, '--y': `${titik[i][1]}px`, '--mx': `${SEMPIT[i % 3][0]}%`, '--my': `${SEMPIT[i % 3][1]}px` } as CSSProperties;
          return (
            <li key={p.id} style={letak} className={`${k.siap ? 'siap' : ''} ${p === kini ? 'kini' : ''}`}>
              <a href={`#/kelas/${p.id}`} aria-label={`Unit ${p.unit}: ${p.tajuk}${k.siap ? `, ${k.bintang} bintang` : p === kini ? ', seterusnya' : ''}`}>
                <span className="nod">{p.unit}{p === kini && <Wau jenis={wau} />}</span>
                <span className="label">
                  <strong>{p.tajuk}</strong>
                  {k.siap ? <Bintang n={k.bintang} /> : k.betul > 0 && <small>{k.betul} daripada {k.jumlah} betul</small>}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Peta({ profil, senarai, tukar }: { profil: Profil; senarai: Pelajaran[]; tukar: () => void }) {
  const siap = senarai.filter((p) => p.kemajuan.siap > 0).length;
  const seterusnya = senarai.find((p) => p.kemajuan.siap === 0) ?? senarai.find((p) => p.kemajuan.bintang < 3);
  const tema = [...new Set(senarai.map((p) => p.tema))];
  const tinggi = senarai.length ? siap / senarai.length : 0;
  return (
    <main className="peta">
      <section className="langit hero">
        <div className="bar">
          <Logo />
          <button className="btn kecil" onClick={tukar}>Tukar murid</button>
          <a href="#/ibubapa">Ibu bapa</a>
        </div>
        <div className="sapa">
          <h1>Hai, {profil.nama}!</h1>
          {senarai.length > 0 && (
            <div className="masa">
              <span id="masa">{teksMasa(profil.masa)}</span>
              {profil.masa.sasaran > 0 && <progress aria-labelledby="masa" max={profil.masa.sasaran * 60} value={Math.min(profil.masa.saat, profil.masa.sasaran * 60)} />}
            </div>
          )}
          {senarai.length > 0 ? (
            <>
              <p>{siap === 0 ? 'Siapkan unit pertama untuk naikkan wau kamu.' : siap < senarai.length ? `${siap} daripada ${senarai.length} unit siap. Wau kamu semakin tinggi.` : 'Semua unit siap. Wau kamu di puncak!'}</p>
              {seterusnya && <a className="btn utama-btn" href={`#/kelas/${seterusnya.id}`}>{seterusnya.kemajuan.siap ? 'Kejar 3 bintang' : Object.keys(seterusnya.kemajuan.soalan).length ? 'Sambung' : 'Mula'} Unit {seterusnya.unit}</a>}
            </>
          ) : <p>Pelajaran untuk Tahun {profil.tahun} belum ada lagi. Beritahu ibu atau ayah.</p>}
        </div>
        <div className="terbang" style={{ bottom: `${22 + tinggi * 34}%` }}>
          <Wau jenis={profil.wau} />
          <svg className="tali" viewBox="0 0 40 400" preserveAspectRatio="none" aria-hidden="true"><path d="M20 0C30 130 10 260 20 400" /></svg>
        </div>
        <Bukit />
        <svg className="gelendong" viewBox="0 0 48 40" aria-hidden="true"><path d="M8 8h32v24H8z" fill="#fff" /><path d="M8 14h32M8 20h32M8 26h32" stroke="#c9dcea" strokeWidth="2" /><path d="M6 5v30M42 5v30" stroke="#6b4423" strokeWidth="8" strokeLinecap="round" /></svg>
      </section>
      {senarai.length > 0 && (
        <div className="sawah">
          {tema.map((t, i) => <Tema key={t} nama={t} ke={i} akhir={i === tema.length - 1} pelajaran={senarai.filter((p) => p.tema === t)} kini={seterusnya} wau={profil.wau} />)}
        </div>
      )}
    </main>
  );
}

const MESEJ_MASUK: Record<string, string> = {
  ditolak: 'Akaun Google itu tiada dalam senarai keluarga. Cuba akaun lain.',
  gagal: 'Login tidak selesai. Cuba sekali lagi.',
};
/** Versi internet: ibu atau ayah login Google sekali pada setiap peranti. Server pada PC tidak memerlukannya. */
function Pintu() {
  const [perlu, setPerlu] = useState<boolean | null>(null);
  const [ralat, setRalat] = useState('');
  const [mesej] = useState(() => MESEJ_MASUK[new URLSearchParams(location.search).get('masuk') ?? '']);
  const semak = useCallback(() => {
    setRalat('');
    api<{ perluMasuk?: boolean }>('status').then((s) => setPerlu(!!s.perluMasuk), (e) => setRalat(mesejRalat(e)));
  }, []);
  useEffect(() => {
    if (location.search) history.replaceState(null, '', `/${location.hash}`);
    semak();
  }, [semak]);
  if (perlu === false) return <App />;
  if (ralat) return <main className="langit pilih"><p className="ralat" role="alert">{ralat}</p><button className="btn" onClick={semak}>Cuba lagi</button></main>;
  if (perlu === null) return <main className="langit pilih"><p>Memuatkan…</p></main>;
  return (
    <main className="langit pilih">
      <Logo />
      <h1>Login keluarga</h1>
      <div className="mula">
        <p>Ibu atau ayah login sekali sahaja pada peranti ini. Lepas itu, anak terus pilih wau.</p>
        {mesej && <p className="ralat" role="alert">{mesej}</p>}
        <a className="btn utama-btn" href="/auth/masuk">Login dengan Google</a>
      </div>
      <Bukit />
    </main>
  );
}

function App() {
  const [hash, setHash] = useState(bacaHash);
  const [profil, setProfil] = useState<Profil[] | null>(null);
  const [idProfil, setIdProfil] = useState(() => localStorage.getItem('profil'));
  const [senarai, setSenarai] = useState<Pelajaran[] | null>(null);
  const [ralat, setRalat] = useState('');
  const aktif = profil?.find((p) => p.id === idProfil);
  const diIbuBapa = hash === 'ibubapa';

  const muat = useCallback(async () => {
    setRalat('');
    try {
      const semua = await api<Profil[]>('profil');
      const ini = semua.find((p) => p.id === idProfil);
      setSenarai(ini ? await api<Pelajaran[]>(`pelajaran?profil=${ini.id}`) : null);
      setProfil(semua);
    } catch (e) { setRalat(mesejRalat(e)); }
  }, [idProfil]);
  // Muat semula selepas keluar dari ruang ibu bapa kerana profil mungkin berubah.
  useEffect(() => { if (!diIbuBapa) void muat(); }, [muat, diIbuBapa]);
  useEffect(() => {
    const ubah = () => { setHash(bacaHash()); scrollTo(0, 0); };
    addEventListener('hashchange', ubah);
    return () => removeEventListener('hashchange', ubah);
  }, []);
  const pilih = (id: string | null) => {
    if (id) localStorage.setItem('profil', id); else localStorage.removeItem('profil');
    setSenarai(null);
    setIdProfil(id);
  };
  const kemas = useCallback((id: string, kemajuan: Kemajuan) =>
    setSenarai((s) => s && s.map((p) => (p.id === id ? { ...p, kemajuan } : p))), []);
  const kemasMasa = useCallback((masa: Masa) => setProfil((s) => s && s.map((p) => (p.id === idProfil ? { ...p, masa } : p))), [idProfil]);
  const ganti = useCallback((baru: Pelajaran) => setSenarai((s) => s && s.map((p) => (p.id === baru.id ? baru : p))), []);

  if (diIbuBapa) return <IbuBapa />;
  if (ralat) return <main className="langit pilih"><p className="ralat" role="alert">{ralat}</p><button className="btn" onClick={() => void muat()}>Cuba lagi</button></main>;
  if (!profil || (aktif && !senarai)) return <main className="langit pilih"><p>Memuatkan…</p></main>;
  if (!aktif || !senarai) return <PilihProfil senarai={profil} pilih={pilih} />;
  const pelajaran = hash.startsWith('kelas/') ? senarai.find((p) => p.id === hash.slice(6)) : undefined;
  return pelajaran
    ? <Kelas key={`${aktif.id}/${pelajaran.id}`} profil={aktif} p={pelajaran} kemas={kemas} kemasMasa={kemasMasa} ganti={ganti} />
    : <Peta profil={aktif} senarai={senarai} tukar={() => pilih(null)} />;
}

createRoot(document.getElementById('root')!).render(<StrictMode><Pintu /></StrictMode>);

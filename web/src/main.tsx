import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/lexend/latin-400.css';
import '@fontsource/lexend/latin-500.css';
import '@fontsource/lexend/latin-600.css';
import { api, mesejRalat, type Kemajuan, type Pelajaran, type Profil } from './api.ts';
import { Kelas } from './Kelas.tsx';
import { IbuBapa } from './IbuBapa.tsx';
import { Bintang, Bukit, Wau } from './Wau.tsx';
import './gaya.css';

const bacaHash = () => location.hash.replace(/^#\/?/, '');
const LANGKAH = 176;
const KIRI = [50, 72, 60, 32, 28, 52, 74];

function PilihProfil({ senarai, pilih }: { senarai: Profil[]; pilih: (id: string) => void }) {
  return (
    <main className="langit pilih">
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

function Peta({ profil, senarai, tukar }: { profil: Profil; senarai: Pelajaran[]; tukar: () => void }) {
  const siap = senarai.filter((p) => p.kemajuan.siap > 0).length;
  const seterusnya = senarai.find((p) => p.kemajuan.siap === 0) ?? senarai.find((p) => p.kemajuan.bintang < 3);
  const titik = senarai.map((_, i) => ({ x: KIRI[i % KIRI.length], y: i * LANGKAH + 60 }));
  const jalan = titik.map((t, i) => {
    if (!i) return `M${t.x} ${t.y}`;
    const s = titik[i - 1];
    return `C${s.x} ${s.y + LANGKAH / 2} ${t.x} ${t.y - LANGKAH / 2} ${t.x} ${t.y}`;
  }).join('');
  const tinggi = senarai.length ? siap / senarai.length : 0;
  return (
    <main className="peta">
      <section className="langit hero">
        <div className="bar">
          <button className="btn kecil" onClick={tukar}>Tukar murid</button>
          <a href="#/ibubapa">Ibu bapa</a>
        </div>
        <div className="sapa">
          <h1>Hai, {profil.nama}!</h1>
          {senarai.length > 0 ? (
            <>
              <p>{siap === 0 ? 'Siapkan pelajaran pertama untuk naikkan wau kamu.' : siap < senarai.length ? `${siap} daripada ${senarai.length} pelajaran siap. Wau kamu semakin tinggi.` : 'Semua pelajaran siap. Wau kamu di puncak!'}</p>
              {seterusnya && <a className="btn utama-btn" href={`#/kelas/${seterusnya.id}`}>{seterusnya.kemajuan.siap ? 'Kejar 3 bintang' : Object.keys(seterusnya.kemajuan.soalan).length ? 'Sambung' : 'Mula'}: {seterusnya.tajuk}</a>}
            </>
          ) : <p>Pelajaran untuk Tahun {profil.tahun} belum ada lagi. Beritahu ibu atau ayah.</p>}
        </div>
        <div className="terbang" style={{ bottom: `${22 + tinggi * 34}%` }}>
          <Wau jenis={profil.wau} />
          <svg className="tali" viewBox="0 0 40 400" preserveAspectRatio="none" aria-hidden="true"><path d="M20 0C34 130 4 260 12 400" /></svg>
        </div>
        <Bukit />
      </section>
      {senarai.length > 0 && (
        <section className="sawah" aria-label="Laluan pelajaran">
          <div className="laluan" style={{ height: senarai.length * LANGKAH + 30 }}>
            <svg viewBox={`0 0 100 ${senarai.length * LANGKAH + 30}`} preserveAspectRatio="none" aria-hidden="true"><path className="tepi" d={jalan} /><path className="tanah" d={jalan} /></svg>
            <ol>
              {senarai.map((p, i) => {
                const k = p.kemajuan;
                const kini = p === seterusnya;
                return (
                  <li key={p.id} style={{ left: `${titik[i].x}%`, top: titik[i].y }} className={`${k.siap ? 'siap' : ''} ${kini ? 'kini' : ''} ${titik[i].x > 50 ? 'label-kiri' : ''}`}>
                    <a href={`#/kelas/${p.id}`}>
                      <span className="nod">{i + 1}</span>
                      <span className="label">
                        <strong>{p.tajuk}</strong>
                        {k.siap ? <Bintang n={k.bintang} /> : <small>{k.betul ? `${k.betul}/${k.jumlah} betul` : p.rujukan}</small>}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}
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
  const ganti = useCallback((baru: Pelajaran) => setSenarai((s) => s && s.map((p) => (p.id === baru.id ? baru : p))), []);

  if (diIbuBapa) return <IbuBapa />;
  if (ralat) return <main className="langit pilih"><p className="ralat" role="alert">{ralat}</p><button className="btn" onClick={() => void muat()}>Cuba lagi</button></main>;
  if (!profil || (aktif && !senarai)) return <main className="langit pilih"><p>Memuatkan…</p></main>;
  if (!aktif || !senarai) return <PilihProfil senarai={profil} pilih={pilih} />;
  const pelajaran = hash.startsWith('kelas/') ? senarai.find((p) => p.id === hash.slice(6)) : undefined;
  return pelajaran
    ? <Kelas key={`${aktif.id}/${pelajaran.id}`} profil={aktif} p={pelajaran} kemas={kemas} ganti={ganti} />
    : <Peta profil={aktif} senarai={senarai} tukar={() => pilih(null)} />;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

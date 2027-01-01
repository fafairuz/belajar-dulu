import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, mesejRalat, type Kemajuan, type Pelajaran } from './api.ts';
import { Kelas } from './Kelas.tsx';
import { IbuBapa } from './IbuBapa.tsx';
import './gaya.css';

const bacaHash = () => location.hash.replace(/^#\/?/, '');

function Utama({ senarai }: { senarai: Pelajaran[] }) {
  return (
    <main className="utama">
      <h1>Bahasa Melayu</h1>
      <p className="sub">Tahun 4 hingga 6. Pilih satu pelajaran untuk bermula.</p>
      <ul className="senarai">
        {senarai.map(({ id, tajuk, ringkas, kemajuan: k }) => {
          const siap = Object.values(k.soalan).filter((s) => s.betul || s.ditunjuk).length;
          return (
            <li key={id}>
              <a href={`#/kelas/${id}`}>
                <span className="isi"><strong>{tajuk}</strong><span>{ringkas}</span></span>
                <span className="status">
                  {siap === 0 ? 'Belum mula' : siap < k.jumlah ? `${siap} daripada ${k.jumlah} dijawab` : `Siap, ${k.betul}/${k.jumlah} betul`}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

function App() {
  const [hash, setHash] = useState(bacaHash);
  const [senarai, setSenarai] = useState<Pelajaran[] | null>(null);
  const [ralat, setRalat] = useState('');
  const muat = useCallback(() => {
    setRalat('');
    api<Pelajaran[]>('pelajaran').then(setSenarai, (e) => setRalat(mesejRalat(e)));
  }, []);
  useEffect(muat, [muat]);
  useEffect(() => {
    const ubah = () => { setHash(bacaHash()); scrollTo(0, 0); };
    addEventListener('hashchange', ubah);
    return () => removeEventListener('hashchange', ubah);
  }, []);
  const kemas = useCallback((id: string, kemajuan: Kemajuan) =>
    setSenarai((s) => s && s.map((p) => (p.id === id ? { ...p, kemajuan } : p))), []);

  const pelajaran = hash.startsWith('kelas/') ? senarai?.find((p) => p.id === hash.slice(6)) : undefined;
  return (
    <>
      <header className="atas">
        <a href="#/" className="jenama">Belajar Dulu</a>
        <a href="#/ibubapa">Ibu bapa</a>
      </header>
      {hash === 'ibubapa' ? <IbuBapa />
        : ralat ? <main className="utama"><p className="ralat" role="alert">{ralat}</p><button onClick={muat}>Cuba lagi</button></main>
        : !senarai ? <main className="utama"><p>Memuatkan pelajaran…</p></main>
        : pelajaran ? <Kelas key={pelajaran.id} p={pelajaran} kemas={kemas} />
        : <Utama senarai={senarai} />}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

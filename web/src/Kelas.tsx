import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, mesejRalat, type Balasan, type Kemajuan, type Pelajaran, type RekodSoalan, type Soalan } from './api.ts';

type Bahagian = 'nota' | 'latihan' | 'karangan';
type Mesej = { dari: 'murid' | 'tutor'; teks: string; sumber?: 'ai' | 'contoh' };
const selesai = (r?: RekodSoalan) => !!r?.betul;

function Latihan({ p, kemas, soalanKe, setSoalanKe }: {
  p: Pelajaran; kemas: (id: string, k: Kemajuan) => void; soalanKe: number; setSoalanKe: (n: number) => void;
}) {
  const [jawapan, setJawapan] = useState('');
  const [maklum, setMaklum] = useState<{ mesej: string; betul: boolean } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState('');
  const s: Soalan = p.soalan[soalanKe];
  const rekod = p.kemajuan.soalan[s.id];
  const rehatHingga = rekod && !rekod.betul ? rekod.rehatHingga : 0;
  const [, segar] = useState(0);
  useEffect(() => {
    const baki = rehatHingga - Date.now();
    if (baki <= 0) return;
    const t = setTimeout(() => { setMaklum(null); segar((n) => n + 1); }, baki + 200);
    return () => clearTimeout(t);
  }, [rehatHingga]);
  const rehat = rehatHingga > Date.now();
  const tutup = selesai(rekod) || rehat;
  const semuaSiap = p.soalan.every((x) => selesai(p.kemajuan.soalan[x.id]));

  const pergi = (n: number) => { setSoalanKe(n); setJawapan(''); setMaklum(null); setRalat(''); };
  async function hantar(e: FormEvent) {
    e.preventDefault();
    if (!jawapan.trim() || sibuk) return;
    setSibuk(true); setRalat('');
    try {
      const r = await api<{ betul: boolean; mesej: string; kemajuan: Kemajuan }>('jawab', { pelajaran: p.id, soalan: s.id, jawapan });
      setMaklum(r);
      kemas(p.id, r.kemajuan);
    } catch (x) { setRalat(mesejRalat(x)); } finally { setSibuk(false); }
  }
  async function ulang() {
    setRalat('');
    try { kemas(p.id, await api<Kemajuan>('ulang', { pelajaran: p.id })); pergi(0); } catch (x) { setRalat(mesejRalat(x)); }
  }

  return (
    <section>
      <nav className="nombor" aria-label="Soalan">
        {p.soalan.map((x, i) => {
          const r = p.kemajuan.soalan[x.id];
          const status = r?.betul ? 'betul' : r && r.rehatHingga > Date.now() ? 'rehat' : '';
          return (
            <button key={x.id} type="button" className={status} aria-current={i === soalanKe ? 'step' : undefined} onClick={() => pergi(i)}
              aria-label={`Soalan ${i + 1}${status === 'betul' ? ', betul' : status ? ', sedang berehat' : ''}`}>{i + 1}</button>
          );
        })}
      </nav>
      <form onSubmit={hantar}>
        <h2 className="soalan" id="teks-soalan">{s.teks}</h2>
        {s.jenis === 'pilih' ? (
          <div className="pilihan" role="radiogroup" aria-labelledby="teks-soalan">
            {s.pilihan!.map((x) => (
              <label key={x}>
                <input type="radio" name={s.id} value={x} checked={jawapan === x} disabled={tutup} onChange={() => { setJawapan(x); setMaklum(null); }} />
                <span>{x}</span>
              </label>
            ))}
          </div>
        ) : (
          <input className="jawapan" aria-labelledby="teks-soalan" value={jawapan} maxLength={300} autoComplete="off" spellCheck={false}
            placeholder="Tulis jawapan" disabled={tutup} onChange={(e) => { setJawapan(e.target.value); setMaklum(null); }} />
        )}
        <div role="status">
          {maklum && (
            <p className={`maklum ${maklum.betul ? 'betul' : 'belum'}`}>
              <strong>{maklum.betul ? 'Betul!' : 'Belum tepat.'}</strong> {maklum.mesej}
            </p>
          )}
          {!maklum && selesai(rekod) && <p className="maklum">Soalan ini sudah dijawab dengan betul.</p>}
          {rehat && (
            <p className="maklum">
              Soalan ini dibuka semula pada pukul {new Date(rehatHingga).toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit' })}. Baca semula nota atau buat soalan lain dahulu.
            </p>
          )}
        </div>
        {ralat && <p className="ralat" role="alert">{ralat}</p>}
        <div className="tindakan">
          {!tutup && <button className="utama-btn" disabled={!jawapan.trim() || sibuk}>{sibuk ? 'Menyemak…' : 'Semak jawapan'}</button>}
          {tutup && soalanKe < p.soalan.length - 1 && <button type="button" className="utama-btn" onClick={() => pergi(soalanKe + 1)}>Soalan seterusnya</button>}
        </div>
      </form>
      {semuaSiap && (
        <div className="tamat">
          <p><strong>Latihan siap.</strong> {p.kemajuan.pertama} daripada {p.kemajuan.jumlah} betul pada cubaan pertama.</p>
          <button type="button" onClick={ulang}>Ulang kaji</button>
        </div>
      )}
    </section>
  );
}

function Karangan({ p }: { p: Pelajaran }) {
  const simpanan = `karangan:${p.id}`;
  const [teks, setTeks] = useState(() => localStorage.getItem(simpanan) ?? '');
  const [ulasan, setUlasan] = useState<Balasan | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState('');
  async function hantar(e: FormEvent) {
    e.preventDefault();
    if (!teks.trim() || sibuk) return;
    setSibuk(true); setRalat('');
    try { setUlasan(await api<Balasan>('karangan', { pelajaran: p.id, karangan: teks })); }
    catch (x) { setRalat(mesejRalat(x)); } finally { setSibuk(false); }
  }
  return (
    <form onSubmit={hantar}>
      <h2 className="soalan" id="arahan">{p.karangan}</h2>
      <textarea aria-labelledby="arahan" rows={8} maxLength={2000} value={teks} placeholder="Tulis di sini"
        onChange={(e) => { setTeks(e.target.value); localStorage.setItem(simpanan, e.target.value); }} />
      <div role="status">{ulasan && <p className="maklum"><strong>{ulasan.sumber === 'ai' ? 'Ulasan tutor AI.' : 'Semakan asas.'}</strong> {ulasan.teks}</p>}</div>
      {ralat && <p className="ralat" role="alert">{ralat}</p>}
      <div className="tindakan"><button className="utama-btn" disabled={!teks.trim() || sibuk}>{sibuk ? 'Membaca…' : 'Minta ulasan'}</button></div>
    </form>
  );
}

function Tutor({ p, soalan }: { p: Pelajaran; soalan?: Soalan }) {
  const [mesej, setMesej] = useState<Mesej[]>([]);
  const [teks, setTeks] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState('');
  const hujung = useRef<HTMLDivElement>(null);
  useEffect(() => { if (hujung.current) hujung.current.scrollTop = hujung.current.scrollHeight; }, [mesej, sibuk]);
  async function tanya(soal: string) {
    if (!soal.trim() || sibuk) return;
    setSibuk(true); setRalat('');
    try {
      const r = await api<Balasan>('tutor', {
        pelajaran: p.id, soalan: soalan?.id, mesej: soal, sejarah: mesej.slice(-8).map(({ dari, teks }) => ({ dari, teks })),
      });
      setMesej((m) => [...m, { dari: 'murid', teks: soal }, { dari: 'tutor', ...r }]);
      setTeks('');
    } catch (x) { setRalat(mesejRalat(x)); } finally { setSibuk(false); }
  }
  return (
    <aside className="tutor" aria-label="Tutor">
      <h2>Tanya tutor</h2>
      <div className="bual" ref={hujung} role="log">
        {mesej.length === 0 && <p className="kosong">Tersekat? Tutor akan beri petunjuk, bukan jawapan terus.</p>}
        {mesej.map((m, i) => (
          <div key={i} className={`gelembung dari-${m.dari}`}>
            {m.sumber && <small>{m.sumber === 'ai' ? 'Tutor AI' : 'Tutor contoh'}</small>}
            {m.teks}
          </div>
        ))}
        {sibuk && <p className="kosong">Tutor sedang berfikir…</p>}
      </div>
      {ralat && <p className="ralat" role="alert">{ralat}</p>}
      <button type="button" className="pantas" disabled={sibuk} onClick={() => tanya(soalan ? 'Boleh beri petunjuk untuk soalan ini?' : 'Boleh terangkan nota ini dengan cara lain?')}>
        {soalan ? 'Beri petunjuk' : 'Terangkan dengan cara lain'}
      </button>
      <form onSubmit={(e) => { e.preventDefault(); void tanya(teks); }}>
        <input aria-label="Soalan kepada tutor" value={teks} maxLength={500} placeholder="Tulis soalan kamu" onChange={(e) => setTeks(e.target.value)} />
        <button disabled={!teks.trim() || sibuk}>Hantar</button>
      </form>
      <small>Jangan tulis nama penuh, alamat atau nama sekolah.</small>
    </aside>
  );
}

export function Kelas({ p, kemas }: { p: Pelajaran; kemas: (id: string, k: Kemajuan) => void }) {
  const [bahagian, setBahagian] = useState<Bahagian>('nota');
  const [soalanKe, setSoalanKe] = useState(() => Math.max(0, p.soalan.findIndex((s) => !selesai(p.kemajuan.soalan[s.id]))));
  return (
    <main className="kelas">
      <div className="buku">
        <a href="#/" className="balik">Semua pelajaran</a>
        <h1>{p.tajuk}</h1>
        <nav className="tab" aria-label="Bahagian pelajaran">
          {(['nota', 'latihan', 'karangan'] as const).map((b) => (
            <button key={b} type="button" aria-current={b === bahagian ? 'page' : undefined} onClick={() => setBahagian(b)}>{b[0].toUpperCase() + b.slice(1)}</button>
          ))}
        </nav>
        {bahagian === 'nota' && (
          <section className="nota">
            {p.nota.map((n) => (
              <article key={n.tajuk}>
                <h2>{n.tajuk}</h2>
                <p>{n.isi}</p>
                {n.contoh.length > 0 && <ul>{n.contoh.map((c) => <li key={c}>{c}</li>)}</ul>}
              </article>
            ))}
            <button type="button" className="utama-btn" onClick={() => setBahagian('latihan')}>Mula latihan</button>
          </section>
        )}
        {bahagian === 'latihan' && <Latihan p={p} kemas={kemas} soalanKe={soalanKe} setSoalanKe={setSoalanKe} />}
        {bahagian === 'karangan' && <Karangan p={p} />}
      </div>
      <Tutor p={p} soalan={bahagian === 'latihan' ? p.soalan[soalanKe] : undefined} />
    </main>
  );
}

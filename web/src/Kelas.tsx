import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, mesejRalat, type Balasan, type Kemajuan, type Masa, type Pelajaran, type Profil, type RekodSoalan, type Soalan } from './api.ts';
import { Bintang, Wau } from './Wau.tsx';

type Bahagian = 'nota' | 'latihan' | 'karangan';
type Mesej = { dari: 'murid' | 'tutor'; teks: string; sumber?: 'ai' | 'contoh' };
/** Dibundarkan ke bawah supaya "cukup" tidak dipaparkan sebelum server mengesahkannya. */
export const teksMasa = (m: Masa) => {
  const minit = Math.floor(m.saat / 60);
  if (!m.sasaran) return `Belajar hari ini: ${minit} minit. Tiada minit wajib.`;
  return m.cukup ? `Masa belajar hari ini cukup: ${minit} minit.` : `Belajar hari ini: ${minit} daripada ${m.sasaran} minit.`;
};
const selesai = (r?: RekodSoalan) => !!r?.betul;

function Latihan({ profil, p, kemas, kemasMasa, ganti, soalanKe, setSoalanKe }: {
  profil: Profil; p: Pelajaran; kemas: (id: string, k: Kemajuan) => void; kemasMasa: (m: Masa) => void; ganti: (p: Pelajaran) => void; soalanKe: number; setSoalanKe: (n: number) => void;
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
  const semuaSiap = p.kemajuan.betul === p.kemajuan.jumlah;
  const lain = p.soalan.findIndex((x, i) => i !== soalanKe && !selesai(p.kemajuan.soalan[x.id]) && !((p.kemajuan.soalan[x.id]?.rehatHingga ?? 0) > Date.now()));

  const pergi = (n: number) => { setSoalanKe(n); setJawapan(''); setMaklum(null); setRalat(''); };
  async function hantar(e: FormEvent) {
    e.preventDefault();
    if (!jawapan.trim() || sibuk || tutup) return;
    setSibuk(true); setRalat('');
    try {
      const r = await api<{ betul: boolean; mesej: string; kemajuan: Kemajuan; masa: Masa }>('jawab', { profil: profil.id, pelajaran: p.id, soalan: s.id, jawapan });
      setMaklum(r);
      kemas(p.id, r.kemajuan);
      kemasMasa(r.masa);
    } catch (x) { setRalat(mesejRalat(x)); } finally { setSibuk(false); }
  }
  async function ulang() {
    setRalat('');
    try { ganti(await api<Pelajaran>('ulang', { profil: profil.id, pelajaran: p.id })); pergi(0); } catch (x) { setRalat(mesejRalat(x)); }
  }

  if (semuaSiap && !maklum) {
    return (
      <section className="tamat">
        <Wau jenis={profil.wau} />
        <h2>Wau kamu naik lagi!</h2>
        <Bintang n={p.kemajuan.bintang} />
        <p>{p.kemajuan.bintang === 3 ? 'Hampir semua betul pada cubaan pertama. Hebat.' : 'Jawab lebih banyak soalan dengan betul pada cubaan pertama untuk tambah bintang.'}</p>
        {ralat && <p className="ralat" role="alert">{ralat}</p>}
        <div className="tindakan"><a className="btn utama-btn" href="#/">Kembali ke laluan</a><button className="btn" type="button" onClick={ulang}>Cuba set baharu</button></div>
      </section>
    );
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
        {s.petikan && p.petikan && <article className="petikan"><h3>{p.petikan.tajuk}</h3><p>{p.petikan.isi}</p></article>}
        <h2 className="soalan" id="teks-soalan">{s.teks}</h2>
        {s.jenis === 'pilih' ? (
          <div className={`pilihan ${s.pilihan!.every((x) => x.length < 24) ? 'dua' : ''}`} role="radiogroup" aria-labelledby="teks-soalan">
            {s.pilihan!.map((x, i) => (
              <label key={x} className={maklum && jawapan === x ? (maklum.betul ? 'betul' : 'belum') : ''}>
                <input type="radio" name={s.id} value={x} checked={jawapan === x} disabled={tutup} onChange={() => { setJawapan(x); setMaklum(null); }} />
                <b aria-hidden="true">{'ABCD'[i]}</b><span>{x}</span>
              </label>
            ))}
          </div>
        ) : (
          <input className="jawapan" aria-labelledby="teks-soalan" value={jawapan} maxLength={300} autoComplete="off" spellCheck={false}
            placeholder="Tulis jawapan" disabled={tutup} onChange={(e) => { setJawapan(e.target.value); setMaklum(null); }} />
        )}
        <div role="status">
          {maklum && <p className={`maklum ${maklum.betul ? 'betul' : 'belum'}`}><strong>{maklum.betul ? 'Betul!' : 'Belum tepat.'}</strong> {maklum.mesej}</p>}
          {!maklum && selesai(rekod) && <p className="maklum">Soalan ini sudah dijawab dengan betul.</p>}
          {rehat && (
            <p className="maklum">
              Soalan ini dibuka semula pada pukul {new Date(rehatHingga).toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit' })}. Baca semula nota atau buat soalan lain dahulu.
            </p>
          )}
        </div>
        {ralat && <p className="ralat" role="alert">{ralat}</p>}
        <div className="tindakan">
          {!tutup && <button className="btn utama-btn" disabled={!jawapan.trim() || sibuk}>{sibuk ? 'Menyemak…' : 'Semak jawapan'}</button>}
          {tutup && !semuaSiap && lain >= 0 && <button type="button" className="btn utama-btn" onClick={() => pergi(lain)}>Soalan seterusnya</button>}
          {tutup && semuaSiap && <button type="button" className="btn utama-btn" onClick={() => setMaklum(null)}>Lihat bintang</button>}
        </div>
      </form>
    </section>
  );
}

function Karangan({ profil, p }: { profil: Profil; p: Pelajaran }) {
  const simpanan = `karangan:${profil.id}:${p.id}`;
  const [teks, setTeks] = useState(() => localStorage.getItem(simpanan) ?? '');
  const [ulasan, setUlasan] = useState<Balasan | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState('');
  async function hantar(e: FormEvent) {
    e.preventDefault();
    if (!teks.trim() || sibuk) return;
    setSibuk(true); setRalat('');
    try { setUlasan(await api<Balasan>('karangan', { profil: profil.id, pelajaran: p.id, karangan: teks })); }
    catch (x) { setRalat(mesejRalat(x)); } finally { setSibuk(false); }
  }
  return (
    <form onSubmit={hantar}>
      <h2 className="soalan" id="arahan">{p.karangan}</h2>
      <textarea aria-labelledby="arahan" rows={7} maxLength={2000} value={teks} placeholder="Tulis di sini"
        onChange={(e) => { setTeks(e.target.value); localStorage.setItem(simpanan, e.target.value); }} />
      <div role="status">{ulasan && <p className="maklum"><strong>{ulasan.sumber === 'ai' ? 'Ulasan tutor AI.' : 'Semakan asas.'}</strong> {ulasan.teks}</p>}</div>
      {ralat && <p className="ralat" role="alert">{ralat}</p>}
      <div className="tindakan"><button className="btn utama-btn" disabled={!teks.trim() || sibuk}>{sibuk ? 'Membaca…' : 'Minta ulasan'}</button></div>
    </form>
  );
}

function Tutor({ profil, p, soalan }: { profil: Profil; p: Pelajaran; soalan?: Soalan }) {
  const [buka, setBuka] = useState(false);
  const [mesej, setMesej] = useState<Mesej[]>([]);
  const [teks, setTeks] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState('');
  const hujung = useRef<HTMLDivElement>(null);
  const pembuka = useRef<HTMLButtonElement>(null);
  const kotak = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (hujung.current) hujung.current.scrollTop = hujung.current.scrollHeight; }, [mesej, sibuk]);
  useEffect(() => { if (buka) kotak.current?.focus(); }, [buka]);
  // Kotak membesar mengikut teks; had tinggi ditetapkan dalam CSS.
  useEffect(() => {
    const k = kotak.current;
    if (!k) return;
    k.style.height = 'auto';
    k.style.height = `${k.scrollHeight + k.offsetHeight - k.clientHeight}px`;
  }, [teks, buka]);
  const tutup = () => { setBuka(false); setTimeout(() => pembuka.current?.focus()); };
  async function tanya(soal: string) {
    if (!soal.trim() || sibuk) return;
    setSibuk(true); setRalat('');
    try {
      const r = await api<Balasan>('tutor', {
        profil: profil.id, pelajaran: p.id, soalan: soalan?.id, mesej: soal, sejarah: mesej.slice(-8).map(({ dari, teks }) => ({ dari, teks })),
      });
      setMesej((m) => [...m, { dari: 'murid', teks: soal }, { dari: 'tutor', ...r }]);
      setTeks('');
    } catch (x) { setRalat(mesejRalat(x)); } finally { setSibuk(false); }
  }
  if (!buka) return <button ref={pembuka} type="button" className="btn buka-tutor" onClick={() => setBuka(true)}>Tanya tutor</button>;
  return (
    <aside className="tutor" aria-label="Tutor" onKeyDown={(e) => { if (e.key === 'Escape') tutup(); }}>
      <div className="kepala"><h2>Tutor</h2><button type="button" className="btn kecil" onClick={tutup}>Tutup</button></div>
      <div className="bual" ref={hujung} role="log">
        {mesej.length === 0 && <p>Tersekat? Tutor akan beri petunjuk, bukan jawapan terus.</p>}
        {mesej.map((m, i) => (
          <div key={i} className={`gelembung dari-${m.dari}`}>{m.sumber && <small>{m.sumber === 'ai' ? 'Tutor AI' : 'Tutor contoh'}</small>}{m.teks}</div>
        ))}
        {sibuk && <p>Tutor sedang berfikir…</p>}
      </div>
      {ralat && <p className="ralat" role="alert">{ralat}</p>}
      <form onSubmit={(e) => { e.preventDefault(); void tanya(teks); }}>
        <textarea ref={kotak} aria-label="Soalan kepada tutor" rows={2} value={teks} maxLength={500} placeholder="Tulis soalan kamu" onChange={(e) => setTeks(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void tanya(teks); } }} />
        <button type="button" className="btn" disabled={sibuk} onClick={() => tanya(soalan ? 'Boleh beri petunjuk untuk soalan ini?' : 'Boleh terangkan nota ini dengan cara lain?')}>
          {soalan ? 'Beri petunjuk' : 'Terangkan lagi'}
        </button>
        <button className="btn utama-btn" disabled={!teks.trim() || sibuk}>Hantar</button>
      </form>
      <small>Jangan tulis nama penuh, alamat atau nama sekolah.</small>
    </aside>
  );
}

export function Kelas({ profil, p, kemas, kemasMasa, ganti }: { profil: Profil; p: Pelajaran; kemas: (id: string, k: Kemajuan) => void; kemasMasa: (m: Masa) => void; ganti: (p: Pelajaran) => void }) {
  const k = p.kemajuan;
  const [bahagian, setBahagian] = useState<Bahagian>(Object.keys(k.soalan).length ? 'latihan' : 'nota');
  const [soalanKe, setSoalanKe] = useState(() => Math.max(0, p.soalan.findIndex((s) => !selesai(k.soalan[s.id]))));
  return (
    <main className="kelas">
      <header>
        <a className="btn kecil" href="#/">Laluan</a>
        <div><h1>{p.tajuk}</h1><p className="sub">Unit {p.unit}, {p.tema}</p><p className="sub">{teksMasa(profil.masa)}</p></div>
        <div className="tali-maju" role="progressbar" aria-label="Soalan betul" aria-valuemin={0} aria-valuemax={k.jumlah} aria-valuenow={k.betul}>
          <div><i style={{ width: `${(k.betul / k.jumlah) * 100}%` }} /><span style={{ left: `${(k.betul / k.jumlah) * 100}%` }}><Wau jenis={profil.wau} /></span></div>
          <b>{k.betul}/{k.jumlah}</b>
        </div>
      </header>
      <nav className="tab" aria-label="Bahagian pelajaran">
        {(['nota', 'latihan', 'karangan'] as const).map((b) => (
          <button key={b} type="button" aria-current={b === bahagian ? 'page' : undefined} onClick={() => setBahagian(b)}>{b[0].toUpperCase() + b.slice(1)}</button>
        ))}
      </nav>
      <div className="kertas">
        {bahagian === 'nota' && (
          <section className="nota">
            {p.nota.map((n) => (
              <article key={n.tajuk}>
                <h2>{n.tajuk}</h2>
                <p>{n.isi}</p>
                {n.contoh.length > 0 && <ul>{n.contoh.map((c) => <li key={c}>{c}</li>)}</ul>}
              </article>
            ))}
            <div className="tindakan"><button type="button" className="btn utama-btn" onClick={() => setBahagian('latihan')}>Saya faham, mula latihan</button></div>
            <p className="sub rujukan">{p.rujukan}</p>
          </section>
        )}
        {bahagian === 'latihan' && <Latihan profil={profil} p={p} kemas={kemas} kemasMasa={kemasMasa} ganti={ganti} soalanKe={soalanKe} setSoalanKe={setSoalanKe} />}
        {bahagian === 'karangan' && <Karangan profil={profil} p={p} />}
      </div>
      <Tutor profil={profil} p={p} soalan={bahagian === 'latihan' ? p.soalan[soalanKe] : undefined} />
    </main>
  );
}

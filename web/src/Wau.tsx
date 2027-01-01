const WARNA = [
  ['#d9264f', '#ffc53d'], ['#2b4bc4', '#7fe0e6'], ['#f07b16', '#5b1f6e'],
  ['#0f8a5f', '#ffe27a'], ['#7a35b8', '#ff9ec4'], ['#1c2452', '#ff6b4a'],
] as const;
export const NAMA_WAU = ['Merah', 'Biru', 'Jingga', 'Hijau', 'Ungu', 'Malam'];

/** Logo: wau yang sayapnya buku terbuka. Bentuk asal ada dalam web/public/logo.svg. */
export function Logo() {
  return (
    <a className="logo" href="#/">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <g transform="rotate(12 32 34)">
          <path fill="#d9264f" d="M30.6 15.5C24.5 9 13 7 3 12.5 4 23 8 31.5 14.5 37 19.5 33.4 25.5 34 30.6 38.5ZM33.4 15.5C39.5 9 51 7 61 12.5 60 23 56 31.5 49.5 37 44.5 33.4 38.5 34 33.4 38.5Z" />
          <path fill="#1c2452" d="M13.5 41.5C17.5 48.3 24 51 32 51S46.5 48.3 50.5 41.5C51.5 52.5 43.5 61 32 61S12.5 52.5 13.5 41.5ZM30.6 42.4L32 41 33.4 42.4V52H30.6Z" />
        </g>
      </svg>
      Belajar Dulu
    </a>
  );
}

/** Wau bulan: sayap di atas, ekor bulan sabit di bawah. */
export function Wau({ jenis, className }: { jenis: number; className?: string }) {
  const [a, b] = WARNA[jenis] ?? WARNA[0];
  return (
    <svg className={className} viewBox="0 0 160 180" aria-hidden="true">
      <path d="M80 8V172" stroke="#6b4423" strokeWidth="4" strokeLinecap="round" />
      <path d="M80 164C48 162 20 138 15 100 36 121 58 128 80 128s44-7 65-28C140 138 112 162 80 164Z" fill={a} />
      <path d="M80 154C60 152 42 141 32 124 48 133 64 137 80 137s32-4 48-13C118 141 100 152 80 154Z" fill={b} />
      <path d="M80 18C40 16 8 38 3 72 26 62 54 70 80 92 106 70 134 62 157 72 152 38 120 16 80 18Z" fill={a} />
      <path d="M80 28C50 27 27 39 17 57 40 52 60 60 80 76 100 60 120 52 143 57 133 39 110 27 80 28Z" fill={b} />
      <path d="M80 34C60 34 44 40 35 49 52 49 66 55 80 66 94 55 108 49 125 49 116 40 100 34 80 34Z" fill={a} />
      <g fill="#fff">
        {[0, 72, 144, 216, 288].map((d) => <ellipse key={d} cx="80" cy="42" rx="3.6" ry="6" transform={`rotate(${d} 80 49)`} />)}
      </g>
      <circle cx="80" cy="49" r="3.4" fill={b} />
      <path d="M3 72c-2 8 2 12-1 20M157 72c2 8-2 12 1 20" stroke={b} strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Bintang({ n }: { n: number }) {
  return (
    <span className="bintang" role="img" aria-label={`${n} daripada 3 bintang`}>
      {[1, 2, 3].map((i) => (
        <svg key={i} viewBox="0 0 24 24" className={i <= n ? 'ada' : ''} aria-hidden="true"><path d="m12 2 3 6.6 7.2.8-5.4 4.8 1.5 7.1L12 17.7l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6Z" /></svg>
      ))}
    </span>
  );
}

/** Bukit dan pokok kelapa di kaki langit. */
export function Bukit() {
  const kelapa = (x: number, y: number, s: number) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0C4-26 2-52 10-78" stroke="#4b6b3a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M10-78C-8-96-26-90-34-76-20-82-6-82 10-78ZM10-78C2-102-16-108-28-102-14-98-2-92 10-78ZM10-78C14-102 34-108 46-100 32-96 20-90 10-78ZM10-78C28-94 46-88 52-72 38-80 24-82 10-78Z" fill="#1f7a4d" />
    </g>
  );
  return (
    <svg className="bukit" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M0 220V120C120 50 230 60 340 112 460 40 600 30 740 104 860 50 1010 44 1200 118V220Z" fill="#8fd0b4" />
      <path d="M0 220V168C160 118 320 128 470 166 640 120 830 126 980 164 1070 146 1140 148 1200 158V220Z" fill="#4fb07c" />
      {kelapa(112, 196, 1)}{kelapa(168, 204, .76)}{kelapa(1058, 196, .95)}
      <path d="M0 220V194C260 176 520 204 760 190 930 180 1080 186 1200 196V220Z" fill="#2f9a5f" />
    </svg>
  );
}

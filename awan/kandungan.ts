import t1 from '../content/bm-4-tema-1.json' with { type: 'json' };
import t2 from '../content/bm-4-tema-2.json' with { type: 'json' };
import t3 from '../content/bm-4-tema-3.json' with { type: 'json' };
import t4 from '../content/bm-4-tema-4.json' with { type: 'json' };
import t5 from '../content/bm-4-tema-5.json' with { type: 'json' };
import t6 from '../content/bm-4-tema-6.json' with { type: 'json' };
import t7 from '../content/bm-4-tema-7.json' with { type: 'json' };
import t8 from '../content/bm-4-tema-8.json' with { type: 'json' };
import t9 from '../content/bm-4-tema-9.json' with { type: 'json' };
import { kumpul, type Pelajaran } from '../server/kandungan.ts';

// Worker tiada sistem fail, jadi setiap fail content/ diimport di sini. Ujian gagal jika ada yang tertinggal.
const semua: unknown[] = [t1, t2, t3, t4, t5, t6, t7, t8, t9];
export const pelajaran = kumpul(semua.map((isi, i) => ({ nama: `bm-4-tema-${i + 1}.json`, isi: isi as Pelajaran[] })));

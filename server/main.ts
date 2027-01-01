import { join } from 'node:path';
import { buatApp } from './app.ts';

const akar = join(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 8787);
buatApp({ data: process.env.DATA_DIR ?? join(akar, 'data'), kandungan: join(akar, 'content'), web: join(akar, 'web', 'dist') })
  .listen(port, '127.0.0.1', () => console.log(`Belajar Dulu: http://localhost:${port}`));

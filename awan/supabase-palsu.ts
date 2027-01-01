import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const MIGRASI = join(import.meta.dirname, '..', 'supabase', 'migrations');

/** Untuk ujian sahaja: Postgres sebenar dengan migrasi projek, dan login Google palsu. Kod login ialah email itu sendiri. */
export async function supabasePalsu() {
  const db = new PGlite({ extensions: { pgcrypto } });
  // Tiru keadaan projek Supabase baharu, termasuk kebenaran lalai yang terlalu luas.
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    create schema extensions; grant usage on schema extensions to service_role;`);
  for (const n of readdirSync(MIGRASI).sort()) await db.exec(readFileSync(join(MIGRASI, n), 'utf8'));

  const fetchPalsu = async (alamat: string, o: any = {}): Promise<Response> => {
    const url = new URL(alamat);
    const b = o.body ? JSON.parse(o.body) : {};
    if (o.headers?.apikey !== 'kunci-ujian') return new Response('{}', { status: 401 });
    if (url.pathname === '/auth/v1/token') {
      const email = String(b.auth_code);
      if (!email.includes('@')) return new Response('{}', { status: 400 });
      const sah = !email.startsWith('palsu');
      return Response.json({ user: { email, identities: [{ provider: 'google', identity_data: { email, email_verified: sah } }] } });
    }
    const nama = /^\/rest\/v1\/rpc\/(bd_[a-z_]+)$/.exec(url.pathname)?.[1];
    if (!nama) return new Response('{}', { status: 404 });
    const kunci = Object.keys(b);
    const hasil = await db.transaction(async (tx) => {
      await tx.exec('set local role service_role');
      return tx.query<{ v: unknown }>(`select public.${nama}(${kunci.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as v`, Object.values(b));
    });
    const v = hasil.rows[0].v;
    return v === '' || v === undefined ? new Response(null, { status: 204 }) : Response.json(v);
  };
  /** Cipta keluarga dan pulangkan idnya. */
  const keluarga = async (...email: string[]) => {
    const { rows } = await db.query<{ id: string }>('insert into public.keluarga default values returning id');
    for (const e of email) await db.query('insert into public.ahli values ($1, $2)', [e, rows[0].id]);
    return rows[0].id;
  };
  return { db, fetch: fetchPalsu as unknown as typeof fetch, keluarga };
}

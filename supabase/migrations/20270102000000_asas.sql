-- Hanya Worker (kunci rahsia, role service_role) boleh membaca atau menulis.
-- RLS dihidupkan tanpa polisi: anon dan authenticated tidak dapat apa-apa.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table public.keluarga (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null default '{}',
  versi bigint not null default 0,
  kata text, -- hash bcrypt kata laluan ruang ibu bapa
  dicipta timestamptz not null default now()
);
-- Email yang dibenarkan masuk. Diisi sendiri dalam dashboard, bukan dalam git.
create table public.ahli (
  email text primary key check (email = lower(trim(email))),
  keluarga_id uuid not null references public.keluarga on delete cascade
);
create table public.kemajuan (
  keluarga_id uuid not null references public.keluarga on delete cascade,
  profil_id text not null,
  data jsonb not null,
  dikemas_kini timestamptz not null default now(),
  primary key (keluarga_id, profil_id)
);
create table public.peranti (
  token_hash text primary key,
  email text not null references public.ahli on update cascade on delete cascade,
  keluarga_id uuid not null references public.keluarga on delete cascade,
  dicipta timestamptz not null default now(),
  luput timestamptz not null,
  ibubapa_hingga timestamptz
);
create index on public.ahli (keluarga_id);
create index on public.peranti (keluarga_id);
create index on public.peranti (email);

alter table public.keluarga enable row level security;
alter table public.ahli enable row level security;
alter table public.kemajuan enable row level security;
alter table public.peranti enable row level security;
revoke all on public.keluarga, public.ahli, public.kemajuan, public.peranti from public, anon, authenticated;
grant select, insert, update, delete on public.keluarga, public.ahli, public.kemajuan, public.peranti to service_role;

-- Daftar peranti selepas login Google. Palsu jika email tiada dalam senarai.
create function public.bd_masuk(p_email text, p_hash text, p_hari int) returns boolean
language plpgsql set search_path = '' as $$
begin
  delete from public.peranti where luput <= now();
  insert into public.peranti (token_hash, email, keluarga_id, luput)
    select p_hash, a.email, a.keluarga_id, now() + make_interval(days => p_hari)
    from public.ahli a where a.email = lower(trim(p_email));
  return found;
end $$;

-- p_profil null bermaksud semua profil.
create function public.bd_muat(p_hash text, p_profil text[]) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'keluarga', k.id, 'versi', k.versi, 'data', k.data, 'adaKata', k.kata is not null,
    'ibuBapa', coalesce(p.ibubapa_hingga > now(), false),
    'kemajuan', coalesce((select jsonb_object_agg(m.profil_id, m.data) from public.kemajuan m
      where m.keluarga_id = k.id and (p_profil is null or m.profil_id = any (p_profil))), '{}'))
  from public.peranti p join public.keluarga k on k.id = p.keluarga_id
  where p.token_hash = p_hash and p.luput > now()
$$;

-- Simpan hanya jika tiada sesiapa menyimpan sejak dibaca. Palsu bermaksud cuba semula.
create function public.bd_simpan(p_keluarga uuid, p_versi bigint, p_data jsonb, p_kemajuan jsonb, p_buang text[]) returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.keluarga set data = p_data, versi = versi + 1 where id = p_keluarga and versi = p_versi;
  if not found then return false; end if;
  insert into public.kemajuan (keluarga_id, profil_id, data)
    select p_keluarga, e.key, e.value from jsonb_each(p_kemajuan) e
    on conflict (keluarga_id, profil_id) do update set data = excluded.data, dikemas_kini = now();
  delete from public.kemajuan where keluarga_id = p_keluarga and profil_id = any (p_buang);
  return true;
end $$;

create function public.bd_kata_tetap(p_keluarga uuid, p_kata text) returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.keluarga set kata = extensions.crypt(p_kata, extensions.gen_salt('bf', 10)) where id = p_keluarga and kata is null;
  return found;
end $$;

create function public.bd_kata_semak(p_keluarga uuid, p_kata text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select kata = extensions.crypt(p_kata, kata) from public.keluarga where id = p_keluarga), false)
$$;

create function public.bd_ibubapa(p_hash text, p_minit int) returns void
language sql set search_path = '' as $$
  update public.peranti set ibubapa_hingga = now() + make_interval(mins => p_minit) where token_hash = p_hash
$$;

create function public.bd_keluar(p_hash text) returns void
language sql set search_path = '' as $$ delete from public.peranti where token_hash = p_hash $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname like 'bd\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

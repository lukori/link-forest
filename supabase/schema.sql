-- The forest: public read; writing only through checked functions; deleting only with the secret kept in the planter's browser.
create extension if not exists pgcrypto with schema extensions;

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  title text not null check (char_length(title) between 1 and 120),
  topic text not null default '' check (char_length(topic) <= 40),
  url text not null default '' check (url = '' or (url ~* '^https?://[^[:space:]/]+' and char_length(url) <= 2000)),
  file text not null default '' check (char_length(file) <= 300),
  img text not null default '' check (char_length(img) <= 1000),
  note text not null default '' check (char_length(note) <= 220),
  thoughts text not null default '' check (char_length(thoughts) <= 600),
  x real not null check (x between -150 and 150),
  z real not null check (z between -150 and 150),
  rot real not null default 0 check (rot between -10 and 10),
  date timestamptz not null default now(),
  check (url <> '' or file <> '')
);
alter table public.cards enable row level security;
create policy "everyone can read" on public.cards for select to anon, authenticated using (true);
revoke all on public.cards from anon, authenticated;
grant select on public.cards to anon, authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.card_keys (card uuid primary key references public.cards(id) on delete cascade, key_hash text not null);

create or replace function public.add_card(p jsonb, p_key text) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  if p_key is null or char_length(p_key) < 20 or char_length(p_key) > 100 then raise exception 'bad key'; end if;
  if (select count(*) from public.cards where date > now() - interval '10 minutes') >= 40 then raise exception 'too many cards right now'; end if;
  if coalesce(p->>'file','') <> '' and (p->>'file') !~ '^[a-z0-9-]+\.[a-z0-9]+$' then raise exception 'bad file'; end if;
  if coalesce(p->>'img','') <> '' and (p->>'img') !~* '^(https://|[a-z0-9-]+\.[a-z0-9]+$)' then raise exception 'bad image'; end if;
  insert into public.cards (name, title, topic, url, file, img, note, thoughts, x, z, rot)
  values (btrim(p->>'name'), btrim(p->>'title'), btrim(coalesce(p->>'topic','')), coalesce(p->>'url',''), coalesce(p->>'file',''), coalesce(p->>'img',''),
          btrim(coalesce(p->>'note','')), btrim(coalesce(p->>'thoughts','')), (p->>'x')::real, (p->>'z')::real, coalesce((p->>'rot')::real, 0))
  returning * into c;
  insert into private.card_keys values (c.id, encode(extensions.digest(p_key, 'sha256'), 'hex'));
  return c;
end $$;

-- A card may be changed with the secret of the browser that planted it, or with the owner's secret.
create table private.owner_keys (key_hash text primary key);
create or replace function private.may(p_id uuid, p_key text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.card_keys k where k.card = p_id and k.key_hash = encode(extensions.digest(coalesce(p_key,''), 'sha256'), 'hex'))
      or exists (select 1 from private.owner_keys o where o.key_hash = encode(extensions.digest(coalesce(p_key,''), 'sha256'), 'hex')) $$;
revoke all on function private.may(uuid, text) from public;

create or replace function public.remove_card(p_id uuid, p_key text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.may(p_id, p_key) then return false; end if;
  delete from public.cards where id = p_id; return found;
end $$;

create or replace function public.update_card(p_id uuid, p jsonb, p_key text) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  if not private.may(p_id, p_key) then raise exception 'not yours'; end if;
  if coalesce(p->>'file','') <> '' and (p->>'file') !~ '^[a-z0-9-]+\.[a-z0-9]+$' then raise exception 'bad file'; end if;
  if coalesce(p->>'img','') <> '' and (p->>'img') !~* '^(https://|[a-z0-9-]+\.[a-z0-9]+$)' then raise exception 'bad image'; end if;
  update public.cards set name = btrim(coalesce(p->>'name', name)), title = btrim(coalesce(p->>'title', title)), topic = btrim(coalesce(p->>'topic', topic)),
    url = coalesce(p->>'url', url), file = coalesce(p->>'file', file), img = coalesce(p->>'img', img), note = btrim(coalesce(p->>'note', note)), thoughts = btrim(coalesce(p->>'thoughts', thoughts))
  where id = p_id returning * into c;
  return c;
end $$;
revoke all on function public.add_card(jsonb, text), public.remove_card(uuid, text), public.update_card(uuid, jsonb, text) from public;
grant execute on function public.add_card(jsonb, text), public.remove_card(uuid, text), public.update_card(uuid, jsonb, text) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif','image/avif','application/pdf','audio/mpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Uploads stop before the free space (1 GB) runs out, and when too many arrive at once.
create or replace function public.room_left() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata->>'size')::bigint),0) < 850000000 and count(*) filter (where created_at > now() - interval '10 minutes') < 80
  from storage.objects where bucket_id = 'files' $$;
revoke all on function public.room_left() from public;
grant execute on function public.room_left() to anon, authenticated, service_role;
create policy "everyone can plant a file" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'files' and name ~ '^[a-z0-9-]{36}\.(jpg|png|webp|gif|avif|pdf|mp3)$' and public.room_left());

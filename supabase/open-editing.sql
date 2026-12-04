-- 2026-12-04: one shared set of cards for the forest and the sea.
-- Anyone with the link may add, edit and delete. Safety net: every deleted card goes to private.trash
-- and every edit keeps the old card in private.edits, so anything can be put back (only from the dashboard).
-- Mass deleting/editing is slowed down by limits per 10 minutes.

alter table public.cards add column if not exists sea_x real check (sea_x between -6000 and 6000);
alter table public.cards add column if not exists sea_y real check (sea_y between -6000 and 6000);

create table if not exists private.trash (card jsonb not null, at timestamptz not null default now());
create table if not exists private.edits (card jsonb not null, at timestamptz not null default now());

create or replace function public.add_card(p jsonb, p_key text) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  if p_key is null or char_length(p_key) < 20 or char_length(p_key) > 100 then raise exception 'bad key'; end if;
  if (select count(*) from public.cards where date > now() - interval '10 minutes') >= 40 then raise exception 'too many cards right now'; end if;
  if coalesce(p->>'file','') <> '' and (p->>'file') !~ '^[a-z0-9-]+\.[a-z0-9]+$' then raise exception 'bad file'; end if;
  if coalesce(p->>'img','') <> '' and (p->>'img') !~* '^(https://|[a-z0-9-]+\.[a-z0-9]+$)' then raise exception 'bad image'; end if;
  insert into public.cards (name, title, topic, url, file, img, note, thoughts, x, z, rot, sea_x, sea_y)
  values (btrim(p->>'name'), btrim(p->>'title'), btrim(coalesce(p->>'topic','')), coalesce(p->>'url',''), coalesce(p->>'file',''), coalesce(p->>'img',''),
          btrim(coalesce(p->>'note','')), btrim(coalesce(p->>'thoughts','')), (p->>'x')::real, (p->>'z')::real, coalesce((p->>'rot')::real, 0),
          (p->>'sea_x')::real, (p->>'sea_y')::real)
  returning * into c;
  insert into private.card_keys values (c.id, encode(extensions.digest(p_key, 'sha256'), 'hex'));
  return c;
end $$;

create or replace function public.update_card(p_id uuid, p jsonb, p_key text default '') returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  if (select count(*) from private.edits where at > now() - interval '10 minutes') >= 60 then raise exception 'too many edits right now'; end if;
  if coalesce(p->>'file','') <> '' and (p->>'file') !~ '^[a-z0-9-]+\.[a-z0-9]+$' then raise exception 'bad file'; end if;
  if coalesce(p->>'img','') <> '' and (p->>'img') !~* '^(https://|[a-z0-9-]+\.[a-z0-9]+$)' then raise exception 'bad image'; end if;
  insert into private.edits (card) select to_jsonb(cc) from public.cards cc where cc.id = p_id;
  update public.cards set name = btrim(coalesce(p->>'name', name)), title = btrim(coalesce(p->>'title', title)), topic = btrim(coalesce(p->>'topic', topic)),
    url = coalesce(p->>'url', url), file = coalesce(p->>'file', file), img = coalesce(p->>'img', img), note = btrim(coalesce(p->>'note', note)), thoughts = btrim(coalesce(p->>'thoughts', thoughts))
  where id = p_id returning * into c;
  return c;
end $$;

create or replace function public.remove_card(p_id uuid, p_key text default '') returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from private.trash where at > now() - interval '10 minutes') >= 15 then raise exception 'too many deletes right now'; end if;
  insert into private.trash (card) select to_jsonb(cc) from public.cards cc where cc.id = p_id;
  delete from public.cards where id = p_id; return found;
end $$;

-- Where a card lies on the sea (the forest keeps its own x/z).
create or replace function public.move_card_sea(p_id uuid, p_x real, p_y real) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.cards set sea_x = p_x, sea_y = p_y where id = p_id; return found;
end $$;

revoke all on function public.add_card(jsonb, text), public.remove_card(uuid, text), public.update_card(uuid, jsonb, text), public.move_card_sea(uuid, real, real) from public;
grant execute on function public.add_card(jsonb, text), public.remove_card(uuid, text), public.update_card(uuid, jsonb, text), public.move_card_sea(uuid, real, real) to anon, authenticated;

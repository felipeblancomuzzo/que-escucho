-- Qué escucho: etapa 3, discos completos (correr después de 0002_grants.sql)
--
-- Además de canciones, se puede recomendar un disco entero, con la nota y,
-- si querés, tu tema favorito. Los temas del disco no se guardan: la app los
-- pide a iTunes cuando abrís el disco (siempre están actualizados).
-- =====================================================================

-- ---------------------------------------------------------------------
-- DISCOS: uno por disco de iTunes, compartido entre recomendaciones
-- ---------------------------------------------------------------------
create table public.albums (
  collection_id text primary key,                       -- id del disco en iTunes
  title         text not null,
  artist        text not null,
  genre         text,
  year          text,
  art_url       text,
  track_count   integer,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- RECOMENDACIONES DE DISCOS: el disco + la nota + el tema favorito (opcional)
-- ---------------------------------------------------------------------
create table public.album_recommendations (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles (id) on delete cascade,
  collection_id        text not null references public.albums (collection_id),
  note                 text not null check (char_length(note) between 3 and 140),
  moment               text check (char_length(moment) <= 28),
  favorite_track_id    text,                            -- id del tema en iTunes
  favorite_track_title text check (char_length(favorite_track_title) <= 200),
  group_id             uuid references public.groups (id) on delete set null,
  created_at           timestamptz not null default now()
);

create index album_recs_created_at_idx on public.album_recommendations (created_at desc);
create index album_recs_user_idx       on public.album_recommendations (user_id);
create index album_recs_album_idx      on public.album_recommendations (collection_id);
create index album_recs_group_idx      on public.album_recommendations (group_id);

-- ---------------------------------------------------------------------
-- VISTA para la app: cada recomendación de disco con su disco, autor y grupo
-- ---------------------------------------------------------------------
create view public.album_cards
with (security_invoker = true)
as
select
  r.id,
  r.note,
  r.moment,
  r.created_at,
  r.favorite_track_id,
  r.favorite_track_title,
  r.group_id,
  g.slug  as group_slug,
  g.name  as group_name,
  a.collection_id,
  a.title,
  a.artist,
  a.genre,
  a.year,
  a.art_url,
  a.track_count,
  p.id           as user_id,
  p.username,
  p.display_name,
  p.avatar,
  (select count(*) from public.album_recommendations r2 where r2.collection_id = r.collection_id) as times_recommended
from public.album_recommendations r
join public.albums a   on a.collection_id = r.collection_id
join public.profiles p on p.id = r.user_id
left join public.groups g on g.id = r.group_id;

-- ---------------------------------------------------------------------
-- REGLAS DE SEGURIDAD (las mismas que para las canciones)
-- ---------------------------------------------------------------------
alter table public.albums                enable row level security;
alter table public.album_recommendations enable row level security;

create policy "discos visibles" on public.albums
  for select using (true);
create policy "sumar discos" on public.albums
  for insert to authenticated with check (true);

create policy "recomendaciones de discos visibles" on public.album_recommendations
  for select using (
    group_id is null or public.is_group_public(group_id) or public.is_group_member(group_id)
  );
create policy "publicar recomendación de disco" on public.album_recommendations
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (group_id is null or public.is_group_member(group_id))
  );
create policy "editar mi recomendación de disco" on public.album_recommendations
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "borrar mi recomendación de disco" on public.album_recommendations
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- PERMISOS (los proyectos nuevos de Supabase no los dan solos)
-- ---------------------------------------------------------------------
grant select on public.albums, public.album_recommendations, public.album_cards to anon, authenticated;
grant insert                 on public.albums                to authenticated;
grant insert, update, delete on public.album_recommendations to authenticated;

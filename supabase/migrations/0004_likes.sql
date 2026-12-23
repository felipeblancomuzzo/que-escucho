-- Qué escucho: etapa 4, likes (correr después de 0003_discos.sql)
--
-- Los likes de canciones ya existían desde 0001 (tabla likes).
-- Acá se suman los likes de discos y el conteo en la vista de discos.
-- =====================================================================

create table public.album_likes (
  user_id                 uuid not null references public.profiles (id) on delete cascade,
  album_recommendation_id uuid not null references public.album_recommendations (id) on delete cascade,
  created_at              timestamptz not null default now(),
  primary key (user_id, album_recommendation_id)
);
create index album_likes_rec_idx on public.album_likes (album_recommendation_id);
create index album_likes_user_idx on public.album_likes (user_id, created_at desc);
create index likes_user_idx on public.likes (user_id, created_at desc); -- para "me gustan" del perfil

alter table public.album_likes enable row level security;

-- todos los ven; cada uno da y saca los suyos
create policy "likes de discos visibles" on public.album_likes
  for select using (true);
create policy "dar like a un disco" on public.album_likes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "sacar like a un disco" on public.album_likes
  for delete to authenticated using (user_id = (select auth.uid()));

grant select on public.album_likes to anon, authenticated;
grant insert, delete on public.album_likes to authenticated;

-- la vista de discos suma cuántos likes tiene cada recomendación (columna nueva al final)
create or replace view public.album_cards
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
  (select count(*) from public.album_recommendations r2 where r2.collection_id = r.collection_id) as times_recommended,
  (select count(*) from public.album_likes l where l.album_recommendation_id = r.id) as like_count
from public.album_recommendations r
join public.albums a   on a.collection_id = r.collection_id
join public.profiles p on p.id = r.user_id
left join public.groups g on g.id = r.group_id;

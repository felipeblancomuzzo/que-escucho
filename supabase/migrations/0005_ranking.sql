-- Qué escucho: etapa 7, rankings (correr después de 0004_likes.sql)
--
-- Las canciones y discos más recomendados (por cuántas personas distintas),
-- desempatando por likes. Se puede pedir desde una fecha (esta semana, este mes) o de siempre.
-- security invoker: respeta las reglas de quien consulta (no cuenta lo de grupos privados ajenos).
-- =====================================================================

create function public.ranking_songs(since timestamptz default null, max_rows integer default 30)
returns table (
  track_id text, title text, artist text, album text, art_url text, preview_url text,
  recommenders bigint, likes bigint, latest_rec uuid, latest_note text, latest_user text
)
language sql stable
security invoker set search_path = ''
as $$
  select
    s.track_id, s.title, s.artist, s.album, s.art_url, s.preview_url,
    count(distinct r.user_id)                                  as recommenders,
    coalesce(sum(lc.n), 0)::bigint                             as likes,
    (array_agg(r.id order by r.created_at desc))[1]            as latest_rec,
    (array_agg(r.note order by r.created_at desc))[1]          as latest_note,
    (array_agg(p.username order by r.created_at desc))[1]      as latest_user
  from public.recommendations r
  join public.songs s    on s.track_id = r.track_id
  join public.profiles p on p.id = r.user_id
  left join lateral (select count(*) as n from public.likes l where l.recommendation_id = r.id) lc on true
  where since is null or r.created_at >= since
  group by s.track_id
  order by recommenders desc, likes desc, max(r.created_at) desc
  limit least(greatest(max_rows, 1), 100);
$$;

create function public.ranking_albums(since timestamptz default null, max_rows integer default 30)
returns table (
  collection_id text, title text, artist text, year text, art_url text,
  recommenders bigint, likes bigint, latest_rec uuid, latest_note text, latest_user text
)
language sql stable
security invoker set search_path = ''
as $$
  select
    a.collection_id, a.title, a.artist, a.year, a.art_url,
    count(distinct r.user_id)                                  as recommenders,
    coalesce(sum(lc.n), 0)::bigint                             as likes,
    (array_agg(r.id order by r.created_at desc))[1]            as latest_rec,
    (array_agg(r.note order by r.created_at desc))[1]          as latest_note,
    (array_agg(p.username order by r.created_at desc))[1]      as latest_user
  from public.album_recommendations r
  join public.albums a   on a.collection_id = r.collection_id
  join public.profiles p on p.id = r.user_id
  left join lateral (select count(*) as n from public.album_likes l where l.album_recommendation_id = r.id) lc on true
  where since is null or r.created_at >= since
  group by a.collection_id
  order by recommenders desc, likes desc, max(r.created_at) desc
  limit least(greatest(max_rows, 1), 100);
$$;

grant execute on function public.ranking_songs(timestamptz, integer)  to anon, authenticated;
grant execute on function public.ranking_albums(timestamptz, integer) to anon, authenticated;

-- =====================================================================
-- Qué escucho: permisos para la app (correr después de 0001_init.sql)
--
-- Desde mayo de 2026, en los proyectos nuevos de Supabase las tablas de
-- "public" ya no quedan accesibles desde la app automáticamente: hay que
-- dar permiso explícito a los roles anon (visitantes) y authenticated
-- (usuarios con sesión). Sin esto, la app recibe error 401.
--
-- Estos permisos solo habilitan el acceso; las reglas RLS de 0001 siguen
-- decidiendo qué fila puede ver o tocar cada uno.
-- =====================================================================

grant usage on schema public to anon, authenticated;

-- Lectura: todos (las reglas RLS filtran, por ejemplo, los grupos privados)
grant select on
  public.profiles,
  public.songs,
  public.groups,
  public.group_members,
  public.recommendations,
  public.likes,
  public.follows,
  public.recommendation_cards
to anon, authenticated;

-- Escritura: solo usuarios con sesión, y solo lo que la app necesita
grant update                 on public.profiles        to authenticated;
grant insert                 on public.songs           to authenticated;
grant insert, update, delete on public.groups          to authenticated;
grant insert, delete         on public.group_members   to authenticated;
grant insert, update, delete on public.recommendations to authenticated;
grant insert, delete         on public.likes           to authenticated;
grant insert, delete         on public.follows         to authenticated;
grant select, insert         on public.plays           to authenticated;

-- Las funciones que usan las reglas de los grupos
grant execute on function public.is_group_member(uuid) to anon, authenticated;
grant execute on function public.is_group_admin(uuid)  to anon, authenticated;
grant execute on function public.is_group_public(uuid) to anon, authenticated;

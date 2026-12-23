-- Qué escucho: editar recomendaciones (correr después de 0006_login_usuario.sql)
--
-- Al editar se puede cambiar el grupo. Igual que al publicar, solo se puede
-- pasar a un grupo del que seas miembro (la app te une sola al elegirlo).
-- =====================================================================

drop policy "editar mi recomendación" on public.recommendations;
create policy "editar mi recomendación" on public.recommendations
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (group_id is null or public.is_group_member(group_id)));

drop policy "editar mi recomendación de disco" on public.album_recommendations;
create policy "editar mi recomendación de disco" on public.album_recommendations
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (group_id is null or public.is_group_member(group_id)));

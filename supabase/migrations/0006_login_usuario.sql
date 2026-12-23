-- Qué escucho: entrar con usuario y contraseña (correr después de 0005_ranking.sql)
--
-- Supabase necesita un email por cuenta. Las cuentas nuevas usan uno "de mentira",
-- armado por la app (cuenta+qe-xxxx@...), que nadie ve y al que nunca se le manda nada
-- (en Supabase hay que apagar "Confirm email").
-- =====================================================================

-- 1) Al crear la cuenta, el @usuario elegido queda directamente (si es válido y está libre).
--    Si no, como antes: uno provisorio que se cambia después.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  wanted text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  attempt int := 0;
begin
  if wanted ~ '^[a-z0-9._]{3,20}$' then
    begin
      insert into public.profiles (id, username) values (new.id, wanted);
      return new;
    exception when unique_violation then
      null; -- justo lo tomó otra persona: seguimos con uno provisorio
    end;
  end if;
  loop
    begin
      insert into public.profiles (id, username)
      values (new.id, 'user' || substr(md5(new.id::text || attempt::text), 1, 12));
      return new;
    exception when unique_violation then
      attempt := attempt + 1;
      if attempt > 5 then raise; end if;
    end;
  end loop;
end;
$$;

-- 2) Para entrar: de un @usuario, el email interno de su cuenta.
--    Solo responde para cuentas creadas con usuario y contraseña (las que tienen "+qe-"):
--    nunca muestra el email real de las cuentas viejas, que entran con su email.
create function public.login_email(p_username text)
returns text
language sql stable
security definer set search_path = ''
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.username = lower(trim(p_username))
    and u.email like '%+qe-%@%'
  limit 1;
$$;

revoke all on function public.login_email(text) from public;
grant execute on function public.login_email(text) to anon, authenticated;

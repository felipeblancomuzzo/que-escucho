-- =====================================================================
-- Qué escucho: esquema inicial
-- Pegar entero en Supabase → SQL Editor → Run (una sola vez).
-- Incluye todas las tablas del plan (aunque algunas se usen en etapas
-- siguientes) y las reglas de seguridad por fila (RLS).
-- =====================================================================


-- ---------------------------------------------------------------------
-- PERFILES: uno por usuario, se crea solo al registrarse
-- ---------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text not null unique
               check (username ~ '^[a-z0-9._]{3,20}$'),          -- minúsculas, números, punto y guion bajo
  display_name text check (char_length(display_name) <= 40),
  avatar       text not null default 'disco-01',                -- uno de los avatares preseleccionados
  bio          text check (char_length(bio) <= 160),
  onboarded    boolean not null default false,                  -- false hasta que elige usuario y avatar
  created_at   timestamptz not null default now()
);

-- Al registrarse alguien, le creamos un perfil con un usuario provisorio
-- (después lo cambia al elegir su @usuario). Si por casualidad el provisorio
-- ya existe, prueba con otro.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  attempt int := 0;
begin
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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------
-- CANCIONES: copia chica de los datos de iTunes de cada tema recomendado
-- ---------------------------------------------------------------------
create table public.songs (
  track_id    text primary key,                                  -- el ID de iTunes
  title       text not null,
  artist      text not null,
  album       text,
  genre       text,
  year        text,
  art_url     text not null,
  preview_url text not null,
  duration_ms integer,
  created_at  timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- GRUPOS (las "comunidades") y sus miembros
-- ---------------------------------------------------------------------
create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name        text not null check (char_length(name) between 3 and 40),
  description text check (char_length(description) <= 200),
  is_public   boolean not null default true,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.group_members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- Funciones auxiliares para las reglas (security definer evita que las reglas
-- de group_members se consulten a sí mismas en bucle)
create function public.is_group_member(gid uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = (select auth.uid())
  );
$$;

create function public.is_group_admin(gid uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = (select auth.uid()) and role = 'admin'
  );
$$;

create function public.is_group_public(gid uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select coalesce((select is_public from public.groups where id = gid), false);
$$;

-- Quien crea un grupo queda como admin
create function public.handle_new_group()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.group_members (group_id, user_id, role)
    values (new.id, new.created_by, 'admin');
  end if;
  return new;
end;
$$;

create trigger on_group_created
  after insert on public.groups
  for each row execute function public.handle_new_group();


-- ---------------------------------------------------------------------
-- RECOMENDACIONES: la canción + la nota de una persona
-- ---------------------------------------------------------------------
create table public.recommendations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  track_id   text not null references public.songs (track_id),
  note       text not null check (char_length(note) between 3 and 140),
  moment     text check (char_length(moment) <= 28),
  group_id   uuid references public.groups (id) on delete set null,
  created_at timestamptz not null default now()
);

create index recommendations_created_at_idx on public.recommendations (created_at desc);
create index recommendations_user_idx       on public.recommendations (user_id);
create index recommendations_track_idx      on public.recommendations (track_id);
create index recommendations_group_idx      on public.recommendations (group_id);


-- ---------------------------------------------------------------------
-- LIKES (a la recomendación), SEGUIDORES y ESCUCHAS
-- ---------------------------------------------------------------------
create table public.likes (
  user_id           uuid not null references public.profiles (id) on delete cascade,
  recommendation_id uuid not null references public.recommendations (id) on delete cascade,
  created_at        timestamptz not null default now(),
  primary key (user_id, recommendation_id)
);
create index likes_recommendation_idx on public.likes (recommendation_id);

create table public.follows (
  follower_id  uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)                             -- nadie se sigue a sí mismo
);
create index follows_following_idx on public.follows (following_id);

-- Cada vez que alguien escucha una recomendación (para el feed que no repite)
create table public.plays (
  id                bigint generated always as identity primary key,
  user_id           uuid not null references public.profiles (id) on delete cascade,
  recommendation_id uuid not null references public.recommendations (id) on delete cascade,
  listened_ms       integer not null default 0 check (listened_ms >= 0),
  completed         boolean not null default false,                -- llegó al final de la preview
  created_at        timestamptz not null default now()
);
create index plays_user_idx on public.plays (user_id, created_at desc);


-- ---------------------------------------------------------------------
-- VISTA para la app: cada recomendación con su canción, autor, grupo y likes.
-- security_invoker: respeta las reglas de quien consulta (no las saltea).
-- ---------------------------------------------------------------------
create view public.recommendation_cards
with (security_invoker = true)
as
select
  r.id,
  r.note,
  r.moment,
  r.created_at,
  r.group_id,
  g.slug  as group_slug,
  g.name  as group_name,
  s.track_id,
  s.title,
  s.artist,
  s.album,
  s.genre,
  s.year,
  s.art_url,
  s.preview_url,
  s.duration_ms,
  p.id           as user_id,
  p.username,
  p.display_name,
  p.avatar,
  (select count(*) from public.likes l where l.recommendation_id = r.id)  as like_count,
  (select count(*) from public.recommendations r2 where r2.track_id = r.track_id) as times_recommended
from public.recommendations r
join public.songs s    on s.track_id = r.track_id
join public.profiles p on p.id = r.user_id
left join public.groups g on g.id = r.group_id;


-- =====================================================================
-- REGLAS DE SEGURIDAD (RLS)
-- La base misma impide leer o tocar lo que no corresponde,
-- aunque alguien modifique el código del navegador.
-- =====================================================================
alter table public.profiles        enable row level security;
alter table public.songs           enable row level security;
alter table public.groups          enable row level security;
alter table public.group_members   enable row level security;
alter table public.recommendations enable row level security;
alter table public.likes           enable row level security;
alter table public.follows         enable row level security;
alter table public.plays           enable row level security;

-- Perfiles: todos los ven; cada uno edita solo el suyo
create policy "perfiles visibles" on public.profiles
  for select using (true);
create policy "editar mi perfil" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Canciones: todos las ven; cualquier usuario registrado puede sumar una nueva
create policy "canciones visibles" on public.songs
  for select using (true);
create policy "sumar canciones" on public.songs
  for insert to authenticated with check (true);

-- Grupos: los públicos los ve todo el mundo; los privados, solo sus miembros
create policy "grupos visibles" on public.groups
  for select using (is_public or public.is_group_member(id));
create policy "crear grupos" on public.groups
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "admins editan su grupo" on public.groups
  for update to authenticated
  using (public.is_group_admin(id)) with check (public.is_group_admin(id));
create policy "admins borran su grupo" on public.groups
  for delete to authenticated using (public.is_group_admin(id));

-- Miembros: se ven si el grupo es público o si sos miembro;
-- te unís solo a grupos públicos; salís vos o te saca un admin
create policy "miembros visibles" on public.group_members
  for select using (public.is_group_public(group_id) or public.is_group_member(group_id));
create policy "unirme a un grupo público" on public.group_members
  for insert to authenticated
  with check (user_id = (select auth.uid()) and role = 'member' and public.is_group_public(group_id));
create policy "salir o sacar miembros" on public.group_members
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_group_admin(group_id));

-- Recomendaciones: visibles si no son de un grupo, o si el grupo es público, o si sos miembro;
-- publicás solo a tu nombre y solo en grupos donde estás; editás y borrás solo las tuyas
create policy "recomendaciones visibles" on public.recommendations
  for select using (
    group_id is null or public.is_group_public(group_id) or public.is_group_member(group_id)
  );
create policy "publicar recomendación" on public.recommendations
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (group_id is null or public.is_group_member(group_id))
  );
create policy "editar mi recomendación" on public.recommendations
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "borrar mi recomendación" on public.recommendations
  for delete to authenticated using (user_id = (select auth.uid()));

-- Likes: todos los ven; cada uno da y saca los suyos
create policy "likes visibles" on public.likes
  for select using (true);
create policy "dar like" on public.likes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "sacar like" on public.likes
  for delete to authenticated using (user_id = (select auth.uid()));

-- Seguidores: todos los ven; cada uno sigue y deja de seguir por sí mismo
create policy "seguidores visibles" on public.follows
  for select using (true);
create policy "seguir" on public.follows
  for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "dejar de seguir" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()));

-- Escuchas: privadas, cada uno ve y registra solo las suyas
create policy "mis escuchas" on public.plays
  for select to authenticated using (user_id = (select auth.uid()));
create policy "registrar escucha" on public.plays
  for insert to authenticated with check (user_id = (select auth.uid()));


-- =====================================================================
-- GRUPOS INICIALES (las comunidades que ya usa la app)
-- =====================================================================
insert into public.groups (slug, name, description) values
  ('rock-nacional',      'Rock nacional',       'Lo mejor del rock argentino, de ayer y de hoy.'),
  ('domingos-lentos',    'Domingos lentos',     'Para bajar un cambio.'),
  ('para-manejar',       'Para manejar',        'Ruta, ventanilla baja y volumen alto.'),
  ('indie-bedroom-pop',  'Indie & bedroom pop', 'Canciones grabadas en una pieza que suenan a todo.'),
  ('cocinar-con-amigos', 'Cocinar con amigos',  'Música para la cocina un viernes a la noche.');

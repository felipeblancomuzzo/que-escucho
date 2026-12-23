# Qué escucho

Sitio donde la gente recomienda canciones con una nota breve: por qué la recomienda o para qué momento es.
Las recomendaciones se ven como vinilos con la tapa del álbum, en un carrusel 3D, y de cada una suena una preview de ~30 segundos.

## Stack
- React + Vite
- iTunes Search API (gratis, sin clave) para buscar canciones, tapas y previews
- Vercel para publicar (se publica solo en cada push a `main`)

## Correrlo en tu compu
```bash
npm install
npm run dev
```
Abrí la URL que muestra la terminal (`http://localhost:5173/`).

## Publicarlo
El proyecto está conectado a **Vercel**: cada `git push` a `main` publica el sitio solo, y cada pull request tiene su propio link de vista previa.
`vercel.json` hace que todas las direcciones carguen la app (para las páginas como `/@usuario`).

## Base de datos (Supabase)

Sin configurar nada, la app funciona en **modo demo**: recomendaciones de ejemplo y lo que publiques queda en tu navegador.
Para activar usuarios, perfiles y recomendaciones compartidas:

1. Creá un proyecto en [supabase.com](https://supabase.com) (región sugerida: South America – São Paulo).
2. En **SQL Editor**, pegá y corré, en orden:
   - `supabase/migrations/0001_init.sql`: crea las tablas, las reglas de seguridad y los grupos iniciales.
   - `supabase/migrations/0002_grants.sql`: da los permisos para que la app pueda usar las tablas (los proyectos nuevos de Supabase ya no los dan solos).
   - `supabase/migrations/0003_discos.sql`: suma los discos (recomendaciones de discos enteros, con tema favorito).
   - `supabase/migrations/0004_likes.sql`: likes en los discos (los de canciones ya venían en la 0001).
   - `supabase/migrations/0005_ranking.sql`: las funciones del ranking (lo más recomendado por semana, mes o de siempre).
   - `supabase/migrations/0006_login_usuario.sql`: entrar con @usuario y contraseña.
   - `supabase/migrations/0007_editar.sql`: al editar una recomendación, solo se puede pasar a un grupo del que seas miembro.
3. En **Authentication → Sign In / Providers → Email**: dejá prendido *Email*, **apagá *Confirm email*** y, si aparece, apagá *Secure password change*.
   Las cuentas se crean con @usuario y contraseña; Supabase igual necesita un email por cuenta, así que la app arma uno interno
   (`tucuenta+qe-xxxx@gmail.com`) que nadie ve y al que nunca se le manda nada.
4. En **Authentication → URL Configuration**:
   - *Site URL*: la dirección de Vercel (por ejemplo `https://que-escucho.vercel.app`)
   - *Redirect URLs*: agregá también `http://localhost:5173/**` y `https://*.vercel.app/**` (para las vistas previas)
5. En **Project Settings → API** copiá la *Project URL* y la *anon public key*:
   - Para tu compu: copiá `.env.example` como `.env.local` y pegalas ahí. Reiniciá `npm run dev`.
   - Para Vercel: en el proyecto, **Settings → Environment Variables**, creá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` y volvé a publicar.
6. Creá también la variable `VITE_ACCOUNTS_EMAIL` (en `.env.local` y en Vercel) con un Gmail creado solo para esto,
   por ejemplo `queescucho.cuentas@gmail.com`. Es la base de los emails internos de las cuentas.

Si alguien se olvida la contraseña, no la puede recuperar sola (el email es interno). Se la podés cambiar vos en
**SQL Editor**, poniendo su @usuario y la contraseña nueva:

```sql
update auth.users set encrypted_password = extensions.crypt('contraseña-nueva', extensions.gen_salt('bf'))
where id = (select id from public.profiles where username = 'su.usuario');
```

Las dos claves son públicas: lo que protege los datos son las reglas RLS de la base.

### Tablas

| Tabla | Qué guarda |
|---|---|
| `profiles` | @usuario, nombre y avatar de cada persona (se crea sola al registrarse) |
| `songs` | datos de iTunes de cada tema recomendado |
| `recommendations` | canción + nota + momento + grupo de cada recomendación |
| `likes` | likes a recomendaciones |
| `follows` | quién sigue a quién |
| `groups`, `group_members` | grupos (comunidades) y sus miembros |
| `plays` | escuchas, para armar un feed que no repita |
| `recommendation_cards` (vista) | todo lo anterior junto, listo para mostrar |

## Estructura
```
src/
  main.jsx                     rutas: / (inicio) y /@usuario (perfil)
  App.jsx                      inicio: lista, canción actual, filtros, audio
  context/AccountContext.jsx   sesión, panel para entrar, panel de perfil y avisos (compartido)
  pages/ProfilePage.jsx        perfil: disco, números, seguir, recomendaciones, seguidores
  components/
    Header.jsx                 logo, filtros por comunidad, botón Recomendar
    VinylCarousel.jsx          carrusel 3D de vinilos (gira el del medio)
    Controls.jsx               contador, ← pausa →, momento
    SongTitle.jsx              título gigante con animación letra por letra
    RecommendationInfo.jsx     por qué la recomienda, comunidad, artista
    RecommendSheet.jsx         panel para recomendar una canción
    Toast.jsx                  avisos cortos
  hooks/
    usePreviewPlayer.js        audio de la preview con fundidos
    useAlbumColor.js           color de la tapa → color de la página
    useNavigationInput.js      teclado, ruedita/trackpad y swipe
    useDelayedSwap.js          transición de salida/entrada de textos
  services/itunes.js           búsqueda en iTunes
  services/db.js               lecturas y escrituras en Supabase
  lib/supabase.js              conexión con Supabase (o modo demo si no hay claves)
  data/seed.js                 comunidades y recomendaciones de ejemplo
  styles/global.css            estilos
```

## Controles
Flechas ← →, swipe, ruedita o trackpad para cambiar de canción. Espacio para pausar.

## Próximos pasos
- Backend (por ejemplo Supabase) para usuarios, comunidades y recomendaciones compartidas
- Las recomendaciones propias hoy se guardan solo en el navegador (localStorage)

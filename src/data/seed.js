// Comunidades y recomendaciones de ejemplo, hasta que haya backend
export const COMMUNITIES = [
  'Rock nacional',
  'Domingos lentos',
  'Para manejar',
  'Indie & bedroom pop',
  'Cocinar con amigos',
]

// "query" es lo que se busca en iTunes para traer tapa y preview
export const SEED = [
  { query: 'Soda Stereo En la ciudad de la furia', note: 'Domingo a la tarde, mate y lluvia contra la ventana.', moment: 'Domingo lluvioso', community: 'Rock nacional', user: '@juli.vinilos' },
  { query: 'Frank Ocean Pink + White', note: 'Para el primer día de calor del año, con todo abierto.', moment: 'Primavera', community: 'Domingos lentos', user: '@tomi' },
  { query: 'Gustavo Cerati Crimen', note: 'Cuando ya sabés que terminó, pero todavía no lo dijiste.', moment: 'Después de las 2 a.m.', community: 'Rock nacional', user: '@meli_b' },
  { query: 'Khruangbin Maria También', note: 'Picar cebolla con amigos un viernes y que nadie mire el celular.', moment: 'Viernes a la noche', community: 'Cocinar con amigos', user: '@fran.cocina' },
  { query: 'Mac DeMarco Chamber of Reflection', note: 'Cuando te quedás solo en casa y está bueno.', moment: 'Casa vacía', community: 'Indie & bedroom pop', user: '@lu' },
  { query: 'Charly Garcia Rezo por vos', note: 'Ruta 3 de noche, sin otro auto a la vista.', moment: 'Ruta de noche', community: 'Para manejar', user: '@nacho.km' },
  { query: 'Arctic Monkeys Do I Wanna Know', note: 'Para entrar a un bar como si fuera una película.', moment: 'Salida', community: 'Para manejar', user: '@caro' },
]

// Discos de ejemplo (etapa 3): "query" se busca en iTunes; "favorite" es el tema marcado
export const SEED_ALBUMS = [
  { query: 'Soda Stereo Canción Animal', favorite: 'Té para tres', note: 'Entero y de corrido, con auriculares y sin saltear nada.', moment: 'Ruta larga', community: 'Rock nacional', user: '@juli.vinilos', avatar: 'disco-02' },
  { query: 'Frank Ocean Blonde', favorite: 'Ivy', note: 'Para el verano que no querés que termine.', moment: 'Atardecer', community: 'Domingos lentos', user: '@tomi', avatar: 'disco-04' },
  { query: 'Charly García Clics Modernos', favorite: 'Nos siguen pegando abajo', note: 'Un disco que suena a ciudad de noche, todavía hoy.', moment: 'Noche', community: 'Rock nacional', user: '@meli_b', avatar: 'disco-07' },
  { query: 'Khruangbin Con Todo El Mundo', favorite: 'Maria También', note: 'El que va de fondo cuando cocinamos todos juntos.', moment: 'Cocinando', community: 'Cocinar con amigos', user: '@fran.cocina', avatar: 'disco-09' },
  { query: 'Mac DeMarco Salad Days', favorite: 'Let Her Go', note: 'Domingo, persianas a medio subir, nada que hacer.', moment: 'Domingo', community: 'Indie & bedroom pop', user: '@lu', avatar: 'disco-05' },
]

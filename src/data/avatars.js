// Avatares preseleccionados: discos con la etiqueta de un color y un dibujo.
// En la base solo se guarda el id (por ejemplo "disco-05").
// accent: versión del color que se lee bien sobre fondo claro (para la página de perfil).
export const AVATARS = [
  { id: 'disco-01', label: '#ff6b1a', ink: '#1a1208', symbol: 'wave', accent: '#e0550a' },
  { id: 'disco-02', label: '#e8c547', ink: '#1a1208', symbol: 'sun', accent: '#a8870f' },
  { id: 'disco-03', label: '#3d58a8', ink: '#f4f1ea', symbol: 'bolt', accent: '#3d58a8' },
  { id: 'disco-04', label: '#c33b4a', ink: '#f4f1ea', symbol: 'star', accent: '#c33b4a' },
  { id: 'disco-05', label: '#2f7d6d', ink: '#f4f1ea', symbol: 'moon', accent: '#2f7d6d' },
  { id: 'disco-06', label: '#e8a2b8', ink: '#1a1208', symbol: 'heart', accent: '#c0587a' },
  { id: 'disco-07', label: '#9fc3e8', ink: '#1a1208', symbol: 'eye', accent: '#3f78b5' },
  { id: 'disco-08', label: '#f2d08a', ink: '#1a1208', symbol: 'flower', accent: '#b07d1e' },
  { id: 'disco-09', label: '#7a2f4f', ink: '#f4f1ea', symbol: 'note', accent: '#7a2f4f' },
  { id: 'disco-10', label: '#4f6b2f', ink: '#f4f1ea', symbol: 'spiral', accent: '#4f6b2f' },
  { id: 'disco-11', label: '#f4f1ea', ink: '#1a1208', symbol: 'triangle', accent: '#1c1c1a' },
  { id: 'disco-12', label: '#1d3b70', ink: '#f4f1ea', symbol: 'smile', accent: '#1d3b70' },
]

export const DEFAULT_AVATAR = AVATARS[0].id
export const findAvatar = (id) => AVATARS.find((a) => a.id === id) || AVATARS[0]

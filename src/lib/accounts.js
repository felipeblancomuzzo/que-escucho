// Cuentas con usuario y contraseña.
// Supabase necesita un email por cuenta: armamos uno interno (queescucho.cuentas+qe-k3j9x0a1@gmail.com).
// Nadie lo ve y nunca se le manda nada (en Supabase, "Confirm email" tiene que estar apagado),
// así que no hace falta que esa casilla exista: solo tiene que ser de un dominio que Supabase acepte.
// Se puede cambiar con VITE_ACCOUNTS_EMAIL, pero no es necesario.

export const ACCOUNTS_EMAIL = (import.meta.env.VITE_ACCOUNTS_EMAIL || 'queescucho.cuentas@gmail.com').trim()

// solo minúsculas, números, punto y guion bajo (igual que la regla de la base)
export const cleanUsername = (v) => v.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '').slice(0, 20)
export const isValidUsername = (u) => /^[a-z0-9._]{3,20}$/.test(u)
export const MIN_PASSWORD = 6

export function newAccountEmail() {
  const [local, domain] = ACCOUNTS_EMAIL.split('@')
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  const id = Array.from(bytes, (b) => (b % 36).toString(36)).join('')
  return `${local}+qe-${id}@${domain}`
}

/** Traduce los errores de Supabase a algo que se entienda */
export function explainAuthError(error) {
  const code = error?.code || ''
  const msg = (error?.message || '').toLowerCase()
  if (code === 'invalid_credentials' || msg.includes('invalid login')) return 'Usuario o contraseña incorrectos.'
  if (code === 'username_taken') return 'Ese @usuario ya existe. Probá con otro.'
  if (code === 'weak_password' || msg.includes('password should be')) return `La contraseña tiene que tener al menos ${MIN_PASSWORD} caracteres.`
  if (code === 'same_password') return 'Esa ya es tu contraseña.'
  if (code === 'no_accounts_email') return 'Falta configurar VITE_ACCOUNTS_EMAIL (ver el README).'
  if (code === 'confirm_email_on' || code === 'email_not_confirmed') {
    return 'Falta apagar "Confirm email" en Supabase (Authentication → Sign In / Providers → Email).'
  }
  if (code === 'reauthentication_needed') return 'Supabase pide confirmar por mail. Apagá "Secure password change" en Authentication → Sign In / Providers → Email.'
  if (code === 'signup_disabled') return 'Las cuentas nuevas están desactivadas en Supabase.'
  if (code === 'email_address_invalid') return 'Supabase no aceptó el email interno. Revisá VITE_ACCOUNTS_EMAIL.'
  if (error?.status === 429 || code.includes('rate_limit')) return 'Demasiados intentos seguidos. Esperá un rato y probá de nuevo.'
  if (msg.includes('failed to fetch') || msg.includes('network')) return 'No hay conexión. Revisá internet y probá de nuevo.'
  return 'Algo salió mal. Probá de nuevo en un rato.'
}

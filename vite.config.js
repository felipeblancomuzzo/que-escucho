import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// El sitio se publica en Vercel, en la raíz del dominio
export default defineConfig({
  plugins: [react()],
  base: '/',
})

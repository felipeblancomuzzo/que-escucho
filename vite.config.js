import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: GitHub Pages publica el sitio en /que-escucho/
export default defineConfig({
  plugins: [react()],
  base: '/que-escucho/',
})

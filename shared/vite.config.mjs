import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import about from './about.json' with { type: 'json' }

export default defineConfig({
  base: about.repo ? '/' + about.name.toLowerCase() + '/' : '/',
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
})

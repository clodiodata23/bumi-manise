import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' membuat situs jalan di alamat GitHub Pages mana pun, termasuk domain sendiri.
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 700 } })

import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages serves the site from /<repo-name>/; a deploy workflow would set BASE_PATH
  base: process.env.BASE_PATH || '/',
})

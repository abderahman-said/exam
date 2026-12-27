import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// ملفات pdf.js اللي بيطلبها وقت التشغيل بأسمائها: بتتنسخ من الحزمة نفسها علشان تفضل نفس إصدارها
function pdfjsAssets() {
  const root = (dir) => fileURLToPath(new URL(`./node_modules/pdfjs-dist/${dir}/`, import.meta.url))
  const files = ['wasm', 'standard_fonts'].flatMap((dir) =>
    readdirSync(root(dir)).filter((name) => !name.startsWith('quickjs')).map((name) => ({ url: `pdfjs/${dir}/${name}`, path: root(dir) + name })))
  const types = { wasm: 'application/wasm', js: 'text/javascript' }

  return {
    name: 'pdfjs-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = files.find((f) => req.url === `/${f.url}`)
        if (!file) return next()
        res.setHeader('Content-Type', types[file.url.split('.').pop()] || 'application/octet-stream')
        res.end(readFileSync(file.path))
      })
    },
    generateBundle() {
      files.forEach((f) => this.emitFile({ type: 'asset', fileName: f.url, source: readFileSync(f.path) }))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pdfjsAssets()],
})

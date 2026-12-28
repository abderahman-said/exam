import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { createServer, defineConfig } from 'vite'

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

/** الباقات والأسعار من السيرفر المنشور. null: السيرفر ماردّش، والصفحة هتجيبهم في المتصفح زي الأول */
async function fetchPlans(api) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(`${api}/plans`, { signal: AbortSignal.timeout(10_000) })
      const data = await res.json()
      if (res.ok && Array.isArray(data.plans) && data.plans.every((p) => p.price > 0 && p.students > 0)) return data
    } catch { /* نجرب تاني */ }
  }
  console.warn('الأسعار ماوصلتش من السيرفر: النشر ده هيطلع من غير أسعار مكتوبة لجوجل')
  return null
}

/**
 * بعد الـ build: كل صفحة في src/seo/pages.js بتتكتب HTML كامل، ومعاها sitemap.xml و robots.txt.
 * باقي الموقع (الحسابات والتقارير) بياخد app.html الفاضية اللي فيها noindex. التوزيع في vercel.json
 */
function prerenderPages() {
  let out
  let api
  return {
    name: 'prerender-pages',
    apply: 'build',
    configResolved(config) {
      out = join(config.root, config.build.outDir)
      api = config.env.VITE_API_BASE_URL || 'https://exam-backend-ten.vercel.app/api'
    },
    async closeBundle(error) {
      if (error) return
      const shell = readFileSync(join(out, 'index.html'), 'utf8')
      const swap = (html, name, value) => {
        const parts = html.split(new RegExp(`<!--/?${name}-->`))
        if (parts.length !== 3) throw new Error(`index.html: <!--${name}--> مش موجودة`)
        return parts[0] + value + parts[2]
      }
      const fonts = ['400', '700'].map((w) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/fonts/readex-arabic-${w}.woff2" />`).join('\n    ')
      const save = (name, text) => {
        mkdirSync(dirname(join(out, name)), { recursive: true })
        writeFileSync(join(out, name), text)
      }

      const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
      try {
        const { PAGES, headFor, livePlansTag, render, robots, setLivePlans, sitemap } = await server.ssrLoadModule('/src/entry-prerender.jsx')
        const plans = await fetchPlans(api)
        setLivePlans(plans)
        for (const page of PAGES) {
          const body = await render(page.path)
          if (!body.includes('<h1')) throw new Error(`${page.path} اترسمت من غير عنوان`)
          const html = swap(swap(shell, 'head', headFor(page, plans)), 'fonts', fonts)
          if (!html.includes('<div id="root"></div>')) throw new Error('index.html: مكان الصفحة مش موجود')
          save(join(page.path, 'index.html'), html.replace('<div id="root"></div>', () => `<div id="root">${body}</div>${livePlansTag(plans)}`))
        }
        save('app.html', shell)
        save('404.html', shell)
        save('robots.txt', robots())
        save('sitemap.xml', sitemap())
      } finally {
        await server.close()
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pdfjsAssets(), prerenderPages()],
})

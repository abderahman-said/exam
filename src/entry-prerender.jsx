import { StrictMode } from 'react'
import { prerenderToNodeStream } from 'react-dom/static'
import { StaticRouter } from 'react-router-dom'
import App from './App.jsx'

export { PAGES, headOf, robots, sitemap } from './seo/pages.js'

/** بيشتغل وقت الـ build بس: بيرسم الصفحة HTML علشان جوجل يقراها، والموقع يظهر قبل ما الـ JavaScript يحمّل */
export async function render(path) {
  let failure = null
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <StaticRouter location={path}><App /></StaticRouter>
    </StrictMode>,
    // من غير كده React بيحط المحتوى الكبير مخفي في آخر الصفحة ويظهره بسكريبت
    { progressiveChunkSize: Infinity, onError: (err) => { failure = err } }
  )
  let html = ''
  for await (const chunk of prelude) html += chunk
  if (failure) throw failure
  return html
}

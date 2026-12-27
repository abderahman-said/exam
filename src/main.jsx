import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'

const root = document.getElementById('root')
const app = (
  <StrictMode>
    <BrowserRouter><App /></BrowserRouter>
  </StrictMode>
)

// صفحات جوجل بتوصل مرسومة من الـ build، فـ React بيكمّل عليها بدل ما يرسمها من الأول
if (root.hasChildNodes()) hydrateRoot(root, app)
else createRoot(root).render(app)

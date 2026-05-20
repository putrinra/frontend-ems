// frontend-ems/src/main.jsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Root from './Root.jsx'
import { APP_THEME_KEY, applyThemeToDocument } from './hooks/useAppTheme.js'

// Apply saved theme before first render to avoid flash
applyThemeToDocument(localStorage.getItem(APP_THEME_KEY) === 'dark')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)

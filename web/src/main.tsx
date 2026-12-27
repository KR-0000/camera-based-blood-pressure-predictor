import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/aleo/latin-400.css'
import '@fontsource/aleo/latin-600.css'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

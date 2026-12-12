import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './styles/responsive-dark.css'

try {
  if (localStorage.getItem('eventus_admin_dark_mode') === 'true') {
    document.body.classList.add('dark-theme')
  }
} catch {
  // Ignore storage restrictions
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

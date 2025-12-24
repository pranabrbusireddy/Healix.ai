import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Note: AuthContext and ThemeContext removed as they relied on Supabase
// The new App uses Firebase and has a built-in dark theme
// BrowserRouter removed as the new App uses view state instead of routing

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

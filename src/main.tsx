import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './display-themes.css'
import { applySettings, loadSettings } from './lib/display-settings'
import { enableEnterSelection } from './lib/enter-selection'
import App from './App.tsx'
import AuthProvider from './context/AuthProvider'
import AccessibilityProvider from './context/AccessibilityProvider'

// Aplica los ajustes guardados antes del primer pintado para evitar un destello del tema anterior.
applySettings(loadSettings())
enableEnterSelection()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AccessibilityProvider><AuthProvider><App /></AuthProvider></AccessibilityProvider>
  </StrictMode>,
)

// Ajustes de visualización del panel de accesibilidad (Alt + A).
// Se guardan en localStorage; si el almacenamiento no está disponible
// (modo privado, cuota llena, políticas del navegador) se usan los valores por defecto.

export type FontScale = 100 | 125 | 150 | 200

export type DisplaySettings = {
  fontScale: FontScale
  highContrast: boolean
  darkMode: boolean
  reduceMotion: boolean
}

export const FONT_SCALES: { value: FontScale; label: string }[] = [
  { value: 100, label: 'Normal (100 %)' },
  { value: 125, label: 'Grande (125 %)' },
  { value: 150, label: 'Muy grande (150 %)' },
  { value: 200, label: 'Máximo (200 %)' },
]

const STORAGE_KEY = 'uncp-accesible-display-settings'
export const DISPLAY_SETTINGS_EVENT = 'uncp:display-settings'

const systemPrefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function defaultSettings(): DisplaySettings {
  // Solo el movimiento sigue la preferencia del sistema; el tema visual se elige en el panel.
  return { fontScale: 100, highContrast: false, darkMode: false, reduceMotion: systemPrefersReducedMotion() }
}

export function loadSettings(): DisplaySettings {
  const fallback = defaultSettings()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const saved = JSON.parse(raw) as Partial<DisplaySettings>
    return {
      fontScale: FONT_SCALES.some((option) => option.value === saved.fontScale) ? saved.fontScale as FontScale : fallback.fontScale,
      highContrast: typeof saved.highContrast === 'boolean' ? saved.highContrast : fallback.highContrast,
      darkMode: typeof saved.darkMode === 'boolean' ? saved.darkMode : fallback.darkMode,
      reduceMotion: typeof saved.reduceMotion === 'boolean' ? saved.reduceMotion : fallback.reduceMotion,
    }
  } catch {
    return fallback
  }
}

export function saveSettings(settings: DisplaySettings): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    return true
  } catch {
    return false
  }
}

export function clearSettings() {
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* almacenamiento no disponible */ }
}

/** Refleja los ajustes en <html>; la hoja `display-themes.css` aplica los estilos. */
export function applySettings(settings: DisplaySettings) {
  const root = document.documentElement
  root.dataset.fontScale = String(settings.fontScale)
  root.style.setProperty('--a11y-zoom', String(settings.fontScale / 100))
  // El alto contraste tiene prioridad sobre el modo oscuro.
  if (settings.highContrast) root.dataset.theme = 'contrast'
  else if (settings.darkMode) root.dataset.theme = 'dark'
  else delete root.dataset.theme
  if (settings.reduceMotion) root.dataset.reduceMotion = 'true'
  else delete root.dataset.reduceMotion
  root.style.colorScheme = settings.highContrast || settings.darkMode ? 'dark' : 'light'
  window.dispatchEvent(new CustomEvent(DISPLAY_SETTINGS_EVENT, { detail: settings }))
}

/** Movimiento reducido: preferencia del sistema o ajuste manual del panel. */
export function isMotionReduced() {
  return systemPrefersReducedMotion() || document.documentElement.dataset.reduceMotion === 'true'
}

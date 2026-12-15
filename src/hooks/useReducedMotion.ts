import { useEffect, useState } from 'react'
import { DISPLAY_SETTINGS_EVENT, isMotionReduced } from '../lib/display-settings'

/** true si el sistema pide menos movimiento (prefers-reduced-motion) o si se activó en el panel de accesibilidad. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(isMotionReduced)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(isMotionReduced())
    media.addEventListener('change', update)
    window.addEventListener(DISPLAY_SETTINGS_EVENT, update)
    return () => { media.removeEventListener('change', update); window.removeEventListener(DISPLAY_SETTINGS_EVENT, update) }
  }, [])
  return reduced
}

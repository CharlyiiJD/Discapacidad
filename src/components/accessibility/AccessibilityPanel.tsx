import { useCallback, useEffect, useRef, useState } from 'react'
import { Settings2, Volume2, Square, RotateCcw, X } from 'lucide-react'
import { applySettings, clearSettings, defaultSettings, FONT_SCALES, loadSettings, saveSettings, type DisplaySettings, type FontScale } from '../../lib/display-settings'
import './AccessibilityControls.css'
import './AccessibilityPanel.css'

const SKIP = '[aria-hidden="true"], [data-speech-sensitive], [data-speech-controls], script, style, noscript, textarea, select, dialog:not([open]), [hidden]'

/** Texto legible de la página: respeta lo oculto, lo sensible y lee el alt de las imágenes. */
function readableText(root: HTMLElement) {
  const parts: string[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node instanceof Element) {
        if (node.matches(SKIP) || (typeof node.checkVisibility === 'function' && !node.checkVisibility())) return NodeFilter.FILTER_REJECT
        return NodeFilter.FILTER_ACCEPT
      }
      return NodeFilter.FILTER_ACCEPT
    },
  })
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof HTMLImageElement && node.alt.trim()) parts.push(`Imagen: ${node.alt.trim()}.`)
    else if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) parts.push(node.textContent.trim())
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

/** Divide en frases de hasta ~220 caracteres: algunos motores cortan los enunciados largos. */
function chunks(text: string) {
  const sentences = text.match(/[^.!?¿¡]+[.!?]*/g) ?? [text]
  const result: string[] = []
  let current = ''
  for (const sentence of sentences) {
    if ((current + sentence).length > 220 && current) { result.push(current.trim()); current = '' }
    current += sentence
  }
  if (current.trim()) result.push(current.trim())
  return result
}

export default function AccessibilityPanel() {
  const [settings, setSettings] = useState<DisplaySettings>(loadSettings)
  const [open, setOpen] = useState(false)
  const [reading, setReading] = useState(false)
  const [status, setStatus] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
  const systemReducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const update = (patch: Partial<DisplaySettings>, message: string) => {
    const next = { ...settings, ...patch }
    applySettings(next)
    const saved = saveSettings(next)
    setSettings(next)
    setStatus(saved ? `${message} Ajuste guardado en este dispositivo.` : `${message} No se pudo guardar en este dispositivo; el ajuste solo dura esta visita.`)
  }

  const show = useCallback(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    returnFocus.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : triggerRef.current
    setStatus('')
    dialog.showModal()
    setOpen(true)
    dialog.querySelector<HTMLInputElement>('input:checked, input')?.focus()
  }, [])

  const close = useCallback(() => {
    dialogRef.current?.close()
    setOpen(false)
    const target = returnFocus.current?.isConnected ? returnFocus.current : triggerRef.current
    target?.focus({ preventScroll: true })
  }, [])

  const stopReading = useCallback(() => {
    if (speechSupported) window.speechSynthesis.cancel()
    setReading(false)
  }, [speechSupported])

  const readPage = useCallback(() => {
    const main = document.getElementById('contenido-principal')
    if (!speechSupported || !main) { setStatus('Tu navegador no permite leer en voz alta. Puedes usar NVDA u otro lector de pantalla.'); return }
    const text = readableText(main)
    if (!text) { setStatus('No hay contenido para leer en esta página.'); return }
    const synth = window.speechSynthesis
    synth.cancel()
    const voice = synth.getVoices().find((item) => item.lang.toLowerCase().startsWith('es-pe')) ?? synth.getVoices().find((item) => item.lang.toLowerCase().startsWith('es'))
    const pieces = chunks(text)
    pieces.forEach((piece, index) => {
      const utterance = new SpeechSynthesisUtterance(piece)
      utterance.lang = voice?.lang ?? 'es-PE'
      if (voice) utterance.voice = voice
      if (index === pieces.length - 1) utterance.onend = () => { setReading(false); setStatus('Lectura de la página terminada.') }
      utterance.onerror = (event) => { if (event.error !== 'canceled' && event.error !== 'interrupted') { setReading(false); setStatus('No se pudo leer la página en voz alta.') } }
      synth.speak(utterance)
    })
    setReading(true)
    setStatus('Leyendo la página en voz alta. Si usas NVDA, puedes detener la lectura con este mismo botón.')
  }, [speechSupported])

  // Alt + A abre o cierra el panel desde cualquier parte (sin Ctrl para no chocar con AltGr).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'KeyA' || !event.altKey || event.shiftKey || event.ctrlKey || event.metaKey || event.repeat || event.isComposing) return
      event.preventDefault()
      event.stopPropagation()
      if (dialogRef.current?.open) close()
      else show()
    }
    const onRoute = () => { stopReading(); if (dialogRef.current?.open) close() }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('hashchange', onRoute)
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('hashchange', onRoute) }
  }, [close, show, stopReading])

  useEffect(() => () => { if (speechSupported) window.speechSynthesis.cancel() }, [speechSupported])

  const reset = () => {
    const next = defaultSettings()
    clearSettings()
    applySettings(next)
    setSettings(next)
    setStatus('Ajustes restablecidos a los valores predeterminados.')
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="a11y-trigger"
        aria-label="Abrir panel de accesibilidad"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="a11y-panel"
        aria-keyshortcuts="Alt+A"
        title="Panel de accesibilidad (Alt + A)"
        onClick={show}
      >
        <Settings2 size={22} aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        id="a11y-panel"
        className="a11y-panel"
        aria-labelledby="a11y-panel-title"
        aria-describedby="a11y-panel-help"
        onCancel={(event) => { event.preventDefault(); close() }}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return
          const box = event.currentTarget.getBoundingClientRect()
          if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close()
        }}
      >
        <div className="a11y-panel-heading">
          <h2 id="a11y-panel-title">Panel de accesibilidad</h2>
          <button type="button" className="access-icon" aria-label="Cerrar panel de accesibilidad" title="Cerrar (Escape)" onClick={close}><X size={20} aria-hidden="true" /></button>
        </div>
        <p id="a11y-panel-help" className="a11y-panel-help">Los cambios se aplican al instante y se guardan en este dispositivo. Abre o cierra este panel con Alt + A; Escape también lo cierra.</p>

        <fieldset className="a11y-group">
          <legend>Tamaño de letra</legend>
          {FONT_SCALES.map(({ value, label }) => (
            <label key={value} className="a11y-option">
              <input type="radio" name="a11y-font-scale" value={value} checked={settings.fontScale === value} onChange={() => update({ fontScale: value as FontScale }, `Tamaño de letra: ${label}.`)} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>

        <fieldset className="a11y-group">
          <legend>Colores y movimiento</legend>
          <label className="a11y-option">
            <input type="checkbox" role="switch" checked={settings.highContrast} aria-describedby="a11y-contrast-help" onChange={(event) => update({ highContrast: event.target.checked }, `Alto contraste ${event.target.checked ? 'activado' : 'desactivado'}.`)} />
            <span>Alto contraste</span>
          </label>
          <p id="a11y-contrast-help" className="a11y-hint">Texto blanco sobre negro y enlaces amarillos (21:1). Tiene prioridad sobre el modo oscuro.</p>
          <label className="a11y-option">
            <input type="checkbox" role="switch" checked={settings.darkMode} onChange={(event) => update({ darkMode: event.target.checked }, `Modo oscuro ${event.target.checked ? 'activado' : 'desactivado'}.`)} />
            <span>Modo oscuro</span>
          </label>
          <label className="a11y-option">
            <input type="checkbox" role="switch" checked={settings.reduceMotion} aria-describedby={systemReducedMotion ? 'a11y-motion-help' : undefined} onChange={(event) => update({ reduceMotion: event.target.checked }, `Reducir animaciones ${event.target.checked ? 'activado' : 'desactivado'}.`)} />
            <span>Reducir animaciones</span>
          </label>
          {systemReducedMotion && <p id="a11y-motion-help" className="a11y-hint">Tu sistema ya pide menos movimiento; las animaciones se mantienen reducidas.</p>}
        </fieldset>

        <div className="a11y-actions">
          {reading
            ? <button type="button" className="access-command" onClick={() => { stopReading(); setStatus('Lectura detenida.') }}><Square size={18} aria-hidden="true" />Detener lectura</button>
            : <button type="button" className="access-command" onClick={readPage} disabled={!speechSupported} aria-describedby="a11y-read-help"><Volume2 size={18} aria-hidden="true" />Leer página en voz alta</button>}
          <p id="a11y-read-help" className="a11y-hint">Lee el contenido principal con la voz del navegador. No lee campos de formulario ni datos sensibles.</p>
          <button type="button" className="access-command a11y-reset" onClick={reset}><RotateCcw size={18} aria-hidden="true" />Restablecer ajustes</button>
        </div>
        <p className="a11y-status" role="status" aria-live="polite" aria-atomic="true">{status}</p>
      </dialog>
    </>
  )
}

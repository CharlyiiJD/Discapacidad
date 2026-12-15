import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Keyboard } from 'lucide-react'
import { DOT_KEYS, KEY_TO_DOT, describeDots, translateChord, type BrailleState, type Dot } from '../../lib/braille'
import './BrailleKeyboard.css'

type Props = {
  /** Nombre del campo destino, para las etiquetas accesibles. */
  fieldLabel: string
  value: string
  onChange: (value: string) => void
  maxLength?: number
  /** id fijo del botón, para llegar a él con el asistente de voz. */
  toggleId?: string
}

const DOTS: Dot[] = [1, 2, 3, 4, 5, 6]

/**
 * Teclado Braille virtual de 6 puntos. Con teclado físico se pulsan a la vez F D S J K L
 * (como en una máquina Perkins) y al soltar todas se escribe el carácter. Con ratón o pantalla
 * táctil se marcan los puntos con botones y se pulsa «Escribir carácter».
 * role="application" hace que NVDA/JAWS pasen a modo foco y no interpreten F, D, K… como
 * teclas de navegación rápida.
 */
export default function BrailleKeyboard({ fieldLabel, value, onChange, maxLength, toggleId }: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [visibleDots, setVisibleDots] = useState<Dot[]>([])
  const [manualDots, setManualDots] = useState<Dot[]>([])
  const [announce, setAnnounce] = useState('')
  const pressed = useRef(new Set<Dot>())
  const chord = useRef(new Set<Dot>())
  const mode = useRef<BrailleState>({ capital: false, number: false })
  const valueRef = useRef(value)
  useEffect(() => { valueRef.current = value }, [value])

  const say = (text: string) => setAnnounce((previous) => previous === text ? `${text}\u00a0` : text)

  const insert = (text: string, message: string) => {
    const current = valueRef.current
    if (maxLength && current.length + text.length > maxLength) { say(`Límite de ${maxLength} caracteres alcanzado`); return }
    valueRef.current = current + text
    onChange(valueRef.current)
    say(message)
  }

  const commit = (dots: Iterable<Dot>) => {
    const result = translateChord(dots, mode.current)
    mode.current = result.state
    if (result.text) insert(result.text, result.announce)
    else say(result.announce)
  }

  const erase = () => {
    const current = valueRef.current
    if (!current) { say('El campo está vacío'); return }
    const removed = current.slice(-1)
    valueRef.current = current.slice(0, -1)
    onChange(valueRef.current)
    say(`Borrado: ${removed === ' ' ? 'espacio' : removed}`)
  }

  const space = () => { mode.current = { capital: false, number: false }; insert(' ', 'Espacio') }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return // deja pasar atajos como Alt + A
    const dot = KEY_TO_DOT[event.code]
    if (dot) {
      event.preventDefault()
      if (event.repeat) return
      pressed.current.add(dot)
      chord.current.add(dot)
      setVisibleDots([...chord.current])
      return
    }
    if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) space(); return }
    if (event.code === 'Backspace') { event.preventDefault(); erase() }
    // Tab y el resto de teclas siguen su comportamiento normal: el foco nunca queda atrapado.
  }

  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    const dot = KEY_TO_DOT[event.code]
    if (!dot) return
    event.preventDefault()
    pressed.current.delete(dot)
    if (pressed.current.size === 0 && chord.current.size > 0) {
      commit(chord.current)
      chord.current = new Set()
      setVisibleDots([])
    }
  }

  const resetChord = () => { pressed.current.clear(); chord.current.clear(); setVisibleDots([]) }

  const toggleManual = (dot: Dot) => setManualDots((previous) => previous.includes(dot) ? previous.filter((item) => item !== dot) : [...previous, dot])
  const shownDots = visibleDots.length ? visibleDots : manualDots

  return (
    <div className="braille">
      <button id={toggleId} type="button" className="module-button module-button--secondary braille-toggle" aria-expanded={open} aria-controls={`${id}-panel`} onClick={() => setOpen(!open)}>
        <Keyboard size={18} aria-hidden="true" />
        Escribir con teclado Braille
        <span className="screen-reader-only"> en {fieldLabel}</span>
      </button>
      <div id={`${id}-panel`} className="braille-panel" hidden={!open}>
        <p id={`${id}-help`} className="module-help">
          Enfoca el recuadro y pulsa a la vez las teclas <kbd>F</kbd> <kbd>D</kbd> <kbd>S</kbd> <kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd> (puntos 1 a 6). Al soltarlas se escribe el carácter.
          {' '}<kbd>Espacio</kbd> separa palabras y <kbd>Retroceso</kbd> borra. Puntos 4-6: mayúscula; puntos 3-4-5-6: número. <kbd>Tab</kbd> sale del teclado.
        </p>
        <div
          className="braille-capture"
          role="application"
          tabIndex={0}
          aria-roledescription="teclado braille"
          aria-label={`Teclado Braille para ${fieldLabel}`}
          aria-describedby={`${id}-help`}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onBlur={resetChord}
        >
          <div className="braille-cell" aria-hidden="true">
            {DOTS.map((dot) => <span key={dot} className={`braille-cell-dot braille-cell-dot--${dot}${shownDots.includes(dot) ? ' is-on' : ''}`}>{dot}</span>)}
          </div>
          <div className="braille-preview">
            <span className="braille-preview-label">Texto en {fieldLabel}:</span>
            <span className="braille-preview-text">{value || '(vacío)'}</span>
          </div>
        </div>
        <div className="braille-manual" role="group" aria-label="Marcar puntos con el ratón o la pantalla táctil">
          <div className="braille-dots">
            {DOTS.map((dot) => (
              <button key={dot} type="button" className={`braille-dot braille-dot--${dot}`} aria-pressed={manualDots.includes(dot)} aria-label={`Punto ${dot}, tecla ${DOT_KEYS[dot]}`} onClick={() => toggleManual(dot)}>{dot}</button>
            ))}
          </div>
          <div className="braille-manual-actions">
            <button type="button" className="module-button" disabled={!manualDots.length} onClick={() => { commit(manualDots); setManualDots([]) }}>Escribir carácter</button>
            <button type="button" className="module-button module-button--secondary" onClick={space}>Espacio</button>
            <button type="button" className="module-button module-button--secondary" onClick={erase}>Borrar</button>
          </div>
          <p className="module-help" aria-live="off">{describeDots(manualDots)} marcados.</p>
        </div>
        <p className="braille-status" aria-live="assertive" aria-atomic="true">{announce}</p>
      </div>
    </div>
  )
}

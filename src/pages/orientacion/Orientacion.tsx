import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Navigation, Square } from 'lucide-react'
import { campusPoints, findRoute, hazardLabels, pointName, type RouteStep } from '../../lib/campus-routes'
import '../sections.css'
import '../modulos.css'

const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator
const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window
const hazardText = (step: RouteStep) => step.peligros.map((hazard) => `Aviso, ${hazardLabels[hazard.tipo].toLowerCase()}: ${hazard.detalle}.`).join(' ')

export default function Orientacion() {
  const [from, setFrom] = useState('puerta')
  const [to, setTo] = useState('biblioteca')
  const [avoidStairs, setAvoidStairs] = useState(true)
  const [voice, setVoice] = useState(canSpeak)
  const [vibration, setVibration] = useState(canVibrate)
  const [route, setRoute] = useState<{ steps: RouteStep[]; from: string; to: string; avoidStairs: boolean } | null>(null)
  const [current, setCurrent] = useState(-1)
  const [error, setError] = useState('')
  const [latency, setLatency] = useState<number | null>(null)
  const resultRef = useRef<HTMLHeadingElement>(null)
  const currentRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => { if (canSpeak()) window.speechSynthesis.cancel() }, [])

  function plan(event: FormEvent) {
    event.preventDefault()
    if (from === to) { setError('El punto de partida y el destino son el mismo. Elige un destino diferente.'); return }
    const steps = findRoute(from, to, avoidStairs)
    if (!steps) { setError(avoidStairs ? 'No hay una ruta sin escaleras entre esos puntos. Desmarca «Evitar escaleras» o elige otro destino.' : 'No se encontró una ruta entre esos puntos.'); return }
    setError('')
    stop()
    setRoute({ steps, from, to, avoidStairs })
    setCurrent(-1)
    requestAnimationFrame(() => resultRef.current?.focus())
  }

  function announce(index: number) {
    if (!route) return
    const step = route.steps[index]
    const text = `Paso ${index + 1} de ${route.steps.length}. ${step.indicacion} ${hazardText(step)}${index === route.steps.length - 1 ? ` Has llegado a ${pointName(route.to)}.` : ''}`
    if (vibration && canVibrate()) navigator.vibrate(step.peligros.some((hazard) => hazard.tipo !== 'rampa') ? [300, 150, 300, 150, 300] : 150)
    if (voice && canSpeak()) {
      const started = performance.now()
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = 'es-PE'
      utterance.rate = 1
      utterance.onstart = () => setLatency(Math.round(performance.now() - started))
      window.speechSynthesis.speak(utterance)
    }
  }

  function go(index: number) {
    if (!route) return
    const next = Math.max(0, Math.min(route.steps.length - 1, index))
    setCurrent(next)
    announce(next)
    requestAnimationFrame(() => currentRef.current?.focus())
  }

  function stop() {
    if (canSpeak()) window.speechSynthesis.cancel()
    if (canVibrate()) navigator.vibrate(0)
  }

  const total = route?.steps.reduce((sum, step) => sum + step.metros, 0) ?? 0
  const warnings = route?.steps.reduce((sum, step) => sum + step.peligros.filter((hazard) => hazard.tipo !== 'rampa').length, 0) ?? 0
  const step = route && current >= 0 ? route.steps[current] : null

  return (
    <div className="module-page">
      <p className="section-page-intro">Planifica rutas entre puntos del campus y escúchalas paso a paso, con avisos de escaleras, desniveles, cruces y obras. La guía en tiempo real con GPS está disponible en la aplicación móvil de UNCP Accesible.</p>
      <div className="module-columns">
        <section className="module-panel" aria-labelledby="route-form-title">
          <h2 id="route-form-title">Planificar una ruta</h2>
          <form className="module-form" onSubmit={plan} noValidate>
            <div className="module-field">
              <label htmlFor="route-from">Punto de partida</label>
              <select id="route-from" value={from} onChange={(event) => setFrom(event.target.value)}>{campusPoints.map((point) => <option key={point.id} value={point.id}>{point.nombre}</option>)}</select>
            </div>
            <div className="module-field">
              <label htmlFor="route-to">Destino</label>
              <select id="route-to" value={to} onChange={(event) => setTo(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? 'route-error' : 'route-to-help'}>{campusPoints.map((point) => <option key={point.id} value={point.id}>{point.nombre}</option>)}</select>
              <p id="route-to-help" className="module-help">{campusPoints.find((point) => point.id === to)?.referencia}</p>
              {error && <p id="route-error" className="module-error" role="alert">{error}</p>}
            </div>
            <fieldset className="module-fieldset">
              <legend>Preferencias de guía</legend>
              <label className="module-option"><input type="checkbox" checked={avoidStairs} onChange={(event) => setAvoidStairs(event.target.checked)} /><span>Evitar escaleras<small>Usa rampas y rutas sin peldaños cuando existan.</small></span></label>
              <label className="module-option"><input type="checkbox" checked={voice} disabled={!canSpeak()} onChange={(event) => setVoice(event.target.checked)} /><span>Indicaciones por voz<small>{canSpeak() ? 'Desmárcalo si prefieres que tu lector de pantalla lea cada paso.' : 'Este navegador no tiene síntesis de voz.'}</small></span></label>
              <label className="module-option"><input type="checkbox" checked={vibration} disabled={!canVibrate()} onChange={(event) => setVibration(event.target.checked)} /><span>Vibración<small>{canVibrate() ? 'Una vibración corta por paso y tres largas ante un aviso.' : 'Disponible en celulares Android compatibles.'}</small></span></label>
            </fieldset>
            <div className="module-actions"><button type="submit" className="module-button"><Navigation size={18} aria-hidden="true" />Calcular ruta</button></div>
          </form>
        </section>

        <section className="module-section" aria-labelledby="route-result-title">
          <h2 id="route-result-title" ref={resultRef} tabIndex={-1}>{route ? `Ruta de ${pointName(route.from)} a ${pointName(route.to)}` : 'Tu ruta'}</h2>
          {!route ? <p className="module-note">Elige el punto de partida y el destino, y pulsa «Calcular ruta».</p> : <>
            <p className="module-note">{route.steps.length} {route.steps.length === 1 ? 'paso' : 'pasos'}, unos {total} metros{route.avoidStairs ? ', sin escaleras' : ''}. {warnings ? `${warnings} ${warnings === 1 ? 'aviso' : 'avisos'} en el camino.` : 'Sin avisos en el camino.'}</p>
            <div className="module-actions" role="group" aria-label="Controles de la guía">
              <button type="button" className="module-button" onClick={() => go(current < 0 ? 0 : current)}><Navigation size={18} aria-hidden="true" />{current < 0 ? 'Iniciar guía' : 'Repetir paso actual'}</button>
              <button type="button" className="module-button module-button--secondary" onClick={() => go(current - 1)} disabled={current <= 0}><ChevronLeft size={18} aria-hidden="true" />Paso anterior</button>
              <button type="button" className="module-button module-button--secondary" onClick={() => go(current + 1)} disabled={current < 0 || current >= route.steps.length - 1}>Paso siguiente<ChevronRight size={18} aria-hidden="true" /></button>
              <button type="button" className="module-button module-button--secondary" onClick={() => { stop(); setCurrent(-1) }} disabled={current < 0}><Square size={16} aria-hidden="true" />Detener guía</button>
            </div>
            <div ref={currentRef} className="module-current" tabIndex={-1} aria-live={voice ? 'off' : 'polite'} aria-atomic="true">
              {step ? <><strong>Paso {current + 1} de {route.steps.length}</strong>{step.indicacion}{step.peligros.map((hazard, index) => <span key={index} className="module-hazard">{hazardLabels[hazard.tipo]}: {hazard.detalle}</span>)}{current === route.steps.length - 1 && <span className="module-hazard" style={{ color: '#135034' }}>Llegada: {pointName(route.to)}.</span>}</> : <><strong>Guía detenida</strong>Pulsa «Iniciar guía» para escuchar el primer paso.</>}
            </div>
            {latency !== null && <p className="module-help" data-voice-latency={latency}>Tiempo de respuesta de la voz: {latency} ms {latency <= 1000 ? '(dentro del objetivo de 1 segundo)' : '(supera el objetivo de 1 segundo)'}.</p>}
            <h3>Todos los pasos</h3>
            <ol className="module-steps">
              {route.steps.map((item, index) => <li key={index} aria-current={index === current ? 'step' : undefined}>{item.indicacion}{item.peligros.map((hazard, hazardIndex) => <span key={hazardIndex} className="module-hazard">{hazardLabels[hazard.tipo]}: {hazard.detalle}</span>)}</li>)}
            </ol>
          </>}
          <p className="module-help">Rutas referenciales del campus UNCP. Ante obras nuevas, repórtalas en <a className="section-action" href="#barreras">Reporte de barreras</a>.</p>
        </section>
      </div>
    </div>
  )
}

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Pencil, Send, RotateCcw } from 'lucide-react'
import BrailleKeyboard from '../../components/accessibility/BrailleKeyboard'
import { useAuth } from '../../context/auth-context'
import { INSTITUTIONAL_DOMAIN, isInstitutionalEmail } from '../../lib/institutional-email'
import '../sections.css'
import '../modulos.css'
import './Tramites.css'

type Step = 1 | 2 | 3
type Data = {
  nombre: string; codigo: string; dni: string; facultad: string; correo: string
  semestre: string; formato: string; motivo: string; declaracion: boolean
}
type FieldName = Exclude<keyof Data, 'declaracion'> | 'declaracion'
type Errors = Partial<Record<FieldName, string>>
type Submitted = { codigo: string; fecha: string; data: Data }

const STEPS: { step: Step; title: string }[] = [
  { step: 1, title: 'Datos del estudiante' },
  { step: 2, title: 'Detalles de la constancia' },
  { step: 3, title: 'Revisar y confirmar' },
]
const FACULTADES = ['Ingeniería de Sistemas', 'Ingeniería Civil', 'Ingeniería Eléctrica y Electrónica', 'Ingeniería Química', 'Administración de Empresas', 'Contabilidad', 'Economía', 'Educación', 'Enfermería', 'Medicina Humana', 'Derecho y Ciencias Políticas', 'Ciencias de la Comunicación', 'Trabajo Social', 'Antropología', 'Arquitectura', 'Zootecnia', 'Agronomía']
const SEMESTRES = ['2026-II', '2026-I', '2025-II', '2025-I']
const FORMATOS = [
  { value: 'pdf-accesible', label: 'PDF accesible', help: 'Documento etiquetado, legible con NVDA, JAWS, TalkBack o VoiceOver. Se envía a tu correo institucional.' },
  { value: 'braille', label: 'Impreso en braille', help: 'Se recoge en la Oficina de Asuntos Académicos.' },
  { value: 'tinta', label: 'Impreso en tinta', help: 'Se recoge en la Oficina de Asuntos Académicos.' },
]
const LABELS: Record<FieldName, string> = {
  nombre: 'Nombres y apellidos', codigo: 'Código de estudiante', dni: 'DNI', facultad: 'Facultad', correo: 'Correo institucional',
  semestre: 'Semestre académico', formato: 'Formato de entrega', motivo: 'Motivo de la solicitud', declaracion: 'Declaración',
}
const STEP_FIELDS: Record<Step, FieldName[]> = { 1: ['nombre', 'codigo', 'dni', 'facultad', 'correo'], 2: ['semestre', 'formato', 'motivo'], 3: ['declaracion'] }
const HISTORY_KEY = 'uncp-accesible-tramites'

function validate(data: Data, fields: FieldName[]): Errors {
  const errors: Errors = {}
  const has = (name: FieldName) => fields.includes(name)
  if (has('nombre') && data.nombre.trim().length < 5) errors.nombre = 'Escribe tus nombres y apellidos completos (al menos 5 letras).'
  if (has('codigo') && !/^\d{6,10}[A-Za-z]?$/.test(data.codigo.trim())) errors.codigo = 'El código debe tener de 6 a 10 números y, si corresponde, una letra final. Ejemplo: 2021100123.'
  if (has('dni') && !/^\d{8}$/.test(data.dni.trim())) errors.dni = 'El DNI debe tener exactamente 8 números.'
  if (has('facultad') && !data.facultad) errors.facultad = 'Elige tu facultad.'
  if (has('correo') && !/^[^\s@]+@[^\s@]+$/.test(data.correo.trim())) errors.correo = `Escribe un correo válido, por ejemplo nombre@${INSTITUTIONAL_DOMAIN}.`
  else if (has('correo') && !isInstitutionalEmail(data.correo)) errors.correo = `Usa tu correo institucional que termina en @${INSTITUTIONAL_DOMAIN}.`
  if (has('semestre') && !data.semestre) errors.semestre = 'Elige el semestre que debe figurar en la constancia.'
  if (has('formato') && !data.formato) errors.formato = 'Elige cómo quieres recibir la constancia.'
  if (has('motivo') && data.motivo.trim().length < 10) errors.motivo = 'Explica brevemente para qué necesitas la constancia (al menos 10 caracteres).'
  if (has('declaracion') && !data.declaracion) errors.declaracion = 'Marca la declaración para poder enviar la solicitud.'
  return errors
}

function loadHistory(): Submitted[] {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as Submitted[] } catch { return [] }
}
function saveHistory(item: Submitted) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify([item, ...loadHistory()].slice(0, 5))) } catch { /* el historial es opcional */ }
}
const newCode = () => `CE-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 1e6)).padStart(6, '0')}`
const focusField = (name: FieldName) => {
  const target = document.querySelector<HTMLElement>(`[data-field="${name}"]`)
  target?.focus()
  target?.scrollIntoView({ block: 'center' })
}

export default function Tramites() {
  const { user } = useAuth()
  const fullName = [user?.user_metadata?.nombre, user?.user_metadata?.apellidos].filter((part) => typeof part === 'string' && part).join(' ')
  const [step, setStep] = useState<Step>(1)
  const [data, setData] = useState<Data>({ nombre: fullName, codigo: '', dni: '', facultad: '', correo: user?.email ?? '', semestre: SEMESTRES[0], formato: '', motivo: '', declaracion: false })
  const [errors, setErrors] = useState<Errors>({})
  const [submitted, setSubmitted] = useState<Submitted | null>(null)
  const [busy, setBusy] = useState(false)
  const [live, setLive] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const successRef = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)

  // Al cambiar de paso, el foco va al título del paso para que el lector de pantalla lo anuncie.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    headingRef.current?.focus()
  }, [step])
  useEffect(() => { if (submitted) successRef.current?.focus() }, [submitted])

  const set = <K extends keyof Data>(name: K, value: Data[K]) => {
    setData((previous) => ({ ...previous, [name]: value }))
    if (errors[name]) setErrors((previous) => { const next = { ...previous }; delete next[name]; return next })
  }

  // El título del paso recibe el foco y se anuncia; no se repite en la región viva.
  const goTo = (next: Step) => { setErrors({}); setStep(next); setLive('') }

  const check = (fields: FieldName[]) => {
    const found = validate(data, fields)
    setErrors(found)
    if (Object.keys(found).length) {
      setLive('')
      requestAnimationFrame(() => summaryRef.current?.focus())
      return false
    }
    return true
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (step < 3) { if (check(STEP_FIELDS[step])) goTo((step + 1) as Step); return }
    // En el paso final se valida todo de nuevo por si se editó algo.
    const all = validate(data, [...STEP_FIELDS[1], ...STEP_FIELDS[2], ...STEP_FIELDS[3]])
    if (Object.keys(all).length) {
      const firstStep = ([1, 2, 3] as Step[]).find((item) => STEP_FIELDS[item].some((name) => all[name]))!
      if (firstStep !== step) { setStep(firstStep) }
      setErrors(all)
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setBusy(true)
    setLive('Enviando tu solicitud…')
    await new Promise((resolve) => setTimeout(resolve, 600)) // prototipo: simula el envío
    const item: Submitted = { codigo: newCode(), fecha: new Date().toISOString(), data }
    saveHistory(item)
    setBusy(false)
    setSubmitted(item)
    setLive(`Solicitud enviada con éxito. Tu código de seguimiento es ${item.codigo.split('').join(' ')}.`)
  }

  const restart = () => {
    setSubmitted(null)
    setData((previous) => ({ ...previous, motivo: '', formato: '', declaracion: false }))
    setStep(1)
    setLive('')
    requestAnimationFrame(() => headingRef.current?.focus())
  }

  const errorList = (Object.keys(errors) as FieldName[]).filter((name) => errors[name])
  const describedBy = (name: FieldName, help?: boolean) => [help ? `tramite-${name}-help` : '', errors[name] ? `tramite-${name}-error` : ''].filter(Boolean).join(' ') || undefined
  const fieldError = (name: FieldName) => errors[name] ? <p id={`tramite-${name}-error`} className="module-error"><span className="screen-reader-only">Error: </span>{errors[name]}</p> : null

  return (
    <div className="module-page tramite-page">
      <p className="section-page-intro">Solicita tu <strong>constancia de estudios</strong> en 3 pasos. Puedes completar todo con el teclado y un lector de pantalla; antes de enviar revisarás un resumen.</p>
      <p className="live-region screen-reader-only" role="status" aria-live="polite" aria-atomic="true">{live}</p>

      {submitted ? (
        <section className="module-panel tramite-success" aria-labelledby="tramite-success-title">
          <h2 id="tramite-success-title" ref={successRef} tabIndex={-1}><CheckCircle2 size={28} aria-hidden="true" />Solicitud enviada</h2>
          <p className="module-status module-status--ok">Recibimos tu solicitud de constancia de estudios. Te avisaremos en <strong>{submitted.data.correo}</strong> cuando esté lista.</p>
          <dl className="tramite-summary">
            <div><dt>Código de seguimiento</dt><dd className="tramite-code">{submitted.codigo}</dd></div>
            <div><dt>Fecha</dt><dd>{new Date(submitted.fecha).toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short' })}</dd></div>
            <div><dt>Formato</dt><dd>{FORMATOS.find((item) => item.value === submitted.data.formato)?.label}</dd></div>
          </dl>
          <p className="module-note">Prototipo académico: la solicitud se guarda solo en este dispositivo y no se envía a la universidad.</p>
          <div className="module-actions"><button type="button" className="module-button module-button--secondary" onClick={restart}><RotateCcw size={18} aria-hidden="true" />Hacer otra solicitud</button></div>
        </section>
      ) : (
        <section className="module-panel" aria-labelledby="tramite-step-title">
          <ol className="tramite-progress" aria-label="Progreso del trámite">
            {STEPS.map(({ step: number, title }) => (
              <li key={number} aria-current={number === step ? 'step' : undefined} className={number < step ? 'is-done' : number === step ? 'is-current' : ''}>
                <span className="tramite-progress-number" aria-hidden="true">{number}</span>
                <span>{title}<span className="screen-reader-only">{number < step ? ', completado' : number === step ? ', paso actual' : ', pendiente'}</span></span>
              </li>
            ))}
          </ol>
          <h2 id="tramite-step-title" ref={headingRef} tabIndex={-1}>Paso {step} de 3: {STEPS[step - 1].title}</h2>

          {errorList.length > 0 && (
            <div ref={summaryRef} className="tramite-error-summary" role="alert" tabIndex={-1} aria-labelledby="tramite-error-title">
              <h3 id="tramite-error-title">{errorList.length === 1 ? 'Hay 1 error que corregir' : `Hay ${errorList.length} errores que corregir`}</h3>
              <ul>
                {errorList.map((name) => (
                  <li key={name}><a href={`#tramite-${name}`} onClick={(event) => { event.preventDefault(); focusField(name) }}>{LABELS[name]}: {errors[name]}</a></li>
                ))}
              </ul>
            </div>
          )}

          <form className="module-form" onSubmit={onSubmit} noValidate aria-describedby="tramite-required-help">
            <p id="tramite-required-help" className="module-help">Todos los campos son obligatorios.</p>

            {step === 1 && <>
              <Field name="nombre" label={LABELS.nombre} error={fieldError('nombre')}>
                <input id="tramite-nombre" data-field="nombre" type="text" autoComplete="name" value={data.nombre} onChange={(event) => set('nombre', event.target.value)} aria-invalid={errors.nombre ? true : undefined} aria-describedby={describedBy('nombre', true)} required maxLength={120} />
                <p id="tramite-nombre-help" className="module-help">Como figuran en tu DNI. También puedes escribirlos con el teclado Braille.</p>
                <BrailleKeyboard toggleId="tramite-teclado-braille" fieldLabel={LABELS.nombre} value={data.nombre} onChange={(value) => set('nombre', value)} maxLength={120} />
              </Field>
              <Field name="codigo" label={LABELS.codigo} error={fieldError('codigo')}>
                <input id="tramite-codigo" data-field="codigo" type="text" inputMode="numeric" autoComplete="off" value={data.codigo} onChange={(event) => set('codigo', event.target.value)} aria-invalid={errors.codigo ? true : undefined} aria-describedby={describedBy('codigo', true)} required maxLength={11} />
                <p id="tramite-codigo-help" className="module-help">De 6 a 10 números. Ejemplo: 2021100123.</p>
              </Field>
              <Field name="dni" label={LABELS.dni} error={fieldError('dni')}>
                <input id="tramite-dni" data-field="dni" type="text" inputMode="numeric" autoComplete="off" value={data.dni} onChange={(event) => set('dni', event.target.value)} aria-invalid={errors.dni ? true : undefined} aria-describedby={describedBy('dni', true)} required maxLength={8} />
                <p id="tramite-dni-help" className="module-help">8 números, sin espacios ni guiones.</p>
              </Field>
              <Field name="facultad" label={LABELS.facultad} error={fieldError('facultad')}>
                <select id="tramite-facultad" data-field="facultad" value={data.facultad} onChange={(event) => set('facultad', event.target.value)} aria-invalid={errors.facultad ? true : undefined} aria-describedby={describedBy('facultad')} required>
                  <option value="">Elige una facultad</option>
                  {FACULTADES.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </Field>
              <Field name="correo" label={LABELS.correo} error={fieldError('correo')}>
                <input id="tramite-correo" data-field="correo" type="email" autoComplete="email" value={data.correo} onChange={(event) => set('correo', event.target.value)} aria-invalid={errors.correo ? true : undefined} aria-describedby={describedBy('correo', true)} required />
                <p id="tramite-correo-help" className="module-help">Termina en @{INSTITUTIONAL_DOMAIN}. Allí te avisaremos cuando la constancia esté lista.</p>
              </Field>
            </>}

            {step === 2 && <>
              <Field name="semestre" label={LABELS.semestre} error={fieldError('semestre')}>
                <select id="tramite-semestre" data-field="semestre" value={data.semestre} onChange={(event) => set('semestre', event.target.value)} aria-invalid={errors.semestre ? true : undefined} aria-describedby={describedBy('semestre')} required>
                  {SEMESTRES.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </Field>
              <fieldset className="module-fieldset" aria-describedby={errors.formato ? 'tramite-formato-error' : undefined}>
                <legend>{LABELS.formato}</legend>
                {FORMATOS.map((item, index) => (
                  <label key={item.value} className="module-option">
                    <input type="radio" name="formato" value={item.value} data-field={index === 0 ? 'formato' : undefined} id={index === 0 ? 'tramite-formato' : undefined} checked={data.formato === item.value} onChange={() => set('formato', item.value)} aria-invalid={errors.formato ? true : undefined} required />
                    <span>{item.label}<small>{item.help}</small></span>
                  </label>
                ))}
                {fieldError('formato')}
              </fieldset>
              <Field name="motivo" label={LABELS.motivo} error={fieldError('motivo')}>
                <textarea id="tramite-motivo" data-field="motivo" value={data.motivo} onChange={(event) => set('motivo', event.target.value)} aria-invalid={errors.motivo ? true : undefined} aria-describedby={describedBy('motivo', true)} required maxLength={300} />
                <p id="tramite-motivo-help" className="module-help">Ejemplo: «Para postular a una beca». Máximo 300 caracteres ({300 - data.motivo.length} disponibles).</p>
                <BrailleKeyboard toggleId="tramite-teclado-braille" fieldLabel={LABELS.motivo} value={data.motivo} onChange={(value) => set('motivo', value)} maxLength={300} />
              </Field>
            </>}

            {step === 3 && <>
              <p className="module-note">Revisa tus datos. Si algo no es correcto, usa «Corregir» para volver al paso correspondiente; no perderás lo que ya escribiste.</p>
              <SummaryBlock title="Datos del estudiante" onEdit={() => goTo(1)} rows={STEP_FIELDS[1].map((name) => [LABELS[name], String(data[name])])} />
              <SummaryBlock title="Detalles de la constancia" onEdit={() => goTo(2)} rows={[[LABELS.semestre, data.semestre], [LABELS.formato, FORMATOS.find((item) => item.value === data.formato)?.label ?? ''], [LABELS.motivo, data.motivo]]} />
              <div className="module-field">
                <label className="module-option">
                  <input type="checkbox" id="tramite-declaracion" data-field="declaracion" checked={data.declaracion} onChange={(event) => set('declaracion', event.target.checked)} aria-invalid={errors.declaracion ? true : undefined} aria-describedby={describedBy('declaracion')} required />
                  <span>Declaro que los datos son correctos y autorizo su uso solo para emitir esta constancia (Ley N.° 29733).</span>
                </label>
                {fieldError('declaracion')}
              </div>
            </>}

            <div className="module-actions tramite-actions">
              {step > 1 && <button type="button" className="module-button module-button--secondary" onClick={() => goTo((step - 1) as Step)}><ArrowLeft size={18} aria-hidden="true" />Volver al paso {step - 1}</button>}
              {step < 3
                ? <button type="submit" className="module-button">Continuar al paso {step + 1}<ArrowRight size={18} aria-hidden="true" /></button>
                : <button type="submit" className="module-button" disabled={busy} aria-describedby="tramite-send-help"><Send size={18} aria-hidden="true" />{busy ? 'Enviando…' : 'Confirmar y enviar solicitud'}</button>}
            </div>
            {step === 3 && <p id="tramite-send-help" className="module-help">Al confirmar recibirás un código de seguimiento.</p>}
          </form>
        </section>
      )}
    </div>
  )
}

function Field({ name, label, error, children }: { name: FieldName; label: string; error: ReactNode; children: ReactNode }) {
  return (
    <div className="module-field">
      <label htmlFor={`tramite-${name}`}>{label}</label>
      {children}
      {error}
    </div>
  )
}

function SummaryBlock({ title, rows, onEdit }: { title: string; rows: [string, string][]; onEdit: () => void }) {
  return (
    <section className="tramite-review" aria-label={title}>
      <div className="tramite-review-heading">
        <h3>{title}</h3>
        <button type="button" className="module-button module-button--secondary" onClick={onEdit}><Pencil size={16} aria-hidden="true" />Corregir<span className="screen-reader-only"> {title.toLowerCase()}</span></button>
      </div>
      <dl className="tramite-summary">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Sin completar'}</dd></div>)}
      </dl>
    </section>
  )
}

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Download, Mic, MicOff, RotateCw, Send } from 'lucide-react'
import { useAuth } from '../../context/auth-context'
import LoginRequired from '../../components/auth/LoginRequired'
import { useDictation } from '../../hooks/useDictation'
import { campusPoints } from '../../lib/campus-routes'
import { barrierCategories, barrierStates, createBarrierReport, downloadFile, friendlyError, getBarrierReports, omapedCsv, updateBarrierState, type BarrierCategory, type BarrierReport } from '../../lib/modulos-data'
import '../sections.css'
import '../modulos.css'

type Position = { latitud: number; longitud: number; precision_m: number } | null
const formatDateTime = (value: string) => new Date(value).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' })
const code = (report: BarrierReport) => report.id.slice(0, 8).toUpperCase()

function locate(): Promise<Position> {
  if (!('geolocation' in navigator)) return Promise.resolve(null)
  return new Promise((resolve) => navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve({ latitud: coords.latitude, longitud: coords.longitude, precision_m: coords.accuracy }),
    () => resolve(null), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
  ))
}

export default function Barreras() {
  const { user, loading, role } = useAuth()
  const [reports, setReports] = useState<BarrierReport[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    getBarrierReports(controller.signal).then((data) => { setLoadError(''); setReports(data) }).catch((reason) => { if (!controller.signal.aborted) { setReports([]); setLoadError(friendlyError(reason, 'No se pudieron cargar los reportes.')) } })
    return () => controller.abort()
  }, [user, retry])

  if (loading) return <p className="module-status" role="status">Comprobando tu sesión…</p>
  if (!user) return <div className="module-page"><p className="section-page-intro">Registra por voz o por escrito las barreras que encuentres. El reporte llega a la oficina responsable y los de vía pública se envían a la OMAPED.</p><LoginRequired title="Reporte de barreras" reason="Inicia sesión para registrar un reporte y hacer seguimiento a su atención." /></div>

  const isStaff = role === 'master'
  return (
    <div className="module-page">
      <p className="section-page-intro">Registra por voz o por escrito las barreras que encuentres. El reporte llega a la oficina responsable según su categoría y los de vía pública se exportan como informe para la OMAPED Huancayo.</p>
      <div className="module-columns">
        <ReportForm onCreated={() => setRetry((value) => value + 1)} />
        {!isStaff && <section className="module-section" aria-labelledby="my-reports-title" aria-busy={reports === null}>
          <h2 id="my-reports-title">Mis reportes</h2>
          <ReportsTable reports={reports} error={loadError} onRetry={() => { setReports(null); setRetry(retry + 1) }} caption="Reportes que registraste y su estado de atención" />
        </section>}
      </div>
      {isStaff && <StaffReports reports={reports} error={loadError} onRetry={() => { setReports(null); setRetry(retry + 1) }} onChange={setReports} />}
    </div>
  )
}

function ReportForm({ onCreated }: { onCreated: () => void }) {
  const [category, setCategory] = useState<BarrierCategory | ''>('')
  const [description, setDescription] = useState('')
  const [place, setPlace] = useState('')
  const [attachLocation, setAttachLocation] = useState(true)
  const [usedVoice, setUsedVoice] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<'category' | 'description' | 'place', string>>>({})
  const [status, setStatus] = useState<{ text: string; kind: 'ok' | 'error' | '' }>({ text: '', kind: '' })
  const [busy, setBusy] = useState(false)
  const categoryRef = useRef<HTMLInputElement>(null)
  const descriptionRef = useRef<HTMLTextAreaElement>(null)
  const placeRef = useRef<HTMLInputElement>(null)
  const append = useCallback((text: string) => { setDescription((previous) => `${previous}${previous && !previous.endsWith(' ') ? ' ' : ''}${text}`.slice(0, 2000)); setUsedVoice(true) }, [])
  const dictation = useDictation(append)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (dictation.listening) dictation.stop()
    const next: typeof errors = {}
    if (!category) next.category = 'Elige la categoría de la barrera.'
    if (description.trim().length < 10) next.description = 'Describe la barrera con al menos 10 caracteres.'
    if (place.trim().length < 3) next.place = 'Indica el lugar donde está la barrera.'
    setErrors(next)
    if (Object.keys(next).length) {
      setStatus({ text: `El reporte no se envió: revisa ${Object.keys(next).length === 1 ? 'el campo marcado' : `los ${Object.keys(next).length} campos marcados`}.`, kind: 'error' })
      requestAnimationFrame(() => (next.category ? categoryRef : next.description ? descriptionRef : placeRef).current?.focus())
      return
    }
    setBusy(true)
    let position: Position = null
    if (attachLocation) { setStatus({ text: 'Obteniendo tu ubicación…', kind: '' }); position = await locate() }
    setStatus({ text: 'Enviando el reporte…', kind: '' })
    try {
      const report = await createBarrierReport({ categoria: category as BarrierCategory, descripcion: description.trim(), lugar: place.trim(), dictado_por_voz: usedVoice, latitud: position?.latitud ?? null, longitud: position?.longitud ?? null, precision_m: position?.precision_m ?? null })
      setStatus({ text: `Reporte ${code(report)} enviado a ${report.oficina_responsable}.${attachLocation ? position ? ' Se adjuntó tu ubicación.' : ' No se pudo obtener tu ubicación; se envió con el lugar que escribiste.' : ''}`, kind: 'ok' })
      setCategory(''); setDescription(''); setPlace(''); setUsedVoice(false)
      onCreated()
    } catch (reason) {
      setStatus({ text: friendlyError(reason, 'No se pudo enviar el reporte. Inténtalo nuevamente.'), kind: 'error' })
    } finally { setBusy(false) }
  }

  return (
    <section className="module-panel" aria-labelledby="report-form-title">
      <h2 id="report-form-title">Nuevo reporte</h2>
      <form className="module-form" onSubmit={submit} noValidate>
        <fieldset className="module-fieldset" aria-describedby={errors.category ? 'report-category-error' : undefined}>
          <legend>Categoría</legend>
          {(Object.entries(barrierCategories) as [BarrierCategory, (typeof barrierCategories)[BarrierCategory]][]).map(([id, item], index) => (
            <label className="module-option" key={id}><input ref={index === 0 ? categoryRef : undefined} type="radio" name="report-category" value={id} checked={category === id} onChange={() => setCategory(id)} aria-invalid={errors.category ? true : undefined} /><span>{item.label}<small>Se envía a: {item.office}</small></span></label>
          ))}
          {errors.category && <p id="report-category-error" className="module-error">{errors.category}</p>}
        </fieldset>
        <div className="module-field">
          <label htmlFor="report-description">Descripción de la barrera</label>
          <textarea ref={descriptionRef} id="report-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} required aria-invalid={errors.description ? true : undefined} aria-describedby={`report-description-help${errors.description ? ' report-description-error' : ''}`} />
          <p id="report-description-help" className="module-help">Qué encontraste y cómo te afecta. Puedes dictarlo por voz y corregirlo con el teclado.</p>
          {errors.description && <p id="report-description-error" className="module-error">{errors.description}</p>}
          {dictation.supported && <div className="module-actions">
            <button type="button" className="module-button module-button--secondary" aria-pressed={dictation.listening} onClick={dictation.listening ? dictation.stop : dictation.start} disabled={busy}>
              {dictation.listening ? <><MicOff size={18} aria-hidden="true" />Detener dictado</> : <><Mic size={18} aria-hidden="true" />Dictar descripción por voz</>}
            </button>
          </div>}
          <p className="module-status" role="status" aria-live="polite">{dictation.supported ? dictation.message : 'El dictado por voz no está disponible en este navegador. Puedes usar el dictado del teclado de tu celular.'}</p>
        </div>
        <div className="module-field">
          <label htmlFor="report-place">Lugar</label>
          <input ref={placeRef} id="report-place" list="report-place-options" value={place} onChange={(event) => setPlace(event.target.value)} maxLength={200} required autoComplete="off" aria-invalid={errors.place ? true : undefined} aria-describedby={`report-place-help${errors.place ? ' report-place-error' : ''}`} />
          <datalist id="report-place-options">{campusPoints.map((point) => <option key={point.id} value={point.nombre} />)}</datalist>
          <p id="report-place-help" className="module-help">Por ejemplo: «Facultad de Ingeniería de Sistemas, segundo piso» o «cruce de la Av. Mariscal Castilla».</p>
          {errors.place && <p id="report-place-error" className="module-error">{errors.place}</p>}
        </div>
        <label className="module-option"><input type="checkbox" checked={attachLocation} onChange={(event) => setAttachLocation(event.target.checked)} /><span>Adjuntar mi ubicación automáticamente al enviar<small>El navegador te pedirá permiso. Solo se guarda con este reporte.</small></span></label>
        <div className="module-actions"><button type="submit" className="module-button" disabled={busy}><Send size={18} aria-hidden="true" />{busy ? 'Enviando reporte…' : 'Enviar reporte'}</button></div>
        <p className={`module-status${status.kind ? ` module-status--${status.kind}` : ''}`} role="status" aria-live="polite" aria-atomic="true">{status.text}</p>
      </form>
    </section>
  )
}

function ReportsTable({ reports, error, onRetry, caption, renderState }: { reports: BarrierReport[] | null; error: string; onRetry: () => void; caption: string; renderState?: (report: BarrierReport) => ReactNode }) {
  if (reports === null) return <p className="module-status" role="status">Cargando reportes…</p>
  if (error) return <div className="module-status module-status--error" role="alert"><p className="module-status">{error}</p><button type="button" className="module-button module-button--secondary" onClick={onRetry}><RotateCw size={18} aria-hidden="true" />Reintentar la carga de reportes</button></div>
  if (!reports.length) return <p className="module-note">No hay reportes registrados.</p>
  return (
    <div className="module-table-wrap">
      <table className="module-table">
        <caption>{caption}</caption>
        <thead><tr><th scope="col">Código</th><th scope="col">Fecha</th><th scope="col">Categoría y lugar</th><th scope="col">Oficina responsable</th><th scope="col">Estado</th></tr></thead>
        <tbody>{reports.map((report) => <tr key={report.id}>
          <th scope="row">{code(report)}</th>
          <td>{formatDateTime(report.created_at)}</td>
          <td>{barrierCategories[report.categoria].label.split(':')[0]}. {report.lugar}<br />{report.descripcion}{report.latitud !== null && <><br /><a className="section-action" href={`https://www.openstreetmap.org/?mlat=${report.latitud}&mlon=${report.longitud}#map=19/${report.latitud}/${report.longitud}`} target="_blank" rel="noopener noreferrer">Ver ubicación del reporte {code(report)} en el mapa (nueva pestaña)</a></>}</td>
          <td>{report.oficina_responsable}</td>
          <td>{renderState ? renderState(report) : barrierStates[report.estado]}</td>
        </tr>)}</tbody>
      </table>
    </div>
  )
}

function StaffReports({ reports, error, onRetry, onChange }: { reports: BarrierReport[] | null; error: string; onRetry: () => void; onChange: (reports: BarrierReport[]) => void }) {
  const [office, setOffice] = useState('')
  const [status, setStatus] = useState('')
  const offices = [...new Set(Object.values(barrierCategories).map((item) => item.office))]
  const visible = (reports ?? []).filter((report) => !office || report.oficina_responsable === office)
  const publicCount = (reports ?? []).filter((report) => report.via_publica).length

  async function change(report: BarrierReport, estado: BarrierReport['estado']) {
    try {
      await updateBarrierState(report.id, estado)
      onChange((reports ?? []).map((item) => item.id === report.id ? { ...item, estado } : item))
      setStatus(`Reporte ${code(report)} marcado como ${barrierStates[estado].toLowerCase()}.`)
    } catch (reason) { setStatus(friendlyError(reason, 'No se pudo actualizar el estado.')) }
  }

  return (
    <section className="module-panel module-panel--staff" aria-labelledby="staff-reports-title">
      <h2 id="staff-reports-title">Gestión de reportes por oficina</h2>
      <div className="module-actions">
        <div className="module-field" style={{ minWidth: 280 }}>
          <label htmlFor="office-filter">Oficina responsable</label>
          <select id="office-filter" value={office} onChange={(event) => setOffice(event.target.value)}><option value="">Todas las oficinas</option>{offices.map((item) => <option key={item}>{item}</option>)}</select>
        </div>
        <button type="button" className="module-button module-button--secondary" disabled={!publicCount} onClick={() => { downloadFile(`informe-omaped-${new Date().toISOString().slice(0, 10)}.csv`, omapedCsv(reports ?? []), 'text/csv;charset=utf-8'); setStatus(`Informe para la OMAPED descargado con ${publicCount} ${publicCount === 1 ? 'reporte' : 'reportes'} de vía pública.`) }}>
          <Download size={18} aria-hidden="true" />Exportar informe para la OMAPED ({publicCount} de vía pública)
        </button>
      </div>
      <p className="module-status" role="status" aria-live="polite">{status}</p>
      <ReportsTable reports={reports === null ? null : visible} error={error} onRetry={onRetry} caption={`${visible.length} reportes${office ? ` de ${office}` : ''}`} renderState={(report) => (
        <><label className="screen-reader-only" htmlFor={`state-${report.id}`}>Estado del reporte {code(report)}</label>
          <select id={`state-${report.id}`} value={report.estado} onChange={(event) => change(report, event.target.value as BarrierReport['estado'])}>{Object.entries(barrierStates).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></>
      )} />
    </section>
  )
}

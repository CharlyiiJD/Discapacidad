import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CheckCheck, Download, Printer, RotateCw, Send } from 'lucide-react'
import { useAuth } from '../../context/auth-context'
import LoginRequired from '../../components/auth/LoginRequired'
import { ENROLLMENT_PERIOD, getEnrollments, getSchedules } from '../../lib/student-data'
import { acknowledgeNotice, adjustmentOptions, createAdjustment, downloadFile, friendlyError, getMyAdjustment, getTeacherNotices, withdrawAdjustment, type AdjustmentKey, type AdjustmentNotice, type AdjustmentRequest } from '../../lib/modulos-data'
import '../sections.css'
import '../modulos.css'

type Course = { curso_id: string; curso_nombre: string; docente: string }
const formatDateTime = (value: string) => new Date(value).toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' })
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)

function constanciaHtml(request: AdjustmentRequest, notices: AdjustmentNotice[], student: string) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Constancia ${request.codigo_constancia} · Ajustes razonables UNCP</title>
<style>body{font-family:Arial,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;color:#1f2933;line-height:1.7}h1{color:#135034;font-size:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #6b7886;padding:8px;text-align:left}th{background:#e6f6ef}</style></head><body>
<h1>Constancia de solicitud de ajustes razonables</h1>
<p><strong>Universidad Nacional del Centro del Perú</strong> · UNCP Accesible</p>
<dl><dt><strong>Código de constancia</strong></dt><dd>${escapeHtml(request.codigo_constancia)}</dd><dt><strong>Estudiante</strong></dt><dd>${escapeHtml(student)}</dd><dt><strong>Fecha de registro</strong></dt><dd>${escapeHtml(formatDateTime(request.created_at))}</dd><dt><strong>Consentimiento informado</strong></dt><dd>Otorgado el ${escapeHtml(formatDateTime(request.consentimiento_en))} (Ley N.° 29733)</dd></dl>
<h2>Ajustes solicitados</h2><ul>${request.ajustes.map((key) => `<li>${escapeHtml(adjustmentOptions[key] ?? key)}</li>`).join('')}</ul>
<h2>Docentes notificados</h2>${notices.length ? `<table><caption>Notificaciones enviadas por curso</caption><thead><tr><th scope="col">Curso</th><th scope="col">Docente</th><th scope="col">Estado</th></tr></thead><tbody>${notices.map((notice) => `<tr><td>${escapeHtml(notice.curso_nombre)}</td><td>${escapeHtml(notice.docente)}</td><td>${notice.leida_en ? `Leída el ${escapeHtml(formatDateTime(notice.leida_en))}` : `Enviada el ${escapeHtml(formatDateTime(notice.created_at))}`}</td></tr>`).join('')}</tbody></table>` : '<p>No había cursos matriculados al momento del registro.</p>'}
<p>Esta constancia queda registrada para la Defensoría Universitaria. El detalle personal de la solicitud no se comparte con los docentes.</p></body></html>`
}

export default function Ajustes() {
  const { user, loading, role } = useAuth()
  if (loading) return <p className="module-status" role="status">Comprobando tu sesión…</p>
  const intro = <p className="section-page-intro">Registra una sola vez los ajustes que necesitas para tus clases y evaluaciones. Se notifican a cada docente de tus cursos y queda una constancia para la Defensoría Universitaria.</p>
  if (!user) return <div className="module-page">{intro}<LoginRequired title="Ajustes razonables" reason="Inicia sesión para registrar tus ajustes razonables y consultar tu constancia." /></div>
  return <div className="module-page">{intro}{role === 'docente' || role === 'master' ? <TeacherInbox isMaster={role === 'master'} /> : <StudentAdjustments />}</div>
}

function StudentAdjustments() {
  const { user } = useAuth()
  const [state, setState] = useState<{ request: AdjustmentRequest | null; notices: AdjustmentNotice[] } | null>(null)
  const [courses, setCourses] = useState<Course[] | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const student = [user?.user_metadata.nombre, user?.user_metadata.apellidos].filter((part) => typeof part === 'string' && part).join(' ') || user?.email || 'Estudiante'

  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    getMyAdjustment(controller.signal).then((data) => { setError(''); setState(data) }).catch((reason) => { if (!controller.signal.aborted) { setState({ request: null, notices: [] }); setError(friendlyError(reason, 'No se pudo consultar tu solicitud.')) } })
    getEnrollments(user.id, controller.signal, ENROLLMENT_PERIOD).then(async (enrollments) => {
      const schedules = await getSchedules([...new Set(enrollments.map((item) => item.curso_id))], controller.signal)
      if (!controller.signal.aborted) setCourses(enrollments.map((item) => ({ curso_id: item.curso_id, curso_nombre: item.curso?.nombre ?? 'Curso sin nombre', docente: schedules.find((schedule) => schedule.curso_id === item.curso_id && schedule.docente)?.docente ?? 'Docente por asignar' })))
    }).catch(() => { if (!controller.signal.aborted) setCourses([]) })
    return () => controller.abort()
  }, [user, retry])

  if (state === null) return <p className="module-status" role="status">Cargando tu información…</p>
  if (error) return <div className="module-status module-status--error" role="alert"><p className="module-status">{error}</p><button type="button" className="module-button module-button--secondary" onClick={() => { setState(null); setRetry(retry + 1) }}><RotateCw size={18} aria-hidden="true" />Reintentar</button></div>
  return state.request
    ? <Constancia request={state.request} notices={state.notices} student={student} onWithdrawn={() => setState({ request: null, notices: [] })} />
    : <AdjustmentForm courses={courses} onCreated={setState} />
}

function AdjustmentForm({ courses, onCreated }: { courses: Course[] | null; onCreated: (value: { request: AdjustmentRequest; notices: AdjustmentNotice[] }) => void }) {
  const [selected, setSelected] = useState<AdjustmentKey[]>([])
  const [detail, setDetail] = useState('')
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<'ajustes' | 'consent', string>>>({})
  const [status, setStatus] = useState({ text: '', kind: '' as 'ok' | 'error' | '' })
  const [busy, setBusy] = useState(false)
  const firstOption = useRef<HTMLInputElement>(null)
  const consentRef = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next: typeof errors = {}
    if (!selected.length) next.ajustes = 'Elige al menos un ajuste.'
    if (!consent) next.consent = 'Para registrar tu solicitud debes otorgar tu consentimiento.'
    setErrors(next)
    if (Object.keys(next).length) { setStatus({ text: 'La solicitud no se envió: revisa los campos marcados.', kind: 'error' }); requestAnimationFrame(() => (next.ajustes ? firstOption : consentRef).current?.focus()); return }
    setBusy(true)
    setStatus({ text: 'Registrando tu solicitud y notificando a tus docentes…', kind: '' })
    try {
      const result = await createAdjustment({ ajustes: selected, detalle: detail, courses: courses ?? [] })
      onCreated(result)
    } catch (reason) {
      setStatus({ text: friendlyError(reason, 'No se pudo registrar tu solicitud. Inténtalo nuevamente.'), kind: 'error' })
      setBusy(false)
    }
  }

  return (
    <div className="module-columns">
      <section className="module-panel" aria-labelledby="adjustment-form-title">
        <h2 id="adjustment-form-title">Registrar mis ajustes</h2>
        <form className="module-form" onSubmit={submit} noValidate>
          <fieldset className="module-fieldset" aria-describedby={errors.ajustes ? 'adjustments-error' : undefined}>
            <legend>¿Qué ajustes necesitas?</legend>
            {(Object.entries(adjustmentOptions) as [AdjustmentKey, string][]).map(([key, label], index) => (
              <label className="module-option" key={key}><input ref={index === 0 ? firstOption : undefined} type="checkbox" checked={selected.includes(key)} aria-invalid={errors.ajustes ? true : undefined} onChange={(event) => setSelected((previous) => event.target.checked ? [...previous, key] : previous.filter((item) => item !== key))} /><span>{label}</span></label>
            ))}
            {errors.ajustes && <p id="adjustments-error" className="module-error">{errors.ajustes}</p>}
          </fieldset>
          <div className="module-field">
            <label htmlFor="adjustment-detail">Detalle del apoyo (opcional)</label>
            <textarea id="adjustment-detail" value={detail} onChange={(event) => setDetail(event.target.value)} maxLength={1000} aria-describedby="adjustment-detail-help" data-speech-sensitive="" />
            <p id="adjustment-detail-help" className="module-help">Describe solo el apoyo que necesitas. No incluyas diagnósticos ni información médica. Este detalle no se envía a los docentes.</p>
          </div>
          <div className="privacy-notice" id="privacy-notice">
            <h3>Protección de tus datos (Ley N.° 29733)</h3>
            <ul>
              <li><strong>Finalidad:</strong> aplicar tus ajustes en clases y evaluaciones.</li>
              <li><strong>Quién lo ve:</strong> tus docentes reciben solo la lista de ajustes; el detalle lo ven tú y la Defensoría Universitaria.</li>
              <li><strong>Tus derechos:</strong> puedes consultar tu constancia y retirar tu solicitud en cualquier momento desde esta página.</li>
            </ul>
          </div>
          <div className="module-field">
            <label className="module-option"><input ref={consentRef} type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required aria-invalid={errors.consent ? true : undefined} aria-describedby={`privacy-notice${errors.consent ? ' consent-error' : ''}`} /><span>Autorizo el tratamiento de estos datos para la finalidad descrita</span></label>
            {errors.consent && <p id="consent-error" className="module-error">{errors.consent}</p>}
          </div>
          <div className="module-actions"><button type="submit" className="module-button" disabled={busy}><Send size={18} aria-hidden="true" />{busy ? 'Registrando…' : 'Registrar y notificar a mis docentes'}</button></div>
          <p className={`module-status${status.kind ? ` module-status--${status.kind}` : ''}`} role="status" aria-live="polite">{status.text}</p>
        </form>
      </section>
      <section className="module-section" aria-labelledby="teachers-title" aria-busy={courses === null}>
        <h2 id="teachers-title">Docentes que serán notificados</h2>
        {courses === null ? <p className="module-status" role="status">Cargando tus cursos de {ENROLLMENT_PERIOD}…</p> : courses.length ? <>
          <p className="module-note">Tus cursos matriculados en {ENROLLMENT_PERIOD}:</p>
          <ul className="module-list" role="list">{courses.map((course) => <li key={course.curso_id} className="module-card"><h3>{course.curso_nombre}</h3><p>Docente: {course.docente}</p></li>)}</ul>
        </> : <p className="module-note">No tienes cursos matriculados en {ENROLLMENT_PERIOD}. Tu constancia se registrará igualmente y podrás presentarla a tus docentes.</p>}
      </section>
    </div>
  )
}

function Constancia({ request, notices, student, onWithdrawn }: { request: AdjustmentRequest; notices: AdjustmentNotice[]; student: string; onWithdrawn: () => void }) {
  const [status, setStatus] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => { headingRef.current?.focus() }, [])

  async function withdraw() {
    if (!window.confirm('¿Retirar tu solicitud de ajustes? Tus docentes dejarán de verla como vigente. Podrás registrar una nueva después.')) return
    try { await withdrawAdjustment(request.id); onWithdrawn() } catch (reason) { setStatus(friendlyError(reason, 'No se pudo retirar la solicitud.')) }
  }

  return (
    <section className="module-panel" aria-labelledby="constancia-title">
      <h2 id="constancia-title" ref={headingRef} tabIndex={-1}>Tu constancia de ajustes razonables</h2>
      <p className="module-status module-status--ok">Solicitud vigente. Se notificó a {notices.length} {notices.length === 1 ? 'docente' : 'docentes'} y la constancia está registrada para la Defensoría Universitaria.</p>
      <dl className="module-meta" style={{ fontSize: 16 }}>
        <div><dt>Código:</dt><dd>{request.codigo_constancia}</dd></div>
        <div><dt>Registrada:</dt><dd>{formatDateTime(request.created_at)}</dd></div>
      </dl>
      <h3>Ajustes solicitados</h3>
      <ul>{request.ajustes.map((key) => <li key={key}>{adjustmentOptions[key] ?? key}</li>)}</ul>
      {notices.length > 0 && <div className="module-table-wrap"><table className="module-table">
        <caption>Notificaciones enviadas a tus docentes</caption>
        <thead><tr><th scope="col">Curso</th><th scope="col">Docente</th><th scope="col">Estado</th></tr></thead>
        <tbody>{notices.map((notice) => <tr key={notice.id}><th scope="row">{notice.curso_nombre}</th><td>{notice.docente}</td><td>{notice.leida_en ? `Leída el ${formatDateTime(notice.leida_en)}` : 'Enviada, pendiente de lectura'}</td></tr>)}</tbody>
      </table></div>}
      <div className="module-actions no-print">
        <button type="button" className="module-button" onClick={() => { downloadFile(`constancia-${request.codigo_constancia}.html`, constanciaHtml(request, notices, student), 'text/html;charset=utf-8'); setStatus('Constancia descargada.') }}><Download size={18} aria-hidden="true" />Descargar constancia</button>
        <button type="button" className="module-button module-button--secondary" onClick={() => window.print()}><Printer size={18} aria-hidden="true" />Imprimir constancia</button>
        <button type="button" className="module-button module-button--danger" onClick={withdraw}>Retirar mi solicitud</button>
      </div>
      <p className="module-status" role="status" aria-live="polite">{status}</p>
    </section>
  )
}

function TeacherInbox({ isMaster }: { isMaster: boolean }) {
  const [notices, setNotices] = useState<AdjustmentNotice[] | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getTeacherNotices(controller.signal).then((data) => { setError(''); setNotices(data) }).catch((reason) => { if (!controller.signal.aborted) { setNotices([]); setError(friendlyError(reason, 'No se pudieron cargar las notificaciones.')) } })
    return () => controller.abort()
  }, [retry])

  async function acknowledge(notice: AdjustmentNotice) {
    try {
      await acknowledgeNotice(notice.id)
      setNotices((previous) => (previous ?? []).map((item) => item.id === notice.id ? { ...item, leida_en: new Date().toISOString() } : item))
      setStatus(`Acuse registrado para ${notice.curso_nombre}.`)
    } catch (reason) { setStatus(friendlyError(reason, 'No se pudo registrar el acuse.')) }
  }

  return (
    <section className="module-section" aria-labelledby="inbox-title" aria-busy={notices === null}>
      <h2 id="inbox-title">{isMaster ? 'Ajustes razonables registrados (vista de Defensoría)' : 'Ajustes razonables de tus estudiantes'}</h2>
      <p className="module-note">Cada notificación indica los ajustes que debes aplicar en el curso. Por protección de datos no se muestran diagnósticos ni el detalle personal.</p>
      <p className="module-status" role="status" aria-live="polite">{status}</p>
      {notices === null ? <p className="module-status" role="status">Cargando notificaciones…</p>
        : error ? <div className="module-status module-status--error" role="alert"><p className="module-status">{error}</p><button type="button" className="module-button module-button--secondary" onClick={() => { setNotices(null); setRetry(retry + 1) }}><RotateCw size={18} aria-hidden="true" />Reintentar</button></div>
        : !notices.length ? <p className="module-note">No hay notificaciones de ajustes razonables.</p>
        : <div className="module-table-wrap"><table className="module-table">
          <caption>{notices.length} notificaciones de ajustes razonables</caption>
          <thead><tr><th scope="col">Curso</th><th scope="col">Docente</th><th scope="col">Ajustes a aplicar</th><th scope="col">Recibida</th><th scope="col">Acuse</th></tr></thead>
          <tbody>{notices.map((notice) => <tr key={notice.id}>
            <th scope="row">{notice.curso_nombre}</th><td>{notice.docente}</td>
            <td><ul style={{ margin: 0, paddingLeft: 18 }}>{notice.ajustes.map((key) => <li key={key}>{adjustmentOptions[key] ?? key}</li>)}</ul></td>
            <td>{formatDateTime(notice.created_at)}</td>
            <td>{notice.leida_en ? `Leída el ${formatDateTime(notice.leida_en)}` : <button type="button" className="module-button module-button--secondary" onClick={() => acknowledge(notice)}><CheckCheck size={18} aria-hidden="true" />Confirmar lectura de {notice.curso_nombre}</button>}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  )
}

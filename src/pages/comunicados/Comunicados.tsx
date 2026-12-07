import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BellRing, FileImage, RotateCw, ShieldAlert } from 'lucide-react'
import { useAuth } from '../../context/auth-context'
import { approveComunicado, deleteComunicado, friendlyError, getComunicados, oficinas, saveComunicado, type Comunicado, type ComunicadoInput } from '../../lib/modulos-data'
import { notificationsSupported, requestAlertNotifications } from '../../components/comunicados/phishing-notifications'
import '../sections.css'
import '../modulos.css'

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const formatDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })
const emptyForm = (): ComunicadoInput => ({ titulo: '', fecha: today(), oficina: oficinas[1], cuerpo: '', tipo: 'general', origen: 'texto' })

function ComunicadoArticle({ item }: { item: Comunicado }) {
  const titleId = `comunicado-${item.id}-titulo`
  return (
    <article className="module-card" id={`comunicado-${item.id}`} tabIndex={-1} aria-labelledby={titleId}>
      {item.tipo === 'phishing' && <p className="module-tag module-tag--alert"><ShieldAlert size={16} aria-hidden="true" />Alerta de seguridad: posible phishing</p>}
      {item.estado === 'borrador' && <p className="module-tag module-tag--draft">Borrador pendiente de aprobación{item.origen === 'ocr' ? ' · generado con OCR' : ''}</p>}
      <h3 id={titleId}>{item.titulo}</h3>
      <dl className="module-meta">
        <div><dt>Fecha:</dt><dd><time dateTime={item.fecha}>{formatDate(item.fecha)}</time></dd></div>
        <div><dt>Oficina:</dt><dd>{item.oficina}</dd></div>
      </dl>
      {item.cuerpo.split(/\n{2,}|\r\n\r\n/).map((paragraph, index) => <p key={index}>{paragraph.trim()}</p>)}
    </article>
  )
}

export default function Comunicados() {
  const { user, role } = useAuth()
  const isStaff = role === 'master'
  const [items, setItems] = useState<Comunicado[] | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [filter, setFilter] = useState<'todos' | 'phishing' | 'general'>('todos')
  const [notifyStatus, setNotifyStatus] = useState('')
  const [permission, setPermission] = useState(() => notificationsSupported() ? Notification.permission : 'unsupported')

  useEffect(() => {
    const controller = new AbortController()
    getComunicados(controller.signal, isStaff).then((data) => {
      setError('')
      setItems(data)
      const target = window.location.hash.split('/')[1]
      if (target) requestAnimationFrame(() => document.getElementById(`comunicado-${target}`)?.focus())
    }).catch((reason) => { if (!controller.signal.aborted) { setItems([]); setError(friendlyError(reason, 'No se pudieron cargar los comunicados. Inténtalo nuevamente.')) } })
    return () => controller.abort()
  }, [isStaff, retry])

  const published = (items ?? []).filter((item) => item.estado === 'publicado' && (filter === 'todos' || item.tipo === filter))
  const drafts = (items ?? []).filter((item) => item.estado === 'borrador')

  async function enableNotifications() {
    const result = await requestAlertNotifications()
    setPermission(result)
    setNotifyStatus(result === 'granted' ? 'Notificaciones activadas. Te avisaremos cuando se publique una alerta de phishing.' : result === 'denied' ? 'El navegador bloqueó las notificaciones. Puedes permitirlas desde la configuración del sitio. Las alertas seguirán apareciendo al inicio de la página.' : 'Tu navegador no admite notificaciones. Las alertas aparecerán al inicio de la página.')
  }

  return (
    <div className="module-page">
      <p className="section-page-intro">Comunicados oficiales publicados como texto: título, fecha, oficina y contenido completo, legibles con NVDA, TalkBack y VoiceOver.</p>

      <section className="module-section" aria-labelledby="alert-settings-title">
        <h2 id="alert-settings-title">Alertas de phishing</h2>
        <p className="module-note">Cuando la universidad detecta correos o mensajes fraudulentos publica una alerta. Además de mostrarse al inicio de cada página, puede llegarte como notificación del sistema.</p>
        <div className="module-actions">
          <button type="button" className="module-button module-button--secondary" onClick={enableNotifications} disabled={permission === 'granted' || permission === 'unsupported'} aria-describedby="alert-permission">
            <BellRing size={18} aria-hidden="true" />{permission === 'granted' ? 'Notificaciones de alertas activadas' : 'Activar notificaciones de alertas'}
          </button>
          <p id="alert-permission" className="module-help">{permission === 'unsupported' ? 'Este navegador no admite notificaciones.' : permission === 'granted' ? 'Estado: activadas.' : permission === 'denied' ? 'Estado: bloqueadas por el navegador.' : 'Estado: desactivadas.'}</p>
        </div>
        <p className="module-status" role="status" aria-live="polite">{notifyStatus}</p>
      </section>

      <section className="module-section" aria-labelledby="published-title" aria-busy={items === null}>
        <h2 id="published-title">Comunicados publicados</h2>
        <div className="module-field" style={{ maxWidth: 360 }}>
          <label htmlFor="comunicados-filter">Mostrar</label>
          <select id="comunicados-filter" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
            <option value="todos">Todos los comunicados</option>
            <option value="phishing">Solo alertas de phishing</option>
            <option value="general">Solo comunicados generales</option>
          </select>
        </div>
        <p className="module-status" role="status" aria-live="polite" aria-atomic="true">{items === null ? 'Cargando comunicados…' : error ? '' : published.length === 1 ? '1 comunicado.' : `${published.length} comunicados.`}</p>
        {error && <div className="module-status module-status--error" role="alert"><p className="module-status">{error}</p><button type="button" className="module-button module-button--secondary" onClick={() => { setItems(null); setRetry(retry + 1) }}><RotateCw size={18} aria-hidden="true" />Reintentar la carga de comunicados</button></div>}
        {published.length > 0 && <ul className="module-list" role="list">{published.map((item) => <li key={item.id}><ComunicadoArticle item={item} /></li>)}</ul>}
      </section>

      {user && isStaff && <StaffPanel drafts={drafts} onChange={() => setRetry((value) => value + 1)} />}
    </div>
  )
}

function StaffPanel({ drafts, onChange }: { drafts: Comunicado[]; onChange: () => void }) {
  const [form, setForm] = useState<ComunicadoInput>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [reviewed, setReviewed] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<'titulo' | 'cuerpo' | 'revision', string>>>({})
  const [status, setStatus] = useState<{ text: string; kind: 'ok' | 'error' | '' }>({ text: '', kind: '' })
  const [ocrStatus, setOcrStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const reviewRef = useRef<HTMLInputElement>(null)
  const set = <K extends keyof ComunicadoInput>(key: K, value: ComunicadoInput[K]) => setForm((previous) => ({ ...previous, [key]: value }))

  async function runOcr() {
    const file = fileRef.current?.files?.[0]
    if (!file) { setOcrStatus('Selecciona primero una imagen del comunicado.'); fileRef.current?.focus(); return }
    if (!file.type.startsWith('image/')) { setOcrStatus('El archivo debe ser una imagen (PNG, JPG o WEBP).'); return }
    setBusy(true)
    setOcrStatus('Preparando el reconocimiento de texto. La primera vez puede tardar unos segundos.')
    try {
      const { createWorker } = await import('tesseract.js')
      let lastAnnounced = -1
      const worker = await createWorker('spa', 1, {
        logger: (message) => {
          if (message.status !== 'recognizing text') return
          const percent = Math.floor(message.progress * 4) * 25
          if (percent !== lastAnnounced) { lastAnnounced = percent; setOcrStatus(`Reconociendo texto: ${percent} %`) }
        },
      })
      const { data } = await worker.recognize(file)
      await worker.terminate()
      const text = data.text.replace(/[ \t]+\n/g, '\n').replace(/\n(?!\n)/g, ' ').replace(/ {2,}/g, ' ').trim()
      if (!text) { setOcrStatus('No se reconoció texto en la imagen. Escribe el comunicado manualmente.'); return }
      setForm((previous) => ({ ...previous, cuerpo: text, origen: 'ocr', titulo: previous.titulo || text.split(/[.\n]/)[0].slice(0, 120) }))
      setReviewed(false)
      setOcrStatus(`Borrador generado con OCR (${Math.round(data.confidence)} % de confianza). Revisa y corrige el título y el contenido antes de publicar.`)
      requestAnimationFrame(() => bodyRef.current?.focus())
    } catch {
      setOcrStatus('No se pudo procesar la imagen. Comprueba tu conexión e inténtalo nuevamente, o escribe el comunicado manualmente.')
    } finally { setBusy(false) }
  }

  function edit(draft: Comunicado) {
    setEditingId(draft.id)
    setForm({ titulo: draft.titulo, fecha: draft.fecha, oficina: draft.oficina, cuerpo: draft.cuerpo, tipo: draft.tipo, origen: draft.origen })
    setReviewed(false)
    setErrors({})
    setStatus({ text: `Editando el borrador «${draft.titulo}».`, kind: '' })
    requestAnimationFrame(() => titleRef.current?.focus())
  }

  async function submit(event: FormEvent<HTMLFormElement>, publish: boolean) {
    event.preventDefault()
    const next: typeof errors = {}
    if (form.titulo.trim().length < 5) next.titulo = 'Escribe un título de al menos 5 caracteres.'
    if (form.cuerpo.trim().length < 20) next.cuerpo = 'El contenido debe tener al menos 20 caracteres.'
    if (publish && form.origen === 'ocr' && !reviewed) next.revision = 'Confirma que revisaste el texto extraído con OCR antes de publicarlo.'
    setErrors(next)
    if (Object.keys(next).length) {
      setStatus({ text: `Revisa ${Object.keys(next).length === 1 ? 'el campo marcado' : 'los campos marcados'}.`, kind: 'error' })
      requestAnimationFrame(() => (next.titulo ? titleRef : next.cuerpo ? bodyRef : reviewRef).current?.focus())
      return
    }
    setBusy(true)
    setStatus({ text: publish ? 'Publicando…' : 'Guardando borrador…', kind: '' })
    const input = { ...form, titulo: form.titulo.trim(), cuerpo: form.cuerpo.trim() }
    try {
      if (editingId && publish) await approveComunicado(editingId, input)
      else if (!editingId) await saveComunicado(input, publish)
      else throw new Error('Este borrador ya está guardado. Publícalo o elimínalo.')
      setStatus({ text: publish ? `Comunicado «${input.titulo}» publicado.${input.tipo === 'phishing' ? ' Se envió como alerta a quienes activaron notificaciones.' : ''}` : 'Borrador guardado. Debe ser aprobado por una persona antes de publicarse.', kind: 'ok' })
      setForm(emptyForm()); setEditingId(null); setReviewed(false)
      if (fileRef.current) fileRef.current.value = ''
      onChange()
    } catch (reason) {
      setStatus({ text: friendlyError(reason, 'No se pudo guardar el comunicado. Inténtalo nuevamente.'), kind: 'error' })
    } finally { setBusy(false) }
  }

  async function remove(draft: Comunicado) {
    if (!window.confirm(`¿Eliminar el borrador «${draft.titulo}»? Esta acción no se puede deshacer.`)) return
    try { await deleteComunicado(draft.id); setStatus({ text: 'Borrador eliminado.', kind: 'ok' }); onChange() }
    catch (reason) { setStatus({ text: friendlyError(reason, 'No se pudo eliminar el borrador.'), kind: 'error' }) }
  }

  return (
    <section className="module-panel module-panel--staff" aria-labelledby="staff-title">
      <h2 id="staff-title">Gestión de comunicados</h2>
      <p className="module-note">Publica siempre el comunicado como texto. Si solo lo tienes como imagen, genera un borrador con OCR; una persona debe revisarlo y aprobarlo antes de publicarlo.</p>
      <div className="module-columns">
        <form className="module-form" noValidate onSubmit={(event) => submit(event, true)} aria-labelledby="staff-form-title">
          <h3 id="staff-form-title">{editingId ? 'Revisar y aprobar borrador' : 'Nuevo comunicado'}</h3>
          <div className="module-field">
            <label htmlFor="ocr-image">Imagen del comunicado (opcional)</label>
            <input ref={fileRef} id="ocr-image" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="ocr-image-help" disabled={busy} />
            <p id="ocr-image-help" className="module-help">Se extraerá el texto en español como borrador. La imagen no se publica.</p>
            <div className="module-actions"><button type="button" className="module-button module-button--secondary" onClick={runOcr} disabled={busy}><FileImage size={18} aria-hidden="true" />Extraer texto con OCR</button></div>
            <p className="module-status" role="status" aria-live="polite">{ocrStatus}</p>
          </div>
          <div className="module-field">
            <label htmlFor="comunicado-titulo">Título</label>
            <input ref={titleRef} id="comunicado-titulo" value={form.titulo} onChange={(event) => set('titulo', event.target.value)} maxLength={200} required aria-invalid={errors.titulo ? true : undefined} aria-describedby={errors.titulo ? 'comunicado-titulo-error' : undefined} />
            {errors.titulo && <p id="comunicado-titulo-error" className="module-error">{errors.titulo}</p>}
          </div>
          <div className="module-field">
            <label htmlFor="comunicado-fecha">Fecha</label>
            <input id="comunicado-fecha" type="date" value={form.fecha} onChange={(event) => set('fecha', event.target.value)} required />
          </div>
          <div className="module-field">
            <label htmlFor="comunicado-oficina">Oficina que emite</label>
            <select id="comunicado-oficina" value={form.oficina} onChange={(event) => set('oficina', event.target.value)}>{oficinas.map((office) => <option key={office}>{office}</option>)}</select>
          </div>
          <fieldset className="module-fieldset">
            <legend>Tipo de comunicado</legend>
            <label className="module-option"><input type="radio" name="comunicado-tipo" checked={form.tipo === 'general'} onChange={() => set('tipo', 'general')} /><span>General</span></label>
            <label className="module-option"><input type="radio" name="comunicado-tipo" checked={form.tipo === 'phishing'} onChange={() => set('tipo', 'phishing')} /><span>Alerta de phishing<small>Se mostrará como alerta y se enviará como notificación.</small></span></label>
          </fieldset>
          <div className="module-field">
            <label htmlFor="comunicado-cuerpo">Contenido completo</label>
            <textarea ref={bodyRef} id="comunicado-cuerpo" value={form.cuerpo} onChange={(event) => { set('cuerpo', event.target.value); setReviewed(false) }} maxLength={20000} required aria-invalid={errors.cuerpo ? true : undefined} aria-describedby={`comunicado-cuerpo-help${errors.cuerpo ? ' comunicado-cuerpo-error' : ''}`} />
            <p id="comunicado-cuerpo-help" className="module-help">Separa los párrafos con una línea en blanco.{form.origen === 'ocr' ? ' Texto obtenido con OCR: revísalo con atención.' : ''}</p>
            {errors.cuerpo && <p id="comunicado-cuerpo-error" className="module-error">{errors.cuerpo}</p>}
          </div>
          {form.origen === 'ocr' && <div className="module-field">
            <label className="module-option"><input ref={reviewRef} type="checkbox" checked={reviewed} onChange={(event) => setReviewed(event.target.checked)} aria-invalid={errors.revision ? true : undefined} aria-describedby={errors.revision ? 'ocr-review-error' : undefined} /><span>Revisé y corregí el texto extraído con OCR y apruebo su publicación</span></label>
            {errors.revision && <p id="ocr-review-error" className="module-error">{errors.revision}</p>}
          </div>}
          <div className="module-actions">
            <button type="submit" className="module-button" disabled={busy}>{editingId ? 'Aprobar y publicar' : 'Publicar comunicado'}</button>
            {!editingId && <button type="button" className="module-button module-button--secondary" disabled={busy} onClick={(event) => submit(event as unknown as FormEvent<HTMLFormElement>, false)}>Guardar como borrador</button>}
            {editingId && <button type="button" className="module-button module-button--secondary" disabled={busy} onClick={() => { setEditingId(null); setForm(emptyForm()); setStatus({ text: 'Edición cancelada.', kind: '' }) }}>Cancelar edición</button>}
          </div>
          <p className={`module-status${status.kind ? ` module-status--${status.kind}` : ''}`} role="status" aria-live="polite">{status.text}</p>
        </form>
        <section className="module-section" aria-labelledby="drafts-title">
          <h3 id="drafts-title">Borradores pendientes de aprobación ({drafts.length})</h3>
          {drafts.length ? <ul className="module-list" role="list">{drafts.map((draft) => <li key={draft.id}>
            <ComunicadoArticle item={draft} />
            <div className="module-actions" style={{ marginTop: 10 }}>
              <button type="button" className="module-button module-button--secondary" onClick={() => edit(draft)}>Revisar «{draft.titulo.slice(0, 40)}»</button>
              <button type="button" className="module-button module-button--danger" onClick={() => remove(draft)} aria-label={`Eliminar el borrador ${draft.titulo}`}>Eliminar</button>
            </div>
          </li>)}</ul> : <p className="module-note">No hay borradores pendientes.</p>}
        </section>
      </div>
    </section>
  )
}

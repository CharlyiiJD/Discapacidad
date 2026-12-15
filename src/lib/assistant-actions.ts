import { supabase } from './supabase'
import { ENROLLMENT_PERIOD, getEnrollments, getSchedules } from './student-data'
import { formatGrade, getStudentConsolidatedGrades, isComplete } from './grades-data'
import { weekDays } from './enrollment-utils'
import { parseAction, type AssistantAction } from '../../supabase/functions/_shared/assistant-contract'
import { activeContentDialog, describeFocus, readableText } from './speech-content'

export type ActionResult = { text: string; context: string; dismiss: boolean }
export const fieldNames: Record<string, string> = {
  'register-name': 'Nombre', 'register-surname': 'Apellidos', 'register-email': 'Correo electrónico',
  'register-password': 'Contraseña', 'register-confirmation': 'Confirmar contraseña',
  'login-email': 'Correo electrónico', 'login-password': 'Contraseña', 'contact-name': 'Nombre completo',
  'contact-email': 'Correo electrónico', 'contact-message': 'Mensaje de contacto',
}
export function currentAssistantPage() {
  const value = window.location.hash.slice(1) || 'inicio'
  const allowed = ['inicio', 'servicios', 'accesibilidad', 'biblioteca', 'contacto', 'comunicados', 'orientacion', 'barreras', 'ajustes', 'tramites', 'registro', 'iniciar-sesion', 'portal', 'portal/mis-cursos', 'portal/mis-notas', 'portal/mi-horario', 'portal/mis-creditos', 'portal/matricula']
  return allowed.includes(value) ? value : 'inicio'
}
const result = (text: string, dismiss = false, context = text): ActionResult => ({ text, dismiss, context })
const pageLabels: Record<string, string> = { accesibilidad: 'Accesibilidad y ayuda', comunicados: 'Comunicados', orientacion: 'Orientación en el campus', barreras: 'Reporte de barreras', ajustes: 'Ajustes razonables', tramites: 'Trámites, solicitud de constancia de estudios' }
const sectionTargets = {
  programas: ['inicio', 'programs-title', 'programas'], comunidad: ['inicio', 'community-title', 'comunidad'], noticias: ['inicio', 'news-title', 'noticias'], eventos: ['inicio', 'events-title', 'eventos'],
  'orientacion-academica': ['servicios', 'servicio-orientacion', 'orientación académica'], becas: ['servicios', 'servicio-becas', 'becas y oportunidades'], 'apoyo-estudiantes': ['servicios', 'servicio-apoyo', 'apoyo a estudiantes'], 'soporte-tecnologico': ['servicios', 'servicio-soporte', 'soporte tecnológico'], 'atencion-consultas': ['servicios', 'servicio-consultas', 'atención y consultas'],
  'herramientas-accesibles': ['accesibilidad', 'accessibility-modules-title', 'herramientas de accesibilidad'], 'recursos-accesibles': ['accesibilidad', 'accessibility-resources-title', 'recursos y apoyo'], 'preguntas-frecuentes': ['accesibilidad', 'accessibility-faq-title', 'preguntas frecuentes'],
  'alertas-phishing': ['comunicados', 'alert-settings-title', 'alertas de phishing'], 'comunicados-publicados': ['comunicados', 'published-title', 'comunicados publicados'],
  'atajos-teclado': ['accesibilidad', 'accessibility-shortcuts-title', 'los atajos de teclado'], 'criterios-wcag': ['accesibilidad', 'accessibility-wcag-title', 'los criterios WCAG aplicados'],
  'teclado-braille': ['tramites', 'tramite-teclado-braille', 'el trámite, en el botón del teclado Braille. Pulsa Enter para desplegarlo'],
} as const
export async function waitForElement(id: string, signal: AbortSignal): Promise<HTMLElement> {
  for (let attempt = 0; attempt < 40; attempt++) {
    signal.throwIfAborted()
    const element = document.getElementById(id)
    if (element && (element.getClientRects().length > 0 || element.matches('main'))) return element
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error('No se pudo abrir la sección solicitada. Inténtalo nuevamente.')
}
export function applyFieldValue(action: Extract<AssistantAction, { name: 'fill_form_field' }>) {
  const validated = parseAction(action)
  if (validated.name !== 'fill_form_field') throw new Error('Campo no autorizado.')
  const element = document.getElementById(validated.arguments.field)
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) || element.disabled || !element.getClientRects().length || element.closest('[inert]')) throw new Error('Ese campo no está disponible. Abre primero su formulario.')
  const value = validated.arguments.value
  if (element.maxLength > 0 && value.length > element.maxLength) throw new Error('El texto es demasiado largo para ese campo.')
  const prototype = element instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
  Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  element.dispatchEvent(new Event('change', { bubbles: true }))
  element.focus()
  return result(`Se completó el campo ${fieldNames[element.id]}. Revisa el dato antes de enviar el formulario.`, true, `Se completó un campo autorizado con confirmación local. No se envió el formulario.`)
}

export async function executeAssistantAction(input: AssistantAction, userId: string | undefined, signal: AbortSignal, back: () => string | null): Promise<ActionResult> {
  const action = parseAction(input)
  if (action.name === 'close_auth_dialog') {
    const dialog = document.querySelector('#auth-dialog[open]')
    if (!dialog || action.arguments.mode !== 'actual' && currentAssistantPage() !== action.arguments.mode) return result('Ese formulario no está abierto.')
    document.dispatchEvent(new Event('my-university:close-auth'))
    for (let attempt = 0; attempt < 40 && dialog.isConnected; attempt++) { signal.throwIfAborted(); await new Promise((resolve) => setTimeout(resolve, 25)) }
    if (dialog.isConnected) throw new Error('No se pudo cerrar el formulario.')
    return result('He cerrado el formulario. Has vuelto a la página anterior.')
  }
  if (action.name === 'open_accessibility_panel' || action.name === 'close_accessibility_panel') {
    const opening = action.name === 'open_accessibility_panel'
    const panel = document.querySelector<HTMLDialogElement>('#a11y-panel')
    if (!panel) return result('El panel de accesibilidad no está disponible.')
    if (panel.open === opening) return result(opening ? 'El panel de accesibilidad ya está abierto.' : 'El panel de accesibilidad no está abierto.')
    if (opening && document.querySelector('dialog[open]')) return result('Cierra primero la ventana que está abierta.')
    document.querySelector<HTMLButtonElement>(opening ? '.a11y-trigger' : '#a11y-panel .access-icon')?.click()
    return result(opening ? 'He abierto el panel de accesibilidad. Usa Tab para recorrer el tamaño de letra, el contraste, el modo oscuro y la lectura. Escape lo cierra.' : 'He cerrado el panel de accesibilidad.', true)
  }
  if (action.name === 'read_current_section') {
    const section = activeContentDialog() ?? document.getElementById('portal-content') ?? document.getElementById('contenido-principal')
    return result(section ? readableText(section) || 'Esta sección no tiene contenido para leer.' : 'No hay una sección disponible para leer.')
  }
  if (action.name === 'next_form_field' || action.name === 'previous_form_field') {
    const form = document.querySelector('#auth-dialog[open] form') ?? document.querySelector('.contact-form')
    const fields = Array.from(form?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input:not([type="hidden"]), select, textarea') ?? []).filter((field) => !field.disabled && field.getClientRects().length)
    const current = fields.findIndex((field) => field === document.activeElement)
    const next = current < 0 ? action.name === 'next_form_field' ? 0 : fields.length - 1 : current + (action.name === 'next_form_field' ? 1 : -1)
    if (!fields[next]) return result(fields.length ? 'No hay más campos en esa dirección.' : 'No hay un formulario disponible.')
    fields[next].focus()
    return result(describeFocus(fields[next]), true)
  }
  async function navigate(hash: string, id: string, label: string) {
    window.location.hash = hash
    await new Promise((resolve) => setTimeout(resolve, 100))
    signal.throwIfAborted()
    const target = await waitForElement(id, signal)
    if (!target.hasAttribute('tabindex') && !target.matches('input, select, textarea, button, a[href]')) target.setAttribute('tabindex', '-1')
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'start', behavior: 'instant' })
    if (hash === 'inicio' && id === 'contenido-principal') window.scrollTo({ top: 0, behavior: 'instant' })
    return result(`He abierto ${label}.`, true)
  }
  if (action.name === 'open_registration') {
    if (userId) return result('Ya has iniciado sesión. Para crear otra cuenta, utiliza primero el cierre de sesión de tu perfil.')
    return navigate('registro', 'register-name', 'el formulario de registro')
  }
  if (action.name === 'open_login') return userId ? result('Ya has iniciado sesión.') : navigate('iniciar-sesion', 'login-email', 'el formulario de inicio de sesión')
  if (action.name === 'navigate_to_page') return navigate(action.arguments.page, action.arguments.page === 'contacto' ? 'contacto' : 'contenido-principal', pageLabels[action.arguments.page] ?? action.arguments.page)
  if (action.name === 'navigate_to_section') {
    const [page, id, label] = sectionTargets[action.arguments.section]
    return navigate(page, id, label)
  }
  if (action.name === 'go_back') {
    const page = back()
    if (!page) return result('No hay una página anterior dentro de esta sesión.')
    return navigate(page, page === 'registro' ? 'register-name' : page === 'iniciar-sesion' ? 'login-email' : page.startsWith('portal/') ? 'portal-content' : page === 'contacto' ? 'contacto' : 'contenido-principal', 'la página anterior')
  }
  if (action.name === 'get_current_page_info') return result(`Estás en ${document.getElementById('auth-title')?.textContent ?? document.getElementById('portal-section-title')?.textContent ?? document.getElementById('page-heading')?.textContent ?? 'Inicio'}.`)
  if (action.name === 'focus_form_field') {
    const element = document.getElementById(action.arguments.field)
    if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) || element.disabled || !element.getClientRects().length) return result('Ese campo no está disponible. Abre primero el formulario correspondiente.')
    element.focus()
    return result(`Estás en el campo ${fieldNames[element.id]}.${element.matches('[data-speech-sensitive], input[type="password"]') ? ' Escribe su contenido con el teclado; no lo dictes al asistente.' : ''}`, true)
  }
  if (action.name === 'fill_form_field') throw new Error('La escritura de un campo necesita tu confirmación explícita.')
  if (action.name === 'explain_form') {
    const form = document.querySelector('#auth-dialog[open] form') ?? document.querySelector('.contact-form')
    if (!form) return result('No hay un formulario disponible. Puedo abrir registro, inicio de sesión o contacto.')
    const fields = Array.from(form.querySelectorAll('input, textarea')).filter((element) => Object.hasOwn(fieldNames, element.id)).map((element) => `${fieldNames[element.id]}${element.matches('[data-speech-sensitive], input[type="password"]') ? ': campo protegido, escríbelo con el teclado' : element.hasAttribute('required') ? ': obligatorio' : ''}`)
    const errors = form.querySelector('#register-error-summary')?.textContent?.trim() ?? ''
    return result(`El formulario solicita: ${fields.join('. ')}.${form.querySelector('select') ? ' También debes seleccionar un tema.' : ''}${errors ? ` Errores actuales: ${errors}.` : ''} No enviaré el formulario por ti.`, false, 'Se explicaron los campos y errores del formulario sin compartir valores.')
  }
  // All academic reads revalidate Auth and bind every query to its actual user ID.
  const { data, error } = await supabase.auth.getUser()
  signal.throwIfAborted()
  if (error || !userId || data.user?.id !== userId) {
    const opened = await navigate('iniciar-sesion', 'login-email', 'el formulario de inicio de sesión')
    return { ...opened, text: 'Necesitas iniciar sesión para consultar tu información académica. He abierto el formulario de inicio de sesión.' }
  }
  if (action.name === 'open_academic_section') return navigate(`portal/${action.arguments.section}`, 'portal-content', action.arguments.section === 'matricula' ? 'Matrícula' : action.arguments.section.replaceAll('-', ' '))
  const enrollments = await getEnrollments(data.user.id, signal, action.name === 'get_student_grades' ? undefined : ENROLLMENT_PERIOD)
  signal.throwIfAborted()
  if (!enrollments.length) return result('Aún no tienes cursos matriculados.', false, 'Se consultó la información académica del propio estudiante localmente. No hay matrículas.')
  let text = ''
  if (action.name === 'get_student_courses') text = `Tienes ${enrollments.length} cursos matriculados en ${ENROLLMENT_PERIOD}. ${enrollments.map((item) => `${item.curso?.nombre ?? 'Curso sin nombre disponible'}, código ${item.curso?.codigo ?? 'no disponible'}, créditos ${item.curso?.creditos ?? 'no disponibles'}`).join('. ')}.`
  if (action.name === 'get_enrollment_status') text = `Ya tienes matrícula en ${ENROLLMENT_PERIOD}. ${enrollments.length} cursos registrados. Estados: ${[...new Set(enrollments.map((item) => item.estado ?? 'no disponible'))].join(', ')}.`
  if (action.name === 'get_student_credits') {
    const values = enrollments.map((item) => item.curso?.creditos)
    text = values.every((value) => typeof value === 'number' && Number.isFinite(value)) ? `Tienes ${values.reduce<number>((total, value) => total + (value ?? 0), 0)} créditos matriculados en ${ENROLLMENT_PERIOD}.` : 'No se pudo calcular el total: hay cursos sin créditos disponibles.'
  }
  if (action.name === 'get_student_schedule') {
    const schedules = await getSchedules([...new Set(enrollments.map((item) => item.curso_id))], signal)
    text = schedules.length ? schedules.map((item) => `${enrollments.find((entry) => entry.curso_id === item.curso_id)?.curso?.nombre ?? 'Curso'}, ${weekDays[(item.dia_semana ?? 0) - 1] ?? 'día no disponible'}, de ${item.hora_inicio?.slice(0, 5) ?? 'hora no disponible'} a ${item.hora_fin?.slice(0, 5) ?? 'hora no disponible'}. Aula ${item.aula ?? 'no disponible'}`).join('. ') : 'Aún no hay horarios registrados para tus cursos matriculados.'
  }
  if (action.name === 'get_student_grades') {
    const grades = await getStudentConsolidatedGrades(data.user.id, signal)
    text = enrollments.map((item) => {
      const grade = grades.find((entry) => entry.matricula_id === item.id)
      const intro = `${item.curso?.nombre ?? 'Curso'}, periodo ${item.periodo ?? 'no disponible'}`
      if (!grade) return `${intro}. Aún no se han registrado notas para este curso`
      const c1 = [grade.c1_nota1, grade.c1_nota2, grade.c1_nota3], c2 = [grade.c2_nota1, grade.c2_nota2, grade.c2_nota3]
      return `${intro}. Consolidado 1: ${c1.map((value, index) => `criterio ${index + 1}, ${formatGrade(value)}`).join('; ')}. Promedio ${isComplete(c1) ? formatGrade(grade.promedio_c1) : 'pendiente'}. Consolidado 2: ${c2.map((value, index) => `criterio ${index + 1}, ${formatGrade(value)}`).join('; ')}. Promedio ${isComplete(c2) ? formatGrade(grade.promedio_c2) : 'pendiente'}. Nota final ${isComplete([...c1, ...c2]) ? formatGrade(grade.nota_final) : 'pendiente'}`
    }).join('. ')
  }
  signal.throwIfAborted()
  if (!text) throw new Error('Esta acción no está disponible.')
  return result(text, false, 'Se consultaron datos académicos del propio usuario localmente. Los cursos, horarios y notas no se compartieron con OpenAI.')
}

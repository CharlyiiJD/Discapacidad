export const publicPages = ['inicio', 'servicios', 'accesibilidad', 'biblioteca', 'contacto', 'comunicados', 'orientacion', 'barreras', 'ajustes', 'tramites'] as const
export const academicSections = ['mis-cursos', 'mis-notas', 'mi-horario', 'mis-creditos', 'matricula'] as const
export const pageSections = ['programas', 'comunidad', 'noticias', 'eventos', 'orientacion-academica', 'becas', 'apoyo-estudiantes', 'soporte-tecnologico', 'atencion-consultas', 'herramientas-accesibles', 'recursos-accesibles', 'preguntas-frecuentes', 'alertas-phishing', 'comunicados-publicados', 'atajos-teclado', 'criterios-wcag', 'teclado-braille'] as const
export const formFields = ['register-name', 'register-surname', 'register-email', 'register-password', 'register-confirmation', 'login-email', 'login-password', 'contact-name', 'contact-email', 'contact-message'] as const
export const writableFields = ['register-name', 'register-surname', 'register-email', 'login-email', 'contact-name', 'contact-email', 'contact-message'] as const
const simpleActions = ['open_registration', 'open_login', 'go_back', 'get_current_page_info', 'explain_form', 'get_student_courses', 'get_student_schedule', 'get_student_grades', 'get_student_credits', 'get_enrollment_status', 'sign_out', 'stop_listening', 'stop_speaking', 'mute_voice', 'unmute_voice', 'read_current_section', 'next_form_field', 'previous_form_field', 'open_accessibility_panel', 'close_accessibility_panel'] as const
export type AssistantAction =
  | { name: 'close_auth_dialog'; arguments: { mode: 'registro' | 'iniciar-sesion' | 'actual' } }
  | { name: 'navigate_to_page'; arguments: { page: typeof publicPages[number] } }
  | { name: 'navigate_to_section'; arguments: { section: typeof pageSections[number] } }
  | { name: 'open_academic_section'; arguments: { section: typeof academicSections[number] } }
  | { name: 'focus_form_field'; arguments: { field: typeof formFields[number] } }
  | { name: 'fill_form_field'; arguments: { field: typeof writableFields[number]; value: string } }
  | { name: typeof simpleActions[number]; arguments: Record<string, never> }
export type AssistantMessage = { role: 'user' | 'assistant'; content: string }
export type AssistantRequest = { messages: AssistantMessage[]; page: string }
export type AssistantReply = { message: string; action: AssistantAction | null }

export function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
const member = (value: unknown, values: readonly string[]) => typeof value === 'string' && values.includes(value)
const exactKeys = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key))
export function parseAction(value: unknown): AssistantAction {
  if (!isRecord(value) || !exactKeys(value, ['name', 'arguments']) || !isRecord(value.arguments)) throw new Error('Acción no autorizada')
  const args = value.arguments
  if (value.name === 'close_auth_dialog' && exactKeys(args, ['mode']) && member(args.mode, ['registro', 'iniciar-sesion', 'actual'])) return value as AssistantAction
  if (value.name === 'navigate_to_page' && exactKeys(args, ['page']) && member(args.page, publicPages)) return value as AssistantAction
  if (value.name === 'navigate_to_section' && exactKeys(args, ['section']) && member(args.section, pageSections)) return value as AssistantAction
  if (value.name === 'open_academic_section' && exactKeys(args, ['section']) && member(args.section, academicSections)) return value as AssistantAction
  if (value.name === 'focus_form_field' && exactKeys(args, ['field']) && member(args.field, formFields)) return value as AssistantAction
  if (value.name === 'fill_form_field' && exactKeys(args, ['field', 'value']) && member(args.field, writableFields) && typeof args.value === 'string' && args.value.length > 0 && args.value.length <= (args.field === 'contact-message' ? 1000 : 254)) return value as AssistantAction
  if (member(value.name, simpleActions) && exactKeys(args, [])) return value as AssistantAction
  throw new Error('Acción no autorizada')
}

export function parseRequest(value: unknown): AssistantRequest {
  const routes = [...publicPages, 'registro', 'iniciar-sesion', 'portal', ...academicSections.map((section) => `portal/${section}`)]
  if (!isRecord(value) || !exactKeys(value, ['messages', 'page']) || !member(value.page, routes) || !Array.isArray(value.messages) || value.messages.length < 1 || value.messages.length > 12) throw new Error('Solicitud no válida')
  let total = 0
  for (const message of value.messages) {
    if (!isRecord(message) || !exactKeys(message, ['role', 'content']) || !['user', 'assistant'].includes(String(message.role)) || typeof message.content !== 'string' || !message.content.trim() || message.content.length > 1600) throw new Error('Mensaje no válido')
    total += message.content.length
  }
  if (total > 10000 || value.messages.at(-1).role !== 'user') throw new Error('Conversación no válida')
  return value as AssistantRequest
}

function tool(name: string, description: string, properties: Record<string, unknown> = {}) {
  return { type: 'function', name, description, strict: true, parameters: { type: 'object', properties, required: Object.keys(properties), additionalProperties: false } }
}
export const assistantTools = [
  tool('navigate_to_page', 'Abrir una página pública real. Ayuda corresponde a accesibilidad.', { page: { type: 'string', enum: publicPages } }),
  tool('open_registration', 'Abrir el formulario existente para crear una cuenta. No envía el formulario.'),
  tool('open_login', 'Abrir el formulario existente de inicio de sesión. No inicia sesión automáticamente.'),
  tool('open_academic_section', 'Abrir una sección académica. Requiere sesión; no confirma matrícula ni modifica datos.', { section: { type: 'string', enum: academicSections } }),
  tool('go_back', 'Volver a una página anterior dentro de esta aplicación, nunca a sitios externos.'),
  tool('focus_form_field', 'Enfocar un campo real del formulario abierto; no lee valores ni escribe contraseñas.', { field: { type: 'string', enum: formFields } }),
  tool('fill_form_field', 'Proponer llenar un campo no sensible con un dato expresamente dictado. La aplicación pedirá confirmación local antes de escribir.', { field: { type: 'string', enum: writableFields }, value: { type: 'string' } }),
  tool('get_current_page_info', 'Describir la página actual sin leer el DOM libremente.'),
  tool('explain_form', 'Describir los campos y errores del formulario abierto sin leer ningún valor.'),
  tool('get_student_courses', 'Consultar únicamente los cursos matriculados del usuario autenticado; los datos se leen localmente con RLS.'),
  tool('get_student_schedule', 'Consultar únicamente los horarios de cursos matriculados del usuario autenticado.'),
  tool('get_student_grades', 'Consultar únicamente las notas reales del usuario autenticado, sin editar.'),
  tool('get_enrollment_status', 'Consultar la matrícula del periodo actual del usuario autenticado. No existen solicitudes administrativas en esta primera versión.'),
]

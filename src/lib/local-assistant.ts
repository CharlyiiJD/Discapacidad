import type { AssistantAction, AssistantReply } from '../../supabase/functions/_shared/assistant-contract'

type Option = { label: string; action: AssistantAction; aliases: RegExp }
export type LocalCommandState = { choices?: Option[] }
type Interpretation = { reply: AssistantReply; state: LocalCommandState; unrecognized?: boolean }
const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const emptyAction = (name: Extract<AssistantAction, { arguments: Record<string, never> }>['name']): AssistantAction => ({ name, arguments: {} })
const login: Option = { label: 'el inicio de sesión', action: emptyAction('open_login'), aliases: /\b(login|log in|iniciar sesion|inicia sesion|inicie sesion|inicio de sesion|inicio sesion|ingresar|identificarme|entrar a mi cuenta|acceder a mi cuenta|formulario de acceso)\b/ }
const registration: Option = { label: 'el registro', action: emptyAction('open_registration'), aliases: /\b(registro|registrarme|registrar(?:me)?|registrate|crear (?:una |mi )?cuenta|creacion de cuenta|crear (?:un )?usuario|soy nuevo)\b/ }
const academic = (section: 'mis-cursos' | 'mis-notas' | 'mi-horario' | 'mis-creditos' | 'matricula', label: string, aliases: RegExp): Option => ({ label, aliases, action: { name: 'open_academic_section', arguments: { section } } })
const displayPanel: Option = { label: 'Panel de accesibilidad', action: emptyAction('open_accessibility_panel'), aliases: /\b((?:panel|ajustes|opciones|configuracion) de (?:la )?accesibilidad|alto contraste|modo oscuro|tema oscuro|tamano de (?:la )?letra|(?:agranda|agrandar|aumenta|aumentar) (?:la )?letra|letra mas grande|(?:reducir|reduce) (?:las )?animaciones)\b/ }
const sections: Option[] = ([
  ['programas', 'Programas', /\b(programas?|carreras? universitarias?|nuestros programas)\b/],
  ['comunidad', 'Comunidad', /\b(comunidad universitaria|nuestra comunidad|comunidad)\b/],
  ['noticias', 'Noticias', /\b(noticias?|actualidad)\b/],
  ['eventos', 'Eventos', /\b(eventos?|actividades universitarias?|vida universitaria)\b/],
  ['orientacion-academica', 'Orientación académica', /\b(orientacion academica|admision|postular)\b/],
  ['becas', 'Becas y oportunidades', /\b(becas?|oportunidades de apoyo)\b/],
  ['apoyo-estudiantes', 'Apoyo a estudiantes', /\b(apoyo (?:a|para) (?:los )?estudiantes|apoyo estudiantil)\b/],
  ['soporte-tecnologico', 'Soporte tecnológico', /\b(soporte tecnologico|ayuda tecnologica|soporte tecnico)\b/],
  ['atencion-consultas', 'Atención y consultas', /\b(atencion y consultas|atencion al estudiante|consultas de servicios)\b/],
  ['herramientas-accesibles', 'Herramientas de UNCP Accesible', /\b(herramientas (?:de )?(?:uncp )?accesibles?|herramientas de accesibilidad)\b/],
  ['recursos-accesibles', 'Recursos y apoyo', /\b(recursos y apoyo|recursos de accesibilidad|recursos accesibles|formatos accesibles)\b/],
  ['preguntas-frecuentes', 'Preguntas frecuentes', /\b(preguntas frecuentes|preguntas comunes|faq)\b/],
  ['alertas-phishing', 'Alertas de phishing', /\b(alertas? de phishing|notificaciones? de phishing)\b/],
  ['comunicados-publicados', 'Comunicados publicados', /\b(comunicados publicados)\b/],
  ['atajos-teclado', 'Atajos de teclado', /\b(atajos?(?: (?:de|del) teclado)?|teclas rapidas|combinaciones de teclas)\b/],
  ['criterios-wcag', 'Criterios WCAG', /\b(wcag|criterios de accesibilidad|pautas de accesibilidad)\b/],
  ['teclado-braille', 'Teclado Braille', /\b(teclado (?:en )?braille|escribir (?:en|con) braille)\b/],
] as const).map(([section, label, aliases]) => ({ label, aliases, action: { name: 'navigate_to_section', arguments: { section } } }))
const targets: Option[] = [
  login, registration, displayPanel,
  academic('mis-cursos', 'Mis cursos', /\b(cursos?|asignaturas?)\b/),
  academic('mis-notas', 'Mis notas', /\b(notas?|calificaciones?|consolidados?|resultados academicos)\b/),
  academic('mi-horario', 'Mi horario', /\b(horarios?|clases de hoy|horas de clase)\b/),
  academic('mis-creditos', 'Mis créditos', /\b(creditos?)\b/),
  academic('matricula', 'Matrícula', /\b(matricula|matricular(?:me)?|matriculado|matriculada|matriculacion)\b/),
  ...([
    ['inicio', 'Inicio', /\binicio\b(?! (?:de )?sesion)|\b(pagina principal|portada|home)\b/],
    ['biblioteca', 'Biblioteca', /\b(biblioteca|libros?|materiales?|pdfs?)\b/],
    ['servicios', 'Servicios', /\b(servicios?)\b/],
    ['accesibilidad', 'Accesibilidad y ayuda', /\b((?<!(?:panel|ajustes|opciones|configuracion) de (?:la )?)accesibilidad|ayuda(?! tecnologica)|soporte(?! tecnologico| tecnico))\b/],
    ['contacto', 'Contacto', /\b(contacto|contactar|formulario de contacto)\b/],
    ['comunicados', 'Comunicados', /\b(comunicados?|avisos?|anuncios?|alertas?|phishing)\b/],
    ['orientacion', 'Orientación en el campus', /\b(orientacion en el campus|rutas?|como llego|como llegar|mapa del campus|guia por el campus)\b/],
    ['barreras', 'Reporte de barreras', /\b(barreras?|reportar (?:un |una )?(?:problema|barrera|obstaculo)|obstaculos?)\b/],
    ['ajustes', 'Ajustes razonables', /\b(ajustes? razonables?|adaptaciones|tiempo adicional|(?<!teclado (?:en )?|escribir (?:en|con) )braille|examen digital)\b/],
    ['tramites', 'Trámites', /\b(tramites?|constancias?(?! de (?:los )?(?:ajustes?|matricula))(?: de estudios?)?|certificado de estudios)\b/],
  ] as const).map(([page, label, aliases]): Option => ({ label, aliases, action: { name: 'navigate_to_page', arguments: { page } } })),
]
const response = (message: string, state: LocalCommandState = {}): Interpretation => ({ reply: { message, action: null }, state })
const perform = (action: AssistantAction): Interpretation => ({ reply: { message: '', action }, state: {} })
export function commandConfirmation(raw: string): boolean | null {
  const text = normalize(raw)
  if (/^(si|si por favor|claro|adelante|de acuerdo|hazlo|confirmo|confirmar|confirmo el dato|confirmar dato|si abrela|si abrelo)$/.test(text)) return true
  if (/^(no|no gracias|cancelar|cancela|olvidalo|mejor no|no modificar|no lo hagas)$/.test(text)) return false
  return null
}

function fieldFor(name: string, page: string) {
  const suffix = /apellido/.test(name) ? 'surname' : /nombre/.test(name) ? 'name' : /correo|email/.test(name) ? 'email' : /confirm/.test(name) ? 'confirmation' : /contrasena|password/.test(name) ? 'password' : 'message'
  if (page === 'registro') return ({ name: 'register-name', surname: 'register-surname', email: 'register-email', password: 'register-password', confirmation: 'register-confirmation' } as const)[suffix as 'name' | 'surname' | 'email' | 'password' | 'confirmation']
  if (page === 'iniciar-sesion') return ({ email: 'login-email', password: 'login-password' } as const)[suffix as 'email' | 'password']
  if (page === 'contacto' || page === 'inicio') return ({ name: 'contact-name', email: 'contact-email', message: 'contact-message' } as const)[suffix as 'name' | 'email' | 'message']
  return undefined
}

export function interpretLocalCommand(raw: string, page: string, state: LocalCommandState = {}): Interpretation {
  const text = normalize(raw)
  if (!text) return response('No reconocí una instrucción. Activa el micrófono para volver a dictarla.')
  if (/\bno quiero (?:que hables|escuchar (?:la )?voz|respuestas habladas)\b/.test(text)) return perform(emptyAction('mute_voice'))
  if (/\bno (?:abras?|quiero|deseo|necesito|vayas?|muestres?|consultes?|leas?|inicies?|registres?|cierres|apagues|desactives|salgas)\b/.test(text)) return response('De acuerdo. No realizaré esa acción.')
  if (/^(detente|para|basta|apagate)$/.test(text) || /\b(deja de escuchar|no (?:me )?escuches)\b/.test(text) || /\b(apaga|apagar|desactiva|desactivar|deten|detener|para|cierra|cerrar|silencia)\b.*\b(microfono|micro|escucha|asistente|bot)\b/.test(text)) return perform(emptyAction('stop_listening'))
  if (/\b(deja de hablar|deten la (?:voz|lectura)|para de hablar|deten la respuesta)\b/.test(text)) return perform(emptyAction('stop_speaking'))
  if (/\b(silencia|silenciar|quita el sonido|sin voz|sin sonido)\b/.test(text) || /\b(apaga|apagar|desactiva|desactivar)\b.*\b(voz|sonido|respuestas habladas)\b/.test(text)) return perform(emptyAction('mute_voice'))
  if (/\b(activa|activar|habilita|habilitar|enciende|encender)\b.*\b(voz|sonido|respuestas habladas)\b/.test(text)) return perform(emptyAction('unmute_voice'))
  const closing = /\b(cierra|cerrar|cierres|cerrarme|cerrarlo|salir (?:de|del)|salirme (?:de|del)|quita|quitar|oculta|ocultar|cancelar)\b/.test(text)
  if (closing && /\bpanel de (?:la )?accesibilidad\b/.test(text)) return perform(emptyAction('close_accessibility_panel'))
  const formWords = /\b(modal|ventana|formulario|pantalla|seccion|registro|login)\b/.test(text)
  if (closing && formWords && (registration.aliases.test(text) || login.aliases.test(text) || /\b(modal|ventana|formulario)\b/.test(text))) {
    const register = registration.aliases.test(text), signIn = login.aliases.test(text)
    if (register && signIn) return response('¿Quieres cerrar registro o inicio de sesión? Indica el formulario.', { choices: [
      { ...registration, action: { name: 'close_auth_dialog', arguments: { mode: 'registro' } } },
      { ...login, action: { name: 'close_auth_dialog', arguments: { mode: 'iniciar-sesion' } } },
    ] })
    return perform({ name: 'close_auth_dialog', arguments: { mode: register ? 'registro' : signIn ? 'iniciar-sesion' : 'actual' } })
  }
  if (/\b(cierra|cerrar|cierres|finaliza|finalizar|termina|terminar)\b.*\bsesion\b|\b(logout|desconectame|desconectarme|deslogueame|desloguearme|salir de mi cuenta|salir de la cuenta|salir del portal|salir del sistema)\b/.test(text)) return perform(emptyAction('sign_out'))
  if (/\b(siguiente|proximo|avanza)\b.*\bcampo\b|\bpasa al siguiente\b/.test(text)) return perform(emptyAction('next_form_field'))
  if (/\b(anterior|previo)\b.*\bcampo\b|\bcampo (?:anterior|previo)\b/.test(text)) return perform(emptyAction('previous_form_field'))
  if (/\b(lee|leeme|leer|escuchar)\b.*\b(esta pagina|esta seccion|la seccion|la pagina|seccion actual|pagina actual|(?:el )?contenido(?: principal)?)\b/.test(text)) return perform(emptyAction('read_current_section'))
  if (commandConfirmation(text) === false) return response('De acuerdo. No realizaré esa acción.')
  if (commandConfirmation(text) === true) {
    if (state.choices) return response(`Primero elige una opción: ${state.choices.map((option) => option.label).join(' o ')}.`, state)
    return response('No hay una acción pendiente. ¿Qué sección quieres abrir?')
  }
  if (state.choices) {
    const chosen = state.choices.filter((option) => option.aliases.test(text))
    if (chosen.length === 1) return perform(chosen[0].action)
  }
  if (/\b(borra|elimina|modifica|cambia|guarda|confirma|envia)\b/.test(text) && /\b(notas?|calificaciones?|matricula|cuenta|formulario)\b/.test(text)) return response('No puedo enviar formularios, confirmar matrículas ni modificar notas o cuentas. Puedes realizar esas acciones con los controles de la página.')

  const fieldPattern = '(nombre(?: completo)?|apellidos?|correo(?: electr[oó]nico)?|email|mensaje|contrase[nñ]a|password|confirmaci[oó]n de contrase[nñ]a)'
  const fill = raw.trim().match(new RegExp(`^(?:(?:escribe|pon|coloca|rellena|completa)\\s+(?:mi\\s+)?|mi\\s+)${fieldPattern}\\s*(?:con\\s+|es\\s+|:\\s*|=\\s*)(.+)$`, 'i'))
  if (fill) {
    const name = normalize(fill[1]), field = fieldFor(name, page)
    if (/contrasena|password/.test(name)) return response('No dictes contraseñas. Puedo enfocar su campo para que escribas con el teclado.')
    if (!field) return response('Ese campo no está disponible en esta sección. Abre primero su formulario.')
    let value = fill[2].trim()
    if (/correo|email/.test(name)) value = value.replace(/\s+arroba\s+/gi, '@').replace(/\s+punto\s+/gi, '.').replace(/\s+/g, '')
    if (value.length > (field === 'contact-message' ? 1000 : 254)) return response('El dato es demasiado largo para ese campo.')
    return perform({ name: 'fill_form_field', arguments: { field: field as 'register-name' | 'register-surname' | 'register-email' | 'login-email' | 'contact-name' | 'contact-email' | 'contact-message', value } })
  }
  if (/\b(enfoca|enfocar|llevame|ir|ve|selecciona)\b/.test(text) && /\b(campo|correo|email|contrasena|apellidos?|nombre|mensaje)\b/.test(text)) {
    const name = text.match(/confirmacion de contrasena|apellidos?|nombre(?: completo)?|correo|email|contrasena|mensaje/)?.[0]
    const field = name ? fieldFor(name, page) : undefined
    return field ? perform({ name: 'focus_form_field', arguments: { field } }) : response('Ese campo no está disponible en esta sección. Abre primero su formulario.')
  }
  if (/\b(explica|explicame|errores?|campos|que datos|que debo (?:escribir|rellenar)|contrasenas no coinciden)\b/.test(text)) return perform(emptyAction('explain_form'))
  if (/\b(donde estoy|que pagina|que seccion estoy|ubicacion actual)\b/.test(text)) return perform(emptyAction('get_current_page_info'))
  if (/\b(que (?:puedo (?:pedir|decir)|comandos)|que puedes hacer|como funcionas)\b/.test(text)) return response('Puedes abrir o cerrar registro e inicio de sesión, navegar a biblioteca, servicios, trámites o contacto, abrir el panel de accesibilidad, los atajos de teclado o el teclado Braille, consultar cursos, notas, créditos y horario, cerrar sesión, leer esta sección o moverte al siguiente campo. Para detenerme, di apaga el micrófono o pulsa Alt, Mayúsculas y V. Si no entiendo una frase, te pediré reformularla.')
  if (/^(hola|buenos dias|buenas tardes|buenas noches|gracias)$/.test(text)) return response('¿Qué sección quieres abrir o consultar?')

  const sectionMatches = sections.filter((option) => option.aliases.test(text))
  const sectionParents: Record<string, string> = {
    programas: 'inicio', comunidad: 'inicio', noticias: 'inicio', eventos: 'inicio',
    'orientacion-academica': 'servicios', becas: 'servicios', 'apoyo-estudiantes': 'servicios', 'soporte-tecnologico': 'servicios', 'atencion-consultas': 'servicios',
    'herramientas-accesibles': 'accesibilidad', 'recursos-accesibles': 'accesibilidad', 'preguntas-frecuentes': 'accesibilidad', 'alertas-phishing': 'comunicados', 'comunicados-publicados': 'comunicados',
    'atajos-teclado': 'accesibilidad', 'criterios-wcag': 'accesibilidad', 'teclado-braille': 'tramites',
  }
  const parentPages = new Set(sectionMatches.flatMap((option) => option.action.name === 'navigate_to_section' ? [sectionParents[option.action.arguments.section]] : []))
  const matches = [...sectionMatches, ...targets.filter((option) => option.aliases.test(text) && !(option.action.name === 'navigate_to_page' && parentPages.has(option.action.arguments.page)))]
  if (!matches.length && /\b(inscribirme|inscribeme|inscripcion|inscribir)\b/.test(text)) return response('¿Quieres crear una cuenta o matricular cursos?', { choices: [registration, targets.find((option) => option.label === 'Matrícula')!] })
  if (!matches.length && /\b(regresa|vuelve|volver|retrocede|atras|pagina anterior)\b/.test(text)) return perform(emptyAction('go_back'))
  if (matches.length > 1) return response(`¿Cuál quieres abrir primero: ${matches.map((option) => option.label).join(' o ')}?`, { choices: matches })
  if (matches.length === 1) {
    const option = matches[0]
    if (/\b(donde|como (?:puedo|hago para))\b/.test(text)) return perform(option.action)
    if (option.action.name === 'open_academic_section' && !/\b(abre|abrir|llevame|ir|ve)\b/.test(text) && /\b(lee|leeme|leer|consulta|consultar|dime|cuantos|cual|cuales|tengo|estoy|estado)\b/.test(text)) {
      const section = option.action.arguments.section
      if (section === 'mis-cursos') return perform(emptyAction('get_student_courses'))
      if (section === 'mis-notas') return perform(emptyAction('get_student_grades'))
      if (section === 'mi-horario') return perform(emptyAction('get_student_schedule'))
      if (section === 'mis-creditos') return perform(emptyAction('get_student_credits'))
      if (section === 'matricula') return perform(emptyAction('get_enrollment_status'))
    }
    if (/\b(abre|abrir|abras|abrirme|muestra|muestrame|mostrar|llevame|llevar|dirigeme|quiero|deseo|necesito|ir|ve|ver|entrar|ingresar|iniciar|crear|registrarme|matricularme|soy nuevo)\b/.test(text) || text === normalize(option.label) || option === registration && text === 'registro' || option === login && /^(login|iniciar sesion|inicio de sesion)$/.test(text)) return perform(option.action)
    return perform(option.action)
  }
  return { ...response('No reconocí esa instrucción. Indica una sección, por ejemplo: abre inicio de sesión, registro, biblioteca, mis cursos, mis notas o mi horario.'), unrecognized: true }
}


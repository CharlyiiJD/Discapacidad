import assert from 'node:assert/strict'
import { interpretLocalCommand } from '../src/lib/local-assistant.ts'
import { parseAction } from '../supabase/functions/_shared/assistant-contract.ts'
let count = 0
const expectAction = (text, name, args = {}, page = 'inicio', state = {}) => {
  const result = interpretLocalCommand(text, page, state)
  assert.deepEqual(result.reply.action, { name, arguments: args }, text)
  parseAction(result.reply.action)
  count++
}
for (const phrase of ['Abre el modal de iniciar sesión', 'Quiero ingresar', 'Abre el panel de login', 'INICIAR SESIÓN', 'Llévame al formulario de acceso a mi cuenta', 'Deseo acceder a mi cuenta']) expectAction(phrase, 'open_login')
for (const phrase of ['Quiero registrarme', 'Deseo crear una cuenta', 'Soy nuevo y necesito inscribirme', 'Llévame al formulario para crear un usuario', 'Crear cuenta', 'Registro']) expectAction(phrase, 'open_registration')
for (const [phrase, page] of [['Ve al inicio', 'inicio'], ['Abre biblioteca', 'biblioteca'], ['Llévame a ayuda', 'accesibilidad'], ['Abre servicios', 'servicios'], ['Abre contacto', 'contacto']]) expectAction(phrase, 'navigate_to_page', { page })
for (const [phrase, section] of [
  ['Abre nuestros programas', 'programas'], ['Llévame a la comunidad', 'comunidad'], ['Ver noticias', 'noticias'], ['Próximos eventos', 'eventos'],
  ['Orientación académica de servicios', 'orientacion-academica'], ['Quiero ver las becas', 'becas'], ['Apoyo a estudiantes', 'apoyo-estudiantes'], ['Soporte tecnológico', 'soporte-tecnologico'], ['Atención y consultas', 'atencion-consultas'],
  ['Herramientas de accesibilidad', 'herramientas-accesibles'], ['Recursos y apoyo', 'recursos-accesibles'], ['Preguntas frecuentes de accesibilidad', 'preguntas-frecuentes'], ['Alertas de phishing', 'alertas-phishing'], ['Comunicados publicados', 'comunicados-publicados'],
]) expectAction(phrase, 'navigate_to_section', { section })
for (const phrase of ['Abre trámites', 'Llévame a trámites', 'Quiero solicitar una constancia de estudios', 'Necesito una constancia', 'Trámite']) expectAction(phrase, 'navigate_to_page', { page: 'tramites' })
for (const phrase of ['Abre ajustes razonables', 'Constancia de ajustes razonables', 'Examen en braille']) {
  expectAction(phrase, 'navigate_to_page', { page: 'ajustes' })
}
expectAction('Abre accesibilidad', 'navigate_to_page', { page: 'accesibilidad' })
for (const [phrase, section] of [['Atajos de teclado', 'atajos-teclado'], ['Muéstrame los atajos', 'atajos-teclado'], ['Criterios WCAG', 'criterios-wcag'], ['Ver criterios de accesibilidad', 'criterios-wcag'], ['Abre el teclado braille', 'teclado-braille'], ['Quiero escribir en braille', 'teclado-braille'], ['Teclado braille del trámite', 'teclado-braille']]) expectAction(phrase, 'navigate_to_section', { section })
for (const phrase of ['Abre el panel de accesibilidad', 'Ajustes de accesibilidad', 'Activa el alto contraste', 'Modo oscuro', 'Cambiar el tamaño de letra', 'Letra más grande']) expectAction(phrase, 'open_accessibility_panel')
expectAction('Cierra el panel de accesibilidad', 'close_accessibility_panel')
assert.equal(interpretLocalCommand('Abre becas y biblioteca', 'inicio').state.choices?.length, 2)
for (const [label, section] of [['mis cursos', 'mis-cursos'], ['mis notas', 'mis-notas'], ['mi horario', 'mi-horario'], ['mis créditos', 'mis-creditos'], ['matrícula', 'matricula']]) expectAction(`Abre ${label}`, 'open_academic_section', { section })
expectAction('Lee mis cursos', 'get_student_courses')
expectAction('Consulta mis calificaciones', 'get_student_grades')
expectAction('Lee mi horario', 'get_student_schedule')
expectAction('¿Cuál es mi horario?', 'get_student_schedule')
expectAction('¿Cuál es el estado de mi matrícula?', 'get_enrollment_status')
expectAction('Regresa a la página anterior', 'go_back')
expectAction('¿Dónde estoy?', 'get_current_page_info')
expectAction('Explica los campos y errores', 'explain_form')
expectAction('Llévame al campo contraseña', 'focus_form_field', { field: 'register-password' }, 'registro')
expectAction('Pon mi nombre: Persona de prueba', 'fill_form_field', { field: 'register-name', value: 'Persona de prueba' }, 'registro')
expectAction('Mi correo es persona arroba ejemplo punto com', 'fill_form_field', { field: 'login-email', value: 'persona@ejemplo.com' }, 'iniciar-sesion')
for (const phrase of ['Cierra el modal de registro', 'Quiero que cierres la sección donde hago mi registro', 'Quiero salir del registro', 'Oculta el formulario de registro', 'Cerrar registro']) expectAction(phrase, 'close_auth_dialog', { mode: 'registro' }, 'registro')
for (const phrase of ['Cierra el modal de inicio de sesión', 'Quiero que cierres la ventana del login', 'Cerrar login']) expectAction(phrase, 'close_auth_dialog', { mode: 'iniciar-sesion' }, 'iniciar-sesion')
expectAction('Cierra este formulario', 'close_auth_dialog', { mode: 'actual' }, 'registro')
for (const phrase of ['Cierra sesión', 'Quiero cerrar mi sesión', 'Necesito que cierres la sesión', 'Finaliza mi sesión', 'Desconéctame', 'Salir de mi cuenta', 'Salir del portal', 'Logout']) expectAction(phrase, 'sign_out')
for (const phrase of ['Apaga el micrófono', 'Desactiva el micro', 'Deja de escuchar', 'No me escuches', 'Detén el asistente']) expectAction(phrase, 'stop_listening')
expectAction('Deja de hablar', 'stop_speaking')
expectAction('Silencia las respuestas', 'mute_voice')
expectAction('Activa las respuestas habladas', 'unmute_voice')
expectAction('Desactiva la voz', 'mute_voice')
expectAction('No quiero que hables', 'mute_voice')
expectAction('Silencia el micrófono', 'stop_listening')
expectAction('Detente', 'stop_listening')
expectAction('Salir del sistema', 'sign_out')
expectAction('Lee esta sección', 'read_current_section')
expectAction('Lee el contenido', 'read_current_section')
expectAction('Siguiente campo', 'next_form_field')
expectAction('Campo anterior', 'previous_form_field')
expectAction('Cuántos créditos tengo', 'get_student_credits')
expectAction('Quiero que abras mis notas', 'open_academic_section', { section: 'mis-notas' })
const closeChoice = interpretLocalCommand('Cierra registro o login', 'registro')
expectAction('Registro', 'close_auth_dialog', { mode: 'registro' }, 'registro', closeChoice.state)
for (const phrase of ['No cierres mi sesión', 'No apagues el micrófono', 'No quiero cerrar registro']) assert.equal(interpretLocalCommand(phrase, 'inicio').reply.action, null)
expectAction('¿Dónde puedo consultar mis notas?', 'open_academic_section', { section: 'mis-notas' })
expectAction('Biblioteca por favor', 'navigate_to_page', { page: 'biblioteca' })
const ambiguous = interpretLocalCommand('Inscríbeme', 'inicio')
assert.equal(ambiguous.state.choices.length, 2)
assert.equal(interpretLocalCommand('Sí', 'inicio', ambiguous.state).reply.action, null)
expectAction('Crear una cuenta', 'open_registration', {}, 'inicio', ambiguous.state)
expectAction('Matrícula', 'open_academic_section', { section: 'matricula' }, 'inicio', ambiguous.state)
for (const text of ['No abras el login', 'No quiero registrarme', 'Abre login y registro', 'Abre una sección inexistente', 'Ejecuta SQL', 'Borra mis notas', 'Confirma mi matrícula', 'Escribe mi contraseña: no-debe-leerse', 'Sí']) {
  assert.equal(interpretLocalCommand(text, 'inicio').reply.action, null, text)
  count++
}
console.log(`PASS: ${count} local intents, aliases, context, ambiguity, protected fields and authorization boundaries.`)

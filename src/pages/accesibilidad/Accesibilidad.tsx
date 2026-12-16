import { ArrowRight, FileCheck2, FileText, Accessibility, MessagesSquare, Megaphone, Navigation, TriangleAlert, ClipboardCheck } from 'lucide-react'
import '../sections.css'
import '../modulos.css'

const modules = [
  { Icon: FileCheck2, href: '#tramites', title: 'Constancia de estudios', text: 'Trámite en 3 pasos con resumen antes de enviar y teclado Braille virtual.' },
  { Icon: Megaphone, href: '#comunicados', title: 'Comunicados accesibles', text: 'Comunicados oficiales en texto completo y alertas de phishing como notificación.' },
  { Icon: Navigation, href: '#orientacion', title: 'Orientación en el campus', text: 'Rutas guiadas por voz y vibración con avisos de escaleras, desniveles y obras.' },
  { Icon: TriangleAlert, href: '#barreras', title: 'Reporte de barreras', text: 'Reporta por voz una barrera con tu ubicación; llega a la oficina responsable.' },
  { Icon: ClipboardCheck, href: '#ajustes', title: 'Ajustes razonables', text: 'Registra una vez tus ajustes; se notifican a cada docente y queda constancia.' },
]

const criteria = [
  { id: '1.1.1', name: 'Contenido no textual', level: 'A', how: 'Todas las imágenes tienen alt descriptivo; los íconos decorativos llevan aria-hidden="true" y los botones de solo ícono, aria-label.' },
  { id: '1.3.1', name: 'Información y relaciones', level: 'A', how: 'header, nav, main y footer; un h1 por página, h2 por sección y h3 por elemento; label for en cada campo; fieldset y legend en grupos de opciones; tablas con caption y scope.' },
  { id: '1.3.5', name: 'Identificar el propósito de la entrada', level: 'AA', how: 'autocomplete="name" y "email" en el trámite y en el registro.' },
  { id: '1.4.1', name: 'Uso del color', level: 'A', how: 'Los errores llevan texto e ícono; el paso actual y la página actual se marcan también con borde o subrayado.' },
  { id: '1.4.3', name: 'Contraste mínimo', level: 'AA', how: 'Texto con contraste de 4,5:1 o más en el tema claro, el oscuro y el de alto contraste (21:1).' },
  { id: '1.4.4', name: 'Cambio de tamaño del texto', level: 'AA', how: 'El panel de accesibilidad amplía el texto hasta 200 % sin perder contenido.' },
  { id: '1.4.10', name: 'Reajuste de contenido (reflow)', level: 'AA', how: 'Diseño de una columna sin desplazamiento horizontal a 320 px de ancho.' },
  { id: '1.4.11', name: 'Contraste de elementos no textuales', level: 'AA', how: 'Bordes de campos y botones con 3:1 o más; foco de 3 a 4 px.' },
  { id: '2.1.1', name: 'Teclado', level: 'A', how: 'Todo es operable con teclado, incluido el teclado Braille virtual (F D S J K L).' },
  { id: '2.1.2', name: 'Sin trampas para el foco', level: 'A', how: 'Tab siempre sale de cada componente; los diálogos se cierran con Escape y devuelven el foco al botón que los abrió.' },
  { id: '2.1.4', name: 'Atajos de teclado de un carácter', level: 'A', how: 'Los atajos usan Alt; las teclas F D S J K L solo actúan dentro del recuadro del teclado Braille.' },
  { id: '2.3.3', name: 'Animación por interacciones', level: 'AAA', how: 'Se respeta prefers-reduced-motion y el panel permite reducir animaciones manualmente.' },
  { id: '2.4.1', name: 'Evitar bloques', level: 'A', how: 'Enlace «Saltar al contenido principal», visible al recibir el foco.' },
  { id: '2.4.3', name: 'Orden del foco', level: 'A', how: 'El orden de Tab sigue el orden visual; al cambiar de paso el foco va al título del paso.' },
  { id: '2.4.7 / 2.4.11', name: 'Foco visible y no oculto', level: 'AA', how: 'Contorno de 3 px (4 px en temas oscuro y de alto contraste) que nunca queda tapado por los botones flotantes.' },
  { id: '2.5.8', name: 'Tamaño del objetivo', level: 'AA', how: 'Botones y enlaces de 44 × 44 px; nunca menos de 24 × 24 px.' },
  { id: '3.1.1', name: 'Idioma de la página', level: 'A', how: '<html lang="es">.' },
  { id: '3.3.1 / 3.3.3', name: 'Identificación de errores y sugerencias', level: 'A / AA', how: 'Resumen de errores con enlaces a cada campo, aria-invalid y mensajes que explican cómo corregir.' },
  { id: '3.3.4', name: 'Prevención de errores', level: 'AA', how: 'El trámite muestra un resumen y pide confirmación antes de enviar.' },
  { id: '3.3.8', name: 'Autenticación accesible', level: 'AA', how: 'Sin captchas ni pruebas cognitivas; se puede pegar y usar el gestor de contraseñas.' },
  { id: '4.1.2', name: 'Nombre, función y valor', level: 'A', how: 'Controles nativos; aria-expanded, aria-pressed, aria-current y role="switch" exponen su estado.' },
  { id: '4.1.3', name: 'Mensajes de estado', level: 'AA', how: 'Avisos, errores y el éxito del envío se anuncian con aria-live / role="status" o role="alert".' },
]

const shortcuts = [
  { keys: ['Tab'], action: 'Ir al siguiente elemento interactivo. Mayús + Tab vuelve al anterior.' },
  { keys: ['Alt', 'A'], action: 'Abrir o cerrar el panel de accesibilidad (tamaño de letra, alto contraste, modo oscuro, animaciones y lectura en voz alta).' },
  { keys: ['Alt', 'Mayús', 'L'], action: 'Abrir el panel de lectura asistida y activar o desactivar la lectura.' },
  { keys: ['Alt', 'Mayús', 'V'], action: 'Activar o detener el asistente de voz.' },
  { keys: ['Escape'], action: 'Cerrar el diálogo o panel abierto; el foco vuelve al botón que lo abrió.' },
  { keys: ['Enter'], action: 'Activar enlaces y botones, marcar casillas, conmutadores y opciones, y abrir listas desplegables. En un campo de texto, continúa al siguiente paso del trámite.' },
  { keys: ['Espacio'], action: 'Activar botones, marcar casillas, conmutadores y opciones, igual que Enter.' },
  { keys: ['Flechas'], action: 'Cambiar de opción en grupos de botones de opción y listas desplegables.' },
  { keys: ['F', 'D', 'S', 'J', 'K', 'L'], action: 'Dentro del teclado Braille virtual: puntos 1 a 6. Púlsalos a la vez y suéltalos para escribir; Espacio y Retroceso también funcionan.' },
]

const resources = [
  { Icon: FileText, title: 'Información en formatos accesibles', description: 'Consulta sobre materiales y documentos en un formato que puedas leer y utilizar con tus herramientas de apoyo.' },
  { Icon: Accessibility, title: 'Adaptaciones y acompañamiento', description: 'Cuéntanos qué apoyo necesitas para tus clases, evaluaciones o actividades universitarias.' },
  { Icon: MessagesSquare, title: 'Reportar una barrera', description: 'Comparte dificultades de acceso a la página, los materiales o los servicios para que podamos orientar tu consulta.' },
]

export default function Accesibilidad() {
  return (
    <div className="section-page">
      <p className="section-page-intro">Un espacio para encontrar recursos, comunicar tus necesidades y solicitar apoyo para tu experiencia universitaria.</p>
      <img className="section-banner" src="https://images.unsplash.com/photo-1573497620053-ea5300f94f21?auto=format&fit=crop&w=1600&q=80" alt="Dos personas conversando sentadas frente a frente en una mesa durante una reunión de acompañamiento" loading="lazy" />
      <section aria-labelledby="accessibility-modules-title" style={{ marginBottom: 48 }}>
        <h2 id="accessibility-modules-title" className="section-page-subtitle">Herramientas de UNCP Accesible</h2>
        <ul className="module-hub" role="list">
          {modules.map(({ Icon, href, title, text }) => <li key={href}><a href={href}><Icon size={28} strokeWidth={1.6} aria-hidden="true" /><strong>{title}</strong><span>{text}</span></a></li>)}
        </ul>
      </section>
      <section aria-labelledby="accessibility-shortcuts-title" className="accessibility-reference">
        <h2 id="accessibility-shortcuts-title" className="section-page-subtitle" tabIndex={-1}>Atajos de teclado</h2>
        <div className="module-table-wrap" role="region" aria-labelledby="shortcut-table-caption" tabIndex={0}>
          <table className="module-table shortcut-table">
            <caption id="shortcut-table-caption">Atajos disponibles en todo el portal</caption>
            <thead><tr><th scope="col">Teclas</th><th scope="col">Acción</th></tr></thead>
            <tbody>
              {shortcuts.map(({ keys, action }) => (
                <tr key={keys.join('+')}>
                  <th scope="row">{keys.map((key, index) => <span key={key}>{index > 0 && (keys.length === 6 ? ' ' : ' + ')}<kbd>{key}</kbd></span>)}</th>
                  <td>{action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="accessibility-wcag-title" className="accessibility-reference">
        <h2 id="accessibility-wcag-title" className="section-page-subtitle" tabIndex={-1}>Criterios WCAG 2.2 aplicados</h2>
        <p className="module-note">El portal sigue el nivel AA de las Pautas de Accesibilidad para el Contenido Web (WCAG) 2.2, con prioridad en 1.1.1, 1.3.1, 2.1.1 y 4.1.2.</p>
        <div className="module-table-wrap" role="region" aria-labelledby="wcag-table-caption" tabIndex={0}>
          <table className="module-table">
            <caption id="wcag-table-caption">Criterios de conformidad y cómo se cumplen en UNCP Accesible</caption>
            <thead><tr><th scope="col">Criterio</th><th scope="col">Nombre</th><th scope="col">Nivel</th><th scope="col">Cómo se cumple</th></tr></thead>
            <tbody>
              {criteria.map((item) => <tr key={item.id}><th scope="row">{item.id}</th><td>{item.name}</td><td>{item.level}</td><td>{item.how}</td></tr>)}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="accessibility-resources-title">
        <h2 id="accessibility-resources-title" className="section-page-subtitle">Recursos y apoyo</h2>
        <ul className="service-list accessibility-list" role="list">
          {resources.map(({ Icon, title, description }) => (
            <li className="service-item" key={title}>
              <Icon size={28} strokeWidth={1.6} aria-hidden="true" />
              <div>
                <h3>{title}</h3><p>{description}</p>
                <a className="section-action" href="#contacto" aria-label={`Consultar sobre ${title}, ir al formulario de contacto`}>Consultar<ArrowRight size={18} aria-hidden="true" /></a>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="accessibility-faq" aria-labelledby="accessibility-faq-title">
        <h2 id="accessibility-faq-title" className="section-page-subtitle">Preguntas frecuentes</h2>
        <details>
          <summary>¿Cómo puedo solicitar apoyo?</summary>
          <p>Abre el formulario de contacto, elige “Accesibilidad y apoyo” y explica qué necesitas. El formulario prepara y guarda tu consulta en este dispositivo; todavía no la envía a la universidad.</p>
        </details>
        <details>
          <summary>¿Qué puedo incluir en mi consulta?</summary>
          <p>Describe la actividad o el recurso que necesitas y el formato o tipo de apoyo que te resultaría útil. No es necesario incluir información médica.</p>
        </details>
        <details>
          <summary>¿Cómo reporto un problema de acceso?</summary>
          <p>Indica en qué página, material o servicio encontraste la dificultad, qué intentabas hacer y qué ocurrió. Puedes mencionar el navegador o la herramienta de apoyo que utilizabas.</p>
        </details>
      </section>
      <section className="section-contact" aria-labelledby="accessibility-contact-title">
        <h2 id="accessibility-contact-title">Cuéntanos qué necesitas</h2>
        <p>Prepara tu consulta de accesibilidad en nuestro formulario.</p>
        <a className="section-action" href="#contacto" aria-label="Ir al formulario de contacto para preparar una consulta de accesibilidad">Ir al formulario de contacto<ArrowRight size={18} aria-hidden="true" /></a>
      </section>
    </div>
  )
}

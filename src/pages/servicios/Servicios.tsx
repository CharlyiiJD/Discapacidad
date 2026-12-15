import { ArrowRight, FileCheck2, BookOpen, GraduationCap, HeartHandshake, Laptop, MessagesSquare, Compass } from 'lucide-react'
import '../sections.css'

const services = [
  { id: 'servicio-orientacion', Icon: Compass, title: 'Orientación académica', description: 'Consulta sobre carreras, requisitos de admisión y los próximos pasos de tu formación.' },
  { id: 'servicio-biblioteca', Icon: BookOpen, title: 'Biblioteca y recursos', description: 'Consulta libros universitarios de acceso abierto, lee en línea y encuentra materiales en PDF para descargar.' },
  { id: 'servicio-becas', Icon: GraduationCap, title: 'Becas y oportunidades', description: 'Conoce las opciones de apoyo y consulta los requisitos para postular a una beca.' },
  { id: 'servicio-apoyo', Icon: HeartHandshake, title: 'Apoyo a estudiantes', description: 'Cuéntanos qué necesitas para participar en tus actividades académicas y recibir orientación.' },
  { id: 'servicio-soporte', Icon: Laptop, title: 'Soporte tecnológico', description: 'Consulta sobre el acceso al portal, las plataformas de estudio y los recursos tecnológicos.' },
  { id: 'servicio-tramites', Icon: FileCheck2, title: 'Trámites académicos', description: 'Solicita tu constancia de estudios en 3 pasos, con revisión antes de enviar y teclado Braille virtual.' },
  { id: 'servicio-consultas', Icon: MessagesSquare, title: 'Atención y consultas', description: 'Prepara una consulta o comparte tus dudas para encontrar el servicio que necesitas.' },
]

export default function Servicios() {
  return (
    <div className="section-page">
      <p className="section-page-intro">Encuentra el apoyo que necesitas para estudiar, aprender y participar en nuestra comunidad.</p>
      <img className="section-banner" src="https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=1600&q=80" alt="Asesora sonriendo mientras conversa con una estudiante sentadas frente a frente en una mesa de atención" loading="lazy" />
      <section aria-labelledby="services-list-title">
        <h2 id="services-list-title" className="section-page-subtitle">¿En qué podemos ayudarte?</h2>
        <ul className="service-list" role="list">
          {services.map(({ id, Icon, title, description }) => (
            <li className="service-item" key={title}>
              <Icon size={28} strokeWidth={1.6} aria-hidden="true" />
              <div>
                <h3 id={id} tabIndex={-1}>{title}</h3>
                <p>{description}</p>
                {title === 'Trámites académicos' ? (
                  <a className="section-action" href="#tramites">Solicitar constancia de estudios<ArrowRight size={18} aria-hidden="true" /></a>
                ) : (
                <a className="section-action" href={title === 'Biblioteca y recursos' ? '#biblioteca' : '#contacto'} aria-label={title === 'Biblioteca y recursos' ? 'Explorar biblioteca, consultar libros y materiales PDF para leer en línea o descargar' : `Solicitar información sobre ${title}, ir al formulario de contacto`}>
                  {title === 'Biblioteca y recursos' ? 'Explorar biblioteca' : 'Solicitar información'}<ArrowRight size={18} aria-hidden="true" />
                </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="section-contact" aria-labelledby="services-support-title">
        <h2 id="services-support-title">Apoyo para una experiencia sin barreras</h2>
        <p>Consulta los recursos de accesibilidad y las formas de solicitar acompañamiento.</p>
        <a className="section-action" href="#accesibilidad" aria-label="Ver accesibilidad, ir a la página de recursos y apoyo accesible">
          Ver accesibilidad<ArrowRight size={18} aria-hidden="true" />
        </a>
      </section>
    </div>
  )
}

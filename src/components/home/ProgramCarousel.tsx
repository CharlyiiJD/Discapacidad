import { useEffect, useRef, useState } from 'react'
import { Swiper, SwiperSlide } from 'swiper/react'
import { A11y, Pagination } from 'swiper/modules'
import type SwiperCore from 'swiper'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import 'swiper/css'
import 'swiper/css/pagination'

const images = {
  systems: { id: 'photo-1517694712202-14dd9538aa97', alt: 'Laptop sobre un escritorio mostrando código de programación en la pantalla' },
  industrial: { id: 'photo-1581091226825-a6a2a5aee158', alt: 'Ingeniera trabajando con una laptop junto a un equipo de automatización industrial' },
  nursing: { id: 'photo-1631217868264-e5b90bb7e133', alt: 'Profesional de salud con bata blanca conversando con una paciente en un consultorio' },
  psychology: { id: 'photo-1584515933487-779824d29309', alt: 'Dos personas tomadas de las manos en un gesto de apoyo y acompañamiento' },
  administration: { id: 'photo-1552664730-d307ca884978', alt: 'Equipo en una reunión de trabajo mientras una persona organiza ideas con notas adhesivas en la pared' },
  accounting: { id: 'photo-1554224155-6726b3ff858f', alt: 'Persona revisando formularios contables y tributarios junto a una calculadora' },
  economics: { id: 'photo-1611974789855-9c2a0a7236a3', alt: 'Gráfico financiero de velas y líneas de tendencia en una pantalla' },
  education: { id: 'photo-1509062522246-3755977927d7', alt: 'Docente dirigiendo una clase frente a estudiantes sentados en un aula' },
  law: { id: 'photo-1589829545856-d10d557cf95f', alt: 'Estatua de la justicia con los ojos vendados sosteniendo una balanza' },
  communication: { id: 'photo-1478737270239-2f02b77fc618', alt: 'Micrófono de estudio de radio preparado para una grabación' },
}

const programs = [
  { name: 'Ingeniería de sistemas', area: 'TECNOLOGÍA', image: images.systems },
  { name: 'Ingeniería industrial', area: 'INGENIERÍA', image: images.industrial },
  { name: 'Enfermería', area: 'CIENCIAS DE LA SALUD', image: images.nursing },
  { name: 'Psicología', area: 'BIENESTAR Y COMUNIDAD', image: images.psychology },
  { name: 'Administración', area: 'NEGOCIOS Y GESTIÓN', image: images.administration },
  { name: 'Contabilidad', area: 'NEGOCIOS Y GESTIÓN', image: images.accounting },
  { name: 'Economía', area: 'CIENCIAS SOCIALES', image: images.economics },
  { name: 'Educación', area: 'APRENDIZAJE', image: images.education },
  { name: 'Derecho', area: 'SOCIEDAD Y JUSTICIA', image: images.law },
  { name: 'Comunicación', area: 'HUMANIDADES', image: images.communication },
]

export default function ProgramCarousel() {
  const swiperRef = useRef<SwiperCore | null>(null)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setReducedMotion(media.matches)
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  return (
    <div
      className="program-carousel-wrapper"
    >
      <Swiper
        className="program-carousel"
        modules={[A11y, Pagination]}
        slidesPerView={1}
        spaceBetween={26}
        breakpoints={{ 600: { slidesPerView: 2 }, 1000: { slidesPerView: 3 }, 1200: { slidesPerView: 4 } }}
        watchSlidesProgress
        rewind
        speed={reducedMotion ? 0 : 1200}
        pagination={{
          clickable: true,
          renderBullet: (index, className) => `<button type="button" class="${className}" aria-label="Ir al grupo de carreras ${index + 1}"></button>`,
        }}
        a11y={{ enabled: true, containerMessage: 'Carrusel de diez carreras universitarias', containerRole: 'region', containerRoleDescriptionMessage: 'carrusel', wrapperLiveRegion: true, slideLabelMessage: 'Carrera {{index}} de {{slidesLength}}', paginationBulletMessage: 'Botón para ir al grupo de carreras {{index}}' }}
        onSwiper={(swiper) => {
          swiperRef.current = swiper
        }}
      >
        {programs.map((program) => (
          <SwiperSlide key={program.name}>
            {({ isVisible }) => (
              <article className="program-item" inert={!isVisible} aria-hidden={!isVisible}>
                <img src={`https://images.unsplash.com/${program.image.id}?auto=format&fit=crop&w=800&q=80`} alt={program.image.alt} loading="lazy" />
                <p className="section-eyebrow">{program.area}</p>
                <h3>{program.name}</h3>
                <a className="text-link" href="#contacto" aria-label={`Conocer ${program.name}, solicitar orientación sobre esta carrera`}>Conocer {program.name}<ArrowRight size={18} aria-hidden="true" /></a>
              </article>
            )}
          </SwiperSlide>
        ))}
      </Swiper>
      <div className="program-carousel-controls" role="group" aria-label="Controles del carrusel de carreras">
        <button type="button" className="icon-button" onClick={() => swiperRef.current?.slidePrev()} aria-label="Mostrar las carreras anteriores" title="Carreras anteriores"><ArrowLeft size={19} aria-hidden="true" /></button>
        <button type="button" className="icon-button" onClick={() => swiperRef.current?.slideNext()} aria-label="Mostrar las carreras siguientes" title="Carreras siguientes"><ArrowRight size={19} aria-hidden="true" /></button>
      </div>
    </div>
  )
}

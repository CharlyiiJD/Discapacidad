// Datos referenciales del campus UNCP (El Tambo, Huancayo). Deben validarse con la
// Oficina de Infraestructura antes de usarse como guía oficial.
export type HazardType = 'escaleras' | 'desnivel' | 'obras' | 'rampa' | 'cruce'
export type Hazard = { tipo: HazardType; detalle: string }
export type CampusPoint = { id: string; nombre: string; referencia: string }
type Segment = { a: string; b: string; metros: number; ab: string; ba: string; peligros: Hazard[]; escaleras?: boolean }
export type RouteStep = { desde: string; hasta: string; metros: number; indicacion: string; peligros: Hazard[] }

export const campusPoints: CampusPoint[] = [
  { id: 'puerta', nombre: 'Puerta principal', referencia: 'Av. Mariscal Castilla, ingreso peatonal con caseta de vigilancia' },
  { id: 'plaza', nombre: 'Plaza central', referencia: 'Explanada con piso de losetas frente al edificio de vidrio azul' },
  { id: 'biblioteca', nombre: 'Biblioteca Central', referencia: 'Primer piso, ingreso con rampa a la izquierda' },
  { id: 'admin', nombre: 'Pabellón administrativo y Rectorado', referencia: 'Edificio de vidrio azul, mesa de partes en el primer piso' },
  { id: 'sistemas', nombre: 'Facultad de Ingeniería de Sistemas', referencia: 'Pabellón de tres pisos con ascensor al fondo del pasillo' },
  { id: 'medicina', nombre: 'Facultad de Medicina Humana', referencia: 'Edificio con paneles lilas, ingreso por la vereda este' },
  { id: 'comedor', nombre: 'Comedor universitario', referencia: 'Pabellón de un piso junto al estacionamiento' },
  { id: 'auditorio', nombre: 'Auditorio principal', referencia: 'Ingreso con puertas dobles, butacas reservadas en la primera fila' },
  { id: 'bienestar', nombre: 'Bienestar Universitario y Defensoría', referencia: 'Primer piso del pabellón de servicios, junto al tópico' },
]

const segments: Segment[] = [
  { a: 'puerta', b: 'plaza', metros: 60, ab: 'Cruza la puerta principal y avanza recto por la vereda central', ba: 'Desde la plaza, camina recto por la vereda central hacia la salida', peligros: [{ tipo: 'desnivel', detalle: 'Rejilla de desagüe a 10 metros de la puerta; pasa por el lado derecho' }] },
  { a: 'plaza', b: 'admin', metros: 40, ab: 'Gira a la derecha y sigue el borde de la plaza hasta el edificio de vidrio azul', ba: 'Sal del edificio y gira a la izquierda bordeando la plaza', peligros: [{ tipo: 'escaleras', detalle: 'Cinco peldaños con pasamanos a la derecha' }], escaleras: true },
  { a: 'plaza', b: 'admin', metros: 65, ab: 'Gira a la derecha y rodea el edificio azul hasta la rampa lateral', ba: 'Baja por la rampa lateral y bordea el edificio hasta la plaza', peligros: [{ tipo: 'rampa', detalle: 'Rampa lateral con pendiente suave y pasamanos a ambos lados' }] },
  { a: 'plaza', b: 'biblioteca', metros: 80, ab: 'Gira a la izquierda y camina por el corredor techado', ba: 'Sal de la biblioteca y sigue el corredor techado hacia la plaza', peligros: [] },
  { a: 'biblioteca', b: 'sistemas', metros: 120, ab: 'Continúa por el corredor techado y luego por la vereda que bordea el jardín', ba: 'Sal del pabellón y sigue la vereda del jardín hasta el corredor techado', peligros: [{ tipo: 'obras', detalle: 'Zona en obras junto al jardín; está cercada, avanza pegado a la pared derecha' }] },
  { a: 'plaza', b: 'auditorio', metros: 90, ab: 'Avanza recto cruzando la plaza y sigue la vereda hacia el norte', ba: 'Sal del auditorio y camina hacia el sur hasta la plaza', peligros: [{ tipo: 'desnivel', detalle: 'Bordillo de 10 centímetros al terminar la plaza' }] },
  { a: 'auditorio', b: 'sistemas', metros: 70, ab: 'Gira a la izquierda y sigue la vereda hasta el pabellón de tres pisos', ba: 'Sal del pabellón y gira a la derecha hacia el auditorio', peligros: [] },
  { a: 'plaza', b: 'bienestar', metros: 110, ab: 'Gira a la izquierda pasando la biblioteca y sigue hasta el pabellón de servicios', ba: 'Sal del pabellón de servicios y camina hacia la plaza pasando la biblioteca', peligros: [{ tipo: 'cruce', detalle: 'Cruce de la vía interna de vehículos; detente y escucha antes de cruzar' }] },
  { a: 'bienestar', b: 'comedor', metros: 50, ab: 'Continúa recto por la vereda hasta el pabellón de un piso', ba: 'Sal del comedor y camina recto hasta el pabellón de servicios', peligros: [] },
  { a: 'auditorio', b: 'medicina', metros: 140, ab: 'Gira a la derecha y sigue la vereda este hasta el edificio de paneles lilas', ba: 'Sal del edificio y sigue la vereda este hacia el auditorio', peligros: [{ tipo: 'escaleras', detalle: 'Escalinata de ocho peldaños sin pasamanos al inicio de la vereda este' }], escaleras: true },
  { a: 'comedor', b: 'medicina', metros: 160, ab: 'Bordea el estacionamiento por la vereda peatonal hasta el edificio de paneles lilas', ba: 'Sal del edificio y bordea el estacionamiento por la vereda peatonal', peligros: [{ tipo: 'cruce', detalle: 'Salida del estacionamiento; los vehículos salen por la izquierda' }] },
]

export const hazardLabels: Record<HazardType, string> = { escaleras: 'Escaleras', desnivel: 'Desnivel', obras: 'Obras', rampa: 'Rampa', cruce: 'Cruce vehicular' }
export const pointName = (id: string) => campusPoints.find((point) => point.id === id)?.nombre ?? id

/** Ruta más corta (Dijkstra). Con `avoidStairs`, descarta tramos con escaleras. */
export function findRoute(from: string, to: string, avoidStairs: boolean): RouteStep[] | null {
  if (from === to) return []
  const usable = segments.filter((segment) => !(avoidStairs && segment.escaleras))
  const distance = new Map(campusPoints.map((point) => [point.id, Infinity]))
  const previous = new Map<string, { node: string; segment: Segment }>()
  const pending = new Set(campusPoints.map((point) => point.id))
  distance.set(from, 0)
  while (pending.size) {
    const current = [...pending].reduce((best, id) => distance.get(id)! < distance.get(best)! ? id : best)
    if (distance.get(current) === Infinity || current === to) break
    pending.delete(current)
    for (const segment of usable) {
      const next = segment.a === current ? segment.b : segment.b === current ? segment.a : null
      if (!next || !pending.has(next)) continue
      const candidate = distance.get(current)! + segment.metros
      if (candidate < distance.get(next)!) { distance.set(next, candidate); previous.set(next, { node: current, segment }) }
    }
  }
  if (!previous.has(to)) return null
  const steps: RouteStep[] = []
  for (let node = to; node !== from;) {
    const { node: prior, segment } = previous.get(node)!
    const forward = segment.a === prior
    steps.unshift({ desde: prior, hasta: node, metros: segment.metros, indicacion: `${forward ? segment.ab : segment.ba} durante unos ${segment.metros} metros, hasta ${pointName(node)}.`, peligros: segment.peligros })
    node = prior
  }
  return steps
}

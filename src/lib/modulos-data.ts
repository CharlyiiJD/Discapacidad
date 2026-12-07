import { supabase } from './supabase'

/** Mensaje claro cuando las tablas aún no se han creado o la red falla. */
export function friendlyError(error: unknown, fallback: string): string {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : ''
  if (code === 'PGRST205' || code === '42P01') return 'Este módulo aún no está habilitado en la base de datos. La administración debe ejecutar el script supabase/modulos-uncp-accesible.sql.'
  if (code === '42501') return 'Tu cuenta no tiene permiso para realizar esta acción.'
  if (error instanceof Error && error.message && !('code' in error)) return error.message
  return fallback
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) throw new Error('Tu sesión ha terminado. Vuelve a iniciar sesión.')
  return data.user.id
}

/* ───────────── Comunicados ───────────── */
export type Comunicado = {
  id: string; titulo: string; fecha: string; oficina: string; cuerpo: string
  tipo: 'general' | 'phishing'; estado: 'borrador' | 'publicado'; origen: 'texto' | 'ocr'; created_at: string
}
export type ComunicadoInput = Pick<Comunicado, 'titulo' | 'fecha' | 'oficina' | 'cuerpo' | 'tipo' | 'origen'>
const comunicadoColumns = 'id,titulo,fecha,oficina,cuerpo,tipo,estado,origen,created_at'

export const oficinas = ['Rectorado', 'Oficina General de Comunicación e Imagen', 'Dirección de Admisión', 'Oficina de Bienestar Universitario', 'Oficina de Tecnologías de la Información', 'Oficina de Infraestructura', 'Defensoría Universitaria', 'Biblioteca Central'] as const

export async function getComunicados(signal: AbortSignal, includeDrafts = false): Promise<Comunicado[]> {
  let query = supabase.from('comunicados').select(comunicadoColumns)
  if (!includeDrafts) query = query.eq('estado', 'publicado')
  const { data, error } = await query.order('fecha', { ascending: false }).order('created_at', { ascending: false }).limit(100).abortSignal(signal).returns<Comunicado[]>()
  if (error) throw error
  return data ?? []
}

/** Crea un comunicado. Si `publish` es true, la persona que lo guarda queda registrada como aprobadora. */
export async function saveComunicado(input: ComunicadoInput, publish: boolean): Promise<Comunicado> {
  const userId = await currentUserId()
  const row = { ...input, estado: publish ? 'publicado' : 'borrador', aprobado_por: publish ? userId : null, aprobado_en: publish ? new Date().toISOString() : null }
  const { data, error } = await supabase.from('comunicados').insert(row).select(comunicadoColumns).single<Comunicado>()
  if (error) throw error
  return data
}

export async function approveComunicado(id: string, changes: Partial<ComunicadoInput>): Promise<Comunicado> {
  const userId = await currentUserId()
  const { data, error } = await supabase.from('comunicados')
    .update({ ...changes, estado: 'publicado', aprobado_por: userId, aprobado_en: new Date().toISOString() })
    .eq('id', id).select(comunicadoColumns).single<Comunicado>()
  if (error) throw error
  return data
}

export async function deleteComunicado(id: string): Promise<void> {
  const { error } = await supabase.from('comunicados').delete().eq('id', id)
  if (error) throw error
}

/* ───────────── Reporte de barreras ───────────── */
export const barrierCategories = {
  infraestructura: { label: 'Infraestructura: rampas, escaleras, ascensores, baños', office: 'Oficina de Infraestructura' },
  senalizacion: { label: 'Señalización: falta de braille, carteles o guías podotáctiles', office: 'Oficina de Infraestructura' },
  obras: { label: 'Obras o desniveles temporales en el campus', office: 'Oficina de Infraestructura' },
  digital: { label: 'Digital: páginas web, plataformas o documentos inaccesibles', office: 'Oficina de Tecnologías de la Información' },
  servicios: { label: 'Atención y servicios: trámites, biblioteca, comedor', office: 'Oficina de Bienestar Universitario' },
  via_publica: { label: 'Vía pública fuera del campus: veredas, cruces, paraderos', office: 'OMAPED Huancayo (vía Bienestar Universitario)' },
} as const
export type BarrierCategory = keyof typeof barrierCategories
export type BarrierReport = {
  id: string; categoria: BarrierCategory; descripcion: string; lugar: string; latitud: number | null; longitud: number | null
  precision_m: number | null; via_publica: boolean; oficina_responsable: string; dictado_por_voz: boolean
  estado: 'recibido' | 'en_atencion' | 'resuelto'; created_at: string
}
export const barrierStates = { recibido: 'Recibido', en_atencion: 'En atención', resuelto: 'Resuelto' } as const
const barrierColumns = 'id,categoria,descripcion,lugar,latitud,longitud,precision_m,via_publica,oficina_responsable,dictado_por_voz,estado,created_at'

export async function createBarrierReport(input: { categoria: BarrierCategory; descripcion: string; lugar: string; latitud: number | null; longitud: number | null; precision_m: number | null; dictado_por_voz: boolean }): Promise<BarrierReport> {
  const userId = await currentUserId()
  const row = { ...input, usuario_id: userId, via_publica: input.categoria === 'via_publica', oficina_responsable: barrierCategories[input.categoria].office }
  const { data, error } = await supabase.from('reportes_barreras').insert(row).select(barrierColumns).single<BarrierReport>()
  if (error) throw error
  return data
}

/** Con RLS, un estudiante recibe solo sus reportes; el rol master recibe todos. */
export async function getBarrierReports(signal: AbortSignal): Promise<BarrierReport[]> {
  const { data, error } = await supabase.from('reportes_barreras').select(barrierColumns).order('created_at', { ascending: false }).limit(500).abortSignal(signal).returns<BarrierReport[]>()
  if (error) throw error
  return data ?? []
}

export async function updateBarrierState(id: string, estado: BarrierReport['estado']): Promise<void> {
  const { error } = await supabase.from('reportes_barreras').update({ estado }).eq('id', id)
  if (error) throw error
}

const csvCell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`
/** Informe para la OMAPED con los reportes de vía pública (CSV compatible con Excel). */
export function omapedCsv(reports: BarrierReport[]): string {
  const header = ['Código', 'Fecha', 'Lugar', 'Descripción', 'Latitud', 'Longitud', 'Precisión (m)', 'Estado']
  const rows = reports.filter((report) => report.via_publica).map((report) => [report.id.slice(0, 8).toUpperCase(), new Date(report.created_at).toLocaleString('es-PE', { timeZone: 'America/Lima' }), report.lugar, report.descripcion, report.latitud ?? '', report.longitud ?? '', report.precision_m ? Math.round(report.precision_m) : '', barrierStates[report.estado]])
  return '﻿' + [header, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')
}

/* ───────────── Ajustes razonables ───────────── */
export const adjustmentOptions = {
  examen_digital: 'Examen en formato digital accesible',
  braille: 'Materiales y exámenes en braille',
  tiempo_adicional: 'Tiempo adicional en evaluaciones',
  lector_pantalla: 'Uso de lector de pantalla o software de apoyo',
  interprete_lsp: 'Intérprete de lengua de señas peruana',
  ubicacion_aula: 'Ubicación preferente o aula accesible',
  materiales_anticipados: 'Materiales de clase entregados con anticipación',
} as const
export type AdjustmentKey = keyof typeof adjustmentOptions
export type AdjustmentRequest = { id: string; ajustes: AdjustmentKey[]; detalle: string | null; codigo_constancia: string; estado: 'vigente' | 'retirada'; created_at: string; consentimiento_en: string; retirada_en: string | null }
export type AdjustmentNotice = { id: string; ajuste_id: string; curso_id: string; curso_nombre: string; docente: string; ajustes: AdjustmentKey[]; leida_en: string | null; created_at: string }
const adjustmentColumns = 'id,ajustes,detalle,codigo_constancia,estado,created_at,consentimiento_en,retirada_en'
const noticeColumns = 'id,ajuste_id,curso_id,curso_nombre,docente,ajustes,leida_en,created_at'

export async function getMyAdjustment(signal: AbortSignal): Promise<{ request: AdjustmentRequest | null; notices: AdjustmentNotice[] }> {
  const userId = await currentUserId()
  const { data, error } = await supabase.from('ajustes_razonables').select(adjustmentColumns).eq('estudiante_id', userId).eq('estado', 'vigente')
    .order('created_at', { ascending: false }).limit(1).abortSignal(signal).returns<AdjustmentRequest[]>()
  if (error) throw error
  const request = data?.[0] ?? null
  if (!request) return { request: null, notices: [] }
  const notices = await supabase.from('ajustes_notificaciones').select(noticeColumns).eq('ajuste_id', request.id).order('curso_nombre').abortSignal(signal).returns<AdjustmentNotice[]>()
  if (notices.error) throw notices.error
  return { request, notices: notices.data ?? [] }
}

/**
 * Registra los ajustes una sola vez y genera una notificación por cada curso matriculado con su docente.
 * Los docentes reciben solo la lista de ajustes, nunca el detalle libre (minimización de datos).
 */
export async function createAdjustment(input: { ajustes: AdjustmentKey[]; detalle: string; courses: { curso_id: string; curso_nombre: string; docente: string }[] }): Promise<{ request: AdjustmentRequest; notices: AdjustmentNotice[] }> {
  const userId = await currentUserId()
  const { data, error } = await supabase.from('ajustes_razonables')
    .insert({ estudiante_id: userId, ajustes: input.ajustes, detalle: input.detalle.trim() || null, consentimiento: true })
    .select(adjustmentColumns).single<AdjustmentRequest>()
  if (error) throw error
  if (!input.courses.length) return { request: data, notices: [] }
  const rows = input.courses.map((course) => ({ ajuste_id: data.id, ...course, ajustes: input.ajustes }))
  const notices = await supabase.from('ajustes_notificaciones').insert(rows).select(noticeColumns).returns<AdjustmentNotice[]>()
  if (notices.error) throw notices.error
  return { request: data, notices: notices.data ?? [] }
}

export async function withdrawAdjustment(id: string): Promise<void> {
  const { error } = await supabase.from('ajustes_razonables').update({ estado: 'retirada', retirada_en: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}

/** Bandeja del docente: notificaciones recibidas (sin datos de salud adicionales). */
export async function getTeacherNotices(signal: AbortSignal): Promise<AdjustmentNotice[]> {
  const { data, error } = await supabase.from('ajustes_notificaciones').select(noticeColumns).order('created_at', { ascending: false }).limit(200).abortSignal(signal).returns<AdjustmentNotice[]>()
  if (error) throw error
  return data ?? []
}

export async function acknowledgeNotice(id: string): Promise<void> {
  const { error } = await supabase.from('ajustes_notificaciones').update({ leida_en: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}

export function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

import { supabase } from './supabase'
import { isRecord, parseAction, type AssistantMessage, type AssistantReply } from '../../supabase/functions/_shared/assistant-contract'

export async function requestAssistant(messages: AssistantMessage[], page: string, signal: AbortSignal): Promise<AssistantReply> {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw new Error('No se pudo comprobar tu sesión. Inténtalo nuevamente.')
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY }
  if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`
  const timeout = AbortSignal.timeout(30000)
  let response: Response
  try {
    response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/voice-assistant`, { method: 'POST', headers, body: JSON.stringify({ messages, page }), signal: AbortSignal.any([signal, timeout]) })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error('El micrófono puede transcribir, pero no se pudo contactar al servicio del asistente. Primero debe desplegarse voice-assistant en Supabase y configurarse sus secretos y los orígenes permitidos. Si ya está configurado, comprueba la conexión.')
  }
  let body: unknown
  try { body = await response.json() } catch { throw new Error('El asistente no devolvió una respuesta válida.') }
  if (response.status === 404) throw new Error('El asistente aún no está disponible: falta desplegar la función voice-assistant en Supabase. El micrófono puede transcribir, pero todavía no puede obtener respuestas ni ejecutar acciones.')
  if (response.status === 401) throw new Error('No se pudo acceder al asistente. Comprueba tu sesión y la configuración de autenticación de la función en Supabase.')
  if (!response.ok) throw new Error(isRecord(body) && typeof body.error === 'string' ? body.error.slice(0, 500) : 'El asistente no está disponible. Puedes seguir usando la página normalmente.')
  if (!isRecord(body) || typeof body.message !== 'string' || body.message.length > 2000 || !Object.hasOwn(body, 'action')) throw new Error('No se pudo validar la respuesta del asistente.')
  return { message: body.message, action: body.action === null ? null : parseAction(body.action) }
}

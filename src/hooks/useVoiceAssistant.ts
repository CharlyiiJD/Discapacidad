import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/auth-context'
import { commandConfirmation, interpretLocalCommand, type LocalCommandState } from '../lib/local-assistant'
import { applyFieldValue, currentAssistantPage, executeAssistantAction } from '../lib/assistant-actions'
import { requestAssistant } from '../lib/assistant-api'
import { useAssistantVoice } from './useAssistantVoice'
import type { AssistantAction, AssistantMessage } from '../../supabase/functions/_shared/assistant-contract'

type FillAction = Extract<AssistantAction, { name: 'fill_form_field' }>
const sensitive = /(?:sk-[a-zA-Z0-9_-]{12,}|eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.|(?:contrase[nñ]a|clave(?: de acceso)?|password|c[oó]digo de (?:autenticaci[oó]n|verificaci[oó]n))\s*(?:es|con|:|=)\s*\S+)/i

export function useVoiceAssistant() {
  const { user, signOut } = useAuth()
  const [notice, setNotice] = useState({ id: 0, text: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<FillAction | null>(null)
  const controller = useRef<AbortController | null>(null)
  const actionNavigation = useRef(false)
  const selfLogout = useRef(false)
  const routes = useRef<string[]>([currentAssistantPage()])
  const goingBack = useRef(false)
  const commandState = useRef<LocalCommandState>({})
  const history = useRef<AssistantMessage[]>([])
  const sendRef = useRef<(text: string) => void>(() => {})
  const voice = useAssistantVoice((text) => sendRef.current(text))
  const { speak, stopListening, stopSpeaking, clearError, setVoiceMuted, startListening } = voice
  const announce = useCallback((text: string, spoken = true) => {
    setNotice((previous) => ({ id: previous.id + 1, text }))
    if (spoken) speak(text)
  }, [speak])
  const cancel = useCallback(() => {
    controller.current?.abort()
    controller.current = null
    actionNavigation.current = false
    setBusy(false)
    pending.current = null
    commandState.current = {}
    history.current = []
    stopListening()
    stopSpeaking()
  }, [stopListening, stopSpeaking])
  useEffect(() => {
    if (selfLogout.current && !user) { selfLogout.current = false; commandState.current = {}; pending.current = null; return }
    selfLogout.current = false
    cancel()
    setNotice({ id: 0, text: '' })
    setError('')
    routes.current = [currentAssistantPage()]
  }, [user?.id, cancel])
  useEffect(() => {
    const changed = () => {
      stopListening()
      stopSpeaking()
      if (!actionNavigation.current) { controller.current?.abort(); controller.current = null; setBusy(false); pending.current = null; commandState.current = {} }
      const page = currentAssistantPage()
      if (!goingBack.current && routes.current.at(-1) !== page) routes.current = [...routes.current, page].slice(-20)
      goingBack.current = false
    }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [stopListening, stopSpeaking])
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => { if (voice.error) speak(voice.error) }, [voice.error, speak])

  const send = useCallback(async (raw: string) => {
    const text = raw.trim()
    if (!text || controller.current) return
    stopListening()
    stopSpeaking()
    clearError()
    if (text.length > 1000 || sensitive.test(text)) {
      const message = 'No dictes contraseñas, códigos ni claves. Utiliza el teclado para escribirlos en sus campos protegidos.'
      setError(message); announce(message); return
    }
    setError('')
    const request = new AbortController()
    controller.current = request
    setBusy(true)
    try {
      const interpreted = interpretLocalCommand(text, currentAssistantPage(), commandState.current)
      let reply = interpreted.reply
      const local = reply.action
      // Stop commands always work, even while a field awaits confirmation.
      if (local?.name === 'stop_listening') { cancel(); announce('Micrófono desactivado.'); return }
      if (local?.name === 'stop_speaking') { stopSpeaking(); announce('Voz detenida.', false); return }
      if (local?.name === 'mute_voice') { setVoiceMuted(true); announce('Respuestas habladas desactivadas.', false); return }
      if (local?.name === 'unmute_voice') { setVoiceMuted(false); announce('Respuestas habladas activadas.'); return }
      if (pending.current) {
        const confirmation = commandConfirmation(text)
        if (confirmation === true) { const outcome = applyFieldValue(pending.current); pending.current = null; announce(outcome.text) }
        else if (confirmation === false) { pending.current = null; announce('No se modificó el campo.') }
        else announce('Hay un dato pendiente. Di confirmar dato para escribirlo o no para descartarlo. No enviaré el formulario.')
        return
      }
      commandState.current = interpreted.state
      const userMessage: AssistantMessage = { role: 'user', content: text }
      if (interpreted.unrecognized) {
        // Free-form phrases the local patterns miss go to the voice-assistant function.
        // If it is unavailable, keep the local hint so the user still gets guidance.
        try {
          reply = await requestAssistant([...history.current, userMessage].slice(-12), currentAssistantPage(), request.signal)
        } catch (failure) {
          if (request.signal.aborted) throw failure
          console.warn('voice-assistant no disponible:', failure)
        }
        request.signal.throwIfAborted()
      }
      if (reply.message) history.current = [...history.current, userMessage, { role: 'assistant' as const, content: reply.message.slice(0, 1600) }].slice(-10)
      else history.current = [...history.current, userMessage].slice(-10)
      const action = reply.action
      if (action?.name === 'stop_listening') { cancel(); announce('Micrófono desactivado.'); return }
      if (action?.name === 'stop_speaking') { stopSpeaking(); announce('Voz detenida.', false); return }
      if (action?.name === 'mute_voice') { setVoiceMuted(true); announce('Respuestas habladas desactivadas.', false); return }
      if (action?.name === 'unmute_voice') { setVoiceMuted(false); announce('Respuestas habladas activadas.'); return }
      if (action?.name === 'fill_form_field') {
        pending.current = action
        announce(`Propongo completar el campo con: ${action.arguments.value}. Activa el micrófono y di confirmar dato o no. No enviaré el formulario.`)
      } else if (action?.name === 'sign_out') {
        if (!user) { announce('No hay una sesión iniciada.'); return }
        selfLogout.current = true
        // Supabase can clear the local session even when server revocation fails.
        // Preserve that auth transition so the resulting error is not erased.
        await signOut()
        if (!request.signal.aborted) announce('Tu sesión se ha cerrado correctamente.')
      } else if (action) {
        actionNavigation.current = ['navigate_to_page', 'navigate_to_section', 'open_academic_section', 'get_student_courses', 'get_student_grades', 'get_student_schedule', 'get_student_credits', 'get_enrollment_status', 'open_registration', 'open_login', 'close_auth_dialog', 'focus_form_field', 'next_form_field', 'previous_form_field', 'go_back'].includes(action.name)
        const outcome = await executeAssistantAction(action, user?.id, request.signal, () => {
          if (routes.current.length < 2) return null
          routes.current.pop(); goingBack.current = true
          return routes.current.at(-1) ?? null
        })
        request.signal.throwIfAborted()
        announce(outcome.text)
      } else announce(reply.message)
    } catch (failure) {
      if (!request.signal.aborted) {
        const message = failure instanceof Error ? failure.message : 'No se pudo completar la instrucción. Inténtalo nuevamente.'
        setError(message); announce(message)
      }
    } finally {
      if (controller.current === request) { controller.current = null; actionNavigation.current = false; setBusy(false) }
    }
  }, [announce, cancel, clearError, setVoiceMuted, signOut, stopListening, stopSpeaking, user?.id])
  useEffect(() => { sendRef.current = (text) => { void send(text) } }, [send])
  const toggle = useCallback(() => {
    if (voice.listening || voice.speaking || busy) { cancel(); setError(''); clearError(); announce('Asistente detenido.', false) }
    else { setError(''); startListening() }
  }, [voice.listening, voice.speaking, busy, cancel, clearError, announce, startListening])
  return { notice, busy, error, toggle, cancel, voice }
}

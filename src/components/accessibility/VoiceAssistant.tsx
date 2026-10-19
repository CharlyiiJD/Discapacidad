import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Mic, MicOff } from 'lucide-react'
import { useVoiceAssistant } from '../../hooks/useVoiceAssistant'
import type { AuthMode } from '../auth/AuthDialog'
import './VoiceAssistant.css'

export default function VoiceAssistant({ authMode }: { authMode: AuthMode | null }) {
  const assistant = useVoiceAssistant()
  const { voice, busy, toggle, cancel } = assistant
  const [host, setHost] = useState<HTMLElement>(document.body)
  const latest = useRef({ toggle, cancel, active: false })
  const active = voice.listening || voice.speaking || busy
  useEffect(() => { latest.current = { toggle, cancel, active } }, [toggle, cancel, active])
  useEffect(() => { setHost(authMode ? document.getElementById('auth-dialog') ?? document.body : document.body) }, [authMode])
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.isComposing || event.repeat) return
      if (event.code === 'KeyV' && event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey) { event.preventDefault(); event.stopPropagation(); latest.current.toggle() }
      else if (event.key === 'Escape' && latest.current.active) { event.preventDefault(); event.stopPropagation(); latest.current.cancel() }
    }
    window.addEventListener('keydown', shortcut, true)
    return () => window.removeEventListener('keydown', shortcut, true)
  }, [])
  const error = assistant.error || voice.error
  const label = voice.listening ? 'Desactivar micrófono del asistente de voz' : active ? 'Detener asistente de voz' : 'Activar micrófono del asistente de voz'
  return createPortal(<div className="assistant-voice-control" data-speech-controls>
    <button type="button" className={`assistant-launcher${voice.listening ? ' is-listening' : ''}${busy ? ' is-processing' : ''}`} onClick={toggle} aria-label={label} aria-pressed={active} aria-keyshortcuts="Alt+Shift+V" aria-describedby="assistant-voice-help" title={`${label} (Alt + Shift + V)`}>
      {voice.listening ? <Mic aria-hidden="true" size={28} /> : <MicOff aria-hidden="true" size={26} />}
    </button>
    <span id="assistant-voice-help" className="screen-reader-only">Alt, Mayúsculas y V activa o detiene el asistente. Escucha una instrucción por activación y se detiene a los quince segundos. Puedes decir apaga el micrófono, cerrar sesión o cierra el modal de registro. Nunca dictes contraseñas. El reconocimiento del navegador puede necesitar Internet. Escape detiene la escucha o la respuesta actual.</span>
    <div id="assistant-announcement" className="screen-reader-only" role="status" aria-live={voice.muted ? 'polite' : 'off'} aria-atomic="true"><span key={assistant.notice.id}>{!error && assistant.notice.text}</span></div>
    <div id="assistant-state" className="screen-reader-only" role="status" aria-live="polite">{voice.listening ? 'Micrófono activado. Escuchando una instrucción.' : busy ? 'Procesando instrucción.' : ''}</div>
    <div id="assistant-error" className="assistant-voice-error" role="alert" aria-live={voice.muted ? 'assertive' : 'off'}>{error}</div>
  </div>, host)
}

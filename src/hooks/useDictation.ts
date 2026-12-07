import { useEffect, useRef, useState } from 'react'

type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void; stop: () => void; abort: () => void
}
type RecognitionConstructor = new () => Recognition

function getRecognition(): RecognitionConstructor | null {
  const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

/** Dictado por voz (Web Speech API). Devuelve el texto final reconocido mediante `onText`. */
export function useDictation(onText: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [message, setMessage] = useState('')
  const recognition = useRef<Recognition | null>(null)
  const callback = useRef(onText)
  const supported = typeof window !== 'undefined' && getRecognition() !== null

  useEffect(() => { callback.current = onText }, [onText])
  useEffect(() => () => recognition.current?.abort(), [])

  function start() {
    const Constructor = getRecognition()
    if (!Constructor) { setMessage('Tu navegador no permite dictado. Puedes usar el dictado del teclado de tu celular.'); return }
    if (window.speechSynthesis?.speaking) window.speechSynthesis.cancel()
    const instance = new Constructor()
    instance.lang = 'es-PE'
    instance.continuous = true
    instance.interimResults = false
    instance.onresult = (event) => {
      for (let index = event.resultIndex; index < event.results.length; index++) if (event.results[index].isFinal) callback.current(event.results[index][0].transcript.trim())
    }
    instance.onerror = (event) => setMessage(event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'No se concedió permiso para usar el micrófono.' : event.error === 'no-speech' ? 'No se escuchó ninguna voz. Vuelve a intentarlo.' : 'El dictado se interrumpió. Vuelve a intentarlo.')
    instance.onend = () => { setListening(false); recognition.current = null }
    recognition.current = instance
    setMessage('Escuchando. Describe la barrera y pulsa «Detener dictado» al terminar.')
    setListening(true)
    instance.start()
  }

  function stop() {
    recognition.current?.stop()
    setMessage('Dictado detenido. Revisa el texto antes de enviar.')
  }

  return { supported, listening, message, start, stop }
}

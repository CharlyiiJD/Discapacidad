import { useCallback, useEffect, useRef, useState } from 'react'
import { speechChunks } from '../lib/speech-content'

type RecognitionEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> }
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: RecognitionEvent) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null; start(): void; abort(): void }
type VoiceWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
const audioEvent = (active: boolean) => document.dispatchEvent(new CustomEvent('my-university:assistant-audio', { detail: active }))

export function useAssistantVoice(onTranscript: (text: string) => void) {
  const [supported] = useState(() => !!((window as VoiceWindow).SpeechRecognition ?? (window as VoiceWindow).webkitSpeechRecognition))
  const [speechSupported] = useState(() => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window)
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [muted, setMuted] = useState(true)
  const mutedRef = useRef(true)
  const explicitVoicePreference = useRef(false)
  const [error, setError] = useState('')
  const recognition = useRef<Recognition | null>(null)
  const onResult = useRef(onTranscript)
  const voice = useRef<SpeechSynthesisVoice | null>(null)
  const speechToken = useRef(0)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const activeMic = useRef(false)
  const micTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => { onResult.current = onTranscript }, [onTranscript])
  const stopSpeaking = useCallback(() => {
    speechToken.current++
    if (utterance.current && speechSupported) window.speechSynthesis.cancel()
    utterance.current = null
    setSpeaking(false)
    if (!activeMic.current) audioEvent(false)
  }, [speechSupported])
  const stopListening = useCallback(() => {
    activeMic.current = false
    clearTimeout(micTimeout.current)
    const instance = recognition.current
    recognition.current = null
    instance?.abort()
    setListening(false)
    audioEvent(false)
  }, [])
  const speak = useCallback((text: string) => {
    if (!speechSupported || mutedRef.current || document.hidden || !text.trim()) return
    stopListening()
    stopSpeaking()
    audioEvent(true)
    const token = speechToken.current
    const parts = speechChunks(text)
    const next = (index: number) => {
      if (token !== speechToken.current) return
      if (index >= parts.length) { utterance.current = null; setSpeaking(false); audioEvent(false); return }
      const item = new SpeechSynthesisUtterance(parts[index])
      item.voice = voice.current
      item.lang = voice.current?.lang ?? 'es-PE'
      item.onend = () => next(index + 1)
      item.onerror = (event) => {
        if (token !== speechToken.current) return
        stopSpeaking()
        if (!['canceled', 'interrupted'].includes(event.error)) setError('No se pudo reproducir la voz. Puedes continuar con el teclado o tu lector de pantalla.')
      }
      utterance.current = item
      setSpeaking(true)
      try { window.speechSynthesis.speak(item) } catch { stopSpeaking(); setError('La voz no está disponible. Puedes continuar con los controles de la página o tu lector de pantalla.') }
    }
    next(0)
  }, [speechSupported, stopListening, stopSpeaking])
  const startListening = useCallback(() => {
    stopSpeaking()
    if (activeMic.current) return
    const Constructor = (window as VoiceWindow).SpeechRecognition ?? (window as VoiceWindow).webkitSpeechRecognition
    if (!Constructor) { setError('Este navegador no admite reconocimiento de voz. Usa los controles de la página con el teclado o tu lector de pantalla.'); return }
    if (!explicitVoicePreference.current && speechSupported) { mutedRef.current = false; setMuted(false) }
    setError('')
    const instance = new Constructor()
    recognition.current = instance
    let received = false
    instance.lang = 'es-PE'
    instance.continuous = false
    instance.interimResults = false
    instance.onresult = (event) => {
      if (recognition.current !== instance || !activeMic.current) return
      received = true
      const text = Array.from(event.results).map((entry) => entry[0]?.transcript ?? '').join(' ').trim()
      stopListening()
      if (text) onResult.current(text)
    }
    instance.onerror = (event) => {
      if (recognition.current !== instance) return
      received = true
      stopListening()
      if (event.error !== 'aborted') setError(['not-allowed', 'service-not-allowed'].includes(event.error) ? 'El permiso del micrófono fue denegado. Puedes usar los controles de la página con el teclado.' : event.error === 'no-speech' ? 'No se reconoció voz. Activa el micrófono para volver a intentarlo.' : 'No se pudo reconocer la voz. Comprueba el micrófono y la conexión o utiliza los controles de la página.')
    }
    instance.onend = () => {
      if (recognition.current !== instance) return
      stopListening()
      if (!received) setError('No se reconoció ninguna instrucción. Activa el micrófono para volver a intentarlo.')
    }
    activeMic.current = true
    setListening(true)
    audioEvent(true)
    try {
      instance.start()
      if (activeMic.current) micTimeout.current = setTimeout(() => {
        if (recognition.current !== instance) return
        stopListening()
        setError('La escucha terminó después de quince segundos. Activa el micrófono para volver a intentarlo.')
      }, 15000)
    } catch { stopListening(); setError('No se pudo activar el micrófono. Utiliza los controles de la página con el teclado.') }
  }, [stopSpeaking, stopListening, speechSupported])
  useEffect(() => {
    if (!speechSupported) return
    const update = () => { const voices = window.speechSynthesis.getVoices(); voice.current = voices.find((entry) => entry.lang.toLowerCase() === 'es-pe') ?? voices.find((entry) => entry.lang.startsWith('es') && entry.localService) ?? voices.find((entry) => entry.lang.startsWith('es')) ?? null }
    update()
    window.speechSynthesis.addEventListener('voiceschanged', update)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update)
  }, [speechSupported])
  useEffect(() => { if (muted) stopSpeaking() }, [muted, stopSpeaking])
  useEffect(() => {
    const hidden = () => { if (document.hidden) { stopListening(); stopSpeaking() } }
    document.addEventListener('visibilitychange', hidden)
    return () => { document.removeEventListener('visibilitychange', hidden); stopListening(); stopSpeaking() }
  }, [stopListening, stopSpeaking])
  const setVoiceMuted = useCallback((value: boolean) => { explicitVoicePreference.current = true; mutedRef.current = value; setMuted(value); if (value) stopSpeaking() }, [stopSpeaking])
  const toggleMuted = () => setVoiceMuted(!mutedRef.current)
  const clearError = useCallback(() => setError(''), [])
  return { supported, speechSupported, listening, speaking, muted, setVoiceMuted, toggleMuted, error, clearError, speak, startListening, stopListening, stopSpeaking }
}

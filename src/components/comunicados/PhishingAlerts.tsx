import { useEffect, useRef, useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import type { Comunicado } from '../../lib/modulos-data'
import { markAlertSeen, seenAlerts, showSystemNotification } from './phishing-notifications'
import '../../pages/modulos.css'

type Alert = Pick<Comunicado, 'id' | 'titulo' | 'oficina' | 'fecha'>

/** Muestra alertas de phishing publicadas que la persona aún no ha descartado y las envía como notificación. */
export default function PhishingAlerts() {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const regionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
    supabase.from('comunicados').select('id,titulo,oficina,fecha').eq('tipo', 'phishing').eq('estado', 'publicado').gte('fecha', since)
      .order('fecha', { ascending: false }).limit(3).abortSignal(controller.signal).returns<Alert[]>()
      .then(({ data }) => { if (data) setAlerts(data.filter((item) => !seenAlerts().includes(item.id))) }, () => undefined)

    const channel = supabase.channel('alertas-phishing')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comunicados', filter: 'tipo=eq.phishing' }, (payload) => {
        const row = payload.new as Partial<Comunicado>
        if (row.estado !== 'publicado' || !row.id || seenAlerts().includes(row.id)) return
        const alert = { id: row.id, titulo: row.titulo ?? 'Nueva alerta de seguridad', oficina: row.oficina ?? 'UNCP', fecha: row.fecha ?? '' }
        setAlerts((previous) => previous.some((item) => item.id === alert.id) ? previous : [alert, ...previous])
        showSystemNotification(alert.id, alert.titulo, alert.oficina)
      })
      .subscribe()
    return () => { controller.abort(); void supabase.removeChannel(channel) }
  }, [])

  if (!alerts.length) return null
  function dismiss(id: string) {
    markAlertSeen(id)
    setAlerts((previous) => previous.filter((item) => item.id !== id))
    requestAnimationFrame(() => document.getElementById('contenido-principal')?.focus({ preventScroll: true }))
  }

  return (
    <section ref={regionRef} className="phishing-banner" aria-label="Alertas de seguridad" role="alert">
      {alerts.map((alert) => (
        <div className="content-container phishing-banner-inner" key={alert.id}>
          <h2><ShieldAlert size={22} aria-hidden="true" />Alerta de phishing: {alert.titulo}</h2>
          <p>Emitida por {alert.oficina}. No abras enlaces ni compartas tu contraseña o código de verificación.</p>
          <div className="module-actions">
            <a className="module-button" href={`#comunicados/${alert.id}`} onClick={() => markAlertSeen(alert.id)}>Leer la alerta completa: {alert.titulo}</a>
            <button type="button" className="module-button module-button--secondary" onClick={() => dismiss(alert.id)} aria-label={`Entendido, ocultar la alerta ${alert.titulo}`}>Entendido</button>
          </div>
        </div>
      ))}
    </section>
  )
}

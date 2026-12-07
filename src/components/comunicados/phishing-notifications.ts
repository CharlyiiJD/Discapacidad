const SEEN_KEY = 'uncp-alertas-vistas'

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

export async function requestAlertNotifications(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

export function showSystemNotification(id: string, title: string, office: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  try {
    const notification = new Notification('Alerta de phishing · UNCP Accesible', { body: `${title}. Emitido por ${office}. No abras enlaces ni compartas tu contraseña.`, tag: `phishing-${id}`, lang: 'es', icon: '/mini-logo.png' })
    notification.onclick = () => { window.focus(); window.location.hash = `comunicados/${id}`; notification.close() }
  } catch { /* Algunos navegadores móviles solo permiten notificaciones desde un service worker. */ }
}

export function seenAlerts(): string[] {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[] } catch { return [] }
}

export function markAlertSeen(id: string) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seenAlerts(), id])].slice(-50))) } catch { /* almacenamiento no disponible */ }
}

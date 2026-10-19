const script = `
for i = 1, #KEYS do
  local count = tonumber(redis.call('GET', KEYS[i]) or '0')
  if count >= tonumber(ARGV[(i-1)*2+1]) then return 0 end
end
for i = 1, #KEYS do
  local count = redis.call('INCR', KEYS[i])
  if count == 1 then redis.call('EXPIRE', KEYS[i], ARGV[(i-1)*2+2]) end
end
return 1`

const messages = {
  'redis-url': 'UPSTASH_REDIS_REST_URL no es una URL HTTPS válida. Usa la REST URL de la base, sin comillas.',
  'redis-token': 'UPSTASH_REDIS_REST_TOKEN falta o contiene un formato inválido. Usa solo el token REST, sin comillas.',
  'redis-salt': 'ASSISTANT_RATE_SALT debe contener al menos 32 caracteres, sin comillas.',
  'redis-auth': 'Redis rechazó el token REST. Comprueba que la URL y el token pertenecen a la misma base de Upstash.',
  'redis-permission': 'El token de Redis no permite actualizar los contadores. Usa un token con permisos de lectura, escritura y EVAL, no uno de solo lectura.',
  'redis-limit': 'Upstash alcanzó su límite de solicitudes. Revisa los límites de la base Redis.',
  'redis-endpoint': 'No se encontró el endpoint de Redis. Comprueba la REST URL y que la base siga disponible.',
  'redis-network': 'No se pudo conectar con Redis dentro del tiempo permitido. Comprueba que la base de Upstash esté disponible.',
  'redis-response': 'Redis devolvió una respuesta no válida para el control de consumo.',
  'redis-command': 'Redis rechazó el comando de control de consumo. Comprueba que el token permita EVAL y operaciones de escritura.',
} as const

export class QuotaError extends Error {
  readonly code: keyof typeof messages
  constructor(code: keyof typeof messages) { super(messages[code]); this.name = 'QuotaError'; this.code = code }
}

export async function consumeQuota(env: (name: string) => string | undefined, fetcher: typeof fetch, userId: string | null, ip: string) {
  const url = env('UPSTASH_REDIS_REST_URL')?.trim()
  const token = env('UPSTASH_REDIS_REST_TOKEN')?.trim()
  const salt = env('ASSISTANT_RATE_SALT')?.trim()
  try {
    const endpoint = new URL(url ?? '')
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || !endpoint.hostname) throw new Error()
  } catch { throw new QuotaError('redis-url') }
  if (!token || /[\s"']/.test(token)) throw new QuotaError('redis-token')
  if (!salt || salt.length < 32 || /^["']|["']$/.test(salt)) throw new QuotaError('redis-salt')
  const hash = async (text: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${text}`)))).map((byte) => byte.toString(16).padStart(2, '0')).join('')
  const now = Date.now()
  const minute = Math.floor(now / 60000)
  const day = Math.floor(now / 86400000)
  const identity = await hash(userId ? `user:${userId}` : `ip:${ip}`)
  const ipHash = await hash(`ip:${ip}`)
  const configured = Number(env('ASSISTANT_DAILY_LIMIT') ?? 200)
  const daily = Number.isInteger(configured) && configured >= 1 && configured <= 10000 ? configured : 200
  const keys = [`assistant:identity:${identity}:${minute}`, `assistant:ip:${ipHash}:${minute}`, `assistant:global:${day}`]
  let result: Response
  try {
    result = await fetcher(url!, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(['EVAL', script, '3', ...keys, userId ? '8' : '5', '120', '12', '120', String(daily), '172800']), signal: AbortSignal.timeout(5000) })
  } catch { throw new QuotaError('redis-network') }
  if (result.status === 401) throw new QuotaError('redis-auth')
  if (result.status === 429) throw new QuotaError('redis-limit')
  if (result.status === 404) throw new QuotaError('redis-endpoint')
  let data: unknown
  try { data = await result.json() } catch { throw new QuotaError('redis-response') }
  // Classify provider errors without exposing their raw text or credentials.
  if (typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string') {
    if (/NOPERM|READONLY|not allowed|not permitted|permission|read.only/i.test(data.error)) throw new QuotaError('redis-permission')
    if (/unauthorized|invalid token|authentication|invalid.*jwt/i.test(data.error)) throw new QuotaError('redis-auth')
    throw new QuotaError('redis-command')
  }
  if (result.status === 403) throw new QuotaError('redis-auth')
  if (!result.ok || typeof data !== 'object' || data === null || !('result' in data) || (data.result !== 0 && data.result !== 1)) throw new QuotaError('redis-response')
  return data.result === 1
}

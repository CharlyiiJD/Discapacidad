import assert from 'node:assert/strict'
import { createAssistantHandler } from '../supabase/functions/voice-assistant/handler.ts'
import { parseAction, assistantTools } from '../supabase/functions/_shared/assistant-contract.ts'

const config = { OPENAI_API_KEY: 'test-server-only', ASSISTANT_ALLOWED_ORIGINS: 'http://127.0.0.1:5176', SUPABASE_URL: 'https://test.supabase.co', SUPABASE_ANON_KEY: 'test-public', UPSTASH_REDIS_REST_URL: 'https://test.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'test-redis', ASSISTANT_RATE_SALT: 'test-private-salt-at-least-32-characters' }
let output = [{ type: 'function_call', name: 'open_registration', arguments: '{}' }]
let quota = 1, apiStatus = 200, authStatus = 200, completed = true, redisStatus = 200, redisError = null
let calls = [], modelInput, apiError = null
const fetcher = async (url, options) => {
  calls.push(url)
  if (url.includes('/auth/v1/user')) return Response.json({ id: '11111111-1111-4111-8111-111111111111' }, { status: authStatus })
  if (url.includes('upstash')) {
    const evalRequest = JSON.parse(options.body)
    assert.equal(evalRequest[0], 'EVAL')
    assert.equal(evalRequest[2], '3')
    assert.ok(!evalRequest.slice(3, 6).join().includes('11111111'))
    return Response.json(redisError ? { error: redisError } : { result: quota }, { status: redisStatus })
  }
  assert.equal(url, 'https://api.openai.com/v1/responses')
  modelInput = JSON.parse(options.body)
  assert.equal(modelInput.store, false)
  assert.equal(modelInput.parallel_tool_calls, false)
  assert.equal(options.headers.Authorization, 'Bearer test-server-only')
  return Response.json(apiError ? { error: apiError } : { status: completed ? 'completed' : 'incomplete', output }, { status: apiStatus })
}
const handler = createAssistantHandler((name) => config[name], fetcher)
const request = (overrides = {}, body = { messages: [{ role: 'user', content: 'Deseo crear una cuenta' }], page: 'inicio' }) => new Request('https://test.supabase.co/functions/v1/voice-assistant', { method: 'POST', headers: { Origin: 'http://127.0.0.1:5176', 'Content-Type': 'application/json', ...overrides }, body: JSON.stringify(body) })
const status = async (req, expected) => { const response = await handler(req); assert.equal(response.status, expected); return response.json() }
assert.deepEqual((await status(request(), 200)).action, { name: 'open_registration', arguments: {} })
assert.ok(assistantTools.every((tool) => tool.strict && tool.parameters.additionalProperties === false))
for (const action of [{ name: 'execute_sql', arguments: {} }, { name: 'navigate_to_page', arguments: { page: 'https://evil.test' } }, { name: 'fill_form_field', arguments: { field: 'register-password', value: 'secret' } }, { name: 'get_student_grades', arguments: { userId: 'other' } }]) assert.throws(() => parseAction(action))
await status(request({ Origin: 'https://evil.test' }), 403)
await status(request({}, { messages: [{ role: 'user', content: 'hola' }], page: 'admin' }), 400)
await status(request({}, { messages: [{ role: 'user', content: 'mi contraseña es secreta' }], page: 'inicio' }), 400)
await status(request({}, { messages: [{ role: 'user', content: 'a'.repeat(25000) }], page: 'inicio' }), 413)
await status(request({ Authorization: 'invalid' }), 401)
authStatus = 401
await status(request({ Authorization: 'Bearer test-user-session' }), 401)
authStatus = 200
quota = 0
calls = []
await status(request(), 429)
assert.ok(!calls.some((url) => url.includes('openai')))
quota = 1
const salt = config.ASSISTANT_RATE_SALT
delete config.ASSISTANT_RATE_SALT
calls = []
await status(request(), 503)
assert.ok(!calls.some((url) => url.includes('openai')))
config.ASSISTANT_RATE_SALT = salt
for (const [http, providerError, code] of [[401, null, 'redis-auth'], [403, 'NOPERM read-only token. Private detail must not be exposed', 'redis-permission'], [429, null, 'redis-limit'], [404, null, 'redis-endpoint'], [400, 'ERR command rejected. Private detail must not be exposed', 'redis-command']]) {
  redisStatus = http; redisError = providerError; calls = []
  const failure = await status(request(), 503)
  assert.equal(failure.code, code)
  assert.ok(!JSON.stringify(failure).includes('Private detail'))
  assert.ok(!calls.some((url) => url.includes('openai')))
}
redisStatus = 200; redisError = null
const originalUrl = config.UPSTASH_REDIS_REST_URL
config.UPSTASH_REDIS_REST_URL = 'rediss://invalid.test'
assert.equal((await status(request(), 503)).code, 'redis-url')
config.UPSTASH_REDIS_REST_URL = originalUrl
const originalToken = config.UPSTASH_REDIS_REST_TOKEN
config.UPSTASH_REDIS_REST_TOKEN = '"quoted-token"'
assert.equal((await status(request(), 503)).code, 'redis-token')
config.UPSTASH_REDIS_REST_TOKEN = originalToken
output = [{ type: 'function_call', name: 'execute_sql', arguments: '{}' }]
await status(request(), 502)
output = [{ type: 'function_call', name: 'get_student_grades', arguments: '{}' }]
assert.equal((await status(request(), 200)).action, null)
assert.equal((await status(request({ Authorization: 'Bearer test-user-session' }), 200)).action.name, 'get_student_grades')
assert.ok(modelInput.instructions.includes('Sesión verificada: sí'))
output.push({ type: 'function_call', name: 'open_login', arguments: '{}' })
await status(request(), 502)
output = [{ type: 'message', content: [{ type: 'output_text', text: '¿Quieres que abra tus notas?' }] }]
assert.equal((await status(request(), 200)).message, '¿Quieres que abra tus notas?')
completed = false
await status(request(), 503)
completed = true
apiStatus = 500
await status(request(), 503)
for (const [http, code, expectedHttp, message] of [[401, 'invalid_api_key', 503, 'clave de API'], [429, 'insufficient_quota', 429, 'no tiene cuota'], [429, 'rate_limit_exceeded', 429, 'límite temporal'], [404, 'model_not_found', 503, 'modelo configurado'], [403, null, 503, 'no tiene permiso'], [400, 'bad_request', 503, 'formato']]) {
  apiStatus = http; apiError = { code, message: 'Private credential must not be exposed' }
  const failure = await status(request(), expectedHttp)
  assert.ok(failure.error.includes(message))
  assert.ok(!JSON.stringify(failure).includes('Private credential'))
}
apiError = null
apiStatus = 200
delete config.OPENAI_API_KEY
await status(request(), 503)
console.log('PASS: validation, strict tools, public/auth permissions, persistent quota contract, upstream errors, incomplete responses and no secret exposure.')

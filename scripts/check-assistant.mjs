import { chromium, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const base = process.env.ASSISTANT_TEST_URL ?? 'http://127.0.0.1:5176'
const studentId = '11111111-1111-4111-8111-111111111111', courseId = '22222222-2222-4222-8222-222222222222'
const user = { id: studentId, aud: 'authenticated', role: 'authenticated', email: 'prueba@example.com', app_metadata: { provider: 'email' }, user_metadata: { nombre: 'Prueba', apellidos: 'Ejemplo' }, created_at: '2026-01-01T00:00:00Z' }
const token = `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: studentId, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test`
const session = { access_token: token, refresh_token: 'test-refresh', expires_in: 3600, token_type: 'bearer', user }
const course = { id: courseId, codigo: 'TEST-1', nombre: 'Curso privado de prueba', creditos: 4, carrera: 'Carrera de prueba', ciclo: 1 }
await mkdir('artifacts', { recursive: true })
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce' })
    await context.addInitScript(() => {
      window.__spoken = []; window.__cancelled = 0; window.__recognitionStarts = 0; window.__micDenied = false
      class Utterance { constructor(text) { this.text = text } }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true })
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
        getVoices: () => [{ lang: 'es-PE', name: 'Test voice', localService: true }], addEventListener() {}, removeEventListener() {},
        cancel() { window.__cancelled++; window.__utterance = null }, pause() {}, resume() {},
        speak(item) { window.__spoken.push(item.text); window.__utterance = item; if (!window.__holdSpeech) setTimeout(() => { if (window.__utterance === item) { window.__utterance = null; item.onend?.() } }, 30) },
      } })
      window.SpeechRecognition = class {
        start() { window.__recognitionStarts++; window.__recognition = this; if (window.__micDenied) setTimeout(() => this.onerror?.({ error: 'not-allowed' }), 0) }
        abort() { this.onend?.() }
      }
    })
    let logoutFails = false, logoutRequests = 0
    const forbidden = [], queries = []
    await context.route('**/functions/v1/voice-assistant', async (route) => { forbidden.push(route.request().url()); await route.abort('failed') })
    await context.route('**/auth/v1/**', (route) => {
      const path = new URL(route.request().url()).pathname
      if (path.endsWith('/logout')) { logoutRequests++; return route.fulfill(logoutFails ? { status: 422, json: { message: 'No se pudo cerrar la sesión de prueba' } } : { status: 204 }) }
      return route.fulfill({ json: path.endsWith('/user') ? user : session })
    })
    await context.route('**/rest/v1/**', async (route) => {
      const url = new URL(route.request().url()), table = url.pathname.split('/').pop()
      queries.push(url)
      if (table === 'roles_usuario') return route.fulfill({ json: [] })
      if (table === 'estudiantes') return route.fulfill({ json: [{ id: studentId, nombre: 'Prueba', apellidos: 'Ejemplo' }] })
      if (table === 'matriculas') { assert.equal(url.searchParams.get('estudiante_id'), `eq.${studentId}`); return route.fulfill({ json: [{ id: 'enrollment-test', curso_id: courseId, periodo: '2026-II', estado: 'matriculado', curso: course }] }) }
      if (table === 'horarios') { assert.equal(url.searchParams.get('curso_id'), `in.(${courseId})`); return route.fulfill({ json: [{ id: 'schedule-test', curso_id: courseId, dia_semana: 1, hora_inicio: '08:00:00', hora_fin: '10:00:00', aula: 'Prueba' }] }) }
      if (table === 'consolidados') { assert.equal(url.searchParams.get('matricula.estudiante_id'), `eq.${studentId}`); return route.fulfill({ json: [{ id: 'grades-test', matricula_id: 'enrollment-test', c1_nota1: 10, c1_nota2: 20, c1_nota3: null, c2_nota1: null, c2_nota2: null, c2_nota3: null, promedio_c1: null, promedio_c2: null, nota_final: null }] }) }
      throw new Error(`Unexpected query ${table}`)
    })
    const page = await context.newPage(), errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('request', (request) => { if (/^https:\/\/(api\.openai\.com|generativelanguage\.googleapis\.com)\//.test(request.url())) forbidden.push(request.url()) })
    await page.goto(`${base}/#servicios`, { waitUntil: 'networkidle' })
    const mic = page.locator('.assistant-launcher'), notice = page.locator('#assistant-announcement')
    assert.equal(await page.evaluate(() => window.__recognitionStarts), 0)
    await expect(page.locator('#voice-assistant, #assistant-message, .assistant-history')).toHaveCount(0)
    await expect(mic).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+V')
    const say = async (text, expected, wait = true) => {
      await expect(mic).toHaveAttribute('aria-pressed', 'false')
      await page.keyboard.press('Alt+Shift+V')
      await expect(mic).toHaveClass(/is-listening/)
      await page.evaluate((transcript) => window.__recognition.onresult({ results: [[{ transcript }]] }), text)
      if (expected) await expect(notice).toContainText(expected)
      if (wait) await expect(mic).toHaveAttribute('aria-pressed', 'false')
    }
    const audit = async () => {
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      assert.deepEqual(result.violations.map((item) => ({ id: item.id, nodes: item.nodes.map((node) => node.target) })), [])
    }
    await mic.focus(); await mic.press('Enter')
    await expect(mic).toHaveClass(/is-listening/)
    const scale = await mic.evaluate((node) => getComputedStyle(node).transform)
    assert.notEqual(scale, 'none')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.screenshot({ path: `artifacts/assistant-microphone-${width}.png` })
    await mic.press('Enter')
    await expect(mic).toHaveAttribute('aria-pressed', 'false')
    await audit()
    await say('Abre el modal de iniciar sesión', 'He abierto')
    await expect(page.locator('#login-email')).toBeFocused()
    await expect(page.locator('#auth-dialog .assistant-launcher')).toBeVisible()
    await say('Siguiente campo', 'Contraseña')
    await expect(page.locator('#login-password')).toBeFocused()
    await page.locator('#login-password').fill('secreto-que-no-se-debe-leer')
    await say('Lee esta sección', 'Iniciar sesión')
    assert.ok(!(await page.evaluate(() => window.__spoken.join(' '))).includes('secreto-que-no-se-debe-leer'))
    await say('Quiero que cierres la ventana del login', 'He cerrado')
    await expect(page.locator('#auth-dialog')).toHaveCount(0)
    await expect(page).toHaveURL(/#servicios$/)
    await say('Quiero registrarme', 'He abierto')
    await expect(page.locator('#register-name')).toBeFocused()
    await say('Pon mi nombre: Persona de prueba', 'Propongo completar')
    await expect(page.locator('#register-name')).toHaveValue('')
    await say('Confirmar dato', 'Se completó')
    await expect(page.locator('#register-name')).toHaveValue('Persona de prueba')
    await say('Cierra el modal de iniciar sesión', 'Ese formulario no está abierto')
    await expect(page.locator('#register-name')).toBeVisible()
    await audit()
    await page.screenshot({ path: `artifacts/assistant-registration-${width}.png` })
    await say('Quiero que cierres la sección donde hago mi registro', 'He cerrado')
    await expect(page.locator('#auth-dialog')).toHaveCount(0)
    await say('¿Dónde puedo consultar mis notas?', '¿Quieres que abra Mis notas?')
    await say('Sí', 'Necesitas iniciar sesión')
    await say('Sí', 'He abierto')
    await expect(page.locator('#login-email')).toBeFocused()
    await say('Apaga el micrófono', 'Micrófono desactivado')
    await say('Silencia las respuestas', 'Respuestas habladas desactivadas')
    const spokenCount = await page.evaluate(() => window.__spoken.length)
    await say('¿Dónde estoy?', 'Iniciar sesión')
    assert.equal(await page.evaluate(() => window.__spoken.length), spokenCount)
    await say('Activa las respuestas habladas', 'Respuestas habladas activadas')
    await page.evaluate(() => { window.__holdSpeech = true })
    await say('¿Dónde estoy?', 'Iniciar sesión', false)
    await page.keyboard.press('Escape')
    await expect(mic).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('#auth-dialog')).toBeVisible()
    await page.evaluate(() => { window.__holdSpeech = false; window.__micDenied = true })
    await page.keyboard.press('Alt+Shift+V')
    await expect(page.locator('#assistant-error')).toContainText('permiso del micrófono fue denegado')
    await expect(mic).toHaveAttribute('aria-pressed', 'false')
    await page.evaluate(() => { window.__micDenied = false })
    await page.locator('#login-email').fill(user.email)
    await page.locator('#login-password').fill('test-password')
    await page.locator('#auth-dialog').getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
    await expect(page.locator('#auth-dialog')).toHaveCount(0)
    await say('Lee mis cursos', course.nombre)
    await say('Lee mi horario', 'de 08:00 a 10:00')
    await say('Lee mis notas', 'criterio 1, 10; criterio 2, 20; criterio 3, Pendiente')
    await say('Cuántos créditos tengo', 'Tienes 4 créditos')
    logoutFails = true
    await say('Cierra sesión', null)
    await expect(page.locator('#assistant-error')).toContainText('No se pudo cerrar')
    await expect(page.locator('.profile-trigger')).toHaveCount(0)
    logoutFails = false
    await say('Abre el inicio de sesión', 'He abierto')
    await page.locator('#login-email').fill(user.email)
    await page.locator('#login-password').fill('test-password')
    await page.locator('#auth-dialog').getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
    await expect(page.locator('#auth-dialog')).toHaveCount(0)
    await expect(page.locator('.profile-trigger')).toBeVisible()
    await say('Quiero cerrar mi sesión', 'Tu sesión se ha cerrado correctamente')
    await expect(page.locator('.profile-trigger')).toHaveCount(0)
    assert.equal(logoutRequests, 2)
    await say('Cierra sesión', 'No hay una sesión iniciada')
    assert.equal(logoutRequests, 2)
    assert.deepEqual(errors, [])
    assert.deepEqual(forbidden, [], 'Voice assistant must not call AI services')
    console.log(`PASS ${width}px: direct mic, shortcut/toggle, no chat, voice confirmation, form close aliases, focus, modal accessibility, speech stop/mute, permission errors, private reads, logout success/failure; zero AI requests.`)
    await context.close()
  }
} finally { await browser.close() }

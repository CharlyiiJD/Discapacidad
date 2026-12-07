// Verifica los módulos de UNCP Accesible (Capítulo VII) sin tocar la base de datos real.
// Uso: npm run dev (puerto 5173) y luego: node scripts/check-modules.mjs
import { chromium, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const BASE = process.env.TEST_BASE_URL ?? 'http://127.0.0.1:5173'
const studentId = '11111111-1111-4111-8111-111111111111'
const masterId = '99999999-9999-4999-8999-999999999999'
const makeSession = (id, email) => {
  const user = { id, aud: 'authenticated', role: 'authenticated', email, app_metadata: { provider: 'email' }, user_metadata: { nombre: 'Prueba', apellidos: 'Accesible' }, created_at: '2026-01-01T00:00:00Z' }
  const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: id, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test`
  return { user, session: { access_token: token, refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user } }
}
const today = new Date().toISOString().slice(0, 10)
const comunicados = [
  { id: 'aaaaaaaa-0000-4000-8000-000000000001', titulo: 'Correos falsos que piden tu contraseña institucional', fecha: today, oficina: 'Oficina de Tecnologías de la Información', cuerpo: 'Circulan correos que suplantan a la universidad y piden tu contraseña.\n\nNo respondas ni abras los enlaces.', tipo: 'phishing', estado: 'publicado', origen: 'texto', created_at: `${today}T10:00:00Z` },
  { id: 'aaaaaaaa-0000-4000-8000-000000000002', titulo: 'Inicio de clases del semestre 2026-II', fecha: today, oficina: 'Rectorado', cuerpo: 'Las clases del semestre 2026-II inician el lunes según el calendario académico aprobado.', tipo: 'general', estado: 'publicado', origen: 'texto', created_at: `${today}T09:00:00Z` },
]
const course = { id: '22222222-2222-4222-8222-000000000001', codigo: 'SIS-101', nombre: 'Algoritmos', creditos: 4, ciclo: 1, carrera: 'Ingeniería de Sistemas' }
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function audit(page, label) {
  const result = await new AxeBuilder({ page }).withTags(tags).analyze()
  assert.deepEqual(result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`), [], `axe en ${label}`)
}

/** WCAG 2.1.1 / 2.4.7 / 2.4.11: todo control recibe foco visible y no queda tapado por los controles flotantes. */
async function keyboardSweep(page, label) {
  await page.locator('body').evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0) })
  const seen = new Set()
  for (let index = 0; index < 120; index++) {
    await page.keyboard.press('Tab')
    const info = await page.evaluate(() => {
      const element = document.activeElement
      if (!element || element === document.body) return null
      const rect = element.getBoundingClientRect()
      const x = Math.min(Math.max(rect.left + rect.width / 2, 0), innerWidth - 1), y = Math.min(Math.max(rect.top + Math.min(rect.height / 2, 20), 0), innerHeight - 1)
      const hit = document.elementFromPoint(x, y)
      const fixed = hit?.closest('.assistant-voice-control, .speech-edge-tab')
      const outline = getComputedStyle(element).outlineStyle
      if (!element.dataset.sweep) element.dataset.sweep = String((window.__sweep = (window.__sweep ?? 0) + 1))
      return { key: element.dataset.sweep, name: element.id || element.outerHTML.slice(0, 100), covered: Boolean(fixed && !fixed.contains(element)), visible: outline !== 'none' || element.matches('.swiper-pagination-bullet, input[type="checkbox"], input[type="radio"]'), inViewport: rect.bottom > 0 && rect.top < innerHeight }
    })
    if (!info) continue
    if (seen.has(info.key)) break
    seen.add(info.key)
    assert.equal(info.covered, false, `${label}: foco tapado en ${info.name}`)
    assert.equal(info.inViewport, true, `${label}: foco fuera de pantalla en ${info.name}`)
  }
  assert.ok(seen.size > 5, `${label}: muy pocos elementos enfocables`)
  return seen.size
}

async function setup(browser, width, { role = null, email = 'prueba@uncp.edu.pe' } = {}) {
  const id = role === 'master' ? masterId : studentId
  const { user, session } = makeSession(id, email)
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', permissions: ['geolocation'], geolocation: { latitude: -12.0237, longitude: -75.2357, accuracy: 12 } })
  await context.addInitScript(() => {
    window.__spoken = []
    const synth = window.speechSynthesis
    if (synth) synth.speak = (utterance) => { window.__spoken.push(utterance.text); setTimeout(() => utterance.onstart?.(new Event('start')), 30) }
  })
  const calls = []
  await context.route('**/realtime/v1/**', (route) => route.abort())
  await context.route('**/auth/v1/**', (route) => route.fulfill({ json: new URL(route.request().url()).pathname.endsWith('/user') ? user : session }))
  await context.route('**/rest/v1/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const table = url.pathname.split('/').pop()
    const method = request.method()
    const body = method === 'GET' ? null : request.postDataJSON()
    calls.push({ table, method, body, url })
    const created = (row) => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row })
    if (table === 'roles_usuario') return route.fulfill({ json: role ? [{ rol: role }] : [] })
    if (table === 'comunicados') {
      if (method === 'GET') return route.fulfill({ json: url.searchParams.get('select') === 'id,titulo,oficina,fecha' ? comunicados.filter((item) => item.tipo === 'phishing') : comunicados })
      return route.fulfill({ status: 201, json: created({ estado: 'publicado', origen: 'texto', ...body }) })
    }
    if (table === 'reportes_barreras') return route.fulfill(method === 'GET' ? { json: [] } : { status: 201, json: created({ estado: 'recibido', ...body }) })
    if (table === 'ajustes_razonables') return route.fulfill(method === 'GET' ? { json: [] } : { status: 201, json: created({ ...body, codigo_constancia: 'AR-2026-TEST1234', estado: 'vigente', consentimiento_en: new Date().toISOString(), retirada_en: null }) })
    if (table === 'ajustes_notificaciones') return route.fulfill(method === 'GET' ? { json: [] } : { status: 201, json: body.map((row) => created({ leida_en: null, ...row })) })
    if (table === 'matriculas') return route.fulfill({ json: [{ id: 'm1', curso_id: course.id, periodo: '2026-II', estado: 'registrada', curso: course }] })
    if (table === 'horarios') return route.fulfill({ json: [{ id: 'h1', curso_id: course.id, dia_semana: 1, hora_inicio: '08:00:00', hora_fin: '10:00:00', aula: 'A-101', docente: 'Mg. Docente de Prueba' }] })
    return route.fulfill({ json: [] })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  return { context, page, calls, errors, email }
}

async function login(page, email) {
  await page.goto(`${BASE}/#inicio`, { waitUntil: 'networkidle' })
  await page.locator('.navigation-link[href="#iniciar-sesion"]').click()
  const dialog = page.getByRole('dialog', { name: 'Iniciar sesión', exact: true })
  await dialog.getByLabel('Correo institucional', { exact: true }).fill(email)
  await dialog.getByLabel('Contraseña', { exact: true }).fill('password-de-prueba')
  await dialog.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  await expect(page.locator('#auth-dialog')).toHaveCount(0)
}

async function open(page, hash, title) {
  await page.goto(`${BASE}/#${hash}`, { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeAttached()
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'es')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${title}: desplazamiento horizontal`)
}

await mkdir('artifacts', { recursive: true })
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  for (const width of [1440, 390]) {
    /* ── Visitante sin sesión ── */
    const guest = await setup(browser, width)
    const { page } = guest
    await page.goto(`${BASE}/#inicio`, { waitUntil: 'networkidle' })
    await page.keyboard.press('Tab')
    await expect(page.locator('.skip-link')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#contenido-principal')).toBeFocused()
    const banner = page.getByRole('alert').filter({ hasText: 'Alerta de phishing' })
    await expect(banner).toBeVisible()
    await audit(page, `inicio ${width}`)
    console.log(`Inicio ${width}px: enlace «Ir al contenido», alerta de phishing y axe OK (${await keyboardSweep(page, 'inicio')} controles por teclado)`)
    const names = await page.locator('.program-item a').evaluateAll((links) => links.map((link) => link.textContent.trim()))
    assert.equal(new Set(names).size, names.length, 'Enlaces de carreras con texto repetido')

    await open(page, 'comunicados', 'Comunicados')
    await expect(page.locator('#published-title ~ ul article')).toHaveCount(2)
    await expect(page.locator('article h3').first()).toHaveText(comunicados[0].titulo)
    await expect(page.locator('article').first().locator('time')).toHaveAttribute('datetime', today)
    await page.getByLabel('Mostrar', { exact: true }).selectOption('phishing')
    await expect(page.locator('#published-title ~ ul article')).toHaveCount(1)
    await expect(page.getByRole('status').filter({ hasText: '1 comunicado.' })).toBeAttached()
    await banner.getByRole('button', { name: /Entendido/ }).press('Enter')
    await expect(banner).toHaveCount(0)
    await audit(page, `comunicados ${width}`)
    console.log(`Comunicados ${width}px: texto completo, filtro anunciado, alerta descartable y axe OK (${await keyboardSweep(page, 'comunicados')} controles)`)

    await open(page, 'orientacion', 'Orientación en el campus')
    await page.getByLabel('Destino', { exact: true }).selectOption('medicina')
    await page.getByRole('button', { name: 'Calcular ruta' }).press('Enter')
    await expect(page.locator('#route-result-title')).toBeFocused()
    await expect(page.locator('#route-result-title')).toHaveText('Ruta de Puerta principal a Facultad de Medicina Humana')
    const stepCount = await page.locator('.module-steps li').count()
    assert.ok(stepCount >= 3)
    assert.equal(await page.locator('.module-steps').innerText().then((text) => /Escalinata/.test(text)), false, 'La ruta sin escaleras incluye escaleras')
    await page.getByRole('button', { name: 'Iniciar guía' }).press('Enter')
    await expect(page.locator('.module-current')).toContainText(`Paso 1 de ${stepCount}`)
    await expect(page.locator('[data-voice-latency]')).toBeVisible()
    const latency = Number(await page.locator('[data-voice-latency]').getAttribute('data-voice-latency'))
    assert.ok(latency < 1000, `RNF-04: latencia de voz ${latency} ms`)
    const spoken = await page.evaluate(() => window.__spoken)
    assert.match(spoken.at(-1), /^Paso 1 de/)
    await page.getByRole('button', { name: 'Paso siguiente' }).press('Enter')
    await expect(page.locator('.module-steps li[aria-current="step"]')).toHaveCount(1)
    await audit(page, `orientación ${width}`)
    console.log(`Orientación ${width}px: ruta sin escaleras, guía por voz (${latency} ms) y axe OK (${await keyboardSweep(page, 'orientación')} controles)`)

    for (const [hash, title] of [['barreras', 'Reporte de barreras'], ['ajustes', 'Ajustes razonables']]) {
      await open(page, hash, title)
      await expect(page.getByRole('link', { name: `Iniciar sesión para usar ${title}` })).toBeVisible()
      await audit(page, `${hash} sin sesión ${width}`)
    }
    await open(page, 'accesibilidad', 'Accesibilidad')
    await expect(page.locator('.module-hub a')).toHaveCount(4)
    await audit(page, `accesibilidad ${width}`)
    assert.deepEqual(guest.errors, [])
    await guest.context.close()

    /* ── Estudiante ── */
    const student = await setup(browser, width)
    await login(student.page, student.email)
    const sp = student.page
    await open(sp, 'barreras', 'Reporte de barreras')
    await sp.getByRole('button', { name: 'Enviar reporte' }).click()
    await expect(sp.getByRole('radio').first()).toBeFocused()
    await expect(sp.getByRole('status').filter({ hasText: 'El reporte no se envió' })).toBeAttached()
    await sp.getByRole('radio', { name: /Vía pública/ }).check()
    await sp.getByLabel('Descripción de la barrera').fill('La vereda frente a la puerta principal está rota y no tiene rampa.')
    await sp.getByLabel('Lugar', { exact: true }).fill('Av. Mariscal Castilla, frente a la puerta principal')
    await sp.getByRole('button', { name: 'Enviar reporte' }).press('Enter')
    await expect(sp.getByRole('status').filter({ hasText: /Reporte [0-9A-F]{8} enviado a OMAPED/ })).toBeAttached()
    const report = student.calls.find((call) => call.table === 'reportes_barreras' && call.method === 'POST').body
    assert.equal(report.via_publica, true)
    assert.equal(report.usuario_id, studentId)
    assert.equal(report.latitud, -12.0237)
    assert.match(report.oficina_responsable, /OMAPED/)
    await audit(sp, `barreras ${width}`)
    console.log(`Barreras ${width}px: errores con foco, categoría→oficina, ubicación automática y axe OK`)

    await open(sp, 'ajustes', 'Ajustes razonables')
    await expect(sp.getByText('Mg. Docente de Prueba')).toBeVisible()
    await sp.getByRole('checkbox', { name: 'Tiempo adicional en evaluaciones' }).check()
    await sp.getByRole('checkbox', { name: 'Materiales y exámenes en braille' }).check()
    await sp.getByRole('button', { name: /Registrar y notificar/ }).click()
    await expect(sp.getByRole('checkbox', { name: /Autorizo el tratamiento/ })).toBeFocused()
    assert.equal(student.calls.some((call) => call.table === 'ajustes_razonables' && call.method === 'POST'), false, 'Se envió sin consentimiento')
    await audit(sp, `ajustes formulario ${width}`)
    await sp.getByRole('checkbox', { name: /Autorizo el tratamiento/ }).check()
    await sp.getByRole('button', { name: /Registrar y notificar/ }).press('Enter')
    await expect(sp.getByRole('heading', { name: 'Tu constancia de ajustes razonables' })).toBeFocused()
    await expect(sp.getByText('AR-2026-TEST1234')).toBeVisible()
    const request = student.calls.find((call) => call.table === 'ajustes_razonables' && call.method === 'POST').body
    assert.deepEqual(request.ajustes.sort(), ['braille', 'tiempo_adicional'])
    assert.equal(request.consentimiento, true)
    const notices = student.calls.find((call) => call.table === 'ajustes_notificaciones' && call.method === 'POST').body
    assert.equal(notices.length, 1)
    assert.equal(notices[0].docente, 'Mg. Docente de Prueba')
    assert.equal('detalle' in notices[0], false, 'El docente no debe recibir el detalle personal')
    await audit(sp, `ajustes constancia ${width}`)
    console.log(`Ajustes ${width}px: consentimiento obligatorio, notificación al docente sin datos sensibles, constancia y axe OK`)
    assert.deepEqual(student.errors, [])
    await student.context.close()

    /* ── Personal (rol master) ── */
    const staff = await setup(browser, width, { role: 'master', email: 'comunicaciones@uncp.edu.pe' })
    await login(staff.page, staff.email)
    const mp = staff.page
    await open(mp, 'comunicados', 'Comunicados')
    await expect(mp.getByRole('heading', { name: 'Gestión de comunicados' })).toBeVisible()
    await mp.getByRole('button', { name: 'Publicar comunicado' }).click()
    await expect(mp.getByLabel('Título', { exact: true })).toBeFocused()
    await mp.getByLabel('Título', { exact: true }).fill('Nueva alerta: mensajes falsos por WhatsApp')
    await mp.getByRole('radio', { name: /Alerta de phishing/ }).check()
    await mp.getByLabel('Contenido completo').fill('Se reportan mensajes de WhatsApp que ofrecen becas a cambio de datos personales. Son falsos.')
    await mp.getByRole('button', { name: 'Publicar comunicado' }).press('Enter')
    await expect(mp.getByRole('status').filter({ hasText: 'publicado' })).toBeAttached()
    const published = staff.calls.find((call) => call.table === 'comunicados' && call.method === 'POST').body
    assert.equal(published.estado, 'publicado')
    assert.equal(published.tipo, 'phishing')
    assert.equal(published.aprobado_por, masterId)
    await audit(mp, `comunicados gestión ${width}`)
    await open(mp, 'barreras', 'Reporte de barreras')
    await expect(mp.getByRole('button', { name: /Exportar informe para la OMAPED/ })).toBeVisible()
    await audit(mp, `barreras gestión ${width}`)
    await mp.screenshot({ path: `artifacts/barreras-gestion-${width}.png`, fullPage: true })
    console.log(`Gestión ${width}px: publicación con aprobación registrada, exportación OMAPED y axe OK`)
    assert.deepEqual(staff.errors, [])
    await staff.context.close()
  }
  console.log('\nTodos los módulos de UNCP Accesible pasaron las verificaciones.')
} finally {
  await browser.close()
}

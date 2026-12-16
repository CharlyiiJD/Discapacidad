// Enter debe marcar casillas, conmutadores y opciones, y abrir listas, en todas las secciones.
// Uso: npm run dev (puerto 5173) y luego: node scripts/check-enter.mjs
import { chromium, expect } from '@playwright/test'
import assert from 'node:assert/strict'
const BASE = process.env.TEST_BASE_URL ?? 'http://127.0.0.1:5173'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const id = '11111111-1111-4111-8111-111111111111'
  const user = { id, aud: 'authenticated', role: 'authenticated', email: 'prueba@uncp.edu.pe', app_metadata: {}, user_metadata: { nombre: 'Prueba', apellidos: 'Accesible' }, created_at: '2026-01-01T00:00:00Z' }
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.test`, refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user }
  for (const role of ['estudiante', 'master']) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
    await context.route('**/realtime/v1/**', (route) => route.abort())
    await context.route('**/auth/v1/**', (route) => route.fulfill({ json: route.request().url().includes('/user') ? user : session }))
    await context.route('**/rest/v1/**', (route) => route.fulfill({ json: route.request().url().includes('roles_usuario') ? [{ rol: role }] : [] }))
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(`${BASE}/#iniciar-sesion`, { waitUntil: 'domcontentloaded' })
    await page.locator('#login-email').fill(user.email)
    await page.locator('#login-password').fill('clave-de-prueba')
    await page.locator('#login-password').press('Enter')
    await expect(page.locator('#auth-dialog')).toHaveCount(0)

    const sweep = async (label, root = 'main') => {
      const choices = page.locator(`${root} input:is([type=checkbox],[type=radio]):visible:enabled`)
      const total = await choices.count()
      for (let index = 0; index < total; index++) {
        const input = choices.nth(index)
        const before = await input.isChecked(), radio = await input.getAttribute('type') === 'radio'
        await input.focus(); await page.keyboard.press('Enter')
        await expect(input, `${label} control ${index + 1}`).toBeChecked({ checked: radio ? true : !before })
        await expect(input).toBeFocused()
        if (!radio) { await page.keyboard.press('Enter'); await expect(input).toBeChecked({ checked: before }) }
      }
      const lists = page.locator(`${root} select:visible:enabled`)
      const listTotal = await lists.count()
      for (let index = 0; index < listTotal; index++) {
        const list = lists.nth(index)
        await list.focus(); await page.keyboard.press('Enter')
        assert.equal(await list.evaluate((el) => el.matches(':open')), true, `${label}: Enter no abrió la lista ${index + 1}`)
        // La segunda pulsación confirma y cierra; no debe volver a abrirla.
        await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter')
        await page.waitForTimeout(80)
        assert.equal(await list.evaluate((el) => el.matches(':open')), false, `${label}: la lista ${index + 1} se reabrió`)
      }
      console.log(`  ${role} · ${label}: ${total} casillas/opciones y ${listTotal} listas`)
      return total + listTotal
    }
    let tested = 0
    for (const route of ['inicio', 'biblioteca', 'comunicados', 'orientacion', 'barreras', 'ajustes', 'portal/matricula']) {
      await page.goto(`${BASE}/#${route}`); await page.waitForTimeout(500)
      tested += await sweep(route)
    }
    await page.goto(`${BASE}/#tramites`)
    tested += await sweep('trámite paso 1')
    await page.locator('#tramite-nombre').fill('Ana Quispe Rojas'); await page.locator('#tramite-codigo').fill('2021100123')
    await page.locator('#tramite-dni').fill('12345678'); await page.locator('#tramite-facultad').selectOption('Economía')
    await page.locator('#tramite-dni').press('Enter') // en campos de texto Enter sigue avanzando
    await expect(page.locator('#tramite-step-title')).toContainText('Paso 2')
    tested += await sweep('trámite paso 2')
    await page.locator('#tramite-motivo').fill('Para postular a una beca')
    await page.getByRole('button', { name: 'Continuar al paso 3' }).press('Enter')
    await expect(page.locator('#tramite-step-title')).toContainText('Paso 3')
    tested += await sweep('trámite paso 3')
    await expect(page.locator('#tramite-step-title')).toContainText('Paso 3')

    await page.keyboard.press('Alt+A')
    tested += await sweep('panel de accesibilidad', '#a11y-panel')
    await page.getByRole('switch', { name: 'Modo oscuro' }).press('Enter')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.getByRole('switch', { name: 'Modo oscuro' }).press('Space')
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./)
    assert.ok(tested > 15, `solo se probaron ${tested} controles`)
    assert.deepEqual(errors, [])
    await context.close()
  }
  console.log('Enter selecciona en todas las secciones.')
} finally { await browser.close() }

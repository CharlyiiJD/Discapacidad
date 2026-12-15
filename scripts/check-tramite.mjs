// Verifica: trámite de constancia (3 pasos), teclado Braille, panel de accesibilidad (Alt + A),
// página de Accesibilidad, temas y reflow a 320 px. Sin backend: Supabase se simula.
// Uso: npm run dev (puerto 5173) y luego: node scripts/check-tramite.mjs
import { chromium, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import assert from 'node:assert/strict'

const BASE = process.env.TEST_BASE_URL ?? 'http://127.0.0.1:5173'
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function audit(page, label) {
  const result = await new AxeBuilder({ page }).withTags(tags).analyze()
  const found = result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
  assert.deepEqual(found, [], `axe en ${label}`)
  console.log(`  axe OK · ${label}`)
}

async function noHorizontalScroll(page, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 1, `${label}: desplazamiento horizontal de ${overflow}px`)
}

async function newPage(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
  await context.addInitScript(() => {
    window.__spoken = []
    window.SpeechRecognition = class { start() { window.__recognition = this } abort() { this.onend?.() } }
    if (window.speechSynthesis) {
      window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(new Event('end')), 10) }
      window.speechSynthesis.cancel = () => {}
    }
  })
  await context.route('**/realtime/v1/**', (route) => route.abort())
  await context.route('**/auth/v1/**', (route) => route.fulfill({ status: 401, json: { message: 'sin sesión' } }))
  await context.route('**/rest/v1/**', (route) => route.fulfill({ json: [] }))
  return context.newPage()
}

const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  for (const width of [1440, 320]) {
    console.log(`\n== ${width}px ==`)
    const page = await newPage(browser, width)

    // ---------- Trámite ----------
    await page.goto(`${BASE}/#tramites`)
    await expect(page.locator('h1')).toHaveText('Solicitar constancia de estudios')
    await expect(page.locator('.navigation-link[href="#tramites"]')).toHaveAttribute('aria-current', 'page')
    await audit(page, `trámite paso 1 (${width})`)
    await noHorizontalScroll(page, `trámite paso 1 (${width})`)

    // Validación: enviar vacío muestra resumen de errores con foco.
    await page.getByRole('button', { name: 'Continuar al paso 2' }).click()
    const summary = page.locator('.tramite-error-summary')
    await expect(summary).toBeFocused()
    await expect(summary).toHaveAttribute('role', 'alert')
    await expect(page.locator('#tramite-dni')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#tramite-dni')).toHaveAttribute('aria-describedby', /tramite-dni-error/)
    await audit(page, `trámite con errores (${width})`)
    await summary.getByRole('link', { name: /^DNI/ }).click()
    await expect(page.locator('#tramite-dni')).toBeFocused()

    // Teclado Braille en «Nombres y apellidos»: «Ana» = mayúscula(4-6) a(1), n(1345), a(1).
    const toggle = page.getByRole('button', { name: /Escribir con teclado Braille en Nombres/ })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const capture = page.getByRole('application', { name: 'Teclado Braille para Nombres y apellidos' })
    await capture.focus()
    const chord = async (keys) => { for (const k of keys) await page.keyboard.down(k); for (const k of keys) await page.keyboard.up(k) }
    await chord(['j', 'l']); await chord(['f']); await chord(['f', 's', 'j', 'k']); await chord(['f']) // «Ana»
    await page.keyboard.press('Space')
    await chord(['f']) // «a» que se borra con Retroceso
    await page.keyboard.press('Backspace')
    await chord(['j', 'l']); await chord(['f', 'd', 's']); await chord(['d', 's', 'j', 'k', 'l']) // «Lú» (ú = 2-3-4-5-6 → d s j k l)
    const nameValue = await page.locator('#tramite-nombre').inputValue()
    assert.equal(nameValue, 'Ana Lú', `Braille escribió «${nameValue}»`)
    console.log(`  Braille escribió: «${nameValue}»`)
    await expect(page.locator('.braille-status').first()).not.toBeEmpty()
    // Botones táctiles del Braille: punto 1 + «Escribir carácter» añade «a».
    await page.getByRole('button', { name: 'Punto 1, tecla F' }).first().click()
    await expect(page.getByRole('button', { name: 'Punto 1, tecla F' }).first()).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Escribir carácter' }).first().click()
    assert.ok((await page.locator('#tramite-nombre').inputValue()).endsWith('a'))
    // Tab sale del teclado Braille (sin trampa de foco).
    await capture.focus(); await page.keyboard.press('Tab')
    assert.equal(await capture.evaluate((el) => el === document.activeElement), false, 'Tab debe salir del teclado Braille')
    await audit(page, `teclado Braille abierto (${width})`)
    await noHorizontalScroll(page, `teclado Braille (${width})`)

    await page.locator('#tramite-nombre').fill('Ana Lucía Quispe Rojas')
    await page.locator('#tramite-codigo').fill('2021100123')
    await page.locator('#tramite-dni').fill('12345678')
    await page.locator('#tramite-facultad').selectOption('Ingeniería de Sistemas')
    await page.locator('#tramite-correo').fill('ana@gmail.com')
    await page.getByRole('button', { name: 'Continuar al paso 2' }).click()
    await expect(page.locator('#tramite-correo-error')).toContainText('@uncp.edu.pe')
    await page.locator('#tramite-correo').fill('ana.quispe@uncp.edu.pe')
    await page.getByRole('button', { name: 'Continuar al paso 2' }).click()
    await expect(page.locator('#tramite-step-title')).toBeFocused()
    await expect(page.locator('#tramite-step-title')).toHaveText('Paso 2 de 3: Detalles de la constancia')
    await expect(page.locator('.tramite-progress li[aria-current="step"]')).toContainText('Detalles')

    await page.getByRole('radio', { name: /PDF accesible/ }).check()
    await page.locator('#tramite-motivo').fill('Para postular a una beca de estudios')
    await audit(page, `trámite paso 2 (${width})`)
    await page.getByRole('button', { name: 'Continuar al paso 3' }).click()
    await expect(page.locator('#tramite-step-title')).toHaveText('Paso 3 de 3: Revisar y confirmar')
    await expect(page.locator('.tramite-summary')).toContainText(['Ana Lucía Quispe Rojas'])
    await audit(page, `trámite paso 3 resumen (${width})`)

    // «Corregir» vuelve al paso sin perder datos.
    await page.getByRole('button', { name: /Corregir datos del estudiante/ }).click()
    await expect(page.locator('#tramite-nombre')).toHaveValue('Ana Lucía Quispe Rojas')
    await page.getByRole('button', { name: 'Continuar al paso 2' }).click()
    await page.getByRole('button', { name: 'Continuar al paso 3' }).click()

    await page.getByRole('button', { name: 'Confirmar y enviar solicitud' }).click()
    await expect(page.locator('#tramite-declaracion-error')).toBeVisible()
    await page.locator('#tramite-declaracion').check()
    await page.getByRole('button', { name: 'Confirmar y enviar solicitud' }).click()
    await expect(page.locator('#tramite-success-title')).toBeFocused()
    await expect(page.locator('.live-region')).toContainText('Solicitud enviada con éxito')
    await expect(page.locator('.tramite-code')).toHaveText(/^CE-\d{4}-\d{6}$/)
    await audit(page, `trámite enviado (${width})`)

    // ---------- Panel de accesibilidad (Alt + A) ----------
    const trigger = page.getByRole('button', { name: 'Abrir panel de accesibilidad' })
    await trigger.focus()
    await page.keyboard.press('Alt+A')
    const panel = page.getByRole('dialog', { name: 'Panel de accesibilidad' })
    await expect(panel).toBeVisible()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await audit(page, `panel de accesibilidad (${width})`)
    await panel.getByRole('switch', { name: 'Alto contraste' }).check()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'contrast')
    await expect(panel.locator('.a11y-status')).toContainText('Alto contraste activado')
    await panel.getByRole('radio', { name: /Grande \(125/ }).check()
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', '125')
    await panel.getByRole('button', { name: 'Leer página en voz alta' }).click()
    const spoken = await page.evaluate(() => window.__spoken.join(' '))
    assert.match(spoken, /Solicitar constancia de estudios/, 'la lectura en voz alta debe incluir el h1')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(trigger).toBeFocused()
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('uncp-accesible-display-settings')))
    assert.equal(saved.highContrast, true)
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'contrast')
    await audit(page, `alto contraste + 125 % (${width})`)
    await noHorizontalScroll(page, `alto contraste + 125 % (${width})`)

    // Modo oscuro en las páginas principales.
    await page.evaluate(() => localStorage.setItem('uncp-accesible-display-settings', JSON.stringify({ fontScale: 100, highContrast: false, darkMode: true, reduceMotion: true })))
    for (const route of ['inicio', 'servicios', 'accesibilidad', 'tramites']) {
      await page.goto(`${BASE}/#${route}`)
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
      await page.waitForTimeout(300)
      await audit(page, `modo oscuro #${route} (${width})`)
    }
    // Sin ajustes guardados, el tema claro de siempre.
    await page.evaluate(() => localStorage.clear())
    await page.goto(`${BASE}/#accesibilidad`)
    await page.reload()
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./)
    await expect(page.getByRole('table', { name: /Criterios de conformidad/ })).toBeVisible()
    await expect(page.getByRole('table', { name: /Atajos disponibles/ })).toContainText('Alt')
    await audit(page, `accesibilidad (${width})`)
    await noHorizontalScroll(page, `accesibilidad (${width})`)
    await page.goto(`${BASE}/#servicios`)
    await audit(page, `servicios (${width})`)
    await noHorizontalScroll(page, `servicios (${width})`)

    // ---------- Navegación por voz a las secciones nuevas ----------
    const mic = page.locator('.assistant-launcher')
    const say = async (text) => {
      await expect(mic).toHaveAttribute('aria-pressed', 'false')
      await page.keyboard.press('Alt+Shift+V')
      await expect(mic).toHaveClass(/is-listening/)
      await page.evaluate((transcript) => window.__recognition.onresult({ results: [[{ transcript }]] }), text)
    }
    await say('Quiero solicitar una constancia de estudios')
    await expect(page).toHaveURL(/#tramites$/)
    await expect(page.locator('#contenido-principal')).toBeFocused()
    await say('Muéstrame los atajos de teclado')
    await expect(page.locator('#accessibility-shortcuts-title')).toBeFocused()
    await say('Criterios WCAG')
    await expect(page.locator('#accessibility-wcag-title')).toBeFocused()
    await say('Abre el teclado braille')
    await expect(page.locator('#tramite-teclado-braille')).toBeFocused()
    await say('Abre el panel de accesibilidad')
    await expect(page.locator('#a11y-panel')).toBeVisible()
    await say('Cierra el panel de accesibilidad')
    await expect(page.locator('#a11y-panel')).toBeHidden()
    console.log(`  voz OK · trámites, atajos, WCAG, Braille y panel (${width})`)
    await page.context().close()
  }
  console.log('\nTodas las comprobaciones pasaron.')
} finally {
  await browser.close()
}

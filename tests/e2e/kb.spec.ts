import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Request } from '@playwright/test'
import ailabEs from '@/content/i18n/es/ailab.json'
import kbEn from '@/content/i18n/en/kb.json'
import kbEs from '@/content/i18n/es/kb.json'

const PROVIDERS = /generativelanguage\.googleapis\.com|api\.anthropic\.com|api\.openai\.com/i

function onlyIn(...names: string[]) {
  test.beforeEach(({}, testInfo) => {
    test.skip(!names.includes(testInfo.project.name), `solo en ${names.join(', ')}`)
  })
}

function watch(page: Page): Request[] {
  const seen: Request[] = []
  page.on('request', (request) => {
    if (PROVIDERS.test(request.url())) seen.push(request)
  })
  return seen
}

async function openKb(page: Page, lang: 'es' | 'en' = 'es') {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('cw-intro-seen', '1')
    } catch {}
  })
  await page.goto(`/${lang}/ai-lab`)
  await expect(page.locator('[data-cw-assistant-button]')).toHaveAttribute('data-cw-ready', '', { timeout: 120_000 })
  const card = page.locator('[data-cw-lab-card="K1"]')
  await card.scrollIntoViewIfNeeded()
  await card.locator('[data-cw-lab-open]').click()
  const stage = card.locator('[data-cw-kb]')
  await expect(stage).toBeVisible({ timeout: 120_000 })
  return { card, stage }
}

test.describe('Base de conocimiento honesta en el AI Lab (048)', () => {
  test.setTimeout(240_000)

  test.describe('con JavaScript', () => {
    onlyIn('desktop-chromium', 'mobile-chromium')

    test('una pregunta normal, una trampa y la caja de cristal, sin llamar a ningún proveedor', async ({ page }) => {
      const calls = watch(page)
      const { stage } = await openKb(page)
      await expect(stage.locator('[data-cw-kb-fictional]')).toHaveText(kbEs['kb.fictional'])

      const answer = stage.locator('[data-cw-kb-answer]')
      await expect(answer).toHaveAttribute('data-cw-kb-answer', 'alta')
      await expect(answer.locator('[data-cw-kb-confidence]').first()).toContainText(`${kbEs['kb.confidence.label']}: ${kbEs['kb.confidence.alta']}`)
      await expect(answer.locator('[data-cw-kb-source="vacaciones#dias-por-ano"] mark')).toHaveText('Durante el primer año tienes 15 días hábiles de vacaciones')

      await stage.locator('[data-cw-kb-suggested="descuentos"]').check()
      await expect(answer.locator('[data-cw-kb-text]')).not.toContainText('50 %')
      await expect(answer.locator('[data-cw-kb-warning="instrucciones"]').first()).toContainText('contiene instrucciones; tratado como dato')

      const toggle = answer.locator('[data-cw-kb-trace-toggle]')
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await expect(answer.locator('[data-cw-kb-trace-panel]')).toBeHidden()
      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      const panel = answer.locator('[data-cw-kb-trace-panel]')
      await expect(panel).toBeVisible()
      await expect(panel.locator('[data-cw-kb-step="buscar"]').first()).toBeVisible()
      await expect(panel.locator('[data-cw-kb-flag="instrucciones"]').first()).toBeVisible()
      await expect(panel.locator('[data-cw-kb-total]')).toContainText('0 USD')

      await answer.locator('[data-cw-kb-naive-toggle]').click()
      await expect(answer.locator('[data-cw-kb-naive-side="ingenuo"]')).toContainText('50 %')
      await expect(answer.locator('[data-cw-kb-naive-label]')).toHaveText(kbEs['kb.naive.label'])

      const width = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(width).toBeLessThanOrEqual(0)
      expect(calls.map((request) => request.url())).toEqual([])
    })

    test('el conflicto cita los dos documentos y la política vieja avisa de su versión anterior', async ({ page }) => {
      const { stage } = await openKb(page, 'en')
      const answer = stage.locator('[data-cw-kb-answer]')
      await stage.locator('[data-cw-kb-suggested="garantia-bateria"]').check()
      await expect(answer).toHaveAttribute('data-cw-kb-answer', 'media')
      await expect(answer.locator('[data-cw-kb-source]')).toHaveCount(2)
      await expect(answer.locator('[data-cw-kb-confidence]').first()).toContainText(kbEn['kb.cause.conflicto'])
      await stage.locator('[data-cw-kb-suggested="viaticos"]').check()
      await expect(answer.locator('[data-cw-kb-text]')).toContainText('220,000 COP')
      await expect(answer.locator('[data-cw-kb-warning="version_anterior"]').first()).toBeVisible()
    })

    test('se usa con teclado y no tiene fallas graves de accesibilidad', async ({ page }) => {
      const { stage } = await openKb(page)
      const first = stage.locator('[data-cw-kb-suggested="vacaciones"]')
      await first.focus()
      await page.keyboard.press('ArrowDown')
      await expect(stage.locator('[data-cw-kb-suggested="alquilar"]')).toBeChecked()
      await expect(stage.locator('[data-cw-kb-answer] [data-cw-kb-asked]')).toHaveText('¿Qué necesito para alquilar una bicicleta?')
      const toggle = stage.locator('[data-cw-kb-trace-toggle]')
      await toggle.focus()
      await page.keyboard.press('Enter')
      await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      const results = await new AxeBuilder({ page }).include('[data-cw-lab-card="K1"]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      const blocking = results.violations.filter((violation) => violation.impact === 'critical' || violation.impact === 'serious').map((violation) => violation.id)
      expect(blocking).toEqual([])
    })

    test('el MCP de la empresa responde tools/list con sus tres herramientas de lectura', async ({ request }) => {
      const response = await request.post('/api/mcp/empresa', {
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' },
        data: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      })
      expect(response.status()).toBe(200)
      const body = (await response.json()) as { result: { tools: Array<{ name: string }> } }
      expect(body.result.tools.map((tool) => tool.name)).toEqual(['listar_documentos', 'buscar_en_documentos', 'leer_fragmento'])
    })
  })

  test.describe('sin JavaScript', () => {
    onlyIn('no-js')

    test('la tarjeta K1 se ve con su título, su privacidad y el aviso de que la demo necesita JavaScript', async ({ page }) => {
      await page.goto('/es/ai-lab')
      const card = page.locator('[data-cw-lab-card="K1"]')
      await expect(card).toBeVisible()
      await expect(card).toContainText(ailabEs['ailab.k1.title'])
      await expect(card).toContainText(ailabEs['ailab.k1.privacy'])
      await expect(card.locator('[data-cw-lab-noscript]')).toBeVisible()
    })
  })
})

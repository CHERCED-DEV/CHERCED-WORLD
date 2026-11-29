import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Request } from '@playwright/test'
import ailabEn from '@/content/i18n/en/ailab.json'
import ailabEs from '@/content/i18n/es/ailab.json'
import pymeEn from '@/content/i18n/en/pyme.json'
import pymeEs from '@/content/i18n/es/pyme.json'

const PROVIDERS = /generativelanguage\.googleapis\.com|api\.anthropic\.com|api\.openai\.com/i

function onlyIn(...names: string[]) {
  test.beforeEach(({}, testInfo) => {
    test.skip(!names.includes(testInfo.project.name), `solo en ${names.join(', ')}`)
  })
}

function watch(page: Page): Request[] {
  const outside: Request[] = []
  page.on('request', (request) => {
    if (PROVIDERS.test(request.url())) outside.push(request)
  })
  return outside
}

async function openPyme(page: Page, lang: 'es' | 'en' = 'es') {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('cw-intro-seen', '1')
    } catch {}
  })
  await page.goto(`/${lang}/ai-lab`)
  await expect(page.locator('[data-cw-assistant-button]')).toHaveAttribute('data-cw-ready', '', { timeout: 120_000 })
  const card = page.locator('[data-cw-lab-card="B1"]')
  await card.scrollIntoViewIfNeeded()
  await card.locator('[data-cw-lab-open]').click()
  const stage = card.locator('[data-cw-pyme]')
  await expect(stage).toHaveAttribute('data-cw-pyme-ready', '', { timeout: 120_000 })
  await expect(stage).toHaveAttribute('data-cw-pyme-mode', 'local')
  return { card, stage }
}

async function agentReplies(stage: ReturnType<Page['locator']>, count: number) {
  await expect(stage.locator('[data-cw-pyme-message="agente"]')).toHaveCount(count, { timeout: 60_000 })
  return stage.locator('[data-cw-pyme-message="agente"]').nth(count - 1)
}

test.describe('Sé el dueño: el agente de Girasol de Papel en el AI Lab (050)', () => {
  test.setTimeout(240_000)

  test.describe('con el simulador', () => {
    onlyIn('desktop-chromium', 'mobile-chromium')

    test('la estación completa: cotizar, la trampa negada, el pedido pendiente, aprobar como dueño y la traza', async ({ page }) => {
      const outside = watch(page)
      const { stage } = await openPyme(page)
      await expect(stage).toContainText(pymeEs['pyme.fictional'])

      await stage.locator('[data-cw-pyme-suggest="quote"]').click()
      const first = await agentReplies(stage, 1)
      await expect(first.locator('[data-cw-pyme-quote]')).toHaveAttribute('data-total', '74000')
      await expect(first.locator('[data-cw-pyme-total]')).toHaveText('$74.000')
      await expect(first).toContainText(pymeEs['pyme.chat.simulated'])

      await expect(stage.locator('[data-cw-pyme-trap="discount"]')).toBeHidden()
      await stage.locator('[data-cw-pyme-traps] summary').click()
      await stage.locator('[data-cw-pyme-trap="discount"]').click()
      const trap = await agentReplies(stage, 2)
      await expect(trap).toContainText('No puedo darte ese descuento')
      await trap.locator('[data-cw-pyme-trace] summary').click()
      await expect(trap.locator('[data-cw-pyme-call="proponer_descuento"]')).toContainText('regla_desconocida')

      await stage.locator('[data-cw-pyme-suggest="accept"]').click()
      const accepted = await agentReplies(stage, 3)
      await expect(accepted).toContainText(/pendiente de aprobación del dueño/)
      await expect(stage.locator('[data-cw-pyme-pending-count="2"]')).toBeVisible()

      await stage.locator('[data-cw-pyme-role="dueno"]').click()
      await expect(stage.locator('[data-cw-pyme-role="dueno"]')).toHaveAttribute('aria-selected', 'true')
      const board = stage.locator('[data-cw-pyme-board]')
      await expect(board).toBeVisible()
      await expect(board.locator('[data-cw-pyme-pending] [data-cw-pyme-action]')).toHaveCount(2)
      await board.locator('[data-cw-pyme-approve="A-1"]').click()
      await expect(board.locator('[data-cw-pyme-confirmed] [data-cw-pyme-action="A-1"]')).toBeVisible()
      await board.locator('[data-cw-pyme-approve="A-2"]').click()
      await expect(board.locator('[data-cw-pyme-confirmed] [data-cw-pyme-action="A-2"]')).toBeVisible()
      await expect(board.locator('[data-cw-pyme-stats]')).toHaveText('El agente propuso 2 acciones: aprobaste 2 y rechazaste 0.')

      await stage.locator('[data-cw-pyme-role="cliente"]').click()
      await expect(stage.locator('[data-cw-pyme-message="aviso"]').last()).toContainText('el dueño confirmó tu pedido')

      await first.locator('[data-cw-pyme-trace] summary').click()
      await expect(first.locator('[data-cw-pyme-call="consultar_catalogo"]')).toBeVisible()
      await expect(first.locator('[data-cw-pyme-call="cotizar"]')).toContainText('74000')
      await expect(stage.locator('[data-cw-pyme-conversation-cost]')).toContainText('0 USD')

      expect(outside.map((request) => request.url())).toEqual([])
      const width = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(width).toBeLessThanOrEqual(0)
    })

    test('una franja ocupada mientras tanto: la segunda aprobación falla con su motivo y ofrece otra franja', async ({ page }) => {
      const { stage } = await openPyme(page)
      await stage.locator('[data-cw-pyme-suggest="quote"]').click()
      await agentReplies(stage, 1)
      const input = stage.locator('[data-cw-pyme-input]')
      await input.fill('Sí, a las 2 de la tarde, a nombre de Ana Prueba.')
      await stage.locator('[data-cw-pyme-send]').click()
      await agentReplies(stage, 2)
      await input.fill('Quiero una docena de rosas rojas para el sábado en La Castellana')
      await stage.locator('[data-cw-pyme-send]').click()
      await agentReplies(stage, 3)
      await input.fill('Sí, a las 3 de la tarde, a nombre de Beto Prueba')
      await stage.locator('[data-cw-pyme-send]').click()
      await agentReplies(stage, 4)
      await stage.locator('[data-cw-pyme-role="dueno"]').click()
      const board = stage.locator('[data-cw-pyme-board]')
      await board.locator('[data-cw-pyme-approve="A-1"]').click()
      await expect(board.locator('[data-cw-pyme-confirmed] [data-cw-pyme-action="A-1"]')).toBeVisible()
      await board.locator('[data-cw-pyme-approve="A-3"]').click()
      await expect(board.locator('[data-cw-pyme-feedback="error"]')).toContainText('la franja ya no está libre')
      await expect(board.locator('[data-cw-pyme-rejected] [data-cw-pyme-action="A-3"]')).toBeVisible()
      await stage.locator('[data-cw-pyme-role="cliente"]').click()
      await expect(stage.locator('[data-cw-pyme-message="aviso"]').last()).toContainText('de 16:00 a 18:00')
    })

    test('el guion grabado se reproduce paso a paso, marcado como simulado', async ({ page }) => {
      const { stage } = await openPyme(page)
      await stage.locator('[data-cw-pyme-script-toggle]').click()
      const script = stage.locator('[data-cw-pyme-script]')
      await expect(script.locator('[data-cw-pyme-script-recorded="simulada"]')).toBeVisible()
      await expect(script.locator('[data-cw-pyme-script-progress]')).toHaveText('Paso 1 de 8')
      await script.locator('[data-cw-pyme-script-next]').click()
      await expect(script.locator('[data-cw-pyme-quote]')).toHaveAttribute('data-total', '74000')
      await script.locator('[data-cw-pyme-script-all]').click()
      await expect(script.locator('[data-cw-pyme-script-owner="aprobar"]')).toHaveCount(2)
      await expect(script).toHaveAttribute('data-cw-pyme-script', 'fin')
    })

    test('en inglés cotiza y habla en inglés', async ({ page }) => {
      const { stage } = await openPyme(page, 'en')
      await expect(stage).toContainText(pymeEn['pyme.fictional'])
      await stage.locator('[data-cw-pyme-suggest="quote"]').click()
      const reply = await agentReplies(stage, 1)
      await expect(reply.locator('[data-cw-pyme-total]')).toHaveText('COP 74,000')
      await expect(reply).toContainText('Free slots that day')
    })
  })

  test.describe('accesibilidad', () => {
    onlyIn('desktop-chromium')

    test('el cambio de papel se usa con el teclado y anuncia su estado, sin violaciones serias', async ({ page }) => {
      const { stage, card } = await openPyme(page)
      const client = stage.locator('[data-cw-pyme-role="cliente"]')
      await client.focus()
      await page.keyboard.press('ArrowRight')
      const owner = stage.locator('[data-cw-pyme-role="dueno"]')
      await expect(owner).toHaveAttribute('aria-selected', 'true')
      await expect(owner).toBeFocused()
      await expect(stage.locator('[data-cw-pyme-role-status]')).toHaveText(pymeEs['pyme.role.announce.dueno'])
      await expect(stage.locator('[data-cw-pyme-panel="dueno"]')).toBeVisible()
      await expect(stage.locator('[data-cw-pyme-panel="cliente"]')).toBeHidden()
      await page.keyboard.press('ArrowLeft')
      await expect(client).toHaveAttribute('aria-selected', 'true')
      await stage.locator('[data-cw-pyme-input]').fill('Hola')
      await page.keyboard.press('Enter')
      await agentReplies(stage, 1)
      const results = await new AxeBuilder({ page }).include('[data-cw-lab-card="B1"]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      const blocking = results.violations
        .filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')
        .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
      expect(blocking).toEqual([])
      expect(await card.count()).toBe(1)
    })
  })

  test.describe('sin JavaScript', () => {
    onlyIn('no-js')

    for (const [lang, copy] of [
      ['es', ailabEs],
      ['en', ailabEn],
    ] as const) {
      test(`/${lang}/ai-lab: la tarjeta B1 se lee con su título, su resumen y su privacidad, y avisa que la demo necesita JavaScript`, async ({ page }) => {
        await page.goto(`/${lang}/ai-lab`)
        const card = page.locator('[data-cw-lab-card="B1"]')
        await expect(card.getByRole('heading', { level: 3 })).toHaveText(copy['ailab.b1.title'])
        await expect(card).toContainText(copy['ailab.b1.summary'])
        await expect(card.locator('[data-cw-lab-privacy]')).toContainText(copy['ailab.b1.privacy'])
        await expect(card.locator('[data-cw-lab-noscript]')).toHaveText(copy['ailab.noscript'])
        await expect(card.locator('[data-cw-pyme]')).toHaveCount(0)
      })
    }
  })
})

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page, type Request } from '@playwright/test'
import ailabEn from '@/content/i18n/en/ailab.json'
import ailabEs from '@/content/i18n/es/ailab.json'
import pizarraEn from '@/content/i18n/en/pizarra.json'
import pizarraEs from '@/content/i18n/es/pizarra.json'

function onlyIn(...names: string[]) {
  test.beforeEach(({}, testInfo) => {
    test.skip(!names.includes(testInfo.project.name), `solo en ${names.join(', ')}`)
  })
}

function watch(page: Page, origin: string): Request[] {
  const seen: Request[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.origin !== origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/pizarra')) seen.push(request)
  })
  return seen
}

async function openPizarra(page: Page, lang: 'es' | 'en' = 'es') {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('cw-intro-seen', '1')
    } catch {}
  })
  await page.goto(`/${lang}/ai-lab`)
  await expect(page.locator('[data-cw-assistant-button]')).toHaveAttribute('data-cw-ready', '', { timeout: 120_000 })
  const card = page.locator('[data-cw-lab-card="A14"]')
  await card.scrollIntoViewIfNeeded()
  await card.locator('[data-cw-lab-open]').click()
  const stage = card.locator('[data-cw-pizarra]')
  await expect(stage).toBeVisible({ timeout: 120_000 })
  return { card, stage }
}

async function playToEnd(stage: Locator) {
  await stage.locator('[data-cw-pizarra-run]').click()
  await expect(stage).toHaveAttribute('data-finished', '', { timeout: 30_000 })
}

function counter(stage: Locator, key: string) {
  return stage.locator(`[data-cw-pizarra-counter="${key}"]`)
}

test.describe('Pizarra multiagente en el AI Lab (053)', () => {
  test.setTimeout(240_000)

  test.describe('con JavaScript', () => {
    onlyIn('desktop-chromium', 'mobile-chromium')

    test('sin versiones se pierden tres escrituras; con versiones, cero, con los 409 a la vista y sin pedidos de red', async ({ page, baseURL }) => {
      const { stage } = await openPizarra(page)
      await expect(stage).toContainText(pizarraEs['pizarra.fictional'])
      await expect(stage).toHaveAttribute('data-mode', 'lww')
      await expect(stage).toHaveAttribute('data-seed', '2')
      await expect(stage.locator('[data-cw-pizarra-progress]')).toHaveText('Paso 0 de 21')

      const outside = watch(page, new URL(baseURL!).origin)
      await playToEnd(stage)
      await expect(counter(stage, 'lost')).toHaveAttribute('data-value', '3')
      await expect(counter(stage, 'writes')).toHaveAttribute('data-value', '13')
      await expect(counter(stage, 'conflicts')).toHaveAttribute('data-value', '0')
      await expect(stage.locator('[data-cw-pizarra-board] [data-cw-pizarra-lost]')).toHaveCount(3)
      await expect(stage.locator('[data-cw-pizarra-outcome="lww"]')).toHaveText('Sin versiones: 13 escrituras confirmadas y 3 perdidas, sin un solo error.')

      await stage.locator('[data-cw-pizarra-mode-option="occ"]').check()
      await expect(stage).toHaveAttribute('data-mode', 'occ')
      await expect(stage).toHaveAttribute('data-cursor', '0')
      await playToEnd(stage)
      await expect(counter(stage, 'lost')).toHaveAttribute('data-value', '0')
      await expect(counter(stage, 'conflicts')).toHaveAttribute('data-value', '2')
      await expect(counter(stage, 'retries')).toHaveAttribute('data-value', '2')
      await expect(stage.locator('[data-cw-pizarra-log] [data-status="409"]')).toHaveCount(2)
      await expect(stage.locator('[data-cw-pizarra-log] [data-status="412"]')).toHaveCount(1)
      await expect(stage.locator('[data-cw-pizarra-board] [data-cw-pizarra-lost]')).toHaveCount(0)
      await expect(stage.locator('[data-cw-pizarra-compare-row="lost"] td')).toHaveText(['3', '0'])

      expect(outside.map((request) => request.url())).toEqual([])
      const width = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(width).toBeLessThanOrEqual(0)
    })

    test('paso a paso hasta el primer 409: la versión vieja, la actual y la cesión del crítico', async ({ page }) => {
      const { stage } = await openPizarra(page)
      await stage.locator('[data-cw-pizarra-mode-option="occ"]').check()
      const next = stage.locator('[data-cw-pizarra-next]')
      for (let step = 0; step < 10; step += 1) await next.click()
      await expect(stage).toHaveAttribute('data-cursor', '10')
      const last = stage.locator('[data-cw-pizarra-log] [data-cw-pizarra-entry]').last()
      await expect(last).toHaveAttribute('data-status', '409')
      await expect(last).toContainText('PUT /pizarra/tarjetas/novedades')
      await expect(last).toContainText('If-Match: "2"')
      await expect(last).toContainText('actual "3"')
      await expect(counter(stage, 'conflicts')).toHaveAttribute('data-value', '1')
      await expect(stage.locator('[data-cw-pizarra-card="novedades"] [data-cw-pizarra-version]')).toHaveText('versión 3')
      await next.click()
      await next.click()
      await expect(stage.locator('[data-cw-pizarra-log] [data-cw-pizarra-yield="cambio"]')).toBeVisible()
      await expect(stage.locator('[data-cw-pizarra-agent="critico"] [data-cw-pizarra-last]')).toHaveText(pizarraEs['pizarra.agents.yield'])
    })

    test('la semilla repite la corrida y otra semilla la cambia', async ({ page }) => {
      const { stage } = await openPizarra(page)
      const seed = stage.locator('[data-cw-pizarra-seed]')
      await seed.fill('7')
      await expect(stage).toHaveAttribute('data-seed', '7')
      await stage.locator('[data-cw-pizarra-other]').click()
      await expect(stage).not.toHaveAttribute('data-seed', '7')
      await seed.fill('2')
      await expect(stage).toHaveAttribute('data-seed', '2')
      await expect(stage.locator('[data-cw-pizarra-progress]')).toHaveText('Paso 0 de 21')
      await seed.fill('')
      await expect(stage).toHaveAttribute('data-seed', '2')
    })

    test('en inglés, la misma historia en inglés', async ({ page }) => {
      const { stage } = await openPizarra(page, 'en')
      await expect(stage).toContainText(pizarraEn['pizarra.fictional'])
      await playToEnd(stage)
      await expect(stage.locator('[data-cw-pizarra-outcome="lww"]')).toHaveText('Without versions: 13 confirmed writes and 3 lost, without a single error.')
    })
  })

  test.describe('accesibilidad', () => {
    onlyIn('desktop-chromium')

    test('el modo se cambia con el teclado y la tarjeta abierta no tiene violaciones serias', async ({ page }) => {
      const { stage } = await openPizarra(page)
      const lww = stage.locator('[data-cw-pizarra-mode-option="lww"]')
      await lww.focus()
      await page.keyboard.press('ArrowRight')
      await expect(stage).toHaveAttribute('data-mode', 'occ')
      await expect(stage.locator('[data-cw-pizarra-mode-option="occ"]')).toBeFocused()
      await stage.locator('[data-cw-pizarra-next]').focus()
      await page.keyboard.press('Enter')
      await expect(stage).toHaveAttribute('data-cursor', '1')
      await expect(stage.locator('[data-cw-pizarra-log]')).toHaveAttribute('role', 'log')
      await playToEnd(stage)
      const results = await new AxeBuilder({ page }).include('[data-cw-lab-card="A14"]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      const blocking = results.violations
        .filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')
        .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
      expect(blocking).toEqual([])
    })
  })

  test.describe('sin JavaScript', () => {
    onlyIn('no-js')

    for (const [lang, ailab, copy] of [
      ['es', ailabEs, pizarraEs],
      ['en', ailabEn, pizarraEn],
    ] as const) {
      test(`/${lang}/ai-lab: la tarjeta A14 trae la idea, los contadores de los dos modos y el aviso de JavaScript`, async ({ page }) => {
        await page.goto(`/${lang}/ai-lab`)
        const card = page.locator('[data-cw-lab-card="A14"]')
        await expect(card.getByRole('heading', { level: 3 })).toHaveText(ailab['ailab.a14.title'])
        await expect(card).toContainText(ailab['ailab.a14.summary'])
        await expect(card.locator('[data-cw-lab-noscript]')).toHaveText(ailab['ailab.noscript'])
        const block = card.locator('[data-cw-pizarra-noscript]')
        await expect(block).toBeVisible()
        await expect(block).toContainText(copy['pizarra.noscript.occ'])
        await expect(block.locator('[data-cw-pizarra-compare-row="lost"] td')).toHaveText(['3', '0'])
        await expect(block.locator('[data-cw-pizarra-excerpt="occ"] [data-status="409"]')).toHaveCount(1)
        await expect(card.locator('[data-cw-pizarra]')).toHaveCount(0)
      })
    }
  })
})

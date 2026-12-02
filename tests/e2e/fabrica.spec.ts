import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import en from '@/content/i18n/en/fabrica.json'
import es from '@/content/i18n/es/fabrica.json'
import { cotejoSummary } from '@/lib/fabrica/cotejo'
import { loadFabricaData } from '@/lib/fabrica/data'
import { FLOW_STEPS } from '@/lib/fabrica/flow'
import { buildWaves } from '@/lib/fabrica/waves'

const COPY = { es, en: { ...es, ...en } } as const

const LANGS = ['es', 'en'] as const

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const REPO_FILE = /^https:\/\/github\.com\/CHERCED-DEV\/CHERCED-WORLD\/blob\/[\w.-]+\/specs\/\d{3}-[^/]+\/[^/]+\.md(#L\d+)?$/

const data = loadFabricaData()!

const summary = cotejoSummary(data)

const timeline = buildWaves(data.events)

test.describe.configure({ timeout: 180_000 })

function onlyIn(...projects: string[]) {
  test.beforeEach(({}, testInfo) => {
    test.skip(!projects.includes(testInfo.project.name), `solo en ${projects.join(', ')}`)
  })
}

function withJs(testInfo: TestInfo): boolean {
  return testInfo.project.name !== 'no-js'
}

async function open(page: Page, url: string): Promise<void> {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('cw-intro-seen', '1')
    } catch {}
  })
  const response = await page.goto(url)
  expect(response?.status(), url).toBe(200)
}

async function openAll(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const details of document.querySelectorAll<HTMLDetailsElement>('[data-cw-fabrica] details')) details.open = true
  })
}

test.describe('«Así se construye» (052)', () => {
  for (const lang of LANGS) {
    test(`/${lang}/asi-se-construye trae el diagrama accesible y los nueve pasos, renderizados en el servidor (H1, FR-5201 a FR-5203)`, async ({ page }) => {
      await open(page, `/${lang}/asi-se-construye`)
      const copy = COPY[lang]
      await expect(page.getByRole('heading', { level: 1, name: copy['fabrica.title'] })).toBeVisible()
      const diagram = page.getByRole('img', { name: copy['fabrica.flow.svgTitle'] })
      await expect(diagram).toBeVisible()
      await expect(page.locator('[data-cw-fab-node]')).toHaveCount(FLOW_STEPS.length)
      await expect(page.locator('[data-cw-fab-node][data-human]')).toHaveCount(2)
      const steps = page.locator('[data-cw-fab-step]')
      await expect(steps).toHaveCount(FLOW_STEPS.length)
      for (const [index, step] of FLOW_STEPS.entries()) await expect(steps.nth(index)).toContainText(copy[`fabrica.flow.${step}.label` as keyof typeof copy])
      await expect(page.locator('[data-cw-fab-section]')).toHaveCount(7)
      await expect(page.locator('[data-cw-fab-stamp]')).toContainText(data.head)
    })
  }

  test('el método muestra la constitución con sus principios que bloquean y mis decisiones con mis palabras (FR-5204, FR-5205)', async ({ page }) => {
    await open(page, '/es/asi-se-construye')
    const constitution = page.locator('[data-cw-fab-constitution]')
    await expect(constitution).toHaveAttribute('data-cw-fab-constitution', data.constitution!.version)
    await expect(constitution.locator('[data-cw-fab-principle]')).toHaveCount(data.constitution!.principles.length)
    await expect(constitution.locator('[data-cw-fab-principle][data-blocking]')).toHaveCount(data.constitution!.principles.filter((item) => item.blocking).length)
    await expect(page.locator('[data-cw-fab-approval]')).toHaveCount(data.approvals.length)
    await expect(page.locator('[data-cw-fab-approval]').first()).toContainText(data.approvals[data.approvals.length - 1]!.words)
  })

  test('las olas salen de git, en orden, con su duración o «en curso» (H3, FR-5210, FR-5211)', async ({ page }) => {
    await open(page, '/es/asi-se-construye')
    const waves = page.locator('[data-cw-fab-wave]')
    await expect(waves).toHaveCount(timeline.waves.length)
    const newest = timeline.waves[timeline.waves.length - 1]!
    await expect(waves.first()).toHaveAttribute('data-cw-fab-wave', String(newest.number))
    for (const wave of timeline.waves) {
      const item = page.locator(`[data-cw-fab-wave="${wave.number}"]`)
      await expect(item).toHaveAttribute('data-cw-fab-merges', String(wave.merges))
      await expect(item.locator('[data-cw-fab-duration]')).toHaveAttribute('data-cw-fab-duration', wave.minutes === null ? '' : String(wave.minutes))
    }
    const first = page.locator('[data-cw-fab-wave="1"]')
    await expect(first.locator('[data-cw-fab-event="merge"]')).toHaveCount(timeline.waves[0]!.merges)
    await expect(first.locator('[data-cw-fab-event="merge"] a').first()).toHaveAttribute('href', /^https:\/\/github\.com\/CHERCED-DEV\/CHERCED-WORLD\/commit\/[0-9a-f]{7}$/)
  })

  test('Cotejo: totales, familias, ejemplos con su línea y la spec que no pudo revisar (H4, FR-5212 a FR-5214)', async ({ page }) => {
    await open(page, '/es/asi-se-construye')
    const section = page.locator('[data-cw-fab-section="cotejo"]')
    await expect(section.getByRole('heading', { level: 2, name: COPY.es['fabrica.cotejo.title'] })).toBeVisible()
    await expect(section.locator('[data-cw-fab-cotejo-total]')).toHaveAttribute('data-cw-fab-cotejo-total', String(summary.totals.total))
    await expect(section.locator('[data-cw-fab-family]')).toHaveCount(summary.families.length)
    await expect(section.locator('[data-cw-fab-cotejo-row]')).toHaveCount(summary.rows.length)
    const examples = section.locator('[data-cw-fab-example]')
    await expect(examples).toHaveCount(data.examples.length)
    for (let index = 0; index < data.examples.length; index += 1) {
      await expect(examples.nth(index).getByRole('link')).toHaveAttribute('href', REPO_FILE)
      await expect(examples.nth(index).getByRole('link')).toHaveAttribute('href', new RegExp(`#L${data.examples[index]!.line}$`))
    }
    for (const failed of summary.failed) await expect(section.locator(`[data-cw-fab-failed="${failed.number}"]`)).toContainText(failed.reason)
  })

  test('el inventario trae una fila por carpeta, con su estado en texto y su enlace a GitHub (H2, FR-5208, FR-5209, SC-5201)', async ({ page }) => {
    await open(page, '/en/asi-se-construye')
    const rows = page.locator('[data-cw-fab-spec]')
    await expect(rows).toHaveCount(data.specs.length)
    await expect(page.locator('[data-cw-fab-specs]')).toHaveAttribute('data-cw-fab-specs', String(data.specs.length))
    const own = page.locator('[data-cw-fab-spec="052"]')
    await expect(own).toHaveAttribute('data-state', 'provisional')
    await expect(own.locator('[data-state]')).toHaveText(COPY.en['fabrica.state.provisional'])
    await expect(own.getByRole('link')).toHaveAttribute('href', REPO_FILE)
    await expect(page.locator('[data-cw-fab-spec="030"]')).toHaveAttribute('data-state', 'built')
    await expect(page.locator('[data-cw-fab-spec="014"]')).toHaveAttribute('data-state', 'notes')
  })

  test('los cuatro enlaces para seguir, y el MCP con la URL del sitio (H5, FR-5217, FR-5218)', async ({ page }) => {
    await open(page, '/es/asi-se-construye')
    await expect(page.locator('[data-cw-fab-next="engineering"] a')).toHaveAttribute('href', '/es/ingenieria')
    await expect(page.locator('[data-cw-fab-next="route"] a')).toHaveAttribute('href', '/es/ai-lab/ruta')
    await expect(page.locator('[data-cw-fab-next="cotejo"] a')).toHaveAttribute('href', 'https://github.com/CHERCED-DEV/cotejo')
    await expect(page.locator('[data-cw-fab-next="mcp"] a')).toHaveAttribute('href', '/es/mcp')
    await expect(page.locator('[data-cw-fab-next="mcp"]')).toContainText('/api/mcp')
  })

  test('el tablero de ingeniería lleva a la página con un enlace de texto (FR-5220)', async ({ page }, testInfo) => {
    await open(page, '/es/ingenieria')
    const link = page.locator('[data-cw-eng-how-built]')
    await expect(link).toHaveAttribute('href', '/es/asi-se-construye')
    await expect(link).toHaveText(/Así se construye/)
    if (withJs(testInfo)) {
      await expect(page.locator('html')).toHaveAttribute('data-js', '', { timeout: 60_000 })
      await page.waitForLoadState('networkidle')
      await link.click()
      await expect(page).toHaveURL(/\/es\/asi-se-construye$/, { timeout: 120_000 })
      await expect(page.getByRole('heading', { level: 1, name: COPY.es['fabrica.title'] })).toBeVisible()
    }
  })

  test('no pide nada fuera del sitio', async ({ page, baseURL }) => {
    const external: string[] = []
    page.on('request', (request) => {
      const url = request.url()
      if (!url.startsWith(baseURL ?? '') && !url.startsWith('data:')) external.push(url)
    })
    await open(page, '/es/asi-se-construye')
    await page.waitForLoadState('networkidle')
    expect(external).toEqual([])
  })

  test.describe('accesibilidad y celular', () => {
    onlyIn('desktop-chromium', 'mobile-chromium')

    for (const scheme of ['dark', 'light'] as const) {
      test(`axe sin violaciones serias ni críticas, con todo abierto y en tema ${scheme === 'dark' ? 'oscuro' : 'claro'} (SC-5205)`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
        await open(page, '/es/asi-se-construye')
        await openAll(page)
        const results = await new AxeBuilder({ page }).include('#main').withTags(TAGS).analyze()
        const blocking = results.violations
          .filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')
          .map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.slice(0, 5).map((node) => node.target.join(' ')).join(', ')}`)
        expect(blocking).toEqual([])
      })
    }

    test('a lo ancho no se desplaza, ni con todo abierto (FR-5221)', async ({ page }) => {
      await open(page, '/en/asi-se-construye')
      await openAll(page)
      const { inner, scroll } = await page.evaluate(() => ({ inner: window.innerWidth, scroll: document.documentElement.scrollWidth }))
      expect(scroll).toBeLessThanOrEqual(inner)
    })
  })

  test.describe('sin JavaScript', () => {
    onlyIn('no-js')

    test('se ve entera: diagrama, pasos, olas, Cotejo, inventario y enlaces (SC-5204)', async ({ page }) => {
      await open(page, '/es/asi-se-construye')
      await expect(page.getByRole('img', { name: COPY.es['fabrica.flow.svgTitle'] })).toBeVisible()
      await expect(page.locator('[data-cw-fab-step]')).toHaveCount(FLOW_STEPS.length)
      await expect(page.locator('[data-cw-fab-wave]')).toHaveCount(timeline.waves.length)
      await expect(page.locator('[data-cw-fab-example]').first()).toBeVisible()
      await expect(page.locator('[data-cw-fab-spec="052"]')).toBeVisible()
      await expect(page.locator('[data-cw-fab-next]')).toHaveCount(4)
      await expect(page.locator('[data-cw-fab-group="1"] > summary')).toBeVisible()
    })
  })
})

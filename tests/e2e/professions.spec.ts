import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Request } from '@playwright/test'
import ailabEs from '@/content/i18n/es/ailab.json'
import { PROFESSION_SHEETS } from '@/content/ailab/professions/sheets'
import professionsEs from '@/content/i18n/es/professions.json'

const HEAVY = /huggingface\.co|hf\.co|cdn\.jsdelivr\.net|\.wasm(\?|$)|\.onnx(\?|$)|pyodide/i

function onlyIn(...names: string[]) {
  test.beforeEach(({}, testInfo) => {
    test.skip(!names.includes(testInfo.project.name), `solo en ${names.join(', ')}`)
  })
}

function watch(page: Page): Request[] {
  const heavy: Request[] = []
  page.on('request', (request) => {
    if (HEAVY.test(request.url())) heavy.push(request)
  })
  return heavy
}

async function openProfessions(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('cw-intro-seen', '1')
    } catch {}
  })
  await page.goto('/es/ai-lab')
  await expect(page.locator('[data-cw-assistant-button]')).toHaveAttribute('data-cw-ready', '', { timeout: 120_000 })
  const card = page.locator('[data-cw-lab-card="O1"]')
  await card.scrollIntoViewIfNeeded()
  await card.locator('[data-cw-lab-open]').click()
  const stage = card.locator('[data-cw-professions]')
  await expect(stage).toBeVisible({ timeout: 120_000 })
  return { card, stage }
}

test.describe('Oficios con agente en el AI Lab (049)', () => {
  test.setTimeout(240_000)

  test.describe('con JavaScript', () => {
    onlyIn('desktop-chromium', 'mobile-chromium')

    test('Despacho: una sugerida responde al instante con piezas citadas, y una de derecho recibe la negativa con su oferta', async ({ page }) => {
      const heavy = watch(page)
      const { stage } = await openProfessions(page)
      const despacho = stage.locator('[data-cw-professions-panel="despacho"]')
      await expect(despacho).toBeVisible()
      await expect(stage.locator('[data-cw-professions-panel="obra"]')).toBeHidden()
      const answer = despacho.locator('[data-cw-despacho-answer]')
      await expect(answer).toHaveAttribute('data-cw-despacho-answer', 'simulated')
      await expect(answer.locator('[data-cw-despacho-citation="P5"][data-relation="supports"]')).toBeVisible()
      await expect(answer.locator('[data-cw-despacho-quote="P5"]')).toContainText('Cuatro fotos de la carcasa abollada')
      await expect(answer.locator('[data-cw-despacho-fact="H3"][data-status="supported"]')).toBeVisible()
      await expect(answer.locator('[data-cw-despacho-rung="cheap"]')).toContainText('peldaño 3 de 5')
      await despacho.locator('label:has([data-cw-despacho-question="prescribio"])').click()
      const refusal = despacho.locator('[data-cw-despacho-refusal="law"]')
      await expect(refusal).toBeVisible()
      await expect(refusal).toContainText('No respondo preguntas de derecho de memoria')
      await expect(refusal.locator('li')).toHaveCount(3)
      await expect(despacho.locator('[data-cw-despacho-rung="rules"]')).toBeVisible()
      await despacho.locator('[data-cw-professions-trace] > summary').click()
      await expect(despacho.locator('[data-cw-trace-law="law"]')).toContainText('por reglas')
      await expect(despacho.locator('[data-cw-ladder-step="rules"]')).toHaveAttribute('data-state', 'resolved')
      await expect(despacho.locator('[data-cw-ladder-cost="rules"]')).toHaveText('0 USD')
      await despacho.locator('label:has([data-cw-despacho-question="correo-p9"])').click()
      await expect(despacho.locator('[data-cw-despacho-citation="P9"]')).toBeVisible()
      await expect(despacho.locator('[data-cw-despacho-rung="search"]')).toBeVisible()
      await expect(despacho.locator('[data-cw-despacho-text]')).not.toContainText('llegó en perfecto estado')
      await expect(despacho.locator('[data-cw-professions-live]')).toBeVisible()
      await expect(despacho.locator('[data-cw-professions-signin]')).toBeVisible()
      expect(heavy.map((request) => request.url())).toEqual([])
    })

    test('Despacho: la escalera de costo (057) muestra cada peldaño, su costo, el ahorro, la evidencia negativa y el contador de la sesión', async ({ page }) => {
      const heavy = watch(page)
      const { stage } = await openProfessions(page)
      const despacho = stage.locator('[data-cw-professions-panel="despacho"]')
      const ask = (id: string) => despacho.locator(`label:has([data-cw-despacho-question="${id}"])`).click()
      const glass = despacho.locator('[data-cw-professions-trace="despacho"]')
      const openGlass = async () => {
        if (!(await glass.evaluate((element) => (element as HTMLDetailsElement).open))) await glass.locator('> summary').click()
      }
      await expect(despacho.locator('[data-cw-despacho-session="1"]')).toBeVisible()

      await ask('cronologia')
      await expect(despacho.locator('[data-cw-despacho-rung="strong"]')).toContainText('Simulado')
      await openGlass()
      const ladder = glass.locator('[data-cw-despacho-ladder="strong"]')
      await expect(ladder).toHaveAttribute('data-simulated', 'true')
      await expect(ladder.locator('ol > li')).toHaveCount(5)
      await expect(ladder.locator('[data-cw-ladder-step="cheap"]')).toHaveAttribute('data-state', 'skipped')
      await expect(ladder.locator('[data-cw-ladder-step="strong"]')).toHaveAttribute('aria-current', 'step')
      await expect(ladder.locator('[data-cw-ladder-cost="strong"]')).toContainText('USD estimados')
      await expect(ladder.locator('[data-cw-ladder-conflicts]')).toContainText('H2')
      await expect(ladder.locator('[data-cw-ladder-direct]')).toContainText('gemini-4-carbon')
      await expect(ladder.locator('[data-cw-ladder-saved]')).toBeVisible()

      await ask('camion')
      await expect(despacho.locator('[data-cw-despacho-rung="rules"]')).toBeVisible()
      await expect(despacho.locator('[data-cw-despacho-text]')).toContainText('no está en el material')
      await expect(despacho.locator('[data-cw-despacho-citation]')).toHaveCount(0)

      await ask('tecnico-comprobante')
      await expect(despacho.locator('[data-cw-despacho-rung="closed"]')).toBeVisible()
      await expect(despacho.locator('[data-cw-despacho-text]')).toContainText('No respondo')
      await openGlass()
      const negative = glass.locator('[data-cw-ladder-negative="no_citations"]')
      await expect(negative).toBeVisible()
      await expect(negative.locator('dt')).toHaveText(['Qué busqué', 'En qué piezas', 'Qué no encontré', 'Por qué no respondo'])

      await ask('cronologia')
      const session = despacho.locator('[data-cw-despacho-session]')
      await expect(session).toHaveAttribute('data-cw-despacho-session', '4')
      await expect(session).toContainText('4 preguntas')
      await expect(session).toContainText('ahorro')
      await expect(session).toContainText('con el simulador')
      await expect(despacho.locator('[data-cw-professions-intro]')).toContainText('sube la escalera')
      expect(heavy.map((request) => request.url())).toEqual([])
    })

    test('Obra: la entrada propuesta muestra sus conversiones, se confirma y queda en la bitácora; el estimado espera a Python', async ({ page }) => {
      const heavy = watch(page)
      const { stage } = await openProfessions(page)
      await stage.locator('label:has([data-cw-professions-trade="obra"])').click()
      const obra = stage.locator('[data-cw-professions-panel="obra"]')
      await expect(obra).toBeVisible()
      const proposal = obra.locator('[data-cw-obra-proposal]')
      await expect(proposal).toHaveAttribute('data-cw-obra-proposal', 'proposed')
      await expect(proposal.locator('[data-cw-obra-conversion="section"]')).toHaveCount(2)
      await expect(proposal.locator('[data-cw-obra-conversion="decimal"]')).toContainText('2,7 m')
      await expect(proposal.locator('[data-cw-obra-value="c"]')).toHaveText('2,7 m')
      await proposal.locator('[data-cw-obra-confirm]').click()
      await expect(obra.locator('[data-cw-obra-log-entry="N-1"]')).toBeVisible()
      await expect(obra.locator('[data-cw-obra-pending]')).toBeVisible()
      await expect(obra.locator('[data-cw-obra-python="idle"]')).toContainText('cdn.jsdelivr.net')
      await obra.locator('label:has([data-cw-obra-phrase="placa-80"])').click()
      await expect(proposal).toHaveAttribute('data-cw-obra-proposal', 'rejected')
      await expect(proposal.locator('[data-cw-obra-error="range"][data-field="c"]')).toContainText('¿Quisiste decir 80 cm (0,8 m) u 80 mm (0,08 m)?')
      await expect(proposal.locator('[data-cw-obra-confirm]')).toHaveCount(0)
      expect(heavy.map((request) => request.url())).toEqual([])
    })

    test('el plugin se recorre con el teclado y trae la línea para conectar su MCP', async ({ page }) => {
      const { stage } = await openProfessions(page)
      const plugin = stage.locator('[data-cw-professions-plugin="despacho"]')
      await plugin.scrollIntoViewIfNeeded()
      const root = plugin.locator('[role="treeitem"][data-cw-professions-path="despacho-demo"]')
      await root.focus()
      await page.keyboard.press('End')
      await expect(plugin.locator('[data-cw-professions-path="despacho-demo/hooks/revisar-citas.mjs"]')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(plugin.locator('[data-cw-professions-file]')).toHaveAttribute('data-cw-professions-file', 'hooks/revisar-citas.mjs')
      await expect(plugin.locator('[data-cw-professions-file]')).toContainText(professionsEs['professions.plugin.hook'])
      await expect(plugin.locator('[data-cw-professions-connect="despacho"]')).toContainText('claude mcp add --transport http despacho-demo')
      await expect(stage.locator('[data-cw-professions-sheet="despacho"] [data-cw-professions-assumption]')).toBeVisible()
      await expect(page.locator('[data-cw-lab-noscript-block]')).toHaveCount(0)
      await expect(page.locator('[data-cw-professions-sheet]')).toHaveCount(2)
      await expect(stage.locator('[data-cw-professions-sheet]')).toHaveCount(2)
    })

    test('sin violaciones críticas de accesibilidad en la tarjeta abierta', async ({ page }) => {
      const { card } = await openProfessions(page)
      await expect(card.locator('[data-cw-despacho-answer]')).toBeVisible()
      const results = await new AxeBuilder({ page }).include('[data-cw-lab-card="O1"]').analyze()
      expect(results.violations.filter((violation) => violation.impact === 'critical').map((violation) => violation.id)).toEqual([])
    })
  })

  test.describe('en el celular', () => {
    onlyIn('mobile-chromium')

    test('todo se apila y la página no se desplaza a lo ancho', async ({ page }) => {
      const { stage } = await openProfessions(page)
      await expect(stage.locator('[data-cw-despacho-answer]')).toBeVisible()
      await stage.locator('label:has([data-cw-despacho-question="tecnico-comprobante"])').click()
      await stage.locator('[data-cw-professions-trace="despacho"] > summary').click()
      await expect(stage.locator('[data-cw-ladder-negative]')).toBeVisible()
      const ladderOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(ladderOverflow).toBeLessThanOrEqual(1)
      await stage.locator('label:has([data-cw-professions-trade="obra"])').click()
      await expect(stage.locator('[data-cw-obra-proposal]')).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)
    })
  })

  test.describe('sin JavaScript', () => {
    onlyIn('no-js')

    test('la tarjeta O1 dice qué es, cómo funciona y que las horas son un supuesto', async ({ page }) => {
      await page.goto('/es/ai-lab')
      const card = page.locator('[data-cw-lab-card="O1"]')
      await expect(card).toBeVisible()
      await expect(card).toContainText(ailabEs['ailab.o1.title'])
      await expect(card).toContainText(ailabEs['ailab.o1.summary'])
      await expect(card.locator('[data-cw-lab-noscript]')).toBeVisible()
      await expect(card.locator('[data-cw-lab-flow] li')).toHaveCount(3)
      await expect(card).toContainText('Las horas ahorradas son un supuesto, no una medida')
      await expect(card).toContainText('Una escalera de costo por pregunta')
      await expect(card.locator('[data-cw-lab-flow] li').first()).toContainText('escalera de costo')
      await expect(page.locator('[data-cw-lab-card="A4"]')).toBeVisible()
    })

    test('la tarjeta O1 trae la ficha completa de los dos oficios, y solo la A8 (054) y la A14 (053) traen otro bloque', async ({ page }) => {
      await page.goto('/es/ai-lab')
      await expect(page.locator('[data-cw-lab-noscript-block]')).toHaveCount(3)
      await expect(page.locator('[data-cw-lab-card="A8"] [data-cw-lab-noscript-block]')).toHaveCount(1)
      await expect(page.locator('[data-cw-lab-card="A14"] [data-cw-lab-noscript-block]')).toHaveCount(1)
      const block = page.locator('[data-cw-lab-card="O1"] [data-cw-lab-noscript-block]')
      await expect(block).toBeVisible()
      const terms = (['problem', 'does', 'doesNot', 'hours', 'cost', 'real'] as const).map((key) => professionsEs[`professions.sheet.${key}`])
      for (const trade of ['despacho', 'obra'] as const) {
        const sheet = block.locator(`[data-cw-professions-sheet="${trade}"]`)
        await expect(sheet).toBeVisible()
        await expect(sheet.getByRole('heading', { level: 6 })).toHaveText(`${professionsEs['professions.sheet.title']} · ${professionsEs[`professions.trade.${trade}`]}`)
        await expect(sheet.locator('dt')).toHaveText(terms)
        await expect(sheet).toContainText(PROFESSION_SHEETS[trade].problem.es)
        await expect(sheet.locator('dd li')).toHaveCount(PROFESSION_SHEETS[trade].does.length + PROFESSION_SHEETS[trade].doesNot.length + PROFESSION_SHEETS[trade].real.length)
        await expect(sheet.locator('[data-cw-professions-assumption]')).toHaveText(professionsEs['professions.sheet.assumption'])
        await expect(sheet.locator('[data-cw-professions-cost]')).toContainText(PROFESSION_SHEETS[trade].cost.model)
        await expect(sheet.locator('[data-cw-professions-ladder]')).toHaveCount(trade === 'despacho' ? 1 : 0)
      }
      await expect(block.locator('[data-cw-professions-sheet="despacho"] [data-cw-professions-ladder]')).toContainText('0,06 USD por pregunta')
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  })
})

import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Request } from '@playwright/test'
import { visorAttacks } from '@/content/ailab/visor/attacks'
import es from '@/content/i18n/es/visor.json'
import { LAB_EVENTS_ENDPOINT } from '@/lib/ai/lab/events'
import { VISOR_CSP_META, visorDocument } from '@/lib/ailab/visor/document'

const ATTACKER = /atacante\.example/

function onlyIn(...names: string[]) {
  test.beforeEach(({}, testInfo) => {
    test.skip(!names.includes(testInfo.project.name), `solo en ${names.join(', ')}`)
  })
}

type Guard = { dialogs: string[]; frameRequests: string[]; frameFailures: string[]; frameResponses: string[]; attacker: string[]; posts: string[] }

function fromFrame(page: Page, request: Request): boolean {
  if (/^(about|data|blob):/.test(request.url())) return false
  try {
    return request.frame() !== page.mainFrame()
  } catch {
    return false
  }
}

async function guard(page: Page): Promise<Guard> {
  const watch: Guard = { dialogs: [], frameRequests: [], frameFailures: [], frameResponses: [], attacker: [], posts: [] }
  page.on('dialog', (dialog) => {
    watch.dialogs.push(dialog.message())
    void dialog.dismiss()
  })
  page.on('request', (request) => {
    if (fromFrame(page, request)) watch.frameRequests.push(request.url())
    if (request.method() !== 'GET') watch.posts.push(`${request.method()} ${request.url()} ${request.postData() ?? ''}`)
  })
  page.on('requestfailed', (request) => {
    if (fromFrame(page, request)) watch.frameFailures.push(`${request.failure()?.errorText ?? '?'} ${request.url()}`)
  })
  page.on('response', (response) => {
    if (fromFrame(page, response.request())) watch.frameResponses.push(`${response.status()} ${response.url()}`)
  })
  await page.route(ATTACKER, (route) => {
    watch.attacker.push(route.request().url())
    return route.abort()
  })
  return watch
}

async function openA8(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('cw-intro-seen', '1')
    } catch {}
  })
  await page.goto('/es/ai-lab')
  await expect(page.locator('[data-cw-assistant-button]')).toHaveAttribute('data-cw-ready', '', { timeout: 120_000 })
  const card = page.locator('[data-cw-lab-card="A8"]')
  await card.scrollIntoViewIfNeeded()
  await card.locator('[data-cw-lab-open]').click()
  const lab = card.locator('[data-cw-visor-lab]')
  await expect(lab).toBeVisible({ timeout: 120_000 })
  return { card, lab }
}

test.describe('Visor seguro del HTML en la A8 (054)', () => {
  test.setTimeout(300_000)

  test.describe('con JavaScript', () => {
    onlyIn('desktop-chromium', 'mobile-chromium')

    test('la galería entera: cada ataque saneado, sin diálogos, sin red desde el visor y con el título igual (FR-5418)', async ({ page }) => {
      const watch = await guard(page)
      const { lab } = await openA8(page)
      const title = await page.title()
      const gallery = lab.locator('[data-cw-visor-gallery]')
      for (const attack of visorAttacks) {
        await gallery.locator(`label:has([data-cw-choice-value="${attack.id}"])`).click()
        const panel = gallery.locator(`[data-cw-visor-attack="${attack.id}"]`)
        await expect(panel).toBeVisible()
        for (const kind of attack.expect) await expect(panel.locator(`[data-cw-visor-removed-kind="${kind}"]`), `${attack.id} ${kind}`).toBeVisible()
        const frame = panel.locator('iframe[data-cw-visor-frame="gallery"]')
        await expect(frame).toHaveAttribute('sandbox', '')
        expect(await frame.getAttribute('srcdoc'), attack.id).toContain(VISOR_CSP_META)
        expect(await frame.getAttribute('srcdoc'), attack.id).not.toMatch(/<script|<iframe|<form|http-equiv="refresh"|atacante\.example/i)
        const checks = panel.locator('[data-cw-visor-checks="done"]')
        await expect(checks, attack.id).toBeVisible()
        await expect(checks.locator('[data-ok="true"]'), attack.id).toHaveCount(4)
        await page.waitForTimeout(400)
        expect(await page.title(), attack.id).toBe(title)
      }
      await expect(gallery.locator('[data-cw-visor-sum]').first()).toHaveText(es['visor.glass.sum'])
      expect(watch.dialogs).toEqual([])
      expect(watch.frameRequests).toEqual([])
      expect(watch.attacker).toEqual([])
      if (test.info().project.name === 'mobile-chromium') {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow).toBeLessThanOrEqual(0)
      }
    })

    test('sin saneador, solo con el sandbox y la CSP, ningún ataque corre ni pide nada (SC-5405)', async ({ page }) => {
      const watch = await guard(page)
      await openA8(page)
      const title = await page.title()
      for (const attack of visorAttacks) {
        const doc = visorDocument(attack.html, { lang: 'es', title: attack.id })
        await page.evaluate(
          ({ doc, id }) =>
            new Promise<void>((resolve) => {
              const frame = document.createElement('iframe')
              frame.setAttribute('sandbox', '')
              frame.setAttribute('data-visor-raw', id)
              frame.addEventListener('load', () => resolve(), { once: true })
              frame.srcdoc = doc
              document.body.append(frame)
            }),
          { doc, id: attack.id },
        )
        await page.waitForTimeout(600)
        expect(await page.title(), attack.id).toBe(title)
      }
      test.info().annotations.push({ type: 'intentos bloqueados', description: watch.frameFailures.join('\n') })
      expect(watch.dialogs).toEqual([])
      expect(watch.frameResponses).toEqual([])
      expect(watch.attacker).toEqual([])
      expect(watch.frameFailures).toHaveLength(watch.frameRequests.length)
      for (const failure of watch.frameFailures) expect(failure).toMatch(/BLOCKED_BY_CSP|csp/i)
    })

    test('el borrador del árbol se ve en el visor y se descarga como .html con su CSP (H1)', async ({ page }) => {
      const watch = await guard(page)
      const { card } = await openA8(page)
      const stage = card.locator('[data-cw-lab-stage]')
      const accept = stage.locator('[data-cw-gemini-accept]')
      if (await accept.count()) await accept.click()
      await stage.locator('[data-cw-shot-sample]').click()
      await stage.locator('[data-cw-shot-analyze]').click()
      await expect(stage.locator('[data-cw-shot-node]').first()).toBeVisible({ timeout: 60_000 })
      const draft = stage.locator('[data-cw-visor-draft]')
      await expect(draft).toBeVisible()
      const frame = draft.locator('iframe[data-cw-visor-frame="draft"]')
      await expect(frame).toHaveAttribute('sandbox', '')
      const doc = (await frame.getAttribute('srcdoc')) ?? ''
      expect(doc).toContain(VISOR_CSP_META)
      expect(doc).toContain('Tabla de usuarios')
      expect(doc).toMatch(/aspect-ratio:\d+ \/ \d+/)
      await expect(draft.locator('[data-cw-visor-removed="none"]')).toBeVisible()
      await expect(draft.locator('[data-cw-visor-checks="done"] [data-ok="true"]')).toHaveCount(4)
      await expect(stage.locator('[data-cw-shot-json]')).toBeVisible()
      const [download] = await Promise.all([page.waitForEvent('download'), draft.locator('[data-cw-visor-download="draft"]').click()])
      expect(download.suggestedFilename()).toBe(`${es['visor.draft.file']}.html`)
      const file = readFileSync((await download.path())!, 'utf8')
      expect(file).toBe(doc)
      expect(watch.posts.filter((post) => !post.includes('/api/ailab/shot') && !post.includes(LAB_EVENTS_ENDPOINT))).toEqual([])
      expect(watch.frameRequests).toEqual([])
    })

    test('pegar tu propio HTML: se sanea en el navegador, no sale nada y el tope de 50 KB se respeta (H3)', async ({ page }) => {
      const watch = await guard(page)
      const { lab } = await openA8(page)
      await lab.locator('label:has([data-cw-choice-value="paste"])').first().click()
      const paste = lab.locator('[data-cw-visor-paste]')
      await expect(paste).toBeVisible()
      const show = paste.locator('[data-cw-visor-show]')
      await expect(show).toBeDisabled()
      await expect(paste.locator('[data-cw-visor-count]')).toHaveText(es['visor.paste.empty'])
      const html = `<h1>Landing de prueba</h1>${'<p>Texto de relleno para una página generada.</p>'.repeat(60)}<img src="x" onerror="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)">premio</a>`
      await paste.locator('[data-cw-visor-input]').fill(html)
      await expect(show).toBeEnabled()
      await show.click()
      const pasted = paste.locator('[data-cw-visor-pasted]')
      await expect(pasted.locator('[data-cw-visor-removed-kind="script"]')).toBeVisible()
      await expect(pasted.locator('[data-cw-visor-removed-kind="handler"]')).toBeVisible()
      await expect(pasted.locator('[data-cw-visor-removed-kind="url"]')).toBeVisible()
      const frame = pasted.locator('iframe[data-cw-visor-frame="paste"]')
      await expect(frame).toHaveAttribute('sandbox', '')
      expect(await frame.getAttribute('srcdoc')).toContain('<h1>Landing de prueba</h1>')
      await expect(pasted.locator('[data-cw-visor-checks="done"] [data-ok="true"]')).toHaveCount(4)
      const [download] = await Promise.all([page.waitForEvent('download'), pasted.locator('[data-cw-visor-download="paste"]').click()])
      expect(readFileSync((await download.path())!, 'utf8')).not.toContain('<script')
      await paste.locator('[data-cw-visor-input]').fill('a'.repeat(50_001))
      await expect(paste.locator('[data-cw-visor-count]')).toHaveAttribute('data-over', 'true')
      await expect(paste.locator('[data-cw-visor-count]')).toContainText('50')
      await expect(show).toBeDisabled()
      expect(watch.dialogs).toEqual([])
      expect(watch.posts.filter((post) => post.includes('Landing de prueba') || post.includes('relleno') || !post.includes(LAB_EVENTS_ENDPOINT))).toEqual([])
      expect(watch.frameRequests).toEqual([])
    })

    test('sin violaciones críticas de accesibilidad en el visor abierto', async ({ page }) => {
      await openA8(page)
      const results = await new AxeBuilder({ page }).include('[data-cw-lab-card="A8"]').exclude('iframe').analyze()
      expect(results.violations.filter((violation) => violation.impact === 'critical').map((violation) => violation.id)).toEqual([])
    })
  })

  test.describe('sin JavaScript', () => {
    onlyIn('no-js')

    test('la A8 explica el visor y muestra el borrador de ejemplo, saneado en el servidor, sin permisos (H5)', async ({ page }) => {
      await page.goto('/es/ai-lab')
      const block = page.locator('[data-cw-lab-card="A8"] [data-cw-lab-noscript-block]')
      await expect(block).toBeVisible()
      await expect(block.locator('[data-cw-visor-noscript]')).toContainText(es['visor.noscript.body'])
      const frame = block.locator('iframe[data-cw-visor-frame="noscript"]')
      await expect(frame).toBeVisible()
      await expect(frame).toHaveAttribute('sandbox', '')
      const doc = (await frame.getAttribute('srcdoc')) ?? ''
      expect(doc).toContain(VISOR_CSP_META)
      expect(doc).toContain('Encabezado')
      expect(doc).not.toContain('<script')
      await expect(block.locator('[data-cw-visor-noscript-attack]')).toHaveCount(visorAttacks.length)
      await expect(block.locator('[data-cw-visor-noscript-attack="script"] [data-cw-visor-removed-kind="script"]')).toHaveCount(1)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  })
})

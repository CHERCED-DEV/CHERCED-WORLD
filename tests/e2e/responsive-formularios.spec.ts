import { expect, test, type Page } from '@playwright/test'

const PROJECTS = ['mobile-chromium', 'mobile-webkit']
const HEAVY = /huggingface\.co|hf\.co|cdn\.jsdelivr\.net|\.wasm(\?|$)|\.onnx(\?|$)|\.safetensors(\?|$)|pyodide/i
const SIZES = [
  { width: 360, height: 800 },
  { width: 412, height: 915 },
  { width: 844, height: 390 },
] as const

type Report = { overflow: number; problems: string[]; fields: number }

test.use({ reducedMotion: 'reduce' })

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(!PROJECTS.includes(testInfo.project.name), 'formularios en el celular: mobile-chromium y mobile-webkit')
  test.setTimeout(180_000)
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    return url.hostname !== 'localhost' || HEAVY.test(url.href) ? route.abort() : route.continue()
  })
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('cw-intro-seen', '1')
    } catch {}
  })
})

async function open(page: Page, path: string, { gemini = true } = {}): Promise<void> {
  if (gemini) {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('cw-gemini-consent', '1')
      } catch {}
    })
  }
  const response = await page.goto(path)
  expect(response?.status(), `${path} responde`).toBe(200)
  await expect(page.locator('[data-cw-assistant-button]')).toHaveAttribute('data-cw-ready', '', { timeout: 60_000 })
}

async function inspect(page: Page, root: string): Promise<Report> {
  return page.evaluate((rootSelector) => {
    const width = document.documentElement.clientWidth
    const scope = document.querySelector(rootSelector)
    const problems: string[] = []
    if (!scope) return { overflow: 0, problems: [`no existe ${rootSelector}`], fields: 0 }
    const box = scope.getBoundingClientRect()
    const shown = (element: Element) => {
      const rect = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      return rect.width > 2 && rect.height > 2 && style.visibility !== 'hidden' && style.display !== 'none' && !element.closest('[hidden], [inert], [aria-hidden="true"], .cw-visually-hidden')
    }
    const name = (element: Element) =>
      `${element.tagName.toLowerCase()} «${(element.getAttribute('aria-label') || (element as HTMLElement).innerText || element.getAttribute('placeholder') || '').trim().split('\n')[0]!.slice(0, 40)}»`
    let fields = 0
    for (const field of scope.querySelectorAll('input, textarea, select')) {
      const input = field as HTMLInputElement
      if (!shown(field) || input.type === 'hidden' || input.readOnly) continue
      const rect = field.getBoundingClientRect()
      if (/^(checkbox|radio|range|file|color|button|submit)$/.test(input.type)) continue
      fields++
      const size = parseFloat(getComputedStyle(field).fontSize)
      if (size < 16) problems.push(`${name(field)}: fuente de ${size}px`)
      if (rect.left < -0.5 || rect.right > width + 0.5) problems.push(`${name(field)}: fuera del viewport (${Math.round(rect.left)}, ${Math.round(rect.right)})`)
    }
    for (const control of scope.querySelectorAll('button, a[href], input, textarea, select, label')) {
      if (!shown(control)) continue
      const rect = control.getBoundingClientRect()
      if (rect.left < Math.max(0, box.left) - 1 || rect.right > Math.min(width, box.right) + 1) problems.push(`${name(control)}: se sale (${Math.round(rect.left)}, ${Math.round(rect.right)} de ${Math.round(box.right)})`)
    }
    return { overflow: document.documentElement.scrollWidth - innerWidth, problems, fields }
  }, root)
}

async function everySize(page: Page, root: string, label: string, minFields = 1): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size)
    await page.waitForTimeout(300)
    const report = await inspect(page, root)
    const at = `${label} a ${size.width}×${size.height}`
    expect(report.overflow, `${at}: sin desborde de lado`).toBeLessThanOrEqual(0)
    expect(report.problems, at).toEqual([])
    expect(report.fields, `${at}: campos a la vista`).toBeGreaterThanOrEqual(minFields)
  }
  await page.setViewportSize({ width: 390, height: 844 })
}

async function openDemo(page: Page, id: string): Promise<string> {
  const card = `[data-cw-lab-card="${id}"]`
  await page.locator(card).scrollIntoViewIfNeeded()
  await page.locator(`${card} [data-cw-lab-open]`).click()
  const accept = page.locator('dialog[open] [data-cw-lab-consent-accept]')
  if (await accept.isVisible({ timeout: 1_500 }).catch(() => false)) await accept.click()
  await expect(page.locator(`${card} [data-cw-lab-stage]`)).toBeVisible({ timeout: 30_000 })
  await expect(page.locator(`${card} [data-cw-lab-loading]`)).toHaveCount(0, { timeout: 60_000 })
  return card
}

const LAB = [
  { id: 'A6', fields: 1 },
  { id: 'A7', fields: 1 },
  { id: 'A8', fields: 0 },
  { id: 'P1', fields: 0 },
  { id: 'V1', fields: 0 },
  { id: 'V2', fields: 1 },
  { id: 'V3', fields: 0 },
  { id: 'V4', fields: 1 },
  { id: 'A10', fields: 0 },
  { id: 'A11', fields: 0 },
  { id: 'A12', fields: 0 },
  { id: 'K1', fields: 0 },
  { id: 'B1', fields: 1 },
] as const

const NEEDS_VOICES = new Set<string>(['V2'])

test.describe('AI Lab: las demos con campos aguantan el celular (060, H1)', () => {
  for (const lang of ['es', 'en'] as const) {
    for (const demo of LAB) {
      test(`/${lang}/ai-lab ${demo.id}: sin desborde, campos dentro y fuentes de 16 px o más`, async ({ page, browserName }) => {
        await open(page, `/${lang}/ai-lab`)
        const card = await openDemo(page, demo.id)
        const fields = browserName === 'webkit' && NEEDS_VOICES.has(demo.id) ? 0 : demo.fields
        await everySize(page, card, `${demo.id} (${lang})`, fields)
      })
    }
  }

  test('A6: con la vacante de ejemplo y su resultado, nada se sale', async ({ page }) => {
    await open(page, '/es/ai-lab')
    const card = await openDemo(page, 'A6')
    await page.locator(`${card} [data-cw-match-sample]`).click()
    await everySize(page, card, 'A6 con el ejemplo')
  })

  test('A7: el aviso de Gemini cabe y su botón no se sale', async ({ page }) => {
    await open(page, '/es/ai-lab', { gemini: false })
    const card = await openDemo(page, 'A7')
    await expect(page.locator(`${card} [data-cw-gemini-accept]`)).toBeVisible()
    await everySize(page, card, 'A7 con el aviso de Gemini', 0)
  })

  test('A7: las pestañas miden 44 px de alto o más', async ({ page }) => {
    await open(page, '/es/ai-lab')
    const card = await openDemo(page, 'A7')
    const heights = await page.locator(`${card} [data-cw-write-tab]`).evaluateAll((tabs) => tabs.map((tab) => tab.getBoundingClientRect().height))
    expect(heights.length).toBeGreaterThan(0)
    for (const height of heights) expect(height).toBeGreaterThanOrEqual(44)
  })

  test('V5: «Llévalo contigo por el sitio» se toca con un área de 44 px de alto', async ({ page }) => {
    await open(page, '/es/ai-lab')
    const card = await openDemo(page, 'V5')
    const take = page.locator(`${card} [data-cw-agent-take]`)
    await take.scrollIntoViewIfNeeded()
    const hit = await take.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      const x = rect.left + rect.width / 2
      const reach = (y: number) => element.contains(document.elementFromPoint(x, y))
      let top = rect.top + rect.height / 2
      while (reach(top - 1)) top--
      let bottom = rect.top + rect.height / 2
      while (reach(bottom + 1)) bottom++
      return bottom - top + 1
    })
    expect(hit, 'alto del área que responde al toque').toBeGreaterThanOrEqual(44)
  })
})

const SCREENS = [
  { path: '/es/contactMe', fields: 3 },
  { path: '/en/contactMe', fields: 3 },
  { path: '/es/mcp', fields: 1 },
  { path: '/es/account', fields: 0 },
] as const

test.describe('Las demás pantallas con formulario aguantan el celular (060, H2)', () => {
  for (const screen of SCREENS) {
    test(`${screen.path}: sin desborde, campos dentro y fuentes de 16 px o más`, async ({ page }) => {
      await open(page, screen.path)
      await everySize(page, '#main', screen.path, screen.fields)
    })
  }

  test('comentarios del blog: el diálogo cabe con sus campos', async ({ page }) => {
    await open(page, '/es/blog/post1')
    const trigger = page.locator('[data-cw-comment-open]').first()
    await trigger.scrollIntoViewIfNeeded()
    await trigger.click()
    await expect(page.locator('dialog[open]')).toBeVisible({ timeout: 20_000 })
    await everySize(page, 'dialog[open]', 'comentarios', 1)
  })

  test('paleta de búsqueda: el campo no provoca zoom y nada se sale', async ({ page }) => {
    await open(page, '/es')
    await page.locator('[data-cw-palette-trigger]:visible').first().click()
    const input = page.locator('[data-cw-palette-input]')
    await expect(input).toBeVisible({ timeout: 20_000 })
    await input.fill('cotejo')
    expect(await input.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(16)
    await everySize(page, '[data-cw-palette-body]', 'paleta', 0)
  })
})

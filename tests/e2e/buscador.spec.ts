import { expect, test } from '@playwright/test'
import { gotoReady, onlyIn, openPalette, optionIds, palette, skipIntro } from './p6/support'

test.describe.configure({ timeout: 240_000 })

test.beforeEach(async ({ page }) => {
  await skipIntro(page)
})

const LOADING = { es: 'Cargando proyectos y posts…', en: 'Loading projects and posts…' } as const

const SEARCHES = [
  ['es', 'Cotejo', 'lab:A11'],
  ['es', 'pizarra', 'lab:A14'],
  ['es', 'escalera de costo', 'lab:O1'],
  ['es', 'así se construye', 'page:how-its-built'],
  ['en', 'whiteboard', 'lab:A14'],
  ['en', 'how it is built', 'page:how-its-built'],
] as const

const NEW_PAGES = ['/ingenieria', '/asi-se-construye', '/mcp', '/ai-lab/ruta', '/ai-lab/codigo', '/ai-lab/evals']

test.describe('la paleta encuentra el AI Lab y las páginas nuevas (058, FR-5818, SC-5805)', () => {
  onlyIn('desktop-chromium', 'mobile-chromium')

  for (const [lang, query, id] of SEARCHES) {
    test(`/${lang}: «${query}» deja ${id} como primera opción, en su grupo`, async ({ page }) => {
      await gotoReady(page, `/${lang}/services`)
      await page.keyboard.press('Control+k')
      await expect(palette(page, lang)).toBeVisible()
      await expect(palette(page, lang).getByText(LOADING[lang])).toBeHidden({ timeout: 30_000 })
      await page.keyboard.type(query)
      await expect.poll(async () => (await optionIds(page, 1))[0]).toBe(id)
      const name = id.startsWith('lab:') ? (lang === 'es' ? 'Proyectos' : 'Projects') : lang === 'es' ? 'Páginas' : 'Pages'
      const group = palette(page, lang).getByRole('group', { name })
      await expect(group.locator(`[data-cw-palette-option="${id}"]`)).toBeVisible()
    })
  }

  test('Enter en «pizarra» lleva a la tarjeta A14 del AI Lab', async ({ page }) => {
    await gotoReady(page, '/es/services')
    await openPalette(page)
    await expect(palette(page).getByText(LOADING.es)).toBeHidden({ timeout: 30_000 })
    await page.keyboard.type('pizarra')
    await expect(palette(page).locator('[data-cw-palette-option="lab:A14"]')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Enter')
    await page.waitForURL('**/es/ai-lab#lab-a14')
    await expect(palette(page)).toBeHidden()
    await expect(page.locator('#lab-a14')).toBeVisible()
  })

  test('la paleta vacía no lista las tarjetas ni las páginas nuevas', async ({ page }) => {
    await gotoReady(page, '/es/services')
    await openPalette(page)
    await expect(palette(page).getByText(LOADING.es)).toBeHidden({ timeout: 30_000 })
    const ids = await optionIds(page, 200)
    expect(ids).toContain('page:blog')
    expect(ids).toContain('action:ai-lab')
    expect(ids.filter((id) => id.startsWith('lab:') || ['page:engineering', 'page:how-its-built', 'page:mcp', 'page:route', 'page:code-tour', 'page:evals'].includes(id))).toEqual([])
  })
})

test.describe('sin JavaScript (058, FR-5821)', () => {
  onlyIn('no-js')

  test('el índice trae las tarjetas y las páginas nuevas, y sus enlaces existen', async ({ page, request }) => {
    test.setTimeout(480_000)
    const response = await request.get('/api/search-index/es')
    expect(response.status()).toBe(200)
    const index = (await response.json()) as { docs: Array<{ id: string; url: string }> }
    const lab = index.docs.filter((doc) => doc.id.startsWith('lab:'))
    expect(lab).toHaveLength(25)
    await page.goto('/es/ai-lab')
    for (const doc of lab) await expect(page.locator(`[id="${doc.url.split('#')[1]}"]`), doc.id).toHaveCount(1)
    for (const path of NEW_PAGES) {
      expect(index.docs.some((doc) => doc.url === `/es${path}`), path).toBe(true)
      expect((await request.get(`/es${path}`)).status(), path).toBe(200)
    }
  })
})

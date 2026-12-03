import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { SearchDoc } from '@/lib/search/types'

vi.setConfig({ testTimeout: 60_000 })

vi.mock('@/content/posts/registry', async () => {
  const { registryFromDisk } = await import('../l5/support/mdx-registry')
  return { postRegistry: registryFromDisk() }
})

const { labCatalog } = await import('@/content/ailab/catalog')
const { labCardId } = await import('@/components/ailab/shell/LabCard')
const { engineeringSections } = await import('@/components/engineering/EngineeringDashboard')
const { ENGINEERING_PATH } = await import('@/components/engineering/links')
const { fabricaSections } = await import('@/components/fabrica/FabricaPage')
const { isIndexedDoc } = await import('@/lib/ailab/search/glassbox')
const { FABRICA_PATH, FABRICA_ROUTE_PATH } = await import('@/lib/fabrica/paths')
const { getDictionary } = await import('@/lib/i18n/server')
const { t } = await import('@/lib/i18n/translate')
const { buildSearchIndex } = await import('@/lib/search/build-index')
const { isLabDoc, isSitePageDoc, LAB_PATH, labCardUrl, labDocId, SITE_PAGE_IDS, SITE_PAGE_PATHS, sitePageDocId } = await import('@/lib/search/pages')
const { isSearchIndex, SEARCH_INDEX_VERSION } = await import('@/lib/search/types')

const LANGS = ['es', 'en'] as const
const indexes = { es: await buildSearchIndex('es'), en: await buildSearchIndex('en') }
const ROOT = process.cwd()

const TITLES = {
  es: ['Tablero de ingeniería', 'Así se construye', 'MCP público del portafolio', 'Pruébame en 10 minutos', 'Recorrido por el código', 'Cómo mido a Mini Cherced'],
  en: ['Engineering dashboard', 'How it is built', "The portfolio's public MCP", 'Try me in 10 minutes', 'A walk through the code', 'How I measure Mini Cherced'],
}

function pageFile(path: string): string {
  return join(ROOT, 'app', '[lang]', ...path.split('/').filter(Boolean), 'page.tsx')
}

function leadsSomewhere(lang: string, url: string): boolean {
  const [path, hash] = url.split('#') as [string, string | undefined]
  if (!path.startsWith(`/${lang}/`)) return false
  if (!existsSync(pageFile(path.slice(lang.length + 1)))) return false
  if (hash === undefined) return true
  return path === `/${lang}${LAB_PATH}` && labCatalog.some((experiment) => labCardId(experiment.id) === hash)
}

const newDocs = (docs: readonly SearchDoc[]) => docs.filter((doc) => isLabDoc(doc) || isSitePageDoc(doc))

describe.each(LANGS)('el índice aprende el AI Lab y las páginas nuevas (%s)', (lang) => {
  const index = indexes[lang]
  const byId = new Map(index.docs.map((doc) => [doc.id, doc]))

  it('sigue con el contrato de la versión 2 y con ids únicos (FR-5806)', () => {
    expect(SEARCH_INDEX_VERSION).toBe(2)
    expect(isSearchIndex(index)).toBe(true)
    expect(new Set(index.docs.map((doc) => doc.id)).size).toBe(index.docs.length)
  })

  it('SC-5801: trae una tarjeta por cada entrada del catálogo, con título, texto y ancla (FR-5801, FR-5802, FR-5805)', async () => {
    const ailab = await getDictionary(lang, 'ailab')
    const lab = index.docs.filter(isLabDoc)
    expect(lab.map((doc) => doc.id)).toEqual(labCatalog.map((experiment) => labDocId(experiment.id)))
    expect(lab).toHaveLength(25)
    for (const experiment of labCatalog) {
      const doc = byId.get(labDocId(experiment.id))!
      expect(doc.kind, experiment.id).toBe('section')
      expect(doc.title).toBe(experiment.title[lang])
      expect(doc.url).toBe(`/${lang}/ai-lab#${labCardId(experiment.id)}`)
      expect(doc.url).toBe(labCardUrl(lang, experiment.id))
      expect(doc.text.startsWith(experiment.summary[lang].trim()), experiment.id).toBe(true)
      expect(doc.text).toContain(t(ailab, `ailab.runsIn.${experiment.runsIn}`))
      expect(doc.text).toContain(experiment.poweredBy[lang])
      for (const step of experiment.flow) expect(doc.text, experiment.id).toContain(step[lang].trim())
      for (const card of experiment.adrCards) {
        expect(doc.text, experiment.id).toContain(card.decision[lang].trim())
        expect(doc.text, experiment.id).toContain(card.why[lang].trim())
        expect(doc.text, experiment.id).toContain(card.tradeoff[lang].trim())
      }
      expect(doc.keywords).toContain(experiment.id)
      expect(doc.keywords).toContain(t(ailab, `ailab.theme.${experiment.theme}`))
    }
  })

  it('SC-5801: trae las 6 páginas nuevas con los textos de su página (FR-5803, FR-5804)', async () => {
    const [engineering, fabrica] = await Promise.all([getDictionary(lang, 'engineering'), getDictionary(lang, 'fabrica')])
    const pages = index.docs.filter(isSitePageDoc)
    expect(pages.map((doc) => doc.id)).toEqual(SITE_PAGE_IDS.map(sitePageDocId))
    expect(pages.map((doc) => doc.title)).toEqual(TITLES[lang])
    for (const doc of pages) {
      expect(doc.kind).toBe('page')
      expect(doc.text.trim(), doc.id).not.toBe('')
    }
    const keywordsOf = (id: (typeof SITE_PAGE_IDS)[number]) => byId.get(sitePageDocId(id))!.keywords
    for (const section of engineeringSections(engineering)) expect(keywordsOf('engineering')).toContain(section.label)
    for (const section of fabricaSections(fabrica)) expect(keywordsOf('how-its-built')).toContain(section.label)
    expect(byId.get(sitePageDocId('engineering'))!.text).toContain(t(engineering, 'engineering.meta.description'))
    expect(byId.get(sitePageDocId('how-its-built'))!.text).toContain(t(fabrica, 'fabrica.meta.description'))
  })

  it('las rutas son las de la app: tablero, «Así se construye» y la ruta de 10 minutos usan sus constantes', () => {
    expect(SITE_PAGE_PATHS.engineering).toBe(ENGINEERING_PATH)
    expect(SITE_PAGE_PATHS['how-its-built']).toBe(FABRICA_PATH)
    expect(SITE_PAGE_PATHS.route).toBe(FABRICA_ROUTE_PATH)
    for (const id of SITE_PAGE_IDS) expect(byId.get(sitePageDocId(id))!.url).toBe(`/${lang}${SITE_PAGE_PATHS[id]}`)
  })

  it('SC-5802: cada URL nueva lleva a una página del sitio o a una tarjeta que existen (FR-5821)', () => {
    const fresh = newDocs(index.docs)
    expect(fresh).toHaveLength(31)
    for (const doc of fresh) expect(leadsSomewhere(lang, doc.url), `${doc.id} → ${doc.url}`).toBe(true)
    expect(leadsSomewhere(lang, `/${lang}/ai-lab#lab-zz9`)).toBe(false)
    expect(leadsSomewhere(lang, `/${lang}/no-existe`)).toBe(false)
  })

  it('los hechos traen las páginas nuevas para el mapa de Mini Cherced', () => {
    expect(index.facts.sitePages).toEqual(index.docs.filter(isSitePageDoc).map((doc) => ({ id: doc.id, title: doc.title, url: doc.url })))
  })

  it('las páginas de siempre no cuentan como nuevas, y los vectores de la A5 embeben los documentos nuevos (FR-5807)', () => {
    for (const doc of index.docs.filter((item) => item.id.startsWith('page:') && !isSitePageDoc(item))) expect(isLabDoc(doc) || isSitePageDoc(doc), doc.id).toBe(false)
    for (const doc of newDocs(index.docs)) expect(isIndexedDoc(doc), doc.id).toBe(true)
  })
})

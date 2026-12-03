import { describe, expect, it, vi } from 'vitest'
import type { SearchDoc } from '@/lib/search/types'

vi.setConfig({ testTimeout: 60_000 })

vi.mock('@/content/posts/registry', async () => {
  const { registryFromDisk } = await import('../l5/support/mdx-registry')
  return { postRegistry: registryFromDisk() }
})

const { buildSearchIndex } = await import('@/lib/search/build-index')
const { getDictionary } = await import('@/lib/i18n/server')
const { uiLabels } = await import('@/components/experience/labels')
const model = await import('@/components/experience/palette-model')
const { isLabDoc, isSitePageDoc } = await import('@/lib/search/pages')

type Lang = 'es' | 'en'

async function setup(lang: Lang, keep: (doc: SearchDoc) => boolean = () => true) {
  const [index, experience, common] = await Promise.all([buildSearchIndex(lang), getDictionary(lang, 'experience'), getDictionary(lang, 'common')])
  const labels = uiLabels(experience, common)
  const commands = model.buildCommands(labels, { theme: 'dark', email: 'a@b.co', cv: null, now: `/${lang}/now`, synergos: `/${lang}/synergos`, aiLab: `/${lang}/ai-lab`, capsuleFound: false })
  const docs = model.toPaletteDocs(index.docs.filter(keep), commands)
  return { docs, searcher: model.createPaletteSearcher(docs), index }
}

const QUERIES: Record<Lang, Array<[string, string, string]>> = {
  es: [
    ['Cotejo', 'lab:A11', '/es/ai-lab#lab-a11'],
    ['pizarra', 'lab:A14', '/es/ai-lab#lab-a14'],
    ['escalera de costo', 'lab:O1', '/es/ai-lab#lab-o1'],
    ['así se construye', 'page:how-its-built', '/es/asi-se-construye'],
  ],
  en: [
    ['Cotejo', 'lab:A11', '/en/ai-lab#lab-a11'],
    ['whiteboard', 'lab:A14', '/en/ai-lab#lab-a14'],
    ['cost ladder', 'lab:O1', '/en/ai-lab#lab-o1'],
    ['how it is built', 'page:how-its-built', '/en/asi-se-construye'],
  ],
}

describe.each(['es', 'en'] as const)('la paleta encuentra las tarjetas y las páginas nuevas (%s, FR-5818, SC-5805)', (lang) => {
  it('cada búsqueda da la tarjeta (en «Proyectos») o la página (en «Páginas») como primera opción, con su enlace', async () => {
    const ctx = await setup(lang)
    for (const [query, id, href] of QUERIES[lang]) {
      const [first] = model.paletteResults(query, ctx.docs, ctx.searcher, 's')
      expect(first, query).toMatchObject({ id, group: id.startsWith('lab:') ? 'projects' : 'pages', command: { type: 'navigate', href } })
    }
  })

  it('SC-404 de la 004 se sostiene: «saga», «Angular» y «Synergos» dejan una habilidad o un proyecto entre las 3 primeras opciones que se ven', async () => {
    const ctx = await setup(lang)
    for (const query of ['saga', 'Angular', 'Synergos']) {
      const visible = model
        .groupItems(model.paletteResults(query, ctx.docs, ctx.searcher, 's'))
        .flatMap((entry) => entry.items)
        .slice(0, 3)
        .map((item) => item.id)
      expect(visible.some((id) => id.startsWith('skill:') || id.startsWith('project:')), `${query}: ${visible.join(', ')}`).toBe(true)
    }
  })

  it('las páginas nuevas se encuentran por su nombre', async () => {
    const ctx = await setup(lang)
    for (const page of ctx.index.facts.sitePages) {
      const ids = model.paletteResults(page.title, ctx.docs, ctx.searcher, 's').slice(0, 3).map((item) => item.id)
      expect(ids, page.title).toContain(page.id)
    }
  })

  it('la paleta vacía muestra lo mismo que antes, y no hay grupos nuevos', async () => {
    const now = await setup(lang)
    const before = await setup(lang, (doc) => !isLabDoc(doc) && !isSitePageDoc(doc))
    expect(model.paletteResults('', now.docs, now.searcher, 's')).toEqual(model.paletteResults('', before.docs, before.searcher, 's'))
    const groups = model.groupItems(model.paletteResults(QUERIES[lang][1]![0], now.docs, now.searcher, 's')).map((entry) => entry.group)
    for (const group of groups) expect(model.GROUP_ORDER).toContain(group)
  })

  it('el modo de comandos > no cambia', async () => {
    const now = await setup(lang)
    const before = await setup(lang, (doc) => !isLabDoc(doc) && !isSitePageDoc(doc))
    expect(model.paletteResults('>', now.docs, now.searcher, 's')).toEqual(model.paletteResults('>', before.docs, before.searcher, 's'))
  })
})

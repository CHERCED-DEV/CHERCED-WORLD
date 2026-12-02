import { describe, expect, it, vi } from 'vitest'

vi.setConfig({ testTimeout: 60_000 })

vi.mock('@/content/posts/registry', async () => {
  const { registryFromDisk } = await import('../l5/support/mdx-registry')
  return { postRegistry: registryFromDisk() }
})

const { labCatalog } = await import('@/content/ailab/catalog')
const { miniChercedIdentity } = await import('@/content/mini-cherced/identity')
const { agentInstruction, composeInstruction, KNOWLEDGE_MAX_CHARS, LAB_GROWTH_CARDS, labIntro, labLine, siteMap } = await import('@/lib/ai/agent/knowledge')
const { createToolRunner, OPEN_TOOL, SEARCH_TOOL, SOURCE_TOOL } = await import('@/lib/ai/agent/tools')
const { VIEWER_NAME_MAX } = await import('@/lib/ai/agent/viewer')
const { buildSearchIndex } = await import('@/lib/search/build-index')

type Lang = 'es' | 'en'

const LANGS = ['es', 'en'] as const
const VIEWERS = [{ kind: 'anonymous' }, { kind: 'account', name: 'N'.repeat(VIEWER_NAME_MAX) }, { kind: 'author', name: 'Camilo' }] as const
const indexes = { es: await buildSearchIndex('es'), en: await buildSearchIndex('en') }

function fullInstruction(lang: Lang, viewer: (typeof VIEWERS)[number]): string {
  const index = indexes[lang]
  return composeInstruction(lang, index.facts.author, siteMap(lang, index.facts), Number.MAX_SAFE_INTEGER, viewer)
}

function growthMargin(lang: Lang): number {
  const longest = Math.max(...labCatalog.map((experiment) => labLine(experiment, lang).length))
  return LAB_GROWTH_CARDS * (longest + 1)
}

describe('el mapa de Mini Cherced cabe en su tope con sus 10 ejemplos (058, FR-5810, FR-5811, SC-5803, SC-5804)', () => {
  it.each(LANGS)('%s: la instrucción completa de cada visitante deja margen para 10 tarjetas más, sin subir el tope', (lang) => {
    expect(KNOWLEDGE_MAX_CHARS).toBe(36_000)
    for (const viewer of VIEWERS) {
      const length = fullInstruction(lang, viewer).length
      expect(length + growthMargin(lang), `${viewer.kind}: mide ${length}, el margen pide ${growthMargin(lang)}`).toBeLessThanOrEqual(KNOWLEDGE_MAX_CHARS)
    }
  })

  it.each(LANGS)('%s: trae los 10 ejemplos, la persona, la identidad, la historia y el mapa, para cada visitante (FR-5812)', async (lang) => {
    const identity = miniChercedIdentity[lang]
    expect(Object.keys(identity.examples)).toHaveLength(10)
    for (const viewer of VIEWERS) {
      const text = await agentInstruction(lang, viewer)
      expect(text.length).toBeLessThanOrEqual(KNOWLEDGE_MAX_CHARS)
      for (const [key, example] of Object.entries(identity.examples)) expect(text, `${viewer.kind}: ${key}`).toContain(example.answer)
      expect(text).toContain('## Respuestas de ejemplo')
      for (const heading of ['# Quién eres', '# La historia de', '# Mapa del sitio', '# Proyectos', '# Posts del blog', '# Contacto']) expect(text).toContain(heading)
      expect(text).toContain(`Antes de dar un detalle que no está en el mapa, búscalo. Si no aparece, di que no lo sabes`)
      expect(text).toContain(identity.story[0])
    }
  })
})

describe('la sección de experimentos lista id y título, y manda a buscar (FR-5808, FR-5809)', () => {
  it.each(LANGS)('%s: cada tarjeta con su id y su título, sin resumen, y la línea de búsqueda', (lang) => {
    const map = siteMap(lang, indexes[lang].facts)
    const section = map.slice(map.indexOf('# Experimentos del AI Lab'), map.indexOf('\n\n', map.indexOf('# Experimentos del AI Lab')))
    expect(section.split('\n')).toEqual(['# Experimentos del AI Lab', labIntro(lang), ...labCatalog.map((experiment) => labLine(experiment, lang))])
    expect(labIntro(lang)).toContain(SEARCH_TOOL)
    expect(labIntro(lang)).toContain(`/${lang}/ai-lab#lab-<id en minúsculas>`)
    for (const experiment of labCatalog) expect(map).not.toContain(experiment.summary[lang].slice(0, 60))
  })

  it.each(LANGS)('%s: las páginas nuevas están en la lista de páginas, con su ruta', (lang) => {
    const map = siteMap(lang, indexes[lang].facts)
    const pages = map.slice(0, map.indexOf('\n\n'))
    expect(indexes[lang].facts.sitePages).toHaveLength(6)
    for (const page of indexes[lang].facts.sitePages) expect(pages).toContain(`- ${page.title}: ${page.url}`)
  })
})

const SEARCHES: Record<Lang, Array<[string, string]>> = {
  es: [
    ['Cotejo', '/es/ai-lab#lab-a11'],
    ['pizarra', '/es/ai-lab#lab-a14'],
    ['escalera de costo', '/es/ai-lab#lab-o1'],
    ['así se construye', '/es/asi-se-construye'],
  ],
  en: [
    ['Cotejo', '/en/ai-lab#lab-a11'],
    ['whiteboard', '/en/ai-lab#lab-a14'],
    ['cost ladder', '/en/ai-lab#lab-o1'],
    ['how it is built', '/en/asi-se-construye'],
  ],
}

describe('buscar_en_el_sitio trae el detalle de cada tarjeta y las páginas nuevas (FR-5813, SC-5805)', () => {
  it.each(LANGS)('%s: el primer resultado es la tarjeta o la página esperada', async (lang) => {
    const run = createToolRunner({ lang, index: async () => indexes[lang], navigate: () => {} })
    for (const [query, ruta] of SEARCHES[lang]) {
      const { response } = await run({ id: query, name: SEARCH_TOOL, args: { consulta: query } })
      const hits = (response.response as { resultados: Array<{ ruta: string; texto: string }> }).resultados
      expect(hits[0]?.ruta, query).toBe(ruta)
    }
    const cotejo = labCatalog.find((experiment) => experiment.id === 'A11')!
    const { response } = await run({ id: 'a11', name: SEARCH_TOOL, args: { consulta: 'Cotejo' } })
    const [first] = (response.response as { resultados: Array<{ titulo: string; texto: string }> }).resultados
    expect(first?.titulo).toBe(cotejo.title[lang])
    expect(first?.texto.startsWith(cotejo.summary[lang].trim().slice(0, 80))).toBe(true)
  })

  it('abrir_pagina y mostrar_fuente aceptan el ancla de una tarjeta y las páginas nuevas', async () => {
    const navigate = vi.fn()
    const run = createToolRunner({ lang: 'es', index: async () => indexes.es, navigate })
    const card = await run({ id: '1', name: OPEN_TOOL, args: { ruta: '/es/ai-lab#lab-a14' } })
    expect(card.response.response).toEqual({ ok: true, ruta: '/es/ai-lab#lab-a14' })
    for (const page of indexes.es.facts.sitePages) {
      const opened = await run({ id: page.id, name: OPEN_TOOL, args: { ruta: page.url } })
      expect(opened.response.response, page.url).toEqual({ ok: true, ruta: page.url })
    }
    const source = await run({ id: '2', name: SOURCE_TOOL, args: { ruta: '/es/mcp' } })
    expect(source.response.response).toEqual({ ok: true, ruta: '/es/mcp', titulo: 'MCP público del portafolio' })
    expect(navigate).toHaveBeenCalledWith('/es/ai-lab#lab-a14')
  })

  it('mostrar_fuente de una tarjeta lleva el título de esa tarjeta, y el AI Lab sin ancla no toma el de ninguna', async () => {
    const run = createToolRunner({ lang: 'es', index: async () => indexes.es, navigate: () => {} })
    const card = await run({ id: '1', name: SOURCE_TOOL, args: { ruta: '/es/ai-lab#lab-a14' } })
    expect(card.effect).toEqual({ kind: 'source', path: '/es/ai-lab#lab-a14', title: labCatalog.find((experiment) => experiment.id === 'A14')!.title.es })
    const lab = await run({ id: '2', name: SOURCE_TOOL, args: { ruta: '/es/ai-lab' } })
    expect(lab.effect).toEqual({ kind: 'source', path: '/es/ai-lab', title: '/es/ai-lab' })
    const lobe = await run({ id: '3', name: SOURCE_TOOL, args: { ruta: '/es/aboutMe#lobe-architecture' } })
    expect(lobe.effect).toMatchObject({ kind: 'source', title: indexes.es.facts.pages.about.title })
  })
})

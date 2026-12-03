import { describe, expect, it, vi } from 'vitest'
import type { SearchIndex } from '@/lib/search/types'

vi.setConfig({ testTimeout: 60_000 })

vi.mock('@/content/posts/registry', async () => {
  const { registryFromDisk } = await import('../l5/support/mdx-registry')
  return { postRegistry: registryFromDisk() }
})

const { VACANCIES_029 } = await import('../mcp/support/vacancies')
const { createGlassBox } = await import('@/lib/ailab/search/glassbox')
const { searchPortfolio } = await import('@/lib/capabilities/handlers')
const { catalogText, evidenceCatalog, evidenceDocs } = await import('@/lib/ai/match/catalog')
const { simulateMatch } = await import('@/lib/ai/match/simulator')
const { buildSearchIndex } = await import('@/lib/search/build-index')
const { isLabDoc, isSitePageDoc, labDocId } = await import('@/lib/search/pages')

const LANGS = ['es', 'en'] as const
const indexes = { es: await buildSearchIndex('es'), en: await buildSearchIndex('en') }

function withoutNewDocs(index: SearchIndex): SearchIndex {
  return { ...index, docs: index.docs.filter((doc) => !isLabDoc(doc) && !isSitePageDoc(doc)) }
}

describe('«¿Encajo en tu vacante?» (A6) conserva su catálogo de evidencia (FR-5819, SC-5808)', () => {
  it.each(LANGS)('%s: mismos ids y el mismo texto del prompt que con el índice de antes', (lang) => {
    const index = indexes[lang]
    const before = evidenceCatalog(withoutNewDocs(index))
    const after = evidenceCatalog(index)
    expect(after.entries.map((entry) => entry.id)).toEqual(before.entries.map((entry) => entry.id))
    expect(catalogText(after)).toBe(catalogText(before))
    expect(evidenceDocs(index).some((doc) => isLabDoc(doc) || isSitePageDoc(doc))).toBe(false)
  })

  it('el simulador de la A6 da el mismo resultado con el índice de antes y con el de ahora', () => {
    for (const vacancy of VACANCIES_029) {
      for (const lang of LANGS) {
        expect(simulateMatch(vacancy, indexes[lang])).toEqual(simulateMatch(vacancy, withoutNewDocs(indexes[lang])))
      }
    }
  })
})

describe('los demás lectores reciben las tarjetas sin cambiar su código (FR-5820)', () => {
  it('la caja de cristal de la A5 encuentra la tarjeta de Cotejo', () => {
    for (const lang of LANGS) expect(createGlassBox(indexes[lang]).search('Cotejo').results[0]?.doc.id).toBe(labDocId('A11'))
  })

  it('search_portfolio de WebMCP encuentra la pizarra y «Así se construye»', () => {
    expect(searchPortfolio(indexes.es, { query: 'pizarra multiagente', limit: 3 }, { origin: null }).results[0]?.url).toBe('/es/ai-lab#lab-a14')
    expect(searchPortfolio(indexes.en, { query: 'how it is built', limit: 3 }, { origin: null }).results[0]?.url).toBe('/en/asi-se-construye')
  })
})

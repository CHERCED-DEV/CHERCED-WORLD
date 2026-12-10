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

describe('«¿Encajo en tu vacante?» (A6) cita las tarjetas y las páginas nuevas (FR-5819, P-5804 del 10 de diciembre)', () => {
  it.each(LANGS)('%s: el catálogo trae todo lo de antes, más las tarjetas y las páginas, y crece cerca de la mitad', (lang) => {
    const index = indexes[lang]
    const before = evidenceCatalog(withoutNewDocs(index))
    const after = evidenceCatalog(index)
    const ids = after.entries.map((entry) => entry.id)
    for (const entry of before.entries) expect(ids).toContain(entry.id)
    const added = evidenceDocs(index).filter((doc) => isLabDoc(doc) || isSitePageDoc(doc))
    expect(added.length).toBeGreaterThan(25)
    for (const doc of added) expect(ids).toContain(doc.id)
    const growth = catalogText(after).length / catalogText(before).length
    expect(growth).toBeGreaterThan(1.3)
    expect(growth).toBeLessThan(1.6)
  })

  it('con una vacante de AI Engineer, el simulador de la A6 cita tarjetas del AI Lab', () => {
    const vacancy = VACANCIES_029.find((item) => (Array.isArray(item) ? item.join('\n') : String(item)).includes('AI Engineer'))!
    for (const lang of LANGS) {
      const result = simulateMatch(vacancy, indexes[lang]) as { requirements: { evidence: { id: string }[] }[] }
      const cited = result.requirements.flatMap((requirement) => requirement.evidence.map((evidence) => evidence.id))
      expect(cited.some((id) => isLabDoc({ id })), lang).toBe(true)
    }
  })

  it('todas las vacantes de la 029 conservan sus requisitos y solo citan ids del catálogo', () => {
    type Simulated = { requirements: { text: string; kind: string; evidence: { id: string }[] }[] }
    for (const vacancy of VACANCIES_029) {
      for (const lang of LANGS) {
        const now = simulateMatch(vacancy, indexes[lang]) as Simulated
        const before = simulateMatch(vacancy, withoutNewDocs(indexes[lang])) as Simulated
        expect(now.requirements.map(({ text, kind }) => ({ text, kind }))).toEqual(before.requirements.map(({ text, kind }) => ({ text, kind })))
        const catalog = evidenceCatalog(indexes[lang])
        for (const requirement of now.requirements) for (const evidence of requirement.evidence) expect(catalog.byId.has(evidence.id), evidence.id).toBe(true)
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

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/content/posts/registry', async () => {
  const { registryFromDisk } = await import('../../l5/support/mdx-registry')
  return { postRegistry: registryFromDisk() }
})
import { callTool, ORIGIN, textOf } from '../support/rpc'
import { portfolioSetup } from '../support/setup'

vi.setConfig({ testTimeout: 60_000 })

const { labCatalog } = await import('@/content/ailab/catalog')
const { labCardId } = await import('@/components/ailab/shell/LabCard')
const { portfolioMcp, portfolioServer } = await import('@/lib/mcp/servers/portafolio')
const { isSiteUrl } = await import('@/lib/mcp/servers/portafolio/sources')

beforeEach(portfolioSetup)

afterEach(() => {
  vi.unstubAllEnvs()
})

type Hit = { id: string; kind: string; title: string; url: string }
type Output = { lang: string; results: Hit[]; sources: Array<{ title: string; url: string }> }

const card = (id: string) => labCatalog.find((experiment) => experiment.id === id)!

function exists(url: string): boolean {
  if (!isSiteUrl(ORIGIN, url)) return false
  const { pathname, hash } = new URL(url)
  const [, lang, ...rest] = pathname.split('/')
  if (lang !== 'es' && lang !== 'en') return false
  if (!existsSync(join(process.cwd(), 'app', '[lang]', ...rest, 'page.tsx'))) return false
  return hash === '' || labCatalog.some((experiment) => `#${labCardId(experiment.id)}` === hash)
}

describe('el MCP público encuentra las tarjetas del AI Lab y las páginas nuevas (058, FR-5817, SC-5807)', () => {
  it('search_portfolio con «Cotejo» trae la tarjeta A11 primero, con enlace absoluto que existe y entre sus fuentes', async () => {
    const result = await callTool(portfolioMcp, 'search_portfolio', { query: 'Cotejo', lang: 'es' })
    expect(result.isError).toBe(false)
    const output = result.structuredContent as Output
    expect(output.results[0]).toMatchObject({ id: 'lab:A11', kind: 'section', title: card('A11').title.es, url: `${ORIGIN}/es/ai-lab#lab-a11` })
    expect(output.sources.map((item) => item.url)).toContain(`${ORIGIN}/es/ai-lab#lab-a11`)
    for (const item of [...output.results, ...output.sources]) expect(exists(item.url), item.url).toBe(true)
    expect(textOf(result)).toContain(`](${ORIGIN}/es/ai-lab#lab-a11)`)
  })

  it('search_portfolio filtra las páginas nuevas por tipo, en los dos idiomas', async () => {
    for (const [lang, query, title] of [
      ['es', 'Así se construye', 'Así se construye'],
      ['en', 'engineering dashboard', 'Engineering dashboard'],
    ] as const) {
      const result = await callTool(portfolioMcp, 'search_portfolio', { query, lang, kinds: ['page'] })
      const output = result.structuredContent as Output
      expect(output.results[0]?.title, query).toBe(title)
      for (const item of output.results) {
        expect(item.kind).toBe('page')
        expect(exists(item.url), item.url).toBe(true)
      }
    }
  })

  it('search y fetch, para ChatGPT, devuelven la pizarra con su texto completo', async () => {
    const found = await callTool(portfolioMcp, 'search', { query: '¿qué es la pizarra multiagente?' })
    const ids = (found.structuredContent as { results: Array<{ id: string; url: string }> }).results
    expect(ids[0]).toEqual({ id: 'es:lab:A14', title: card('A14').title.es, url: `${ORIGIN}/es/ai-lab#lab-a14` })
    const fetched = await callTool(portfolioMcp, 'fetch', { id: 'es:lab:A14' })
    expect(fetched.isError).toBe(false)
    const doc = fetched.structuredContent as { title: string; text: string; url: string; metadata: { kind: string; lang: string } }
    expect(doc).toMatchObject({ title: card('A14').title.es, url: `${ORIGIN}/es/ai-lab#lab-a14`, metadata: { kind: 'section', lang: 'es' } })
    expect(doc.text.startsWith(card('A14').summary.es.trim())).toBe(true)
    for (const step of card('A14').flow) expect(doc.text).toContain(step.es.trim())
    const page = await callTool(portfolioMcp, 'fetch', { id: 'en:page:mcp' })
    expect(page.structuredContent).toMatchObject({ title: "The portfolio's public MCP", url: `${ORIGIN}/en/mcp`, metadata: { kind: 'page', lang: 'en' } })
  })

  it('la descripción de search_portfolio nombra los experimentos del AI Lab', () => {
    const tool = portfolioServer.tools.find((item) => item.name === 'search_portfolio')!
    expect(tool.description).toContain('AI Lab experiments')
  })
})

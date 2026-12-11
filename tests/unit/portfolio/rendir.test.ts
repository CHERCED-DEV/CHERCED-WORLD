import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.setConfig({ testTimeout: 60_000 })

vi.mock('@/content/posts/registry', async () => {
  const { registryFromDisk } = await import('../l5/support/mdx-registry')
  return { postRegistry: registryFromDisk() }
})

const { projects } = await import('@/content/projects')
const { projectTitle } = await import('@/lib/content/project-title')
const { PROJECT_STACK_IN_MAP, siteMap } = await import('@/lib/ai/agent/knowledge')
const { buildSearchIndex } = await import('@/lib/search/build-index')

const rendir = projects.find((project) => project.id === '16')!

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings)
  return []
}

describe('061: Rendir en el portafolio', () => {
  it('el caso 16 sigue el molde de los casos de 2026, en español y en inglés (FR-6101, FR-6106)', () => {
    expect(rendir).toBeDefined()
    expect(rendir.era).toBe('2026')
    expect(rendir.order).toBe(6)
    expect(projectTitle(rendir, 'es')).toMatch(/^Rendir/)
    expect(projectTitle(rendir, 'en')).toMatch(/^Rendir/)
    for (const field of [rendir.role, rendir.decisions, rendir.result]) expect(field).not.toBeNull()
    expect(rendir.highlights).toHaveLength(3)
    expect(rendir.adrCards).toHaveLength(4)
    for (const field of [rendir.summary, rendir.context, rendir.role!, rendir.decisions!, rendir.result!, rendir.image.alt]) {
      expect(field.es.trim()).not.toBe('')
      expect(field.en.trim()).not.toBe('')
      expect(field.es).not.toBe(field.en)
    }
  })

  it('va sin enlaces mientras el repo sea privado (FR-6102)', () => {
    expect(rendir.links).toEqual({ live: null, github: null })
    for (const text of strings(rendir)) expect(text).not.toMatch(/github\.com|hybrid-athlete-assistant/i)
  })

  it('no trae personas del piloto, correos ni capturas de la app (FR-6104)', () => {
    for (const text of strings(rendir)) {
      expect(text).not.toMatch(/@/)
      expect(text).not.toMatch(/famil|amistad|friend/i)
    }
    expect(rendir.image.src).toBe('/assets/imgs/projects/rendir.svg')
  })

  it('el diagrama es un SVG de 960×640 con título y descripción (FR-6103)', () => {
    const svg = readFileSync(join(process.cwd(), 'public', rendir.image.src), 'utf8')
    expect(rendir.image).toMatchObject({ width: 960, height: 640 })
    expect(svg).toContain('viewBox="0 0 960 640"')
    expect(svg).toMatch(/<title id="rendir-title">Rendir/)
    expect(svg).toContain('<desc id="rendir-desc">')
    for (const piece of ['WEB', 'API', 'MOTOR', 'MONGODB', 'AGENTE IA', 'JSON SCHEMA']) expect(svg).toContain(piece)
  })

  it.each(['es', 'en'] as const)('%s: Mini Cherced conoce el caso y cada proyecto lleva hasta 5 tecnologías en su mapa (FR-6105)', async (lang) => {
    const index = await buildSearchIndex(lang)
    const map = siteMap(lang, index.facts)
    const projectLines = map.split('\n').filter((line) => / Stack: /.test(line))
    expect(projectLines).toHaveLength(projects.length)
    expect(map).toContain(projectTitle(rendir, lang))
    for (const line of projectLines) {
      const stack = line.slice(line.lastIndexOf(' Stack: ') + ' Stack: '.length).replace(/\.$/, '')
      expect(stack.split(', ').length, line.slice(0, 60)).toBeLessThanOrEqual(PROJECT_STACK_IN_MAP)
    }
    expect(PROJECT_STACK_IN_MAP).toBe(5)
  })
})

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { publishedEvals } from '@/content/engineering/evals'
import { BUDGET_CAP_USD, BUDGET_TARGET_USD } from '@/lib/ai/budget/config'
import { KB_SYSTEM } from '@/lib/ai/kb/prompt'
import { KB_MAX_TOOL_STEPS } from '@/lib/ai/kb/types'
import { TYPICAL_USE, typicalCostUsd } from '@/lib/ai/models'
import { MODEL_PRICES, PRICE_SOURCES, type PriceProvider } from '@/lib/ai/pricing'
import { spendToday } from '@/lib/ai/spend'
import type { RateLimitRepo } from '@/lib/data/types'
import { RATE_LIMITS, type RateLimitAction } from '@/lib/security/rate-limit'

const ROOT = process.cwd()

const TEXT = readFileSync(join(ROOT, '.costo-llm.yml'), 'utf8').replace(/\r\n?/g, '\n')

type Flow = string | number | { [key: string]: Flow } | Flow[]

function parseFlow(text: string): Flow {
  let i = 0
  const space = () => {
    while (text[i] === ' ') i += 1
  }
  const scalar = (stops: string): Flow => {
    const start = i
    while (i < text.length && !stops.includes(text[i] ?? '')) i += 1
    const raw = text.slice(start, i).trim()
    return /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw
  }
  const value = (stops: string): Flow => {
    space()
    if (text[i] === '{') {
      i += 1
      const out: Record<string, Flow> = {}
      for (;;) {
        space()
        if (text[i] === '}') {
          i += 1
          return out
        }
        const key = String(scalar(':'))
        i += 1
        out[key] = value(',}')
        space()
        if (text[i] === ',') i += 1
      }
    }
    if (text[i] === '[') {
      i += 1
      const out: Flow[] = []
      for (;;) {
        space()
        if (text[i] === ']') {
          i += 1
          return out
        }
        out.push(value(',]'))
        space()
        if (text[i] === ',') i += 1
      }
    }
    return scalar(stops)
  }
  return value('')
}

type Section = { entries: Map<string, { value: Record<string, Flow>; comment: string | null }>; items: Array<Record<string, Flow>> }

function sections(): Map<string, Section> {
  const out = new Map<string, Section>()
  let path: string[] = []
  let item: Record<string, Flow> | null = null
  for (const line of TEXT.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const indent = line.length - line.trimStart().length
    const body = line.trim()
    const keyOnly = /^([\w.-]+):$/.exec(body)
    const flow = /^([\w.-]+): (\{.*\})(?:\s+#\s*(\S+))?$/.exec(body)
    const listStart = /^- ([\w.-]+): (.+)$/.exec(body)
    const pair = /^([\w.-]+): (.+)$/.exec(body)
    const level = indent / 2
    if (keyOnly) {
      path = [...path.slice(0, level), keyOnly[1] ?? '']
      item = null
      continue
    }
    path = path.slice(0, level)
    const name = path.join('.')
    const section: Section = out.get(name) ?? { entries: new Map(), items: [] }
    out.set(name, section)
    if (flow) section.entries.set(flow[1] ?? '', { value: parseFlow(flow[2] ?? '{}') as Record<string, Flow>, comment: flow[3] ?? null })
    else if (listStart) {
      item = { [listStart[1] ?? '']: parseFlow(listStart[2] ?? '') }
      section.items.push(item)
    } else if (pair && item && indent === (path.length + 1) * 2) item[pair[1] ?? ''] = parseFlow(pair[2] ?? '')
    else if (pair) section.entries.set(pair[1] ?? '', { value: { value: parseFlow(pair[2] ?? '') }, comment: null })
  }
  return out
}

const PARSED = sections()

function section(name: string): Section {
  const found = PARSED.get(name)
  if (!found) throw new Error(`falta la sección ${name}`)
  return found
}

function providerOf(model: string): PriceProvider {
  if (model.startsWith('gemini')) return 'gemini'
  if (model.startsWith('claude')) return 'claude'
  return 'openai'
}

describe('presupuesto de costo de LLM del sitio (FR-5650 a FR-5653)', () => {
  it('trae los mismos precios por millón de tokens que lib/ai/pricing.ts, modelo por modelo', () => {
    const models = section('prices.models').entries
    expect([...models.keys()].sort()).toEqual(Object.keys(MODEL_PRICES).sort())
    for (const [id, price] of Object.entries(MODEL_PRICES)) {
      const entry = models.get(id)?.value
      const input: Partial<Record<string, number>> = price.input
      const output: Partial<Record<string, number>> = price.output
      const modalities: Record<string, Record<string, number>> = {}
      for (const [modality, value] of Object.entries(input)) if (modality !== 'text' && value !== undefined) modalities[modality] = { ...modalities[modality], input: value }
      for (const [modality, value] of Object.entries(output)) if (modality !== 'text' && value !== undefined) modalities[modality] = { ...modalities[modality], output: value }
      const long = 'longContext' in price ? price.longContext : undefined
      expect(entry, id).toEqual({
        provider: providerOf(id),
        input: price.input.text,
        output: price.output.text,
        ...(Object.keys(modalities).length > 0 ? { modalities } : {}),
        ...(long ? { longContext: { above: long.aboveInputTokens, input: long.input, output: long.output } } : {}),
        ...(price.validUntil ? { validUntil: price.validUntil } : {}),
      })
    }
  })

  it('cada proveedor trae la fuente y la fecha de revisión de PRICE_SOURCES', () => {
    const providers = section('prices.providers').entries
    for (const [id, source] of Object.entries(PRICE_SOURCES)) expect(providers.get(id)?.value, id).toEqual({ source: source.url, checkedAt: source.checkedAt })
  })

  it('el techo y la meta del mes son los del libro de la 043, y el techo diario es el techo del mes', () => {
    const limits = section('limits').items.map((item) => ({ id: item.id, period: item.period, usd: item.usd, kind: item.kind ?? 'ceiling' }))
    expect(limits).toEqual([
      { id: 'techo-mensual', period: 'month', usd: BUDGET_CAP_USD, kind: 'ceiling' },
      { id: 'meta-mensual', period: 'month', usd: BUDGET_TARGET_USD, kind: 'goal' },
      { id: 'techo-diario', period: 'day', usd: BUDGET_CAP_USD, kind: 'ceiling' },
    ])
  })

  it('cada línea de gasto del tablero es una funcionalidad con su consumo y el tope diario global como volumen', async () => {
    const repo = { peek: async () => null } as unknown as RateLimitRepo
    const lines = await spendToday(repo)
    const features = section('features').entries
    for (const line of lines) {
      const feature = features.get(line.id)
      expect(feature, line.id).toBeDefined()
      const use = String(feature?.value.use ?? line.id)
      expect(Object.hasOwn(TYPICAL_USE, use), use).toBe(true)
      expect(typicalCostUsd(use), line.id).toBe(line.unitUsd)
      const action = feature?.comment as RateLimitAction
      expect(action, line.id).toMatch(/Daily$/)
      expect(feature?.value.perDay, line.id).toBe(RATE_LIMITS[action].limit)
    }
    const usage = [...features.entries()].filter(([id]) => !id.startsWith('evals-'))
    expect(usage.map(([id]) => id).sort()).toEqual(lines.map((line) => line.id).sort())
  })

  it('los resultados de evals son los de las seis baterías publicadas en la 045, sin volumen', () => {
    const evals = section('evals').items
    expect(evals.map((item) => item.path).sort()).toEqual(publishedEvals.map((item) => item.resultsFile).sort())
    for (const item of evals) {
      expect(existsSync(join(ROOT, String(item.path)))).toBe(true)
      const feature = section('features').entries.get(String(item.feature))?.value
      expect(feature, String(item.feature)).toEqual({ line: 'evals' })
    }
  })

  it('el prompt de la base de conocimiento existe y viaja en cada paso y en la respuesta', () => {
    const [prompt] = section('prompts').items
    expect(prompt).toEqual({ path: 'lib/ai/kb/prompt.ts', export: 'KB_SYSTEM', features: ['K1'], callsPerRun: KB_MAX_TOOL_STEPS + 1 })
    expect(typeof KB_SYSTEM).toBe('string')
    expect(readFileSync(join(ROOT, 'lib/ai/kb/prompt.ts'), 'utf8')).toContain('export const KB_SYSTEM = [')
  })

  it('el consumo se lee de la declaración de consumos típicos', () => {
    expect(section('usage').items).toEqual([{ path: 'lib/ai/models.ts', export: 'TYPICAL_USE' }])
  })
})

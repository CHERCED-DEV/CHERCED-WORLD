import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import type { JsonRequest } from '@/lib/ai/providers/adapter'
import type { PaidProviderId } from '@/lib/ai/providers/types'

const state = vi.hoisted(() => ({
  account: null as null | { account: { id: string } },
  reply: (() => '{}') as (request: { system: string; prompt: string }) => string,
  requests: [] as Array<{ system: string; prompt: string }>,
}))

vi.mock('@/lib/auth/accounts', () => ({ getAccountState: async () => state.account }))

vi.mock('@/lib/ai/providers/adapters', async () => {
  const { costUsd } = await import('@/lib/ai/providers/cost')
  return {
    PORT_TIMEOUT_MS: 1000,
    loadAdapter: async (provider: PaidProviderId) => ({
      id: provider,
      async json(request: JsonRequest) {
        state.requests.push(request)
        const usage = { inputTokens: 3500, outputTokens: 500 }
        return { text: state.reply(request), model: request.model, usage, costUsd: costUsd(request.model, usage) ?? 0, truncated: false }
      },
      async tools() {
        throw new Error('sin herramientas en esta prueba')
      },
    }),
  }
})

const despacho = await import('@/app/api/ailab/professions/despacho/route')
const obra = await import('@/app/api/ailab/professions/obra/route')
const { obraProposalSchema } = await import('@/lib/ai/professions/obra/schema')
const { registerRepoFactory, getRepos } = await import('@/lib/data')
const { createMemoryRepos } = await import('@/lib/data/memory')
const { BUDGET_CAP_MICRO } = await import('@/lib/ai/budget/config')
const { FAKE_KEYS } = await import('../providers/support')
const { despachoAnswerSchema } = await import('@/lib/ai/professions/despacho/schema')
const { RATE_LIMITS } = await import('@/lib/security/rate-limit')

const ORIGIN = 'http://localhost'

type Handler = { POST: (request: NextRequest) => Promise<Response> }

function post(route: Handler, path: string, body: unknown, origin: string | null = ORIGIN) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (origin) headers.origin = origin
  return route.POST(new NextRequest(`${ORIGIN}${path}`, { method: 'POST', headers, body: JSON.stringify(body) }))
}

const DESPACHO = '/api/ailab/professions/despacho'

const ASK = { lang: 'es', text: '¿Qué prueba tengo de que la máquina llegó golpeada?', consent: true }

const MODEL_REPLY = JSON.stringify({
  text: 'H3 está apoyado por P5 y P6.',
  citations: [
    { piece: 'P5', relation: 'supports', quote: 'Cuatro fotos de la carcasa abollada', note: 'Fotos del día siguiente.' },
    { piece: 'P12', relation: 'supports', quote: 'Un video de la entrega', note: 'No existe.' },
  ],
  facts: [{ id: 'H3', status: 'supported', pieces: ['P5', 'P6'] }],
  dates: [],
  missing: [],
})

function keys(providers: readonly PaidProviderId[]) {
  vi.stubEnv('GEMINI_API_KEY', providers.includes('gemini') ? FAKE_KEYS.gemini : '')
  vi.stubEnv('ANTHROPIC_API_KEY', providers.includes('claude') ? FAKE_KEYS.claude : '')
  vi.stubEnv('OPENAI_API_KEY', providers.includes('openai') ? FAKE_KEYS.openai : '')
}

function calls(): number {
  return state.requests.length
}

function classifier(request: { system: string }): boolean {
  return request.system.startsWith('Clasificas')
}

beforeEach(() => {
  registerRepoFactory(() => createMemoryRepos())
  state.account = { account: { id: 'cuenta-1' } }
  state.requests = []
  state.reply = (request) => (classifier(request) ? JSON.stringify({ kind: 'material', materialPart: null, lawPart: null }) : MODEL_REPLY)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('red real no permitida en pruebas')
  })
  vi.stubEnv('VERCEL', '')
  vi.stubEnv('VERCEL_ENV', '')
  vi.stubEnv('MONGODB_INTEGRAL_DB', '')
  vi.stubEnv('NODE_ENV', 'test')
  keys(['gemini'])
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/ailab/professions/despacho (FR-4912)', () => {
  it('revisa el origen antes de todo', async () => {
    expect((await post(despacho, DESPACHO, ASK, 'https://otro.example')).status).toBe(403)
    expect((await post(despacho, DESPACHO, ASK, null)).status).toBe(403)
    expect(calls()).toBe(0)
  })

  it('valida el largo de 3 a 800 caracteres', async () => {
    const short = await post(despacho, DESPACHO, { ...ASK, text: 'ab' })
    expect(short.status).toBe(400)
    expect(await short.json()).toEqual({ error: 'too_short' })
    const long = await post(despacho, DESPACHO, { ...ASK, text: 'x'.repeat(801) })
    expect(long.status).toBe(413)
    expect(await long.json()).toEqual({ error: 'too_long' })
    expect((await post(despacho, DESPACHO, { ...ASK, text: 'x'.repeat(6000) })).status).toBe(400)
    expect(calls()).toBe(0)
    expect((await post(despacho, DESPACHO, { ...ASK, text: 'x'.repeat(800) })).status).toBe(200)
  })

  it('pide el consentimiento de proveedores y una cuenta', async () => {
    const noConsent = await post(despacho, DESPACHO, { ...ASK, consent: false })
    expect(noConsent.status).toBe(400)
    expect(await noConsent.json()).toEqual({ error: 'consent' })
    state.account = null
    const noAccount = await post(despacho, DESPACHO, ASK)
    expect(noAccount.status).toBe(401)
    expect(await noAccount.json()).toEqual({ error: 'account' })
    expect(calls()).toBe(0)
  })

  it('en vivo responde por el puerto, descarta la pieza inventada y es privada', async () => {
    const response = await post(despacho, DESPACHO, ASK)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const { answer } = (await response.json()) as { answer: unknown }
    const parsed = despachoAnswerSchema.parse(answer)
    expect(parsed.citations.map((item) => item.piece)).toEqual(['P5'])
    expect(parsed.dropped.map((item) => item.value)).toContain('P12')
    expect(parsed.simulated).toBe(false)
    expect(parsed.provider).toBe('gemini')
  })

  it('en vivo, una pregunta que resuelve la búsqueda en el caso no llama a ningún proveedor y cuesta 0 (057)', async () => {
    const response = await post(despacho, DESPACHO, { ...ASK, text: '¿Qué dice la remisión de entrega firmada?' })
    expect(response.status).toBe(200)
    const { answer } = (await response.json()) as { answer: unknown }
    const parsed = despachoAnswerSchema.parse(answer)
    expect(parsed.ladder.resolvedAt).toBe('search')
    expect(parsed.citations.map((item) => [item.piece, item.quote])).toEqual([['P4', 'recibido, sin revisar']])
    expect(parsed.costUsd).toBe(0)
    expect(calls()).toBe(0)
    expect((await getRepos().rateLimits.peek('professions:cuenta-1'))?.count).toBe(1)
  })

  it('en vivo, el tope del mes se pide otra vez antes del modelo fuerte y, si no alcanza, falla cerrada (057)', async () => {
    const month = new Date().toISOString().slice(0, 7)
    await getRepos().budget.reserve(month, BUDGET_CAP_MICRO - 20_000, BUDGET_CAP_MICRO)
    const response = await post(despacho, DESPACHO, { ...ASK, text: '¿Qué piezas hablan del plazo de entrega prometido?' })
    expect(response.status).toBe(200)
    const parsed = despachoAnswerSchema.parse(((await response.json()) as { answer: unknown }).answer)
    expect(parsed.ladder.resolvedAt).toBe('closed')
    expect(parsed.ladder.negative?.why).toBe('budget')
    expect(parsed.ladder.steps.find((step) => step.rung === 'strong')).toMatchObject({ state: 'passed', reason: 'budget', calls: 0 })
    expect(parsed.citations).toEqual([])
    expect(state.requests.map((request) => classifier(request))).toEqual([true])
  })

  it('cobra el cupo por cuenta y el diario solo en vivo, y corta al pasarlo', async () => {
    const repo = getRepos().rateLimits
    for (let use = 0; use < RATE_LIMITS.professions.limit; use += 1) expect((await post(despacho, DESPACHO, ASK)).status).toBe(200)
    const limited = await post(despacho, DESPACHO, ASK)
    expect(limited.status).toBe(429)
    expect(await limited.json()).toEqual({ error: 'rate_limited' })
    expect((await repo.peek('professionsDaily:global'))?.count).toBe(RATE_LIMITS.professions.limit)
    state.account = { account: { id: 'cuenta-2' } }
    for (let use = 0; use < RATE_LIMITS.professionsDaily.limit - RATE_LIMITS.professions.limit; use += 1) expect((await post(despacho, DESPACHO, ASK)).status).toBe(200)
    state.account = { account: { id: 'cuenta-3' } }
    const capped = await post(despacho, DESPACHO, ASK)
    expect(capped.status).toBe(429)
    expect(await capped.json()).toEqual({ error: 'daily_cap' })
  })

  it('con el techo del mes agotado no llama a nadie (assertMonthlyBudget antes del modelo)', async () => {
    await getRepos().budget.reserve(new Date().toISOString().slice(0, 7), BUDGET_CAP_MICRO, BUDGET_CAP_MICRO)
    const response = await post(despacho, DESPACHO, ASK)
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'budget' })
    expect(calls()).toBe(0)
  })

  it('sin llaves y con la base en memoria responde el simulador, sin cobrar cupo', async () => {
    keys([])
    const response = await post(despacho, DESPACHO, ASK)
    expect(response.status).toBe(200)
    const { answer } = (await response.json()) as { answer: unknown }
    expect(despachoAnswerSchema.parse(answer)).toMatchObject({ simulated: true, provider: 'simulator', costUsd: 0 })
    expect(await getRepos().rateLimits.peek('professions:cuenta-1')).toBeNull()
    expect(calls()).toBe(0)
  })

  it('GET dice el modo, si hay cuenta y la URL del MCP del oficio', async () => {
    const status = (await (await despacho.GET(new NextRequest(`${ORIGIN}${DESPACHO}`))).json()) as Record<string, unknown>
    expect(status).toEqual({ mode: 'live', signedIn: true, mcpUrl: `${ORIGIN}/api/mcp/despacho` })
    vi.stubEnv('VERCEL_ENV', 'production')
    const production = (await (await despacho.GET(new NextRequest(`${ORIGIN}${DESPACHO}`))).json()) as Record<string, unknown>
    expect(production.mcpUrl).toBe('https://cherced-world.vercel.app/api/mcp/despacho')
  })
})

const OBRA = '/api/ailab/professions/obra'

const ENTRY = { lang: 'es', text: 'Hoy fundimos 8 columnas de 30 por 30 y 2,70 de alto', consent: true }

const RAW = JSON.stringify({
  entries: [
    {
      kind: 'column',
      count: 8,
      dimensions: [
        { field: 'a', value: 30, unit: null, pair: true, said: '30 por 30' },
        { field: 'b', value: 30, unit: null, pair: true, said: '30 por 30' },
        { field: 'c', value: 2.7, unit: null, pair: false, said: '2,70 de alto' },
      ],
      said: '8 columnas',
    },
  ],
  priceQuestion: null,
})

describe('POST /api/ailab/professions/obra (FR-4912)', () => {
  it('pide el mismo origen, el largo, el consentimiento y la cuenta', async () => {
    expect((await post(obra, OBRA, ENTRY, 'https://otro.example')).status).toBe(403)
    expect((await post(obra, OBRA, { ...ENTRY, text: 'x'.repeat(801) })).status).toBe(413)
    expect((await post(obra, OBRA, { ...ENTRY, consent: false })).status).toBe(400)
    state.account = null
    expect((await post(obra, OBRA, ENTRY)).status).toBe(401)
    expect(calls()).toBe(0)
  })

  it('en vivo extrae por el puerto y el servidor normaliza y valida; el modelo no calcula', async () => {
    state.reply = () => RAW
    const response = await post(obra, OBRA, ENTRY)
    expect(response.status).toBe(200)
    const { proposal } = (await response.json()) as { proposal: unknown }
    const parsed = obraProposalSchema.parse(proposal)
    expect(parsed.entries[0]!.values).toEqual({ count: 8, a: 0.3, b: 0.3, c: 2.7 })
    expect(parsed.simulated).toBe(false)
    expect(state.requests[0]!.system).toMatch(/No conviertes unidades ni calculas nada/)
  })

  it('el cupo por cuenta se comparte entre los dos oficios', async () => {
    state.reply = (request) => (classifier(request) ? JSON.stringify({ kind: 'material', materialPart: null, lawPart: null }) : request.prompt.includes('<bitacora>') ? RAW : MODEL_REPLY)
    for (let use = 0; use < RATE_LIMITS.professions.limit - 1; use += 1) expect((await post(despacho, DESPACHO, ASK)).status).toBe(200)
    expect((await post(obra, OBRA, ENTRY)).status).toBe(200)
    expect((await post(obra, OBRA, ENTRY)).status).toBe(429)
  })

  it('sin llaves responde el analizador de reglas', async () => {
    keys([])
    const response = await post(obra, OBRA, { ...ENTRY, text: 'Fundimos una placa de 6 por 8 m y 80 m de espesor' })
    const { proposal } = (await response.json()) as { proposal: unknown }
    expect(obraProposalSchema.parse(proposal)).toMatchObject({ simulated: true, status: 'rejected' })
  })

  it('GET dice la URL del MCP de Obra', async () => {
    const status = (await (await obra.GET(new NextRequest(`${ORIGIN}${OBRA}`))).json()) as Record<string, unknown>
    expect(String(status.mcpUrl)).toMatch(/\/api\/mcp\/obra$/)
  })
})

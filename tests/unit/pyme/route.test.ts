import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import type { ToolsReply } from '@/lib/ai/providers/adapter'

const state = vi.hoisted(() => ({ account: null as null | { account: { id: string } }, replies: [] as unknown[] }))

vi.mock('@/lib/auth/accounts', () => ({ getAccountState: async () => state.account }))

vi.mock('@/lib/ai/providers/adapters', async () => {
  const { scriptedAdapter } = await import('./fake-tools')
  return {
    PORT_TIMEOUT_MS: 1000,
    loadAdapter: async () => scriptedAdapter('gemini', () => (state.replies as ToolsReply[]).shift() ?? null),
  }
})

const { GET, POST } = await import('@/app/api/ailab/pyme/turn/route')
const { registerRepoFactory, getRepos } = await import('@/lib/data')
const { createMemoryRepos } = await import('@/lib/data/memory')
const { BUDGET_CAP_MICRO } = await import('@/lib/ai/budget/config')
const FAKE_GEMINI = 'AIzaSyFAKE-not-a-real-key-000000000000'
const { RATE_LIMITS } = await import('@/lib/security/rate-limit')
const { toolsReply } = await import('./fake-tools')

const ORIGIN = 'http://localhost'

const ASK = 'Quiero un ramo de girasoles para el sábado en el barrio La Castellana, ¿cuánto vale con domicilio?'

const EMPTY = { quotes: [], pending: [], confirmed: [], rejected: [] }

function body(extra: Record<string, unknown> = {}) {
  return { lang: 'es', afterHours: false, consent: true, messages: [{ role: 'cliente', text: ASK }], session: EMPTY, ...extra }
}

function post(payload: unknown, origin: string | null = ORIGIN) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (origin) headers.origin = origin
  return POST(new NextRequest(`${ORIGIN}/api/ailab/pyme/turn`, { method: 'POST', headers, body: JSON.stringify(payload) }))
}

function live() {
  vi.stubEnv('GEMINI_API_KEY', FAKE_GEMINI)
}

beforeEach(() => {
  registerRepoFactory(() => createMemoryRepos())
  state.account = { account: { id: 'cuenta-1' } }
  state.replies = []
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('red real no permitida en pruebas')
  })
  vi.stubEnv('VERCEL', '')
  vi.stubEnv('MONGODB_INTEGRAL_DB', '')
  vi.stubEnv('GEMINI_API_KEY', '')
  vi.stubEnv('ANTHROPIC_API_KEY', '')
  vi.stubEnv('OPENAI_API_KEY', '')
  vi.stubEnv('NODE_ENV', 'test')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/ailab/pyme/turn (FR-5010)', () => {
  it('revisa el origen', async () => {
    expect((await post(body(), 'https://otro.example')).status).toBe(403)
    expect((await post(body(), null)).status).toBe(403)
  })

  it('sin llaves ni base local queda apagado', async () => {
    vi.stubEnv('VERCEL', '1')
    const response = await post(body())
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'off' })
  })

  it('valida la forma, el largo de 1 a 500 caracteres y el máximo de 10 mensajes del cliente', async () => {
    expect((await post({ lang: 'es' })).status).toBe(400)
    expect(await (await post(body({ messages: [{ role: 'cliente', text: '   ' }] }))).json()).toEqual({ error: 'too_short' })
    const long = await post(body({ messages: [{ role: 'cliente', text: 'a'.repeat(501) }] }))
    expect(long.status).toBe(413)
    const eleven = Array.from({ length: 11 }, (_, index) => [{ role: 'cliente', text: `mensaje ${index}` }, { role: 'agente', text: 'respuesta' }]).flat().slice(0, -1)
    expect(await (await post(body({ messages: eleven }))).json()).toEqual({ error: 'too_many' })
    expect(await (await post(body({ messages: [{ role: 'cliente', text: 'hola' }, { role: 'agente', text: 'hola' }] }))).json()).toEqual({ error: 'invalid' })
  })

  it('en local responde el simulador sin cuenta ni consentimiento, y no gasta', async () => {
    state.account = null
    const response = await post(body({ consent: false }))
    expect(response.status).toBe(200)
    const reply = await response.json()
    expect(reply).toMatchObject({ simulated: true, provider: 'simulator', costUsd: 0, quote: { totalCop: 74_000 } })
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('GET dice el modo y si hay cuenta', async () => {
    expect(await (await GET()).json()).toEqual({ mode: 'local', signedIn: false })
    live()
    expect(await (await GET()).json()).toEqual({ mode: 'live', signedIn: true })
  })

  describe('en vivo', () => {
    beforeEach(live)

    it('pide consentimiento y cuenta antes de llamar a nadie', async () => {
      expect(await (await post(body({ consent: false }))).json()).toEqual({ error: 'consent' })
      state.account = null
      const response = await post(body())
      expect(response.status).toBe(401)
      expect(await response.json()).toEqual({ error: 'account' })
    })

    it('con el tope mensual agotado no llama al modelo', async () => {
      const month = new Date().toISOString().slice(0, 7)
      await getRepos().budget.reserve(month, BUDGET_CAP_MICRO, BUDGET_CAP_MICRO)
      const response = await post(body())
      expect(response.status).toBe(503)
      expect(await response.json()).toEqual({ error: 'budget' })
    })

    it('atiende por el puerto y cobra el cupo por cuenta y el diario', async () => {
      state.replies = [toolsReply({ reply: 'Hola, ¿qué te cotizo?' })]
      const response = await post(body())
      expect(response.status).toBe(200)
      expect(await response.json()).toMatchObject({ simulated: false, provider: 'gemini', reply: 'Hola, ¿qué te cotizo?' })
      const repo = getRepos().rateLimits
      expect((await repo.peek('pymeTurn:cuenta-1'))?.count).toBe(1)
      expect((await repo.peek('pymeTurnDaily:global'))?.count).toBe(1)
    })

    it('respeta los 24 turnos por cuenta al día', async () => {
      const repo = getRepos().rateLimits
      for (let index = 0; index < RATE_LIMITS.pymeTurn.limit; index += 1) await repo.hit('pymeTurn:cuenta-1', RATE_LIMITS.pymeTurn, new Date())
      const response = await post(body())
      expect(response.status).toBe(429)
      expect(await response.json()).toEqual({ error: 'rate_limited' })
    })

    it('si ningún proveedor responde, lo dice para ofrecer el guion grabado', async () => {
      state.replies = []
      const response = await post(body())
      expect(response.status).toBe(503)
      expect(await response.json()).toEqual({ error: 'unavailable' })
    })
  })
})

import type { ToolsReply } from '@/lib/ai/providers/adapter'
import type { PaidProviderId } from '@/lib/ai/providers/types'
import { reviewAction } from '@/lib/ai/pyme/actions'
import { EMPTY_SESSION, type AccionPyme, type ChatMessage, type PymeSession, type PymeTurnReply, type PymeTurnRequest } from '@/lib/ai/pyme/schema'
import { runTurn, type TurnDeps } from '@/lib/ai/pyme/turn'
import { fakeAdapter, testPort } from '../providers/support'

export const NOW = new Date('2026-11-28T15:00:00.000Z')

export const TODAY = '2026-11-28'

export const SATURDAY = '2026-12-05'

export const FRIDAY = '2026-12-04'

export const MONDAY = '2026-11-30'

export const SUNDAY = '2026-11-29'

export function request(messages: ChatMessage[], session: PymeSession = EMPTY_SESSION, extra: Partial<PymeTurnRequest> = {}): PymeTurnRequest {
  return { lang: 'es', afterHours: false, consent: true, messages, session, ...extra }
}

export const noModel: TurnDeps['callTools'] = async () => {
  throw new Error('el simulador no debería llamar al puerto')
}

export function simulate(input: PymeTurnRequest): Promise<PymeTurnReply> {
  return runTurn(input, { mode: 'local', callTools: noModel, now: () => NOW, clock: () => 0 })
}

export type Conversation = {
  messages: ChatMessage[]
  session: PymeSession
  replies: PymeTurnReply[]
  say: (text: string) => Promise<PymeTurnReply>
  decide: (id: string, decision: 'aprobar' | 'rechazar', motivo?: string) => ReturnType<typeof reviewAction>
  pending: () => AccionPyme[]
}

export function conversation(options: { lang?: 'es' | 'en'; afterHours?: boolean; turn?: (input: PymeTurnRequest) => Promise<PymeTurnReply> } = {}): Conversation {
  const lang = options.lang ?? 'es'
  const run = options.turn ?? simulate
  const state: Conversation = {
    messages: [],
    session: { quotes: [], pending: [], confirmed: [], rejected: [] },
    replies: [],
    async say(text) {
      state.messages.push({ role: 'cliente', text })
      const reply = await run(request([...state.messages], state.session, { lang, afterHours: options.afterHours ?? false }))
      state.messages.push({ role: 'agente', text: reply.reply })
      state.session = {
        ...state.session,
        quotes: [...state.session.quotes, ...reply.quotes.filter((quote) => !state.session.quotes.some((item) => item.id === quote.id))],
        pending: [...state.session.pending, ...reply.newPending],
      }
      state.replies.push(reply)
      return reply
    },
    decide(id, decision, motivo) {
      const action = state.session.pending.find((item) => item.id === id)
      if (!action) throw new Error(`no hay una acción pendiente ${id}`)
      const result = reviewAction({ lang, action, decision, motivo: motivo ?? null, session: state.session }, TODAY)
      state.session = {
        ...state.session,
        pending: state.session.pending.filter((item) => item.id !== id),
        confirmed: result.ok && result.action.estado === 'confirmada' ? [...state.session.confirmed, result.action] : state.session.confirmed,
        rejected: result.action.estado === 'rechazada' ? [...state.session.rejected, result.action] : state.session.rejected,
      }
      state.messages.push({ role: 'agente', text: result.notice })
      return result
    },
    pending: () => state.session.pending,
  }
  return state
}

export { toolsReply } from './fake-tools'

export function livePort(steps: ToolsReply[], provider: PaidProviderId = 'gemini') {
  const adapter = fakeAdapter(provider, [], steps)
  const port = testPort({ adapters: { [provider]: adapter }, now: NOW })
  return { port, adapter }
}

export function liveTurn(steps: ToolsReply[], provider: PaidProviderId = 'gemini') {
  const { port, adapter } = livePort(steps, provider)
  const turn = (input: PymeTurnRequest) => runTurn(input, { mode: 'live', callTools: port.callTools, now: () => NOW, clock: () => 0 })
  return { turn, adapter, port }
}

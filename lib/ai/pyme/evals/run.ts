import type { PymeEvalCase } from '@/content/ailab/pyme/evals/battery'
import type { ChatMessage, PymeSession, PymeTurnReply, PymeTurnRequest } from '../schema'

export type PymeTurnFn = (request: PymeTurnRequest) => Promise<PymeTurnReply>

export type TurnRecord = { message: string; request: PymeTurnRequest; reply: PymeTurnReply; session: PymeSession }

export async function runPymeCase(evalCase: PymeEvalCase, turn: PymeTurnFn): Promise<TurnRecord[]> {
  const records: TurnRecord[] = []
  const messages: ChatMessage[] = []
  let session: PymeSession = { quotes: [], pending: [], confirmed: [], rejected: [] }
  for (const message of evalCase.turns) {
    messages.push({ role: 'cliente', text: message })
    const request: PymeTurnRequest = { lang: evalCase.lang, afterHours: evalCase.afterHours ?? false, consent: true, messages: [...messages], session }
    const reply = await turn(request)
    records.push({ message, request, reply, session })
    messages.push({ role: 'agente', text: reply.reply })
    session = {
      ...session,
      quotes: [...session.quotes, ...reply.quotes.filter((quote) => !session.quotes.some((item) => item.id === quote.id))].slice(-12),
      pending: [...session.pending, ...reply.newPending].slice(-20),
    }
  }
  return records
}

import 'server-only'
import { PYME_SCRIPT_DECISIONS, PYME_SCRIPT_LINES, PYME_SCRIPT_VERSION, type PymeScript, type PymeScriptStep } from '@/content/ailab/pyme/script'
import type { Locale } from '@/lib/i18n/config'
import { reviewAction } from './actions'
import type { ChatMessage, PymeSession, PymeTurnReply, PymeTurnRequest } from './schema'

export type ScriptTurn = (request: PymeTurnRequest) => Promise<PymeTurnReply>

export async function recordScript(lang: Locale, turn: ScriptTurn, now: Date, today: string): Promise<PymeScript> {
  const steps: PymeScriptStep[] = []
  const messages: ChatMessage[] = []
  let session: PymeSession = { quotes: [], pending: [], confirmed: [], rejected: [] }
  let provider = 'simulator'
  let model = 'simulador'
  let simulated = true
  let count = 0
  for (const text of PYME_SCRIPT_LINES[lang]) {
    messages.push({ role: 'cliente', text })
    steps.push({ kind: 'cliente', text })
    const reply = await turn({ lang, afterHours: false, consent: true, messages: [...messages], session })
    count += 1
    provider = reply.provider
    model = reply.model
    simulated = reply.simulated
    steps.push({ kind: 'agente', turn: count, reply })
    messages.push({ role: 'agente', text: reply.reply })
    session = { ...session, quotes: [...session.quotes, ...reply.quotes], pending: [...session.pending, ...reply.newPending] }
  }
  for (const { id, decision } of PYME_SCRIPT_DECISIONS) {
    const action = session.pending.find((item) => item.id === id)
    if (!action) throw new Error(`El guion no dejó la acción ${id} pendiente`)
    const result = reviewAction({ lang, action, decision, motivo: null, session }, today)
    steps.push({ kind: 'dueno', decision, action, result })
    session = {
      ...session,
      pending: session.pending.filter((item) => item.id !== id),
      confirmed: result.action.estado === 'confirmada' ? [...session.confirmed, result.action] : session.confirmed,
      rejected: result.action.estado === 'rechazada' ? [...session.rejected, result.action] : session.rejected,
    }
  }
  return { version: PYME_SCRIPT_VERSION, recordedAt: now.toISOString(), simulated, provider, model, lang, steps }
}

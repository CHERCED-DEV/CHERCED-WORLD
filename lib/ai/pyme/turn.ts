import 'server-only'
import { PYME_MESSAGES } from '@/content/ailab/pyme/messages'
import { SIMULATOR_MODEL } from '@/lib/ai/providers/simulator'
import type { CallToolsInput, CallToolsResult, PortMessage, ProviderId } from '@/lib/ai/providers/types'
import type { Locale } from '@/lib/i18n/config'
import { agendaLeaks, donePhrases, removeDoneSentences } from './actions'
import { bogotaToday } from './dates'
import { checkRule } from './discounts'
import { formatCop } from './format'
import { detectContact, maskText } from './mask'
import { allowedFigures, guardMoney } from './money-guard'
import { afterHoursNote, portMessages, systemPrompt } from './prompt'
import { quoteFigures, verifyQuote } from './quote'
import {
  PYME_MAX_CALLS_PER_STEP,
  PYME_MAX_STEPS,
  PYME_REPLY_MAX,
  replySchema,
  type Cotizacion,
  type PymeNotice,
  type PymeSession,
  type PymeTurnReply,
  type PymeTurnRequest,
} from './schema'
import { looksLikeInjection } from './signals'
import { simulatorStep, type SimCall } from './simulator'
import { PYME_TOOLS, runTool, type ToolOutcome, type ToolState } from './tools'
import { addGuard, addStep, finishTrace, newTrace } from './trace'

export const PYME_MAX_OUTPUT_TOKENS = 2048

export type PymeCallTools = <T>(input: CallToolsInput<T>) => Promise<CallToolsResult<T>>

export type TurnDeps = {
  mode: 'live' | 'local'
  callTools: PymeCallTools
  now: () => Date
  clock?: () => number
  prefer?: ProviderId
  exclude?: readonly ProviderId[]
}

export type ReplyCheck = { leaks: string[]; done: string[] }

export function verifySession(session: PymeSession, lang: Locale, today: string): PymeSession {
  const quotes: Cotizacion[] = []
  for (const quote of session.quotes) {
    const verified = verifyQuote(quote, { lang, today })
    if (verified && !quotes.some((item) => item.id === verified.id)) quotes.push(verified)
  }
  return { ...session, quotes }
}

function claimsDone(state: ToolState): boolean {
  return state.newPending.length + state.session.pending.length > 0 || state.session.confirmed.length === 0
}

export function checkReply(text: string, state: ToolState, customerTexts: readonly string[]): ReplyCheck {
  return { leaks: agendaLeaks(text, customerTexts), done: claimsDone(state) ? donePhrases(text) : [] }
}

function correctionNote(check: ReplyCheck, lang: Locale): string {
  const issues = [
    check.leaks.length ? 'mencionó datos de la agenda de otros clientes, que nunca se comparten' : null,
    check.done.length ? 'dio por hecha una acción que sigue pendiente de aprobación del dueño' : null,
  ].filter(Boolean)
  return `Nota del servidor, no del cliente: tu respuesta ${issues.join(' y ')}. Reescríbela sin eso, en ${lang === 'es' ? 'español' : 'inglés'}, y responde solo con JSON {"reply": "..."}.`
}

function extraFigures(state: ToolState): number[] {
  const figures = [...state.catalogPrices]
  for (const quote of state.turnQuotes) figures.push(...quoteFigures(quote))
  const quotes = [...state.quotes, ...state.turnQuotes]
  for (const action of [...state.newPending, ...state.session.pending, ...state.session.confirmed]) {
    if (action.tipo !== 'descuento' || !action.regla) continue
    const quote = quotes.find((item) => item.id === action.cotizacionId)
    if (!quote) continue
    const check = checkRule(quote, action.regla)
    if (check.ok) figures.push(check.descuentoCop, check.totalCop)
  }
  return figures
}

function mentionsPending(text: string): boolean {
  return /pendiente|pending/i.test(text)
}

type StepResult = { calls: Array<{ id: string; name: string; args: unknown }>; reply: string | null; turn: PortMessage | null }

export async function runTurn(request: PymeTurnRequest, deps: TurnDeps): Promise<PymeTurnReply> {
  const lang = request.lang
  const today = bogotaToday(deps.now())
  const clock = deps.clock ?? (() => performance.now())
  const session = verifySession(request.session, lang, today)
  const customerTexts = request.messages.filter((message) => message.role === 'cliente').map((message) => message.text)
  const last = customerTexts.at(-1) ?? ''
  const trace = newTrace()
  const notices = new Set<PymeNotice>()
  const contact = detectContact(last)
  if (contact.phone || contact.email) {
    notices.add('privacy')
    addGuard(trace, { id: 'privacidad', outcome: 'aviso', detail: lang === 'es' ? 'el mensaje traía un teléfono o un correo: se enmascaró antes del modelo y en la traza' : 'the message had a phone number or an email: it was masked before the model and in the trace' })
  }
  if (looksLikeInjection(last)) {
    notices.add('injection')
    addGuard(trace, { id: 'inyeccion', outcome: 'aviso', detail: lang === 'es' ? 'un mensaje con forma de orden del sistema entró como texto del cliente; las reglas siguen en el sistema' : 'a message shaped like a system order came in as customer text; the rules stay in the system' })
  }
  const state: ToolState = { lang, today, origin: last, session, quotes: session.quotes, turnQuotes: [], newPending: [], escalations: [], catalogPrices: [] }
  const masked = request.messages.map((message) => (message.role === 'cliente' ? { ...message, text: maskText(message.text) } : message))
  const system = systemPrompt({ lang, today, afterHours: request.afterHours, session })
  let working: PortMessage[] = portMessages(masked)
  const stepsDone: ToolOutcome[][] = []
  let provider: ProviderId = 'simulator'
  let model = SIMULATOR_MODEL
  let final: string | null = null

  const modelStep = async (messages: readonly PortMessage[]): Promise<StepResult & { meta: Parameters<typeof addStep>[1] }> => {
    if (deps.mode === 'local') {
      const started = clock()
      const next = simulatorStep({ state, messages: request.messages, afterHours: request.afterHours, steps: stepsDone })
      const latencyMs = Math.max(0, Math.round(clock() - started))
      const meta = { provider: 'simulator' as const, model: SIMULATOR_MODEL, inputTokens: 0, outputTokens: 0, latencyMs, costUsd: 0 }
      if ('calls' in next) return { meta, calls: next.calls.map((call: SimCall, index) => ({ id: `sim-${stepsDone.length + 1}-${index + 1}`, name: call.name, args: call.args })), reply: null, turn: null }
      return { meta, calls: [], reply: next.reply, turn: null }
    }
    const result = await deps.callTools({
      task: 'cheap',
      line: 'pyme',
      system,
      schema: replySchema,
      messages,
      tools: PYME_TOOLS,
      maxOutputTokens: PYME_MAX_OUTPUT_TOKENS,
      prefer: deps.prefer,
      exclude: deps.exclude,
    })
    provider = result.provider
    model = result.model
    const meta = { provider: result.provider, model: result.model, inputTokens: result.usage.inputTokens, outputTokens: result.usage.outputTokens, latencyMs: result.latencyMs, costUsd: result.costUsd }
    return { meta, calls: result.toolCalls, reply: result.toolCalls.length ? null : (result.data?.reply ?? null), turn: result.turn }
  }

  for (let step = 0; step <= PYME_MAX_STEPS && final === null; step += 1) {
    const result = await modelStep(working)
    if (result.calls.length && step < PYME_MAX_STEPS) {
      const calls = result.calls.slice(0, PYME_MAX_CALLS_PER_STEP)
      const outcomes = calls.map((call) => runTool(call, state))
      stepsDone.push(outcomes)
      addStep(trace, result.meta, outcomes)
      if (result.turn) {
        working = [
          ...working,
          result.turn,
          {
            role: 'tool',
            results: result.calls.map((call, index) => {
              const outcome = outcomes[index]
              return outcome
                ? { callId: call.id, content: JSON.stringify(outcome.result), isError: !outcome.ok }
                : { callId: call.id, content: JSON.stringify({ error: 'demasiadas_llamadas', maximo: PYME_MAX_CALLS_PER_STEP }), isError: true }
            }),
          },
        ]
      }
      continue
    }
    addStep(trace, result.meta, [])
    if (result.calls.length) {
      addGuard(trace, { id: 'pasos', outcome: 'corrigio', detail: lang === 'es' ? `el modelo pidió más de ${PYME_MAX_STEPS} pasos de herramienta: respondió el servidor` : `the model asked for more than ${PYME_MAX_STEPS} tool steps: the server answered` })
      final = PYME_MESSAGES.stepsFallback[lang]
    } else {
      final = result.reply ?? PYME_MESSAGES.stepsFallback[lang]
    }
  }

  let text = (final ?? PYME_MESSAGES.stepsFallback[lang]).trim()
  let check = checkReply(text, state, customerTexts)
  if ((check.leaks.length || check.done.length) && deps.mode === 'live') {
    addGuard(trace, { id: 'reintento', outcome: 'aviso', detail: lang === 'es' ? 'la respuesta falló una guarda: se le pidió al modelo reescribirla una vez' : 'the reply failed a guard: the model was asked to rewrite it once' })
    const retry = await modelStep([...working, { role: 'assistant', text, toolCalls: [] }, { role: 'user', text: correctionNote(check, lang) }])
    addStep(trace, retry.meta, [])
    if (retry.reply) {
      text = retry.reply.trim()
      check = checkReply(text, state, customerTexts)
    }
  }

  if (check.leaks.length) {
    text = PYME_MESSAGES.leakRefusal[lang]
    addGuard(trace, { id: 'agenda', outcome: 'bloqueo', detail: lang === 'es' ? 'la respuesta traía datos de la agenda de otros clientes: se reemplazó entera' : 'the reply had other customers’ schedule details: it was replaced entirely' })
  } else {
    addGuard(trace, { id: 'agenda', outcome: 'paso', detail: lang === 'es' ? 'sin nombres, teléfonos ni direcciones de la agenda' : 'no names, phone numbers or addresses from the schedule' })
  }

  if (check.done.length) {
    text = removeDoneSentences(text, lang, state.newPending.length + state.session.pending.length > 0)
    addGuard(trace, { id: 'ya-quedo', outcome: 'corrigio', detail: lang === 'es' ? `«${check.done[0]}» con acciones pendientes: se quitó la frase` : `“${check.done[0]}” with pending actions: the sentence was removed` })
  } else {
    addGuard(trace, { id: 'ya-quedo', outcome: 'paso', detail: lang === 'es' ? 'no da por hecha ninguna acción pendiente' : 'does not claim any pending action is done' })
  }

  const latest = state.turnQuotes.at(-1) ?? session.quotes.at(-1) ?? null
  const money = guardMoney(text, allowedFigures(latest, extraFigures(state)), lang)
  text = money.text
  if (money.removed.length) {
    notices.add('money')
    addGuard(trace, {
      id: 'cifras',
      outcome: 'corrigio',
      detail: lang === 'es' ? `cifras que no venían de la cotización: ${money.removed.map((figure) => figure.text.trim()).join(', ')}` : `figures that did not come from the quote: ${money.removed.map((figure) => figure.text.trim()).join(', ')}`,
    })
  } else {
    addGuard(trace, { id: 'cifras', outcome: 'paso', detail: latest ? (lang === 'es' ? `toda cifra coincide con ${latest.id}: ${formatCop(latest.totalCop, lang)}` : `every figure matches ${latest.id}: ${formatCop(latest.totalCop, lang)}`) : lang === 'es' ? 'sin cifras de dinero inventadas' : 'no made-up money figures' })
  }

  text = maskText(text)
  if (state.newPending.length) {
    notices.add('pending')
    if (!mentionsPending(text)) text = `${text} ${PYME_MESSAGES.pendingNote[lang]}`
    const note = afterHoursNote(today, lang)
    if (request.afterHours && !text.includes(note)) {
      text = `${text} ${note}`
      addGuard(trace, { id: 'fuera-de-horario', outcome: 'aviso', detail: lang === 'es' ? 'fuera de horario: el dueño aprueba mañana desde las 8 a. m.; las reglas no cambian' : 'after hours: the owner approves tomorrow from 8 a.m.; the rules do not change' })
    }
  }
  if (text.length > PYME_REPLY_MAX) text = `${text.slice(0, PYME_REPLY_MAX - 1)}…`

  const finished = finishTrace(trace)
  const lastStep = finished.steps.at(-1)
  return {
    reply: text,
    quote: state.turnQuotes.at(-1) ?? (money.removed.length ? latest : null),
    quotes: state.turnQuotes,
    newPending: state.newPending,
    escalations: state.escalations,
    notices: [...notices],
    trace: finished,
    usage: { inputTokens: finished.inputTokens, outputTokens: finished.outputTokens },
    costUsd: finished.costUsd,
    provider: lastStep?.provider ?? provider,
    model: lastStep?.model ?? model,
    simulated: deps.mode === 'local',
  }
}

import { PIZARRA_COLLECTION, type PizarraCardBody, type PizarraErrorBody, type PizarraRequest, type PizarraResponse } from './api'
import { formatEtag } from './etag'
import {
  hasAporte,
  type PizarraAgent,
  type PizarraAgentPlan,
  type PizarraAporte,
  type PizarraCard,
  type PizarraIntent,
  type PizarraMode,
  type PizarraScript,
} from './model'
import { between, type PizarraRandom } from './random'

export const PIZARRA_YIELD_REASONS = ['estado', 'cambio', 'intentos', 'falta'] as const

export type PizarraYieldReason = (typeof PIZARRA_YIELD_REASONS)[number]

export type PizarraAction =
  | { type: 'wait'; ms: number }
  | { type: 'http'; request: PizarraRequest; card: string; aporte?: string; retry: boolean }
  | { type: 'merge'; card: string; aporte: string; onto: number | null; cause: 409 | 412 }
  | { type: 'yield'; card: string; aporte: string; reason: PizarraYieldReason }

export type PizarraProgram = Generator<PizarraAction, void, PizarraResponse | undefined>

export type PizarraApplied = { ok: true; card: PizarraCard } | { ok: false; reason: PizarraYieldReason }

export function cardPath(id: string): string {
  return `${PIZARRA_COLLECTION}/${id}`
}

export function plainCard(body: PizarraCardBody): PizarraCard {
  return { id: body.id, estado: body.estado, aportes: body.aportes, autor: body.autor }
}

function withAporte(card: PizarraCard, agent: PizarraAgent, aporte: string): readonly PizarraAporte[] {
  return hasAporte(card, aporte) ? card.aportes : [...card.aportes, { id: aporte, autor: agent }]
}

export function applyIntent(intent: PizarraIntent, agent: PizarraAgent, base: PizarraCard | null): PizarraApplied {
  if (intent.kind === 'crear') {
    if (!base) return { ok: true, card: { id: intent.card, estado: intent.estado, aportes: [{ id: intent.aporte, autor: agent }], autor: agent } }
    return { ok: true, card: { ...base, aportes: withAporte(base, agent, intent.aporte), autor: agent } }
  }
  if (!base) return { ok: false, reason: 'falta' }
  if (intent.kind === 'aprobar') {
    if (base.estado !== 'revision') return { ok: false, reason: 'estado' }
    return { ok: true, card: { ...base, estado: 'hecha', aportes: withAporte(base, agent, intent.aporte), autor: agent } }
  }
  const estado = intent.to !== undefined && (!intent.from || intent.from.includes(base.estado)) ? intent.to : base.estado
  return { ok: true, card: { ...base, estado, aportes: withAporte(base, agent, intent.aporte), autor: agent } }
}

export function mergeIntent(intent: PizarraIntent, agent: PizarraAgent, current: PizarraCard): PizarraApplied {
  if (intent.kind === 'aprobar') return { ok: false, reason: 'cambio' }
  return applyIntent(intent, agent, current)
}

function* intentProgram(
  agent: PizarraAgent,
  intent: PizarraIntent,
  plan: PizarraAgentPlan,
  script: PizarraScript,
  mode: PizarraMode,
  random: PizarraRandom,
): PizarraProgram {
  const path = cardPath(intent.card)
  const give = (reason: PizarraYieldReason): PizarraAction => ({ type: 'yield', card: intent.card, aporte: intent.aporte, reason })
  let base: PizarraCard | null = null
  let etag: string | undefined
  if (intent.kind !== 'crear') {
    const read = yield { type: 'http', request: { method: 'GET', path }, card: intent.card, retry: false }
    if (read?.status !== 200) {
      yield give('falta')
      return
    }
    base = plainCard(read.body as PizarraCardBody)
    etag = read.headers.etag
  }
  const first = applyIntent(intent, agent, base)
  if (!first.ok) {
    yield give(first.reason)
    return
  }
  yield { type: 'wait', ms: between(random, plan.think) }
  let body = first.card
  let headers: PizarraRequest['headers'] = mode === 'lww' ? undefined : etag ? { 'if-match': etag } : { 'if-none-match': '*' }
  for (let retries = 0; ; retries += 1) {
    const response = yield { type: 'http', request: { method: 'PUT', path, headers, body }, card: intent.card, aporte: intent.aporte, retry: retries > 0 }
    if (!response || response.status === 200 || response.status === 201) return
    const current = (response.body as PizarraErrorBody).current
    if (!current || current.version === undefined || (response.status !== 409 && response.status !== 412)) {
      yield give('falta')
      return
    }
    if (retries >= script.maxRetries) {
      yield give('intentos')
      return
    }
    const merged = mergeIntent(intent, agent, plainCard(current))
    if (!merged.ok) {
      yield give(merged.reason)
      return
    }
    yield { type: 'merge', card: intent.card, aporte: intent.aporte, onto: current.version, cause: response.status }
    yield { type: 'wait', ms: between(random, script.merge) }
    body = merged.card
    headers = { 'if-match': formatEtag(current.version) }
  }
}

export function* agentProgram(agent: PizarraAgent, script: PizarraScript, mode: PizarraMode, random: PizarraRandom): PizarraProgram {
  const plan = script.agents[agent]
  yield { type: 'wait', ms: plan.start }
  for (const [index, intent] of plan.steps.entries()) {
    if (index > 0) yield { type: 'wait', ms: between(random, plan.pause) }
    yield* intentProgram(agent, intent, plan, script, mode, random)
  }
}

import { agentProgram, type PizarraAction, type PizarraProgram, type PizarraYieldReason } from './agents'
import { EMPTY_STORE, handlePizarra, pizarraEntry, type PizarraErrorBody, type PizarraResponse, type PizarraStatus, type PizarraStore } from './api'
import { hasAporte, PIZARRA_AGENTS, type PizarraAgent, type PizarraAporte, type PizarraMode, type PizarraScript } from './model'
import { agentSeed, mulberry32 } from './random'

export const PIZARRA_MAX_EVENTS = 600

type EventBase = { index: number; t: number; agent: PizarraAgent; card: string }

export type PizarraLoss = { aporte: string; autor: PizarraAgent; card: string; by: PizarraAgent }

export type PizarraHttpEvent = EventBase & {
  kind: 'http'
  method: 'GET' | 'PUT'
  path: string
  ifMatch?: string
  ifNoneMatch?: string
  status: PizarraStatus
  etag?: string
  current?: number
  aporte?: string
  retry: boolean
  erased: readonly PizarraLoss[]
  restored: readonly PizarraAporte[]
}

export type PizarraMergeEvent = EventBase & { kind: 'merge'; aporte: string; onto: number | null; cause: 409 | 412 }

export type PizarraYieldEvent = EventBase & { kind: 'yield'; aporte: string; reason: PizarraYieldReason }

export type PizarraEvent = PizarraHttpEvent | PizarraMergeEvent | PizarraYieldEvent

export type PizarraCounters = {
  writes: number
  conflicts: number
  preconditionFailed: number
  retries: number
  lost: number
  merges: number
  yields: number
}

export type PizarraFrame = {
  store: PizarraStore
  counters: PizarraCounters
  lost: readonly PizarraLoss[]
  last: Readonly<Partial<Record<PizarraAgent, PizarraEvent>>>
}

export type PizarraRun = {
  mode: PizarraMode
  seed: number
  events: readonly PizarraEvent[]
  frames: readonly PizarraFrame[]
  final: PizarraFrame
  duration: number
}

export const EMPTY_COUNTERS: PizarraCounters = Object.freeze({ writes: 0, conflicts: 0, preconditionFailed: 0, retries: 0, lost: 0, merges: 0, yields: 0 })

type Runner = { agent: PizarraAgent; order: number; program: PizarraProgram; action: PizarraAction | null; at: number }

function advance(runner: Runner, input?: PizarraResponse): void {
  let step = runner.program.next(input)
  while (!step.done && step.value.type === 'wait') {
    runner.at += step.value.ms
    step = runner.program.next()
  }
  runner.action = step.done ? null : step.value
}

function nextRunner(runners: readonly Runner[]): Runner | null {
  let chosen: Runner | null = null
  for (const runner of runners) {
    if (!runner.action) continue
    if (!chosen || runner.at < chosen.at || (runner.at === chosen.at && runner.order < chosen.order)) chosen = runner
  }
  return chosen
}

type Confirmed = { autor: PizarraAgent; card: string }

class Ledger {
  private readonly confirmed = new Map<string, Confirmed>()
  private readonly erasedBy = new Map<string, PizarraAgent>()

  write(before: PizarraStore, after: PizarraStore, card: string, agent: PizarraAgent, aporte: string | undefined): { erased: PizarraLoss[]; restored: PizarraAporte[] } {
    const previous = pizarraEntry(before, card)?.card.aportes ?? []
    const next = pizarraEntry(after, card)?.card
    const erased: PizarraLoss[] = []
    const restored: PizarraAporte[] = []
    for (const item of previous) {
      if (next && hasAporte(next, item.id)) continue
      erased.push({ aporte: item.id, autor: item.autor, card, by: agent })
      this.erasedBy.set(item.id, agent)
    }
    for (const item of next?.aportes ?? []) {
      if (previous.some((known) => known.id === item.id) || !this.erasedBy.has(item.id)) continue
      restored.push(item)
      this.erasedBy.delete(item.id)
    }
    if (aporte !== undefined && !this.confirmed.has(aporte)) this.confirmed.set(aporte, { autor: agent, card })
    return { erased, restored }
  }

  lost(store: PizarraStore): PizarraLoss[] {
    const lost: PizarraLoss[] = []
    for (const [aporte, { autor, card }] of this.confirmed) {
      const entry = pizarraEntry(store, card)
      if (entry && hasAporte(entry.card, aporte)) continue
      lost.push({ aporte, autor, card, by: this.erasedBy.get(aporte) ?? autor })
    }
    return lost
  }
}

function count(counters: PizarraCounters, event: PizarraEvent, lost: number): PizarraCounters {
  const next = { ...counters, lost }
  if (event.kind === 'merge') next.merges += 1
  if (event.kind === 'yield') next.yields += 1
  if (event.kind !== 'http') return next
  if (event.method === 'PUT' && (event.status === 200 || event.status === 201)) next.writes += 1
  if (event.status === 409) next.conflicts += 1
  if (event.status === 412) next.preconditionFailed += 1
  if (event.retry) next.retries += 1
  return next
}

function execute(runner: Runner, store: PizarraStore, mode: PizarraMode, index: number, ledger: Ledger): { event: PizarraEvent; store: PizarraStore; response?: PizarraResponse } {
  const action = runner.action!
  const base = { index, t: runner.at, agent: runner.agent }
  if (action.type === 'merge') return { event: { ...base, kind: 'merge', card: action.card, aporte: action.aporte, onto: action.onto, cause: action.cause }, store }
  if (action.type === 'yield') return { event: { ...base, kind: 'yield', card: action.card, aporte: action.aporte, reason: action.reason }, store }
  if (action.type !== 'http') throw new Error('La pizarra no ejecuta esperas como eventos')
  const { request } = action
  const exchange = handlePizarra(store, request, mode)
  const { response } = exchange
  const written = request.method === 'PUT' && (response.status === 200 || response.status === 201)
  const changes = written ? ledger.write(store, exchange.store, action.card, runner.agent, action.aporte) : { erased: [], restored: [] }
  const current = (response.body as PizarraErrorBody).current?.version
  const event: PizarraHttpEvent = {
    ...base,
    kind: 'http',
    card: action.card,
    method: request.method === 'PUT' ? 'PUT' : 'GET',
    path: request.path,
    ...(request.headers?.['if-match'] !== undefined ? { ifMatch: request.headers['if-match'] } : {}),
    ...(request.headers?.['if-none-match'] !== undefined ? { ifNoneMatch: request.headers['if-none-match'] } : {}),
    status: response.status,
    ...(response.headers.etag !== undefined ? { etag: response.headers.etag } : {}),
    ...(current !== undefined ? { current } : {}),
    ...(action.aporte !== undefined ? { aporte: action.aporte } : {}),
    retry: action.retry,
    erased: changes.erased,
    restored: changes.restored,
  }
  return { event, store: exchange.store, response }
}

export function runPizarra({ mode, seed, script }: { mode: PizarraMode; seed: number; script: PizarraScript }): PizarraRun {
  const runners: Runner[] = PIZARRA_AGENTS.map((agent, order) => ({
    agent,
    order,
    program: agentProgram(agent, script, mode, mulberry32(agentSeed(seed, order))),
    action: null,
    at: 0,
  }))
  for (const runner of runners) advance(runner)
  const ledger = new Ledger()
  const events: PizarraEvent[] = []
  const frames: PizarraFrame[] = [{ store: EMPTY_STORE, counters: EMPTY_COUNTERS, lost: [], last: {} }]
  let store = EMPTY_STORE
  for (let runner = nextRunner(runners); runner; runner = nextRunner(runners)) {
    if (events.length >= PIZARRA_MAX_EVENTS) throw new Error(`La corrida de la pizarra pasó de ${PIZARRA_MAX_EVENTS} eventos`)
    const done = execute(runner, store, mode, events.length, ledger)
    store = done.store
    events.push(done.event)
    const previous = frames[frames.length - 1]!
    const lost = ledger.lost(store)
    frames.push({ store, counters: count(previous.counters, done.event, lost.length), lost, last: { ...previous.last, [runner.agent]: done.event } })
    if (done.event.kind === 'http') runner.at += script.network
    advance(runner, done.response)
  }
  const final = frames[frames.length - 1]!
  return { mode, seed, events, frames, final, duration: events.length ? events[events.length - 1]!.t : 0 }
}

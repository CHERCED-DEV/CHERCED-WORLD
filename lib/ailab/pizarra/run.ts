import { PIZARRA_SCRIPT } from '@/content/ailab/pizarra/scenario'
import { runPizarra, type PizarraEvent, type PizarraRun } from './engine'
import type { PizarraMode, PizarraScript } from './model'

export const PIZARRA_DEFAULT_SEED = 2

export const PIZARRA_SEED_MIN = 1

export const PIZARRA_SEED_MAX = 9999

export function normalizeSeed(value: unknown): number {
  const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value.trim()) : Number.NaN
  return Number.isInteger(number) && number >= PIZARRA_SEED_MIN && number <= PIZARRA_SEED_MAX ? number : PIZARRA_DEFAULT_SEED
}

export function pizarraRun(mode: PizarraMode, seed: unknown = PIZARRA_DEFAULT_SEED, script: PizarraScript = PIZARRA_SCRIPT): PizarraRun {
  return runPizarra({ mode, seed: normalizeSeed(seed), script })
}

export function mergedConflicts(run: PizarraRun): number {
  return run.events.filter((event) => event.kind === 'merge' && event.cause === 409).length
}

export function yieldedConflicts(run: PizarraRun): number {
  return run.events.filter((event) => event.kind === 'yield' && (event.reason === 'cambio' || event.reason === 'intentos')).length
}

export function hasStory(lww: PizarraRun, occ: PizarraRun): boolean {
  return (
    lww.final.counters.lost >= 2 &&
    occ.final.counters.lost === 0 &&
    occ.final.counters.preconditionFailed >= 1 &&
    mergedConflicts(occ) >= 1 &&
    yieldedConflicts(occ) >= 1
  )
}

export type PizarraExcerpt = { card: string; at: number; events: readonly PizarraEvent[] }

function isConflict(event: PizarraEvent, mode: PizarraMode): boolean {
  if (event.kind !== 'http') return false
  return mode === 'lww' ? event.erased.length > 0 : event.status === 409
}

function settles(event: PizarraEvent, agent: string, card: string): boolean {
  if (event.agent !== agent || event.card !== card) return false
  if (event.kind === 'yield') return true
  return event.kind === 'http' && event.method === 'PUT' && (event.status === 200 || event.status === 201)
}

export function firstConflict(run: PizarraRun): PizarraExcerpt | null {
  const at = run.events.findIndex((event) => isConflict(event, run.mode))
  if (at < 0) return null
  const { agent, card } = run.events[at]!
  let start = at
  for (let index = at - 1; index >= 0; index -= 1) {
    const event = run.events[index]!
    if (event.agent === agent && event.card === card && event.kind === 'http' && event.method === 'GET') {
      start = index
      break
    }
  }
  let end = at
  if (run.mode === 'occ') {
    const found = run.events.findIndex((event, index) => index > at && settles(event, agent, card))
    if (found > at) end = found
  }
  return { card, at, events: run.events.slice(start, end + 1).filter((event) => event.card === card) }
}

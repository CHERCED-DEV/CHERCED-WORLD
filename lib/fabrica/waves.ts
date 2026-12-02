import type { FabricaEvent } from './data'

const BASE = /^041-base-ola(\d+)[a-z]?$/

export type Wave = {
  number: number
  start: string
  events: FabricaEvent[]
  merges: number
  frozen: number
  lastMerge: string | null
  minutes: number | null
}

export type WaveTimeline = { waves: Wave[]; outside: number }

export function waveOf(event: Pick<FabricaEvent, 'kind' | 'name'>): number | null {
  if (event.kind !== 'base') return null
  const match = BASE.exec(event.name)
  return match ? Number(match[1]) : null
}

function byDate(a: FabricaEvent, b: FabricaEvent): number {
  return Date.parse(a.date) - Date.parse(b.date) || a.name.localeCompare(b.name)
}

export function buildWaves(events: readonly FabricaEvent[]): WaveTimeline {
  const sorted = [...events].sort(byDate)
  const starts = new Map<number, string>()
  for (const event of sorted) {
    const number = waveOf(event)
    if (number !== null && !starts.has(number)) starts.set(number, event.date)
  }
  const order = [...starts.entries()].sort(([, a], [, b]) => Date.parse(a) - Date.parse(b))
  const lists = new Map<number, FabricaEvent[]>(order.map(([number]) => [number, []]))
  let outside = 0
  for (const event of sorted) {
    const own = waveOf(event)
    const number = own ?? [...order].reverse().find(([, start]) => Date.parse(start) <= Date.parse(event.date))?.[0] ?? null
    if (number === null) {
      outside += 1
      continue
    }
    lists.get(number)!.push(event)
  }
  const waves = order.map(([number, start]) => {
    const list = lists.get(number) ?? []
    const merges = list.filter((event) => event.kind === 'merge')
    const lastMerge = merges.length > 0 ? merges[merges.length - 1]!.date : null
    return {
      number,
      start,
      events: list,
      merges: merges.length,
      frozen: list.filter((event) => event.kind === 'frozen').length,
      lastMerge,
      minutes: lastMerge ? Math.round((Date.parse(lastMerge) - Date.parse(start)) / 60_000) : null,
    }
  })
  return { waves, outside }
}

export function splitMinutes(minutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 }
}

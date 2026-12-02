import { describe, expect, it } from 'vitest'
import type { FabricaEvent } from '@/lib/fabrica/data'
import { buildWaves, splitMinutes, waveOf } from '@/lib/fabrica/waves'

function event(kind: FabricaEvent['kind'], name: string, date: string, extra: Partial<FabricaEvent> = {}): FabricaEvent {
  return { kind, name, date, sha: 'abc1234', ...extra }
}

const EVENTS: FabricaEvent[] = [
  event('merge', 'merge(041): integra la L2 (044, MCP)', '2026-11-26T12:30:59-05:00', { lane: 'L2', spec: '044', title: 'MCP' }),
  event('base', '041-base-ola1', '2026-11-26T09:39:43-05:00'),
  event('frozen', 'r0-congelada', '2026-11-04T09:56:07-05:00'),
  event('merge', 'merge(041): integra la L1 (042, ruta)', '2026-11-26T12:22:38-05:00', { lane: 'L1', spec: '042', title: 'ruta' }),
  event('base', '041-base-ola2', '2026-11-27T19:35:18-05:00'),
  event('frozen', '043-base-congelada', '2026-11-27T20:09:30-05:00'),
  event('base', '041-base-ola2b', '2026-11-27T21:29:10-05:00'),
  event('merge', 'merge(041): integra la L6 (047, Cotejo)', '2026-11-28T09:14:04-05:00', { lane: 'L6', spec: '047', title: 'Cotejo' }),
  event('base', '041-base-ola3', '2026-11-28T09:50:30-05:00'),
]

describe('línea de tiempo de las olas (FR-5210, FR-5211)', () => {
  it('una ola por número de base, y 2b es parte de la ola 2', () => {
    expect(waveOf(event('base', '041-base-ola2b', '2026-11-27T21:29:10-05:00'))).toBe(2)
    expect(waveOf(event('frozen', '041-base-ola2', '2026-11-27T21:29:10-05:00'))).toBeNull()
    const { waves } = buildWaves(EVENTS)
    expect(waves.map((wave) => wave.number)).toEqual([1, 2, 3])
  })

  it('cada evento cae en la ola cuya base es la última antes de él, en orden de fecha', () => {
    const { waves } = buildWaves(EVENTS)
    expect(waves[0]!.events.map((item) => item.name)).toEqual(['041-base-ola1', 'merge(041): integra la L1 (042, ruta)', 'merge(041): integra la L2 (044, MCP)'])
    expect(waves[1]!.events.map((item) => item.name)).toEqual(['041-base-ola2', '043-base-congelada', '041-base-ola2b', 'merge(041): integra la L6 (047, Cotejo)'])
    expect(waves[1]).toMatchObject({ merges: 1, frozen: 1 })
  })

  it('lo anterior a la primera base queda fuera y se cuenta', () => {
    expect(buildWaves(EVENTS).outside).toBe(1)
  })

  it('la duración va de la base a la última integración; sin integraciones, no hay duración', () => {
    const { waves } = buildWaves(EVENTS)
    expect(waves[0]).toMatchObject({ start: '2026-11-26T09:39:43-05:00', lastMerge: '2026-11-26T12:30:59-05:00', minutes: 171 })
    expect(waves[1]!.minutes).toBe(819)
    expect(waves[2]).toMatchObject({ merges: 0, lastMerge: null, minutes: null })
    expect(splitMinutes(819)).toEqual({ hours: 13, minutes: 39 })
  })

  it('sin eventos no hay olas', () => {
    expect(buildWaves([])).toEqual({ waves: [], outside: 0 })
  })
})

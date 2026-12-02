import { describe, expect, it } from 'vitest'
import { PIZARRA_APORTES, PIZARRA_CARDS, PIZARRA_SCRIPT } from '@/content/ailab/pizarra/scenario'
import { pizarraEntry } from '@/lib/ailab/pizarra/api'
import { runPizarra, type PizarraEvent, type PizarraRun } from '@/lib/ailab/pizarra/engine'
import { hasAporte, PIZARRA_MODES, type PizarraScript } from '@/lib/ailab/pizarra/model'
import { firstConflict, hasStory, mergedConflicts, normalizeSeed, PIZARRA_DEFAULT_SEED, pizarraRun, yieldedConflicts } from '@/lib/ailab/pizarra/run'

const SEEDS = Array.from({ length: 200 }, (_, index) => index + 1)

const LETTER = { planificador: 'P', redactor: 'R', critico: 'C' } as const

function line(event: PizarraEvent): string {
  const who = LETTER[event.agent]
  if (event.kind === 'merge') return `${who} mezcla ${event.card} sobre ${event.onto}`
  if (event.kind === 'yield') return `${who} cede ${event.card} (${event.reason})`
  const sent = event.ifMatch ?? (event.ifNoneMatch ? `*` : '-')
  const erased = event.erased.length ? ` borra ${event.erased.map((loss) => loss.aporte).join(',')}` : ''
  return `${who} ${event.method} ${event.card} ${sent} ${event.status}${erased}`
}

function confirmed(run: PizarraRun): string[] {
  return run.events.flatMap((event) =>
    event.kind === 'http' && event.method === 'PUT' && (event.status === 200 || event.status === 201) && event.aporte ? [event.aporte] : [],
  )
}

describe('la corrida por defecto cuenta la historia (SC-5303, SC-5304, P-5306)', () => {
  const lww = pizarraRun('lww')
  const occ = pizarraRun('occ')

  it('sin versiones: 13 escrituras confirmadas y 3 perdidas, todas pisadas por el crítico, sin un solo error', () => {
    expect(lww.seed).toBe(PIZARRA_DEFAULT_SEED)
    expect(lww.events.map(line)).toEqual([
      'P PUT novedades - 201',
      'P PUT correcciones - 201',
      'R GET novedades - 200',
      'P PUT riesgos - 201',
      'R PUT novedades - 200',
      'P GET novedades - 200',
      'R GET correcciones - 200',
      'C GET novedades - 200',
      'P PUT novedades - 200',
      'C PUT novedades - 200 borra novedades-prioridad',
      'P PUT resumen - 201',
      'C GET correcciones - 200',
      'R PUT correcciones - 200',
      'R GET riesgos - 200',
      'C PUT correcciones - 200 borra correcciones-borrador',
      'R PUT riesgos - 200',
      'C PUT resumen - 200 borra resumen-plan',
      'R GET novedades - 200',
      'C GET riesgos - 200',
      'R PUT novedades - 200',
      'C PUT riesgos - 200',
    ])
    expect(lww.final.counters).toEqual({ writes: 13, conflicts: 0, preconditionFailed: 0, retries: 0, lost: 3, merges: 0, yields: 0 })
    expect(lww.final.lost).toEqual([
      { aporte: 'novedades-prioridad', autor: 'planificador', card: 'novedades', by: 'critico' },
      { aporte: 'resumen-plan', autor: 'planificador', card: 'resumen', by: 'critico' },
      { aporte: 'correcciones-borrador', autor: 'redactor', card: 'correcciones', by: 'critico' },
    ])
  })

  it('con versiones: cero perdidas, un 409 que cede, un 409 que se mezcla y un 412 que se mezcla', () => {
    expect(occ.events.map(line)).toEqual([
      'P PUT novedades * 201',
      'P PUT correcciones * 201',
      'R GET novedades - 200',
      'P PUT riesgos * 201',
      'R PUT novedades "1" 200',
      'P GET novedades - 200',
      'R GET correcciones - 200',
      'C GET novedades - 200',
      'P PUT novedades "2" 200',
      'C PUT novedades "2" 409',
      'P PUT resumen * 201',
      'C cede novedades (cambio)',
      'C GET correcciones - 200',
      'R PUT correcciones "1" 200',
      'R GET riesgos - 200',
      'C PUT correcciones "1" 409',
      'C mezcla correcciones sobre 2',
      'C PUT correcciones "2" 200',
      'R PUT riesgos "1" 200',
      'R GET novedades - 200',
      'C PUT resumen * 412',
      'C mezcla resumen sobre 1',
      'C PUT resumen "1" 200',
      'C GET riesgos - 200',
      'R PUT novedades "3" 200',
      'C PUT riesgos "2" 200',
    ])
    expect(occ.final.counters).toEqual({ writes: 12, conflicts: 2, preconditionFailed: 1, retries: 2, lost: 0, merges: 2, yields: 1 })
    expect(mergedConflicts(occ)).toBe(1)
    expect(yieldedConflicts(occ)).toBe(1)
  })

  it('la semilla por defecto es la primera que cuenta la historia completa', () => {
    expect(hasStory(lww, occ)).toBe(true)
    for (let seed = 1; seed < PIZARRA_DEFAULT_SEED; seed += 1) expect(hasStory(pizarraRun('lww', seed), pizarraRun('occ', seed)), String(seed)).toBe(false)
  })

  it('el primer conflicto de cada modo, con la lectura vieja y lo que pasó en el medio', () => {
    expect(firstConflict(lww)?.events.map(line)).toEqual(['C GET novedades - 200', 'P PUT novedades - 200', 'C PUT novedades - 200 borra novedades-prioridad'])
    expect(firstConflict(occ)?.events.map(line)).toEqual(['C GET novedades - 200', 'P PUT novedades "2" 200', 'C PUT novedades "2" 409', 'C cede novedades (cambio)'])
    expect(firstConflict({ ...occ, events: occ.events.filter((event) => event.kind !== 'http' || event.status !== 409) })).toBeNull()
  })
})

describe('propiedades en 200 semillas (SC-5301, SC-5302, SC-5305)', () => {
  it('con versiones no se pierde ninguna escritura: cada aporte confirmado sigue en la pizarra', () => {
    for (const seed of SEEDS) {
      const run = pizarraRun('occ', seed)
      expect(run.final.counters.lost, String(seed)).toBe(0)
      for (const aporte of confirmed(run)) {
        const card = PIZARRA_CARDS.find((id) => aporte.startsWith(`${id}-`))!
        expect(hasAporte(pizarraEntry(run.final.store, card)!.card, aporte), `${seed} ${aporte}`).toBe(true)
      }
      expect(run.events.every((event) => event.kind !== 'http' || event.erased.length === 0), String(seed)).toBe(true)
    }
  })

  it('sin versiones se pierde al menos una escritura en cada semilla, porque «Resumen» se crea dos veces a ciegas', () => {
    for (const seed of SEEDS) {
      const run = pizarraRun('lww', seed)
      expect(run.final.counters.lost, String(seed)).toBeGreaterThanOrEqual(1)
      expect(run.final.lost.map((loss) => loss.aporte), String(seed)).toContain('resumen-plan')
      expect(run.final.counters.conflicts + run.final.counters.preconditionFailed + run.final.counters.retries, String(seed)).toBe(0)
    }
  })

  it('la misma semilla y el mismo modo dan los mismos eventos', () => {
    for (const seed of SEEDS) for (const mode of PIZARRA_MODES) expect(pizarraRun(mode, seed).events, `${mode} ${seed}`).toEqual(pizarraRun(mode, seed).events)
  })

  it('con versiones, toda respuesta con tarjeta trae su ETag; sin versiones, ninguna', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      for (const event of pizarraRun('occ', seed).events) if (event.kind === 'http' && event.status < 300) expect(event.etag, `${seed} ${line(event)}`).toMatch(/^"\d+"$/)
      for (const event of pizarraRun('lww', seed).events) if (event.kind === 'http') expect(event.etag).toBeUndefined()
    }
  })
})

describe('la corrida, paso a paso (FR-5330, FR-5331, FR-5336)', () => {
  it('hay un cuadro por paso, más el inicial vacío, y los contadores siguen el cursor', () => {
    for (const run of [pizarraRun('lww'), pizarraRun('occ')]) {
      expect(run.frames).toHaveLength(run.events.length + 1)
      expect(run.frames[0]).toEqual({ store: {}, counters: { writes: 0, conflicts: 0, preconditionFailed: 0, retries: 0, lost: 0, merges: 0, yields: 0 }, lost: [], last: {} })
      expect(run.final).toBe(run.frames.at(-1))
      for (let index = 1; index < run.frames.length; index += 1) {
        const before = run.frames[index - 1]!.counters
        const after = run.frames[index]!.counters
        expect(after.writes).toBeGreaterThanOrEqual(before.writes)
        expect(after.conflicts).toBeGreaterThanOrEqual(before.conflicts)
        expect(run.frames[index]!.last[run.events[index - 1]!.agent]).toBe(run.events[index - 1])
      }
    }
  })

  it('el tiempo simulado nunca retrocede, y cada evento lleva su índice', () => {
    const run = pizarraRun('occ')
    run.events.forEach((event, index) => {
      expect(event.index).toBe(index)
      if (index > 0) expect(event.t).toBeGreaterThanOrEqual(run.events[index - 1]!.t)
    })
    expect(run.duration).toBe(run.events.at(-1)!.t)
  })

  it('un aporte borrado que vuelve con una lectura vieja deja de contarse como perdido', () => {
    const idle = { start: 0, think: [0, 0], pause: [0, 0], steps: [] } as const
    const script: PizarraScript = {
      agents: {
        planificador: { start: 0, think: [0, 0], pause: [0, 0], steps: [{ kind: 'crear', card: 'resumen', aporte: 'resumen-plan', estado: 'por-hacer' }] },
        redactor: { start: 10, think: [100, 100], pause: [0, 0], steps: [{ kind: 'aportar', card: 'resumen', aporte: 'resumen-borrador' }] },
        critico: { ...idle, start: 50, steps: [{ kind: 'crear', card: 'resumen', aporte: 'resumen-critica', estado: 'por-hacer' }] },
      },
      merge: [0, 0],
      network: 1,
      maxRetries: 3,
    }
    const run = runPizarra({ mode: 'lww', seed: 1, script })
    expect(run.events.map(line)).toEqual(['P PUT resumen - 201', 'R GET resumen - 200', 'C PUT resumen - 200 borra resumen-plan', 'R PUT resumen - 200 borra resumen-critica'])
    expect(run.frames[3]!.lost).toEqual([{ aporte: 'resumen-plan', autor: 'planificador', card: 'resumen', by: 'critico' }])
    expect(run.events[3]).toMatchObject({ restored: [{ id: 'resumen-plan', autor: 'planificador' }] })
    expect(run.final.lost).toEqual([{ aporte: 'resumen-critica', autor: 'critico', card: 'resumen', by: 'redactor' }])
    expect(run.final.counters.lost).toBe(1)
  })

  it('cada aporte del guion tiene su texto en ES y EN', () => {
    const ids = Object.values(PIZARRA_SCRIPT.agents).flatMap((plan) => plan.steps.map((step) => step.aporte))
    expect(new Set(ids).size).toBe(ids.length)
    expect([...ids].sort()).toEqual(Object.keys(PIZARRA_APORTES).sort())
    for (const id of ids) {
      expect(PIZARRA_APORTES[id]!.es.trim(), id).not.toBe('')
      expect(PIZARRA_APORTES[id]!.en.trim(), id).not.toBe('')
    }
  })
})

describe('la semilla (FR-5329) y el rendimiento (SC-5307)', () => {
  it('vacía, fuera de rango o no entera, se usa la semilla por defecto', () => {
    expect(normalizeSeed(7)).toBe(7)
    expect(normalizeSeed(' 42 ')).toBe(42)
    expect(normalizeSeed(9999)).toBe(9999)
    for (const bad of ['', '  ', 0, 10000, -3, 2.5, 'siete', null, undefined, Number.NaN]) expect(normalizeSeed(bad), String(bad)).toBe(PIZARRA_DEFAULT_SEED)
    expect(pizarraRun('occ', 'nada').seed).toBe(PIZARRA_DEFAULT_SEED)
  })

  it('una corrida completa tarda menos de 50 ms', () => {
    pizarraRun('occ', 1)
    const start = performance.now()
    for (const seed of SEEDS.slice(0, 20)) pizarraRun('occ', seed)
    expect((performance.now() - start) / 20).toBeLessThan(50)
  })
})

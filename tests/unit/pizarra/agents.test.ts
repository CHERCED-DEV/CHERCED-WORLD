import { describe, expect, it } from 'vitest'
import { agentProgram, applyIntent, mergeIntent, type PizarraAction, type PizarraProgram } from '@/lib/ailab/pizarra/agents'
import { PIZARRA_ERRORS, type PizarraResponse } from '@/lib/ailab/pizarra/api'
import type { PizarraCard, PizarraIntent, PizarraScript } from '@/lib/ailab/pizarra/model'
import { mulberry32 } from '@/lib/ailab/pizarra/random'

const JSON_TYPE = { 'content-type': 'application/json' } as const

const base: PizarraCard = { id: 'novedades', estado: 'por-hacer', aportes: [{ id: 'novedades-plan', autor: 'planificador' }], autor: 'planificador' }

const review: PizarraCard = { ...base, estado: 'revision', aportes: [...base.aportes, { id: 'novedades-borrador', autor: 'redactor' }], autor: 'redactor' }

const draft: PizarraIntent = { kind: 'aportar', card: 'novedades', aporte: 'novedades-borrador', to: 'revision', from: ['por-hacer', 'en-curso'] }

const approve: PizarraIntent = { kind: 'aprobar', card: 'novedades', aporte: 'novedades-aprobada' }

const create: PizarraIntent = { kind: 'crear', card: 'resumen', aporte: 'resumen-critica', estado: 'por-hacer' }

function script(agent: 'redactor' | 'critico', step: PizarraIntent): PizarraScript {
  const idle = { start: 0, think: [0, 0], pause: [0, 0], steps: [] } as const
  return {
    agents: { planificador: idle, redactor: idle, critico: idle, [agent]: { start: 10, think: [50, 50], pause: [0, 0], steps: [step] } },
    merge: [5, 5],
    network: 1,
    maxRetries: 3,
  }
}

function ok(card: PizarraCard, version: number, status: 200 | 201 = 200): PizarraResponse {
  return { status, headers: { ...JSON_TYPE, etag: `"${version}"` }, body: { ...card, version } }
}

function conflict(card: PizarraCard, version: number, code: 'version_conflict' | 'precondition_failed' = 'version_conflict'): PizarraResponse {
  const { status, message } = PIZARRA_ERRORS[code]
  return { status, headers: JSON_TYPE, body: { error: { code, message }, current: { ...card, version } } }
}

function drive(program: PizarraProgram, respond: (action: Extract<PizarraAction, { type: 'http' }>, count: number) => PizarraResponse): PizarraAction[] {
  const actions: PizarraAction[] = []
  let count = 0
  let step = program.next()
  while (!step.done) {
    const action = step.value
    actions.push(action)
    step = program.next(action.type === 'http' ? respond(action, count++) : undefined)
  }
  return actions
}

describe('intenciones de los agentes (FR-5305, FR-5306, FR-5307)', () => {
  it('crear arma la tarjeta con su primer aporte, y sobre una que existe suma el aporte sin tocar el estado', () => {
    expect(applyIntent(create, 'critico', null)).toEqual({
      ok: true,
      card: { id: 'resumen', estado: 'por-hacer', aportes: [{ id: 'resumen-critica', autor: 'critico' }], autor: 'critico' },
    })
    const existing: PizarraCard = { id: 'resumen', estado: 'en-curso', aportes: [{ id: 'resumen-plan', autor: 'planificador' }], autor: 'planificador' }
    expect(mergeIntent(create, 'critico', existing)).toEqual({
      ok: true,
      card: { ...existing, aportes: [...existing.aportes, { id: 'resumen-critica', autor: 'critico' }], autor: 'critico' },
    })
  })

  it('aportar suma el aporte y cambia el estado solo si el estado actual lo admite', () => {
    expect(applyIntent(draft, 'redactor', base)).toEqual({ ok: true, card: review })
    const done: PizarraCard = { ...review, estado: 'hecha' }
    const applied = applyIntent({ ...draft, aporte: 'novedades-ejemplo' }, 'redactor', done)
    expect(applied.ok && applied.card.estado).toBe('hecha')
    expect(applyIntent(draft, 'redactor', null)).toEqual({ ok: false, reason: 'falta' })
  })

  it('aportar dos veces el mismo aporte no lo duplica', () => {
    const twice = applyIntent(draft, 'redactor', review)
    expect(twice.ok && twice.card.aportes.map((aporte) => aporte.id)).toEqual(['novedades-plan', 'novedades-borrador'])
  })

  it('aprobar exige la tarjeta en revisión, y una aprobación que choca no se mezcla: cede', () => {
    expect(applyIntent(approve, 'critico', base)).toEqual({ ok: false, reason: 'estado' })
    const approved = applyIntent(approve, 'critico', review)
    expect(approved.ok && approved.card.estado).toBe('hecha')
    expect(mergeIntent(approve, 'critico', review)).toEqual({ ok: false, reason: 'cambio' })
  })
})

describe('el programa de un agente habla con la API (FR-5308, FR-5310)', () => {
  it('con versiones: lee, piensa y escribe con If-Match la versión que leyó', () => {
    const actions = drive(agentProgram('redactor', script('redactor', draft), 'occ', mulberry32(1)), (action, count) =>
      count === 0 ? ok(base, 1) : ok(review, 2),
    )
    expect(actions.map((action) => action.type)).toEqual(['wait', 'http', 'wait', 'http'])
    expect(actions[1]).toMatchObject({ type: 'http', request: { method: 'GET', path: '/pizarra/tarjetas/novedades' }, retry: false })
    expect(actions[3]).toMatchObject({ type: 'http', request: { method: 'PUT', headers: { 'if-match': '"1"' }, body: review }, aporte: 'novedades-borrador', retry: false })
  })

  it('sin versiones: no manda precondiciones', () => {
    const actions = drive(agentProgram('redactor', script('redactor', draft), 'lww', mulberry32(1)), (_, count) =>
      count === 0 ? { status: 200, headers: JSON_TYPE, body: base } : { status: 200, headers: JSON_TYPE, body: review },
    )
    const write = actions.find((action) => action.type === 'http' && action.request.method === 'PUT')
    expect(write).toMatchObject({ request: { headers: undefined } })
  })

  it('crear con versiones manda If-None-Match: *, y un 412 se mezcla y reintenta con If-Match', () => {
    const existing: PizarraCard = { id: 'resumen', estado: 'por-hacer', aportes: [{ id: 'resumen-plan', autor: 'planificador' }], autor: 'planificador' }
    const actions = drive(agentProgram('critico', script('critico', create), 'occ', mulberry32(1)), (_, count) =>
      count === 0 ? conflict(existing, 1, 'precondition_failed') : ok(existing, 2),
    )
    expect(actions.map((action) => action.type)).toEqual(['wait', 'wait', 'http', 'merge', 'wait', 'http'])
    expect(actions[2]).toMatchObject({ request: { method: 'PUT', headers: { 'if-none-match': '*' } } })
    expect(actions[3]).toEqual({ type: 'merge', card: 'resumen', aporte: 'resumen-critica', onto: 1, cause: 412 })
    expect(actions[5]).toMatchObject({ request: { headers: { 'if-match': '"1"' } }, retry: true })
  })

  it('un 409 sobre un aporte se mezcla sobre el estado actual y reintenta con su versión', () => {
    const current: PizarraCard = { ...base, aportes: [...base.aportes, { id: 'novedades-prioridad', autor: 'planificador' }] }
    const actions = drive(agentProgram('redactor', script('redactor', draft), 'occ', mulberry32(1)), (_, count) =>
      count === 0 ? ok(base, 1) : count === 1 ? conflict(current, 2) : ok(current, 3),
    )
    const retry = actions.at(-1)
    expect(retry).toMatchObject({
      type: 'http',
      retry: true,
      request: {
        headers: { 'if-match': '"2"' },
        body: { estado: 'revision', aportes: [...current.aportes, { id: 'novedades-borrador', autor: 'redactor' }] },
      },
    })
  })

  it('un 409 sobre una aprobación hace ceder al crítico, sin reintentar', () => {
    const actions = drive(agentProgram('critico', script('critico', approve), 'occ', mulberry32(1)), (_, count) =>
      count === 0 ? ok(review, 2) : conflict({ ...review, aportes: [...review.aportes, { id: 'novedades-ejemplo', autor: 'redactor' }] }, 3),
    )
    expect(actions.at(-1)).toEqual({ type: 'yield', card: 'novedades', aporte: 'novedades-aprobada', reason: 'cambio' })
    expect(actions.filter((action) => action.type === 'http')).toHaveLength(2)
  })

  it('reintenta como máximo tres veces; al cuarto choque cede', () => {
    let version = 1
    const actions = drive(agentProgram('redactor', script('redactor', draft), 'occ', mulberry32(1)), (_, count) => {
      if (count === 0) return ok(base, 1)
      version += 1
      return conflict(base, version)
    })
    const writes = actions.filter((action) => action.type === 'http' && action.request.method === 'PUT')
    expect(writes).toHaveLength(4)
    expect(writes.filter((action) => action.type === 'http' && action.retry)).toHaveLength(3)
    expect(actions.at(-1)).toEqual({ type: 'yield', card: 'novedades', aporte: 'novedades-borrador', reason: 'intentos' })
  })

  it('una tarjeta que no existe hace ceder a quien quería aportar', () => {
    const actions = drive(agentProgram('redactor', script('redactor', draft), 'occ', mulberry32(1)), () => ({
      status: 404,
      headers: JSON_TYPE,
      body: { error: { code: 'not_found', message: PIZARRA_ERRORS.not_found.message } },
    }))
    expect(actions.at(-1)).toEqual({ type: 'yield', card: 'novedades', aporte: 'novedades-borrador', reason: 'falta' })
  })
})

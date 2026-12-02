import { describe, expect, it } from 'vitest'
import {
  EMPTY_STORE,
  handlePizarra,
  PIZARRA_COLLECTION,
  PIZARRA_ERROR_CODES,
  PIZARRA_ERRORS,
  type PizarraCardBody,
  type PizarraErrorCode,
  type PizarraRequest,
  type PizarraResponse,
  type PizarraStore,
} from '@/lib/ailab/pizarra/api'
import type { PizarraCard, PizarraMode } from '@/lib/ailab/pizarra/model'

const PATH = `${PIZARRA_COLLECTION}/novedades`
const JSON_TYPE = { 'content-type': 'application/json' } as const

const plan: PizarraCard = { id: 'novedades', estado: 'por-hacer', aportes: [{ id: 'novedades-plan', autor: 'planificador' }], autor: 'planificador' }

const draft: PizarraCard = {
  id: 'novedades',
  estado: 'revision',
  aportes: [...plan.aportes, { id: 'novedades-borrador', autor: 'redactor' }],
  autor: 'redactor',
}

const seen = new Set<PizarraErrorCode>()

function call(store: PizarraStore, request: PizarraRequest, mode: PizarraMode = 'occ') {
  const exchange = handlePizarra(store, request, mode)
  const body = exchange.response.body
  if ('error' in body) seen.add(body.error.code)
  return exchange
}

function put(store: PizarraStore, body: unknown, headers?: PizarraRequest['headers'], mode: PizarraMode = 'occ') {
  return call(store, { method: 'PUT', path: PATH, headers, body }, mode)
}

function failure(code: PizarraErrorCode, extra: Partial<PizarraResponse['headers']> = {}, current?: PizarraCardBody): PizarraResponse {
  const { status, message } = PIZARRA_ERRORS[code]
  return { status, headers: { ...JSON_TYPE, ...extra }, body: current ? { error: { code, message }, current } : { error: { code, message } } }
}

function created(): PizarraStore {
  return put(EMPTY_STORE, plan, { 'if-none-match': '*' }).store
}

describe('la API de la pizarra con versiones (FR-5309 a FR-5324)', () => {
  it('201: crear con If-None-Match: * una tarjeta que no existe, con su ETag, su Location y su versión 1', () => {
    const { store, response } = put(EMPTY_STORE, plan, { 'if-none-match': '*' })
    expect(response).toEqual({ status: 201, headers: { ...JSON_TYPE, etag: '"1"', location: PATH }, body: { ...plan, version: 1 } })
    expect(store.novedades).toEqual({ card: plan, version: 1 })
  })

  it('200: leer la colección y leer una tarjeta, con su ETag', () => {
    const store = created()
    expect(call(store, { method: 'GET', path: PIZARRA_COLLECTION }).response).toEqual({
      status: 200,
      headers: JSON_TYPE,
      body: { tarjetas: [{ ...plan, version: 1 }] },
    })
    expect(call(EMPTY_STORE, { method: 'get', path: PIZARRA_COLLECTION }).response.body).toEqual({ tarjetas: [] })
    expect(call(store, { method: 'GET', path: PATH }).response).toEqual({ status: 200, headers: { ...JSON_TYPE, etag: '"1"' }, body: { ...plan, version: 1 } })
  })

  it('200: reemplazar con un If-Match que coincide sube la versión', () => {
    const { store, response } = put(created(), draft, { 'if-match': '"1"' })
    expect(response).toEqual({ status: 200, headers: { ...JSON_TYPE, etag: '"2"' }, body: { ...draft, version: 2 } })
    expect(store.novedades?.version).toBe(2)
    expect(put(store, draft, { 'if-match': '*' }).response.headers.etag).toBe('"3"')
    expect(put(store, draft, { 'if-match': '"7", "2"' }).response.status).toBe(200)
  })

  it('409: un If-Match viejo trae la tarjeta actual con su versión, y no cambia nada', () => {
    const store = put(created(), draft, { 'if-match': '"1"' }).store
    const late: PizarraCard = { ...plan, aportes: [...plan.aportes, { id: 'novedades-prioridad', autor: 'planificador' }] }
    const { store: after, response } = put(store, late, { 'if-match': '"1"' })
    expect(response).toEqual(failure('version_conflict', {}, { ...draft, version: 2 }))
    expect(after).toBe(store)
  })

  it('409: un ETag débil no coincide nunca, porque la comparación es fuerte', () => {
    const store = created()
    expect(put(store, draft, { 'if-match': 'W/"1"' }).response).toEqual(failure('version_conflict', {}, { ...plan, version: 1 }))
  })

  it('412: crear con If-None-Match: * una tarjeta que ya existe trae la actual, y no cambia nada', () => {
    const store = created()
    const { store: after, response } = put(store, draft, { 'if-none-match': '*' })
    expect(response).toEqual(failure('precondition_failed', {}, { ...plan, version: 1 }))
    expect(after).toBe(store)
  })

  it('412: un If-Match sobre una tarjeta que no existe, sin tarjeta actual', () => {
    const { store, response } = put(EMPTY_STORE, plan, { 'if-match': '"1"' })
    expect(response).toEqual(failure('precondition_failed'))
    expect(store).toBe(EMPTY_STORE)
  })

  it('428: escribir sin If-Match ni If-None-Match', () => {
    const store = created()
    const { store: after, response } = put(store, draft)
    expect(response).toEqual(failure('precondition_required'))
    expect(after).toBe(store)
  })

  it('400: un If-Match o un If-None-Match mal formado, o los dos a la vez', () => {
    const store = created()
    expect(put(store, draft, { 'if-match': '1' }).response).toEqual(failure('invalid_precondition'))
    expect(put(store, draft, { 'if-none-match': '"1"' }).response).toEqual(failure('invalid_precondition'))
    expect(put(store, draft, { 'if-match': '"1"', 'if-none-match': '*' }).response).toEqual(failure('invalid_precondition'))
  })

  it('400: un cuerpo que no es una tarjeta válida', () => {
    const store = created()
    const bad: unknown[] = [
      null,
      'texto',
      [],
      { ...draft, estado: 'archivada' },
      { ...draft, id: 'otra' },
      { ...draft, autor: 'intruso' },
      { ...draft, aportes: 'uno' },
      { ...draft, aportes: [{ id: 'Mal Id', autor: 'redactor' }] },
      { ...draft, aportes: [plan.aportes[0], plan.aportes[0]] },
      { ...draft, aportes: Array.from({ length: 41 }, (_, at) => ({ id: `a-${at}`, autor: 'redactor' })) },
    ]
    for (const body of bad) expect(put(store, body, { 'if-match': '"1"' }).response, JSON.stringify(body)).toEqual(failure('invalid_body'))
  })

  it('las precondiciones se revisan antes del cuerpo, como en HTTP', () => {
    const store = created()
    expect(put(store, null, { 'if-match': '"9"' }).response.status).toBe(409)
    expect(put(store, null).response.status).toBe(428)
  })

  it('404: una tarjeta que no existe, una ruta desconocida o un id que no es de tarjeta', () => {
    expect(call(EMPTY_STORE, { method: 'GET', path: PATH }).response).toEqual(failure('not_found'))
    for (const path of ['/pizarra', '/pizarra/tarjetas/', '/pizarra/tarjetas/Mayusculas', '/pizarra/tarjetas/a/b', '/otra/cosa']) {
      expect(call(EMPTY_STORE, { method: 'GET', path }).response, path).toEqual(failure('not_found'))
    }
    expect(call(created(), { method: 'GET', path: `${PIZARRA_COLLECTION}/constructor` }).response).toEqual(failure('not_found'))
  })

  it('405: un método que el recurso no admite, con los que sí admite', () => {
    expect(call(EMPTY_STORE, { method: 'POST', path: PIZARRA_COLLECTION, body: plan }).response).toEqual(failure('method_not_allowed', { allow: 'GET' }))
    for (const method of ['DELETE', 'PATCH', 'POST']) {
      expect(call(created(), { method, path: PATH }).response, method).toEqual(failure('method_not_allowed', { allow: 'GET, PUT' }))
    }
  })

  it('no muta el almacén que recibe', () => {
    const store = Object.freeze(created())
    const before = JSON.stringify(store)
    put(store, draft, { 'if-match': '"1"' })
    put(store, draft, { 'if-match': '"9"' })
    expect(JSON.stringify(store)).toBe(before)
  })
})

describe('la API de la pizarra sin versiones (FR-5325)', () => {
  it('201 y 200 sin ETag ni versión: crea y después reemplaza la tarjeta entera', () => {
    const first = put(EMPTY_STORE, plan, undefined, 'lww')
    expect(first.response).toEqual({ status: 201, headers: { ...JSON_TYPE, location: PATH }, body: plan })
    const second = put(first.store, draft, undefined, 'lww')
    expect(second.response).toEqual({ status: 200, headers: JSON_TYPE, body: draft })
    expect(call(second.store, { method: 'GET', path: PATH }, 'lww').response).toEqual({ status: 200, headers: JSON_TYPE, body: draft })
  })

  it('ignora las precondiciones: un If-Match viejo o un If-None-Match sobre lo que existe también escriben', () => {
    const store = put(put(EMPTY_STORE, plan, undefined, 'lww').store, draft, undefined, 'lww').store
    expect(put(store, plan, { 'if-match': '"1"' }, 'lww').response.status).toBe(200)
    expect(put(store, plan, { 'if-none-match': '*' }, 'lww').response.status).toBe(200)
    expect(put(store, { ...plan, estado: 'nada' }, undefined, 'lww').response).toEqual(failure('invalid_body'))
  })
})

describe('el contrato completo (SC-5306)', () => {
  it('cada código de error estable tiene su prueba en este archivo, con su cuerpo exacto', () => {
    expect([...seen].sort()).toEqual([...PIZARRA_ERROR_CODES].sort())
    expect(new Set(Object.values(PIZARRA_ERRORS).map((item) => item.status))).toEqual(new Set([400, 404, 405, 409, 412, 428]))
  })
})

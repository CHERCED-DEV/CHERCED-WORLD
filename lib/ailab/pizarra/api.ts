import { formatEtag, parsePrecondition, strongMatch } from './etag'
import { PIZARRA_ID, parseCardBody, type PizarraCard, type PizarraMode } from './model'

export const PIZARRA_COLLECTION = '/pizarra/tarjetas'

export type PizarraEntry = { readonly card: PizarraCard; readonly version: number }

export type PizarraStore = Readonly<Record<string, PizarraEntry>>

export const EMPTY_STORE: PizarraStore = Object.freeze({})

export type PizarraRequest = {
  method: string
  path: string
  headers?: Readonly<Partial<Record<'if-match' | 'if-none-match', string>>>
  body?: unknown
}

export type PizarraStatus = 200 | 201 | 400 | 404 | 405 | 409 | 412 | 428

export const PIZARRA_ERROR_CODES = [
  'not_found',
  'method_not_allowed',
  'invalid_body',
  'invalid_precondition',
  'precondition_required',
  'precondition_failed',
  'version_conflict',
] as const

export type PizarraErrorCode = (typeof PIZARRA_ERROR_CODES)[number]

export type PizarraCardBody = PizarraCard & { version?: number }

export type PizarraListBody = { tarjetas: PizarraCardBody[] }

export type PizarraErrorBody = { error: { code: PizarraErrorCode; message: string }; current?: PizarraCardBody }

export type PizarraHeaders = { 'content-type': 'application/json'; etag?: string; location?: string; allow?: string }

export type PizarraResponse = { status: PizarraStatus; headers: PizarraHeaders; body: PizarraCardBody | PizarraListBody | PizarraErrorBody }

export type PizarraExchange = { store: PizarraStore; response: PizarraResponse }

export const PIZARRA_ERRORS: Readonly<Record<PizarraErrorCode, { status: PizarraStatus; message: string }>> = {
  not_found: { status: 404, message: 'The card does not exist.' },
  method_not_allowed: { status: 405, message: 'This resource does not allow that method.' },
  invalid_body: { status: 400, message: 'The body is not a valid card.' },
  invalid_precondition: { status: 400, message: 'If-Match or If-None-Match is not valid.' },
  precondition_required: { status: 428, message: 'A write needs If-Match with the version you read, or If-None-Match: * to create.' },
  precondition_failed: { status: 412, message: 'The precondition does not hold for the current card.' },
  version_conflict: { status: 409, message: 'Someone wrote first: merge onto the current version and retry.' },
}

const JSON_TYPE = 'application/json' as const

type Target = { kind: 'collection' } | { kind: 'item'; id: string; path: string }

function target(path: string): Target | null {
  if (path === PIZARRA_COLLECTION) return { kind: 'collection' }
  if (!path.startsWith(`${PIZARRA_COLLECTION}/`)) return null
  const id = path.slice(PIZARRA_COLLECTION.length + 1)
  return PIZARRA_ID.test(id) ? { kind: 'item', id, path } : null
}

export function pizarraEntry(store: PizarraStore, id: string): PizarraEntry | undefined {
  return Object.hasOwn(store, id) ? store[id] : undefined
}

export function cardBody(entry: PizarraEntry, mode: PizarraMode): PizarraCardBody {
  return mode === 'occ' ? { ...entry.card, version: entry.version } : { ...entry.card }
}

function failure(code: PizarraErrorCode, current?: PizarraCardBody, allow?: string): PizarraResponse {
  const { status, message } = PIZARRA_ERRORS[code]
  return {
    status,
    headers: allow ? { 'content-type': JSON_TYPE, allow } : { 'content-type': JSON_TYPE },
    body: current ? { error: { code, message }, current } : { error: { code, message } },
  }
}

function success(status: 200 | 201, entry: PizarraEntry, mode: PizarraMode, path: string): PizarraResponse {
  const headers: PizarraHeaders = { 'content-type': JSON_TYPE }
  if (mode === 'occ') headers.etag = formatEtag(entry.version)
  if (status === 201) headers.location = path
  return { status, headers, body: cardBody(entry, mode) }
}

function write(store: PizarraStore, card: PizarraCard, previous: PizarraEntry | undefined, mode: PizarraMode, path: string): PizarraExchange {
  const entry: PizarraEntry = { card, version: (previous?.version ?? 0) + 1 }
  return { store: { ...store, [card.id]: entry }, response: success(previous ? 200 : 201, entry, mode, path) }
}

function put(store: PizarraStore, request: PizarraRequest, id: string, path: string, mode: PizarraMode): PizarraExchange {
  const entry = pizarraEntry(store, id)
  if (mode === 'occ') {
    const ifMatch = request.headers?.['if-match']
    const ifNoneMatch = request.headers?.['if-none-match']
    if (ifMatch === undefined && ifNoneMatch === undefined) return { store, response: failure('precondition_required') }
    if (ifNoneMatch !== undefined && (ifMatch !== undefined || ifNoneMatch.trim() !== '*')) return { store, response: failure('invalid_precondition') }
    if (ifNoneMatch !== undefined && entry) return { store, response: failure('precondition_failed', cardBody(entry, mode)) }
    if (ifMatch !== undefined) {
      const condition = parsePrecondition(ifMatch)
      if (!condition) return { store, response: failure('invalid_precondition') }
      if (!entry) return { store, response: failure('precondition_failed') }
      if (!strongMatch(condition, formatEtag(entry.version))) return { store, response: failure('version_conflict', cardBody(entry, mode)) }
    }
  }
  const card = parseCardBody(request.body, id)
  if (!card) return { store, response: failure('invalid_body') }
  return write(store, card, entry, mode, path)
}

export function handlePizarra(store: PizarraStore, request: PizarraRequest, mode: PizarraMode): PizarraExchange {
  const found = target(request.path)
  if (!found) return { store, response: failure('not_found') }
  const method = request.method.toUpperCase()
  if (found.kind === 'collection') {
    if (method !== 'GET') return { store, response: failure('method_not_allowed', undefined, 'GET') }
    return {
      store,
      response: { status: 200, headers: { 'content-type': JSON_TYPE }, body: { tarjetas: Object.values(store).map((entry) => cardBody(entry, mode)) } },
    }
  }
  if (method === 'GET') {
    const entry = pizarraEntry(store, found.id)
    return { store, response: entry ? success(200, entry, mode, found.path) : failure('not_found') }
  }
  if (method !== 'PUT') return { store, response: failure('method_not_allowed', undefined, 'GET, PUT') }
  return put(store, request, found.id, found.path, mode)
}

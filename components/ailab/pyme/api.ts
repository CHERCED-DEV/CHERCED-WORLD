import type { PymeApproveReply, PymeApproveRequest, PymeTurnReply, PymeTurnRequest } from '@/lib/ai/pyme/schema'

export const PYME_TURN_ENDPOINT = '/api/ailab/pyme/turn'

export const PYME_APPROVE_ENDPOINT = '/api/ailab/pyme/approve'

export const PYME_ERRORS = [
  'forbidden',
  'account',
  'consent',
  'rate_limited',
  'daily_cap',
  'budget',
  'off',
  'too_long',
  'too_short',
  'too_many',
  'invalid',
  'failed',
  'unavailable',
  'already',
] as const

export type PymeError = (typeof PYME_ERRORS)[number]

export type PymeStatus = { mode: 'live' | 'local' | 'off'; signedIn: boolean }

export function pymeErrorKey(value: unknown): PymeError {
  return typeof value === 'string' && (PYME_ERRORS as readonly string[]).includes(value) ? (value as PymeError) : 'failed'
}

async function post<T>(url: string, body: unknown): Promise<T | { error: PymeError }> {
  try {
    const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' })
    const data = (await response.json().catch(() => null)) as (T & { error?: unknown }) | null
    if (!response.ok || !data || (typeof data === 'object' && 'error' in data && data.error)) return { error: pymeErrorKey(data?.error) }
    return data
  } catch {
    return { error: 'failed' }
  }
}

export function postTurn(body: PymeTurnRequest): Promise<PymeTurnReply | { error: PymeError }> {
  return post<PymeTurnReply>(PYME_TURN_ENDPOINT, body)
}

export function postApprove(body: PymeApproveRequest): Promise<PymeApproveReply | { error: PymeError }> {
  return post<PymeApproveReply>(PYME_APPROVE_ENDPOINT, body)
}

export async function getStatus(): Promise<PymeStatus> {
  try {
    const response = await fetch(PYME_TURN_ENDPOINT, { cache: 'no-store' })
    if (!response.ok) return { mode: 'off', signedIn: false }
    return (await response.json()) as PymeStatus
  } catch {
    return { mode: 'off', signedIn: false }
  }
}

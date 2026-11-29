import 'server-only'
import { getAccountState } from '@/lib/auth/accounts'
import { typicalCostUsd } from '@/lib/ai/models'
import { BudgetExhaustedError, BudgetUnavailableError, ProviderRequestError, ProvidersUnavailableError } from '@/lib/ai/providers/port'
import { PYME_CUSTOMER_MAX, PYME_MESSAGE_MAX, type PymeTurnRequest } from './schema'

export const PYME_TURN_ESTIMATE_USD = typicalCostUsd('pymeTurn') ?? 0.005

export type PymeAccount = { id: string } | null | 'unavailable'

export async function pymeAccount(onError: (error: unknown) => void): Promise<PymeAccount> {
  try {
    const state = await getAccountState()
    return state ? { id: state.account.id } : null
  } catch (error) {
    onError(error)
    return 'unavailable'
  }
}

export type ConversationError = 'too_many' | 'too_short' | 'too_long' | 'invalid'

export function conversationError(request: PymeTurnRequest): ConversationError | null {
  const customer = request.messages.filter((message) => message.role === 'cliente')
  const last = request.messages.at(-1)
  if (!last || last.role !== 'cliente') return 'invalid'
  if (customer.length > PYME_CUSTOMER_MAX) return 'too_many'
  if (!last.text.trim()) return 'too_short'
  if (customer.some((message) => message.text.trim().length > PYME_MESSAGE_MAX)) return 'too_long'
  return null
}

export function conversationStatus(error: ConversationError): number {
  return error === 'too_long' ? 413 : 400
}

export function turnFailure(error: unknown): { code: 'budget' | 'unavailable' | 'off' | 'failed'; status: number } {
  if (error instanceof BudgetExhaustedError) return { code: 'budget', status: 503 }
  if (error instanceof ProvidersUnavailableError) return { code: 'unavailable', status: 503 }
  if (error instanceof BudgetUnavailableError) return { code: 'off', status: 503 }
  if (error instanceof ProviderRequestError) return { code: 'failed', status: 502 }
  return { code: 'failed', status: 502 }
}

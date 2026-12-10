import type { ProviderAttempt } from '@/lib/ai/providers/types'

const PAUSE_MS = 30_000

type Unavailable = { name: 'ProvidersUnavailableError'; attempts: readonly ProviderAttempt[] }

function isUnavailable(error: unknown): error is Unavailable {
  return error instanceof Error && error.name === 'ProvidersUnavailableError' && Array.isArray((error as Partial<Unavailable>).attempts)
}

export function describeAttempts(attempts: readonly ProviderAttempt[]): string {
  if (attempts.length === 0) return 'sin intentos'
  return attempts.map((attempt) => `${attempt.provider}/${attempt.model ?? attempt.requestedModel}: ${attempt.outcome}${attempt.reason ? ` (${attempt.reason})` : ''} · ${attempt.latencyMs} ms`).join('; ')
}

export async function retryOnce<T>(label: string, call: () => Promise<T>, log: (line: string) => void = console.log, pauseMs = PAUSE_MS): Promise<T> {
  try {
    return await call()
  } catch (error) {
    if (!isUnavailable(error)) throw error
    log(`  ${label}: ningún proveedor respondió → ${describeAttempts(error.attempts)}. Reintento en ${Math.round(pauseMs / 1000)} s`)
  }
  await new Promise((resolve) => setTimeout(resolve, pauseMs))
  try {
    return await call()
  } catch (error) {
    if (isUnavailable(error)) log(`  ${label}: tampoco al reintentar → ${describeAttempts(error.attempts)}`)
    throw error
  }
}

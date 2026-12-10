import { describe, expect, it, vi } from 'vitest'
import { describeAttempts, retryOnce } from '@/evals/retry'
import type { ProviderAttempt } from '@/lib/ai/providers/types'

const attempt: ProviderAttempt = { provider: 'gemini', requestedModel: 'gemini-x', model: 'gemini-x', outcome: 'invalid', reason: 'no cumple el esquema', latencyMs: 812, usage: null, costUsd: 0.001 }

function unavailable(attempts: ProviderAttempt[]): Error {
  return Object.assign(new Error('Ningún proveedor pudo responder'), { name: 'ProvidersUnavailableError', attempts })
}

describe('reintento de las evals cuando ningún proveedor responde', () => {
  it('dice qué pasó en cada intento', () => {
    expect(describeAttempts([attempt])).toBe('gemini/gemini-x: invalid (no cumple el esquema) · 812 ms')
    expect(describeAttempts([])).toBe('sin intentos')
  })

  it('reintenta una vez y devuelve la segunda respuesta', async () => {
    const call = vi.fn().mockRejectedValueOnce(unavailable([attempt])).mockResolvedValueOnce('ok')
    const lines: string[] = []
    await expect(retryOnce('obra', call, (line) => lines.push(line), 0)).resolves.toBe('ok')
    expect(call).toHaveBeenCalledTimes(2)
    expect(lines.join('\n')).toContain('invalid (no cumple el esquema)')
  })

  it('si vuelve a fallar, lo registra y deja pasar el error', async () => {
    const call = vi.fn().mockRejectedValue(unavailable([attempt]))
    const lines: string[] = []
    await expect(retryOnce('pyme', call, (line) => lines.push(line), 0)).rejects.toThrow('Ningún proveedor pudo responder')
    expect(call).toHaveBeenCalledTimes(2)
    expect(lines).toHaveLength(2)
  })

  it('no reintenta otros errores', async () => {
    const call = vi.fn().mockRejectedValue(new Error('llave inválida'))
    await expect(retryOnce('x', call, () => {}, 0)).rejects.toThrow('llave inválida')
    expect(call).toHaveBeenCalledTimes(1)
  })
})

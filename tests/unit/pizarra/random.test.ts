import { describe, expect, it } from 'vitest'
import { agentSeed, between, mulberry32 } from '@/lib/ailab/pizarra/random'

function take(seed: number, count: number): number[] {
  const random = mulberry32(seed)
  return Array.from({ length: count }, () => random())
}

describe('generador de números con semilla (FR-5327, FR-5328)', () => {
  it('la misma semilla da la misma secuencia, y otra semilla da otra', () => {
    expect(take(7, 20)).toEqual(take(7, 20))
    expect(take(7, 20)).not.toEqual(take(8, 20))
    for (const value of take(123, 2000)) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  it('no depende de Math.random', () => {
    const original = Math.random
    Math.random = () => 0.5
    try {
      expect(take(3, 5)).toEqual(take(3, 5))
      expect(new Set(take(3, 5)).size).toBe(5)
    } finally {
      Math.random = original
    }
  })

  it('cada agente saca sus tiempos de su propia secuencia', () => {
    for (let seed = 1; seed <= 200; seed += 1) expect(new Set([0, 1, 2].map((index) => agentSeed(seed, index))).size).toBe(3)
    expect(agentSeed(2, 0)).toBe(agentSeed(2, 0))
  })

  it('un rango entero incluye sus dos extremos y nada más', () => {
    const random = mulberry32(99)
    const values = Array.from({ length: 3000 }, () => between(random, [10, 14]))
    expect(new Set(values)).toEqual(new Set([10, 11, 12, 13, 14]))
    expect(between(mulberry32(1), [5, 5])).toBe(5)
  })
})

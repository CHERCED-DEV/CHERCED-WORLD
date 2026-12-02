import type { PizarraRange } from './model'

export type PizarraRandom = () => number

export function mulberry32(seed: number): PizarraRandom {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function agentSeed(seed: number, index: number): number {
  return (Math.imul(seed, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0
}

export function between(random: PizarraRandom, [min, max]: PizarraRange): number {
  return min + Math.floor(random() * (max - min + 1))
}

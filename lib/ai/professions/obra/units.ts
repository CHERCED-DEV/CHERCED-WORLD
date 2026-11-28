import { OBRA_LIMITS, type ObraDimension, type ObraKind } from '@/content/ailab/showcases/obra'
import type { ObraConversion, ObraFieldError, ObraInputUnit, ObraRawDimension, ObraSuggestion } from './schema'

export const UNIT_FACTOR: Readonly<Record<ObraInputUnit, number>> = { m: 1, cm: 0.01, mm: 0.001 }

export const SECTION_KINDS: readonly ObraKind[] = ['column', 'beam']

export const SECTION_CM = { min: 10, max: 100 } as const

const ALTERNATIVES: Readonly<Record<ObraInputUnit | 'none', readonly ObraInputUnit[]>> = {
  m: ['cm', 'mm'],
  cm: ['mm', 'm'],
  mm: ['cm'],
  none: ['cm', 'm'],
}

export type NormalizedDimension = { meters: number | null; conversion: ObraConversion | null; error: ObraFieldError | null }

export function roundMeters(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000
}

export function toMeters(value: number, unit: ObraInputUnit): number {
  return roundMeters(value * UNIT_FACTOR[unit])
}

export function withinLimits(field: ObraDimension, meters: number): boolean {
  const limits = OBRA_LIMITS[field]
  return meters >= limits.min && meters <= limits.max
}

export function suggestionsFor(field: ObraDimension, value: number, unit: ObraInputUnit | null): ObraSuggestion[] {
  return ALTERNATIVES[unit ?? 'none']
    .map((candidate) => ({ value, unit: candidate, meters: toMeters(value, candidate) }))
    .filter((suggestion) => withinLimits(field, suggestion.meters))
}

function rangeError(dimension: ObraRawDimension, meters: number): ObraFieldError {
  const limits = OBRA_LIMITS[dimension.field]
  return {
    field: dimension.field,
    value: meters,
    said: dimension.said,
    min: limits.min,
    max: limits.max,
    reason: 'range',
    suggestions: suggestionsFor(dimension.field, dimension.value, dimension.unit),
  }
}

export function normalizeDimension(dimension: ObraRawDimension, kind: ObraKind | null): NormalizedDimension {
  const { field, value, unit, said } = dimension
  if (!Number.isFinite(value) || value <= 0) {
    return { meters: null, conversion: null, error: { field, value: Number.isFinite(value) ? value : null, said, min: OBRA_LIMITS[field].min, max: OBRA_LIMITS[field].max, reason: 'range', suggestions: [] } }
  }
  let meters: number
  let conversion: ObraConversion | null = null
  if (unit) {
    meters = toMeters(value, unit)
    if (unit !== 'm') conversion = { field, said, value, unit, meters, rule: unit }
  } else if (!Number.isInteger(value)) {
    meters = roundMeters(value)
    conversion = { field, said, value, unit: null, meters, rule: 'decimal' }
  } else if (dimension.pair && kind && SECTION_KINDS.includes(kind) && value >= SECTION_CM.min && value <= SECTION_CM.max) {
    meters = toMeters(value, 'cm')
    conversion = { field, said, value, unit: null, meters, rule: 'section' }
  } else {
    return {
      meters: null,
      conversion: null,
      error: { field, value, said, min: OBRA_LIMITS[field].min, max: OBRA_LIMITS[field].max, reason: 'ambiguous', suggestions: suggestionsFor(field, value, null) },
    }
  }
  if (!withinLimits(field, meters)) return { meters: null, conversion, error: rangeError(dimension, meters) }
  return { meters, conversion, error: null }
}

export function checkCount(count: number | null): ObraFieldError | null {
  const limits = OBRA_LIMITS.count
  if (count === null || !Number.isFinite(count)) return { field: 'count', value: null, said: null, min: limits.min, max: limits.max, reason: 'missing', suggestions: [] }
  if (!Number.isInteger(count)) return { field: 'count', value: count, said: null, min: limits.min, max: limits.max, reason: 'integer', suggestions: [] }
  if (count < limits.min || count > limits.max) return { field: 'count', value: count, said: null, min: limits.min, max: limits.max, reason: 'range', suggestions: [] }
  return null
}

import { classifyStatus, specTitle, type SpecStatus } from '@/lib/engineering/specs'
import type { FabricaData, FabricaSpec } from './data'

export const FABRICA_STATES = ['built', 'building', 'approved', 'provisional', 'draft', 'notes', 'unstated', 'other'] as const

export type FabricaState = (typeof FABRICA_STATES)[number]

const FROM_STATUS: Record<SpecStatus, FabricaState> = {
  built: 'built',
  building: 'building',
  approved: 'approved',
  draft: 'draft',
  proposal: 'draft',
  none: 'unstated',
  other: 'other',
}

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

export function specState(spec: Pick<FabricaSpec, 'main' | 'statusText' | 'outcome'>): FabricaState {
  if (!spec.main.endsWith('/spec.md')) return 'notes'
  const status = spec.statusText ? fold(spec.statusText) : ''
  if (/\bprovisional\b/.test(status)) return 'provisional'
  if (/\ben (curso|construccion)\b/.test(status)) return 'building'
  if (spec.outcome) return 'built'
  return FROM_STATUS[classifyStatus(spec.statusText)]
}

export type InventoryRow = {
  number: string
  slug: string
  title: string
  state: FabricaState
  wave: number | null
  lane: string | null
  file: string
}

export function inventoryRow(spec: FabricaSpec): InventoryRow {
  return {
    number: spec.number,
    slug: spec.slug,
    title: specTitle(spec.heading ? `# ${spec.heading}` : null, spec.slug),
    state: specState(spec),
    wave: spec.wave,
    lane: spec.lane,
    file: spec.main,
  }
}

export type InventoryGroup = { wave: number | null; rows: InventoryRow[] }

export function inventoryGroups(data: Pick<FabricaData, 'specs'>): InventoryGroup[] {
  const rows = data.specs.map(inventoryRow)
  const waves = [...new Set(rows.flatMap((row) => (row.wave === null ? [] : [row.wave])))].sort((a, b) => b - a)
  const groups: InventoryGroup[] = waves.map((wave) => ({ wave, rows: rows.filter((row) => row.wave === wave) }))
  const before = rows.filter((row) => row.wave === null)
  return before.length > 0 ? [...groups, { wave: null, rows: before }] : groups
}

export function stateCounts(rows: readonly InventoryRow[]): Array<{ state: FabricaState; count: number }> {
  return FABRICA_STATES.map((state) => ({ state, count: rows.filter((row) => row.state === state).length })).filter((item) => item.count > 0)
}

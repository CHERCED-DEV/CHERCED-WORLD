import { COTEJO_FAMILIES, COTEJO_SEVERITIES, type CotejoCounts, type CotejoFamily, type FabricaData, type FabricaSpec } from './data'
import { inventoryRow } from './state'

export type CotejoRow = {
  number: string
  title: string
  file: string
  profile: string | null
  counts: CotejoCounts
  total: number
  families: Array<{ family: CotejoFamily; total: number }>
}

export type CotejoFailure = { number: string; title: string; file: string; reason: string }

export type CotejoFamilyTotal = { family: CotejoFamily } & CotejoCounts & { total: number }

export type CotejoSummary = {
  reviewed: number
  failed: CotejoFailure[]
  clean: number
  totals: CotejoCounts & { total: number }
  families: CotejoFamilyTotal[]
  rows: CotejoRow[]
}

function sum(counts: CotejoCounts): number {
  return counts.error + counts.warning + counts.note
}

function rowOf(spec: FabricaSpec): CotejoRow | null {
  const review = spec.cotejo
  if (!review || 'failed' in review) return null
  const families = COTEJO_FAMILIES.flatMap((family) => {
    const counts = review.families[family]
    return counts ? [{ family, total: sum(counts) }] : []
  }).sort((x, y) => y.total - x.total || COTEJO_FAMILIES.indexOf(x.family) - COTEJO_FAMILIES.indexOf(y.family))
  return { number: spec.number, title: inventoryRow(spec).title, file: spec.main, profile: review.profile, counts: review.counts, total: sum(review.counts), families }
}

export function cotejoSummary(data: Pick<FabricaData, 'specs'>): CotejoSummary {
  const rows = data.specs.flatMap((spec) => {
    const row = rowOf(spec)
    return row ? [row] : []
  })
  const failed = data.specs.flatMap((spec) =>
    spec.cotejo && 'failed' in spec.cotejo ? [{ number: spec.number, title: inventoryRow(spec).title, file: spec.main, reason: spec.cotejo.failed }] : [],
  )
  const totals = { error: 0, warning: 0, note: 0, total: 0 }
  for (const row of rows) {
    for (const severity of COTEJO_SEVERITIES) totals[severity] += row.counts[severity]
    totals.total += row.total
  }
  const families = COTEJO_FAMILIES.map((family) => {
    const item = { family, error: 0, warning: 0, note: 0, total: 0 }
    for (const spec of data.specs) {
      const review = spec.cotejo
      const counts = review && !('failed' in review) ? review.families[family] : undefined
      if (!counts) continue
      for (const severity of COTEJO_SEVERITIES) item[severity] += counts[severity]
      item.total += sum(counts)
    }
    return item
  })
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total || COTEJO_FAMILIES.indexOf(a.family) - COTEJO_FAMILIES.indexOf(b.family))
  return { reviewed: rows.length, failed, clean: rows.filter((row) => row.total === 0).length, totals, families, rows }
}

export function familiesMatchCounts(spec: FabricaSpec): boolean {
  const review = spec.cotejo
  if (!review || 'failed' in review) return true
  const totals = { error: 0, warning: 0, note: 0 }
  for (const counts of Object.values(review.families)) {
    if (counts) for (const severity of COTEJO_SEVERITIES) totals[severity] += counts[severity]
  }
  return COTEJO_SEVERITIES.every((severity) => totals[severity] === review.counts[severity])
}

export function fragmentParts(fragment: string, term: string | null): Array<{ text: string; mark: boolean }> {
  if (!term) return [{ text: fragment, mark: false }]
  const index = fragment.toLowerCase().indexOf(term.toLowerCase())
  if (index < 0) return [{ text: fragment, mark: false }]
  return [
    { text: fragment.slice(0, index), mark: false },
    { text: fragment.slice(index, index + term.length), mark: true },
    { text: fragment.slice(index + term.length), mark: false },
  ].filter((part) => part.text.length > 0)
}

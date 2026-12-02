import { describe, expect, it } from 'vitest'
import type { FabricaSpec } from '@/lib/fabrica/data'
import { cotejoSummary, familiesMatchCounts, fragmentParts } from '@/lib/fabrica/cotejo'

const HASH = 'a'.repeat(64)

function spec(number: string, cotejo: FabricaSpec['cotejo'], main = `specs/${number}-demo/spec.md`): FabricaSpec {
  return { number, slug: 'demo', main, heading: `${number} — Demo ${number}`, statusText: null, outcome: false, wave: null, lane: null, cotejo }
}

const SPECS: FabricaSpec[] = [
  spec('041', { profile: 'cherced', units: 10, counts: { error: 0, warning: 3, note: 1 }, families: { glossary: { error: 0, warning: 2, note: 0 }, language: { error: 0, warning: 1, note: 0 }, structure: { error: 0, warning: 0, note: 1 } }, hash: HASH }),
  spec('044', { profile: 'cherced', units: 12, counts: { error: 2, warning: 1, note: 0 }, families: { ids: { error: 2, warning: 0, note: 0 }, glossary: { error: 0, warning: 1, note: 0 } }, hash: HASH }),
  spec('045', { profile: null, units: 3, counts: { error: 0, warning: 0, note: 0 }, families: {}, hash: HASH }),
  spec('051', { failed: "Cannot read properties of undefined (reading 'line')" }),
  spec('014', null, 'specs/014-demo/propuesta.md'),
]

describe('Cotejo sobre las specs del sitio (FR-5212, FR-5214)', () => {
  it('suma por severidad solo las specs revisadas, y cuenta las limpias', () => {
    const summary = cotejoSummary({ specs: SPECS })
    expect(summary.reviewed).toBe(3)
    expect(summary.clean).toBe(1)
    expect(summary.totals).toEqual({ error: 2, warning: 4, note: 1, total: 7 })
  })

  it('suma por familia y severidad, de la familia con más hallazgos a la de menos', () => {
    const { families } = cotejoSummary({ specs: SPECS })
    expect(families).toEqual([
      { family: 'glossary', error: 0, warning: 3, note: 0, total: 3 },
      { family: 'ids', error: 2, warning: 0, note: 0, total: 2 },
      { family: 'structure', error: 0, warning: 0, note: 1, total: 1 },
      { family: 'language', error: 0, warning: 1, note: 0, total: 1 },
    ])
  })

  it('cada fila trae sus severidades y sus familias ordenadas, con el título limpio', () => {
    const row = cotejoSummary({ specs: SPECS }).rows.find((item) => item.number === '041')!
    expect(row).toMatchObject({ title: 'Demo 041', profile: 'cherced', total: 4, counts: { error: 0, warning: 3, note: 1 } })
    expect(row.families).toEqual([
      { family: 'glossary', total: 2 },
      { family: 'structure', total: 1 },
      { family: 'language', total: 1 },
    ])
  })

  it('una spec en la que Cotejo falla sale aparte con su motivo y no cuenta como cero hallazgos', () => {
    const summary = cotejoSummary({ specs: SPECS })
    expect(summary.failed).toEqual([{ number: '051', title: 'Demo 051', file: 'specs/051-demo/spec.md', reason: "Cannot read properties of undefined (reading 'line')" }])
    expect(summary.rows.map((row) => row.number)).toEqual(['041', '044', '045'])
  })

  it('las familias de una spec suman lo mismo que sus severidades', () => {
    expect(SPECS.every(familiesMatchCounts)).toBe(true)
    expect(familiesMatchCounts(spec('099', { profile: null, units: 1, counts: { error: 1, warning: 0, note: 0 }, families: {}, hash: HASH }))).toBe(false)
  })
})

describe('el término señalado dentro del fragmento (FR-5213)', () => {
  it('marca la primera aparición sin importar mayúsculas', () => {
    expect(fragmentParts('y, si aplica, «reemplaza a».', 'si aplica')).toEqual([
      { text: 'y, ', mark: false },
      { text: 'si aplica', mark: true },
      { text: ', «reemplaza a».', mark: false },
    ])
    expect(fragmentParts('El MCP responde', 'mcp')).toEqual([
      { text: 'El ', mark: false },
      { text: 'MCP', mark: true },
      { text: ' responde', mark: false },
    ])
  })

  it('sin término o si no aparece, el fragmento va entero', () => {
    expect(fragmentParts('texto', null)).toEqual([{ text: 'texto', mark: false }])
    expect(fragmentParts('texto', 'otro')).toEqual([{ text: 'texto', mark: false }])
  })
})

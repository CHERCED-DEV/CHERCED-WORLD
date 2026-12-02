import { describe, expect, it } from 'vitest'
import type { FabricaSpec } from '@/lib/fabrica/data'
import { inventoryGroups, inventoryRow, specState, stateCounts } from '@/lib/fabrica/state'

function spec(overrides: Partial<FabricaSpec>): FabricaSpec {
  return {
    number: '099',
    slug: 'demo',
    main: 'specs/099-demo/spec.md',
    heading: '099 — Demo',
    statusText: null,
    outcome: false,
    wave: null,
    lane: null,
    cotejo: null,
    ...overrides,
  }
}

describe('estado de cada spec con reglas fijas (FR-5209)', () => {
  it('sin spec.md, «notas», aunque tenga línea de estado', () => {
    expect(specState(spec({ main: 'specs/014-gestor/propuesta.md', statusText: 'construida' }))).toBe('notes')
  })

  it('«provisional» y «en curso» mandan sobre «Cómo quedó»', () => {
    expect(specState(spec({ statusText: 'provisional, 29 de noviembre de 2026', outcome: true }))).toBe('provisional')
    expect(specState(spec({ statusText: 'en curso. Aprobada el 26 de noviembre; la fase A está construida', outcome: true }))).toBe('building')
    expect(specState(spec({ statusText: 'en construcción, pendiente de revisión' }))).toBe('building')
  })

  it('con «Cómo quedó», construida, aunque su línea diga borrador', () => {
    expect(specState(spec({ statusText: 'borrador para aprobación del autor. Nada se implementa sin su visto bueno', outcome: true }))).toBe('built')
  })

  it('sin «Cómo quedó», lo que diga su línea de estado, con el clasificador del tablero de la 045', () => {
    expect(specState(spec({ statusText: 'construida el 2026-11-14 con los valores por defecto' }))).toBe('built')
    expect(specState(spec({ statusText: 'Implementado en la lane; pendiente de las respuestas del autor' }))).toBe('built')
    expect(specState(spec({ statusText: 'aprobada por el autor' }))).toBe('approved')
    expect(specState(spec({ statusText: 'Draft' }))).toBe('draft')
    expect(specState(spec({ statusText: 'Draft, aprobado en boceto por el autor' }))).toBe('draft')
    expect(specState(spec({ statusText: null }))).toBe('unstated')
    expect(specState(spec({ statusText: 'en pausa' }))).toBe('other')
  })
})

describe('filas y grupos del inventario (FR-5208)', () => {
  it('el título sale del encabezado sin el número ni el prefijo de la plantilla', () => {
    expect(inventoryRow(spec({ heading: '051 — Forja: de la spec de una prueba técnica a una solución probada' })).title).toBe('Forja: de la spec de una prueba técnica a una solución probada')
    expect(inventoryRow(spec({ heading: 'Feature Specification: Evolutivo CHERCED-WORLD 2026' })).title).toBe('Evolutivo CHERCED-WORLD 2026')
    expect(inventoryRow(spec({ heading: 'Spec 017 · Cuentas e ingreso con Google' })).title).toBe('Cuentas e ingreso con Google')
    expect(inventoryRow(spec({ heading: null, slug: 'sin-titulo' })).title).toBe('sin titulo')
  })

  it('agrupa por ola, de la más nueva a la más vieja, y deja al final las que no tienen ola', () => {
    const groups = inventoryGroups({
      specs: [
        spec({ number: '001', wave: null }),
        spec({ number: '042', wave: 1, lane: 'L1' }),
        spec({ number: '043', wave: 2, lane: 'L4' }),
        spec({ number: '044', wave: 1, lane: 'L2' }),
      ],
    })
    expect(groups.map((group) => [group.wave, group.rows.map((row) => row.number)])).toEqual([
      [2, ['043']],
      [1, ['042', '044']],
      [null, ['001']],
    ])
  })

  it('cuenta las specs por estado, sin estados vacíos', () => {
    const rows = [spec({ outcome: true }), spec({ outcome: true }), spec({ statusText: 'Draft' })].map(inventoryRow)
    expect(stateCounts(rows)).toEqual([
      { state: 'built', count: 2 },
      { state: 'draft', count: 1 },
    ])
  })
})

import { describe, expect, it } from 'vitest'
import { FLOW_HUMAN_STEPS, FLOW_STEPS, flowCells } from '@/lib/fabrica/flow'

describe('los nueve pasos del flujo (FR-5202, FR-5203)', () => {
  it('van en el orden del pedido a main', () => {
    expect(FLOW_STEPS).toEqual(['pedido', 'spec', 'aprobacion', 'base', 'lineas', 'integracion', 'verificacion', 'dev', 'main'])
  })

  it('se dibujan en serpentina de tres por tres: cada paso queda junto al siguiente', () => {
    const cells = flowCells()
    expect(cells.map((cell) => [cell.row, cell.column])).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 1],
      [1, 0],
      [2, 0],
      [2, 1],
      [2, 2],
    ])
    for (let index = 1; index < cells.length; index += 1) {
      const a = cells[index - 1]!
      const b = cells[index]!
      expect(Math.abs(a.row - b.row) + Math.abs(a.column - b.column), `${a.step} → ${b.step}`).toBe(1)
    }
  })

  it('la aprobación y main son las decisiones del autor', () => {
    expect([...FLOW_HUMAN_STEPS]).toEqual(['aprobacion', 'main'])
  })
})

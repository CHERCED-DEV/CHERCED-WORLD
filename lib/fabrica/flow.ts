export const FLOW_STEPS = ['pedido', 'spec', 'aprobacion', 'base', 'lineas', 'integracion', 'verificacion', 'dev', 'main'] as const

export type FlowStep = (typeof FLOW_STEPS)[number]

export const FLOW_COLUMNS = 3

export type FlowCell = { step: FlowStep; index: number; row: number; column: number }

export function flowCells(steps: readonly FlowStep[] = FLOW_STEPS, columns = FLOW_COLUMNS): FlowCell[] {
  return steps.map((step, index) => {
    const row = Math.floor(index / columns)
    const offset = index % columns
    return { step, index, row, column: row % 2 === 0 ? offset : columns - 1 - offset }
  })
}

export const FLOW_HUMAN_STEPS: ReadonlySet<FlowStep> = new Set(['aprobacion', 'main'])

export const FLOW_PARALLEL_STEP: FlowStep = 'lineas'

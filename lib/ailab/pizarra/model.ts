export const PIZARRA_MODES = ['lww', 'occ'] as const

export type PizarraMode = (typeof PIZARRA_MODES)[number]

export const PIZARRA_AGENTS = ['planificador', 'redactor', 'critico'] as const

export type PizarraAgent = (typeof PIZARRA_AGENTS)[number]

export const PIZARRA_STATES = ['por-hacer', 'en-curso', 'revision', 'hecha'] as const

export type PizarraState = (typeof PIZARRA_STATES)[number]

export type PizarraAporte = { id: string; autor: PizarraAgent }

export type PizarraCard = { id: string; estado: PizarraState; aportes: readonly PizarraAporte[]; autor: PizarraAgent }

export type PizarraIntent =
  | { kind: 'crear'; card: string; aporte: string; estado: PizarraState }
  | { kind: 'aportar'; card: string; aporte: string; to?: PizarraState; from?: readonly PizarraState[] }
  | { kind: 'aprobar'; card: string; aporte: string }

export type PizarraRange = readonly [number, number]

export type PizarraAgentPlan = { start: number; think: PizarraRange; pause: PizarraRange; steps: readonly PizarraIntent[] }

export type PizarraScript = {
  agents: Readonly<Record<PizarraAgent, PizarraAgentPlan>>
  merge: PizarraRange
  network: number
  maxRetries: number
}

export const PIZARRA_ID = /^[a-z][a-z0-9-]{0,39}$/

export const PIZARRA_APORTES_MAX = 40

export function isPizarraAgent(value: unknown): value is PizarraAgent {
  return typeof value === 'string' && (PIZARRA_AGENTS as readonly string[]).includes(value)
}

export function isPizarraState(value: unknown): value is PizarraState {
  return typeof value === 'string' && (PIZARRA_STATES as readonly string[]).includes(value)
}

export function isPizarraMode(value: unknown): value is PizarraMode {
  return typeof value === 'string' && (PIZARRA_MODES as readonly string[]).includes(value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseAporte(value: unknown): PizarraAporte | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || !PIZARRA_ID.test(value.id) || !isPizarraAgent(value.autor)) return null
  return { id: value.id, autor: value.autor }
}

export function parseCardBody(value: unknown, id: string): PizarraCard | null {
  if (!isRecord(value)) return null
  if (value.id !== undefined && value.id !== id) return null
  if (!isPizarraState(value.estado) || !isPizarraAgent(value.autor)) return null
  if (!Array.isArray(value.aportes) || value.aportes.length > PIZARRA_APORTES_MAX) return null
  const aportes: PizarraAporte[] = []
  for (const item of value.aportes) {
    const aporte = parseAporte(item)
    if (!aporte || aportes.some((known) => known.id === aporte.id)) return null
    aportes.push(aporte)
  }
  return { id, estado: value.estado, aportes, autor: value.autor }
}

export function hasAporte(card: PizarraCard, id: string): boolean {
  return card.aportes.some((aporte) => aporte.id === id)
}

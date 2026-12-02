import { arenaStation } from '@/content/ailab/arena/station'
import { cotejoStation } from '@/content/ailab/cotejo/station'
import { gatesStation } from '@/content/ailab/gates/station'
import { kbStation } from '@/content/ailab/kb/station'
import { pizarraStation } from '@/content/ailab/pizarra/station'
import { professionsStation } from '@/content/ailab/professions/station'
import { pymeStation } from '@/content/ailab/pyme/station'
import { visorStation } from '@/content/ailab/visor/station'
import { engineeringStation } from '@/content/engineering/station'
import { fabricaStation } from '@/content/fabrica/station'
import { mcpStation } from '@/content/mcp/station'
import { coreStations, extraStations } from './core'
import type { RouteProof, RouteStation } from './stations'

export const routeStations: readonly RouteStation[] = [...coreStations, ...extraStations, mcpStation, engineeringStation, arenaStation, gatesStation, cotejoStation, kbStation, pymeStation, professionsStation, fabricaStation, pizarraStation, visorStation]

export const coreRoute: Readonly<Record<RouteProof, string>> = {
  1: 'agente-en-vivo',
  2: 'encaje-y-pitch',
  3: 'codigo-real',
  4: 'tablero-en-numeros',
}

export { routeGuides, type RouteGuide, type RouteGuideLink } from './core'
export { ROUTE_PROOFS, routeStationSchema, type RouteProof, type RouteStation } from './stations'

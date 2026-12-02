import { describe, expect, it } from 'vitest'
import { FABRICA_EVIDENCE_TEXT, FABRICA_STATION_ID, fabricaStation } from '@/content/fabrica/station'
import { coreRoute, routeStations } from '@/content/ailab/route'
import { routeStationSchema } from '@/content/ailab/route/stations'
import { routeRegistryProblems } from '@/lib/ailab/route/registry'
import { FABRICA_PATH } from '@/lib/fabrica/paths'
import { registryEnv } from '../route/support'

describe('estación «Así se construye» para la ruta de 10 minutos (052, contrato de la 042, FR-5219)', () => {
  it('prueba 4 que también demuestra la 3, dos minutos y tres pasos en ES y EN que llevan a la página', () => {
    expect(routeStationSchema.parse(fabricaStation)).toEqual(fabricaStation)
    expect(fabricaStation).toMatchObject({ id: FABRICA_STATION_ID, proof: 4, alsoProves: [3], minutes: 2, spec: '052', href: FABRICA_PATH })
    expect(fabricaStation.steps).toHaveLength(3)
    expect(fabricaStation.steps.map((step) => step.es).join(' ')).toMatch(/diagrama[\s\S]*línea de tiempo[\s\S]*Cotejo/)
    expect(fabricaStation.steps.map((step) => step.en).join(' ')).toMatch(/diagram[\s\S]*timeline[\s\S]*Cotejo/)
  })

  it('cuando el integrador la sume con sus textos de evidencia, el registro no tendrá problemas', () => {
    const env = registryEnv()
    expect(env.pages.has(FABRICA_PATH)).toBe(true)
    expect(Object.keys(FABRICA_EVIDENCE_TEXT).sort()).toEqual([...fabricaStation.evidence].sort())
    for (const text of Object.values(FABRICA_EVIDENCE_TEXT)) {
      expect(text.es.trim()).not.toBe('')
      expect(text.en.trim()).not.toBe('')
    }
    const withStation = routeStations.some((station) => station.id === FABRICA_STATION_ID) ? routeStations : [...routeStations, fabricaStation]
    const evidence = new Set([...env.evidence, ...Object.keys(FABRICA_EVIDENCE_TEXT)])
    expect(routeRegistryProblems(withStation, coreRoute, { ...env, evidence })).toEqual([])
  })
})

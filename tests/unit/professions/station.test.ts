import { describe, expect, it } from 'vitest'
import { labCardId } from '@/components/ailab/shell/LabCard'
import { PROFESSIONS_EVIDENCE_TEXT, PROFESSIONS_STATION_ID, professionsStation } from '@/content/ailab/professions/station'
import { ROUTE_STEPS_MAX, routeStationSchema } from '@/content/ailab/route/stations'

describe('estación «Un oficio, un plugin» para la ruta de 10 minutos (049, contrato de la 042)', () => {
  it('prueba 2 sin alsoProves, dos minutos, tres pasos en ES y EN y el ancla de la tarjeta O1', () => {
    expect(routeStationSchema.parse(professionsStation)).toEqual(professionsStation)
    expect(professionsStation).toMatchObject({ id: PROFESSIONS_STATION_ID, proof: 2, minutes: 2, spec: '049', href: `/ai-lab#${labCardId('O1')}` })
    expect(professionsStation.alsoProves).toBeUndefined()
    expect(professionsStation.title.es).toBe('Un oficio, un plugin: la abogada y el ingeniero')
    expect(professionsStation.steps).toHaveLength(3)
    expect(professionsStation.steps.length).toBeLessThanOrEqual(ROUTE_STEPS_MAX)
  })

  it('trae el texto de su evidencia en ES y EN para el registro (del integrador)', () => {
    for (const id of professionsStation.evidence) {
      const text = PROFESSIONS_EVIDENCE_TEXT[id as keyof typeof PROFESSIONS_EVIDENCE_TEXT]
      expect(text.es.trim(), id).not.toBe('')
      expect(text.en.trim(), id).not.toBe('')
    }
  })
})

import { describe, expect, it } from 'vitest'
import { labCardId } from '@/components/ailab/shell/LabCard'
import { PIZARRA_CODE_HREF, PIZARRA_EVIDENCE_TEXT, pizarraStation } from '@/content/ailab/pizarra/station'
import { isExternalHref, ROUTE_STEPS_MAX, routeStationSchema } from '@/content/ailab/route/stations'

describe('estación «Tres agentes, una pizarra» para la ruta de 10 minutos (053, FR-5348, contrato de la 042)', () => {
  it('prueba 1 que también suma a la 3, dos minutos, cuatro pasos en ES y EN y el ancla de la tarjeta A14', () => {
    expect(routeStationSchema.parse(pizarraStation)).toEqual(pizarraStation)
    expect(pizarraStation).toMatchObject({ id: 'pizarra', proof: 1, alsoProves: [3], minutes: 2, spec: '053', href: `/ai-lab#${labCardId('A14')}` })
    expect(pizarraStation.steps).toHaveLength(ROUTE_STEPS_MAX)
    expect(pizarraStation.title.es).toBe('Tres agentes, una pizarra: el 409 a la vista')
    expect(isExternalHref(PIZARRA_CODE_HREF)).toBe(true)
  })

  it('trae el texto de su evidencia en ES y EN para el registro (del integrador)', () => {
    for (const id of pizarraStation.evidence.filter((item) => item !== 'github-lines')) {
      const text = PIZARRA_EVIDENCE_TEXT[id as keyof typeof PIZARRA_EVIDENCE_TEXT]
      expect(text.es.trim(), id).not.toBe('')
      expect(text.en.trim(), id).not.toBe('')
    }
  })
})

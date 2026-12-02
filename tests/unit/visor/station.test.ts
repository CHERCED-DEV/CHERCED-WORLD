import { describe, expect, it } from 'vitest'
import { routeStations } from '@/content/ailab/route'
import { isExternalHref, ROUTE_STEPS_MAX, routeStationSchema } from '@/content/ailab/route/stations'
import { VISOR_CODE_HREF, VISOR_EVIDENCE_TEXT, VISOR_STATION_ID, visorStation } from '@/content/ailab/visor/station'

describe('estación «Rómpelo con HTML» para la ruta de 10 minutos (054, contrato de la 042)', () => {
  it('prueba 3 que también suma a la 1, tres minutos, cuatro pasos en ES y EN y el ancla de la tarjeta A8', () => {
    expect(routeStationSchema.parse(visorStation)).toEqual(visorStation)
    expect(visorStation).toMatchObject({ id: 'visor-html', proof: 3, alsoProves: [1], minutes: 3, spec: '054', href: '/ai-lab#lab-a8' })
    expect(visorStation.steps.length).toBeLessThanOrEqual(ROUTE_STEPS_MAX)
    expect(isExternalHref(VISOR_CODE_HREF)).toBe(true)
  })

  it('el integrador la sumó al registro una sola vez, sin chocar con otro id', () => {
    expect(routeStations.filter((station) => station.id === VISOR_STATION_ID)).toEqual([visorStation])
  })

  it('trae el texto de su evidencia en ES y EN para el registro (del integrador)', () => {
    for (const id of visorStation.evidence.filter((item) => item !== 'github-lines')) {
      const text = VISOR_EVIDENCE_TEXT[id as keyof typeof VISOR_EVIDENCE_TEXT]
      expect(text.es.trim(), id).not.toBe('')
      expect(text.en.trim(), id).not.toBe('')
    }
  })
})

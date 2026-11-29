import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PymeEvals } from '@/components/ailab/pyme/PymeEvals'
import { PYME_CODE_HREF, PYME_EVIDENCE_TEXT, pymeStation } from '@/content/ailab/pyme/station'
import { isExternalHref, ROUTE_STEPS_MAX, routeStationSchema } from '@/content/ailab/route/stations'
import en from '@/content/i18n/en/pyme.json'
import es from '@/content/i18n/es/pyme.json'

describe('estación «Sé el dueño» para la ruta de 10 minutos (050, contrato de la 042)', () => {
  it('prueba 1 que también suma a la 2, tres minutos, cuatro pasos en ES y EN y el ancla de la tarjeta B1', () => {
    expect(routeStationSchema.parse(pymeStation)).toEqual(pymeStation)
    expect(pymeStation).toMatchObject({ id: 'pyme', proof: 1, alsoProves: [2], minutes: 3, spec: '050', href: '/ai-lab#lab-b1' })
    expect(pymeStation.steps.length).toBeLessThanOrEqual(ROUTE_STEPS_MAX)
    expect(pymeStation.title.es).toBe('Sé el dueño: un cliente pide y tú apruebas')
    expect(isExternalHref(PYME_CODE_HREF)).toBe(true)
  })

  it('trae el texto de su evidencia en ES y EN para el registro (del integrador)', () => {
    for (const id of pymeStation.evidence.filter((item) => item !== 'github-lines')) {
      const text = PYME_EVIDENCE_TEXT[id as keyof typeof PYME_EVIDENCE_TEXT]
      expect(text.es.trim(), id).not.toBe('')
      expect(text.en.trim(), id).not.toBe('')
    }
  })
})

describe('el resumen de evals en la tarjeta', () => {
  it('sin corridas reales lo dice, y con una muestra la última', () => {
    expect(renderToStaticMarkup(createElement(PymeEvals, { lang: 'es', history: { runs: [] } }))).toContain(es['pyme.evals.none'])
    const run = {
      id: 'r1',
      at: '2026-12-01T15:00:00.000Z',
      battery: '050-v1',
      provider: 'gemini',
      model: 'gemini-3.8-flash',
      simulated: false,
      cases: 40,
      passed: 39,
      blockingFailed: 0,
      byKind: {} as never,
      failures: [],
      costUsd: 0.4,
      costCop: 1319,
      pricesCheckedAt: '2026-11-27',
    }
    const html = renderToStaticMarkup(createElement(PymeEvals, { lang: 'en', history: { runs: [run] } }))
    expect(html).toContain('39 of 40 cases')
    expect(html).toContain('Blocking cases failed: 0')
    expect(en['pyme.evals.title']).not.toBe('')
  })
})

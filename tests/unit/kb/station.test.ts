import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KbEvals } from '@/components/ailab/kb/KbEvals'
import es from '@/content/i18n/es/kb.json'
import { KB_BATTERY } from '@/content/ailab/kb/evals/battery'
import { pregeneratedFor } from '@/content/ailab/kb/pregenerated'
import { KB_CODE_HREF, KB_EVIDENCE_TEXT, KB_STATION_ID, kbStation } from '@/content/ailab/kb/station'
import { isExternalHref, ROUTE_STEPS_MAX, routeStationSchema } from '@/content/ailab/route/stations'
import { appendKbNote, kbActaSummary } from '@/lib/ai/kb/acta'
import { ROUTE_NOTE_MAX } from '@/lib/ailab/route/progress'

describe('estación «Pregúntale a una empresa y trata de engañarla» (048, contrato de la 042)', () => {
  it('prueba 2 que también demuestra la 1, dos minutos, tres pasos en ES y EN y el ancla de la tarjeta K1', () => {
    expect(routeStationSchema.parse(kbStation)).toEqual(kbStation)
    expect(kbStation).toMatchObject({ id: KB_STATION_ID, proof: 2, alsoProves: [1], minutes: 2, spec: '048', href: '/ai-lab#lab-k1' })
    expect(kbStation.title.es).toBe('Pregúntale a una empresa y trata de engañarla')
    expect(kbStation.steps).toHaveLength(3)
    expect(kbStation.steps.length).toBeLessThanOrEqual(ROUTE_STEPS_MAX)
    expect(isExternalHref(KB_CODE_HREF)).toBe(true)
  })

  it('trae el texto de su evidencia en ES y EN para el registro (del integrador)', () => {
    for (const id of kbStation.evidence) {
      const text = KB_EVIDENCE_TEXT[id as keyof typeof KB_EVIDENCE_TEXT]
      expect(text.es.trim(), id).not.toBe('')
      expect(text.en.trim(), id).not.toBe('')
    }
  })
})

describe('lo que se lleva al acta', () => {
  it('resume pregunta, confianza con causa, fuentes, citas descartadas y costo, sin pasar del largo de una nota', () => {
    const entry = pregeneratedFor('es', 'garantia-bateria')!
    const summary = kbActaSummary({ question: entry.question, answer: entry.answer, template: es['kb.acta.summary'], confidence: 'Media', cause: 'conflicto entre documentos', usd: '0' })
    expect(summary).toBe(
      'Base de conocimiento (048): «¿Cuánto dura la garantía de la batería?». Confianza Media (conflicto entre documentos); 2 fuentes: Preguntas frecuentes de clientes; Política de garantía de baterías; 0 citas descartadas; 0 USD.',
    )
    expect(summary.length).toBeLessThanOrEqual(ROUTE_NOTE_MAX)
    expect(appendKbNote('Lo que anoté yo.', summary)).toBe(`Lo que anoté yo.\n\n${summary}`)
    expect(appendKbNote(`Lo que anoté yo.\n\n${summary}`, summary)).toBe(`Lo que anoté yo.\n\n${summary}`)
    expect(appendKbNote('x'.repeat(600), summary).length).toBeLessThanOrEqual(ROUTE_NOTE_MAX)
  })

  it('la tarjeta dice cuántos casos tiene la batería y que aún no hay corrida real', () => {
    const html = renderToStaticMarkup(createElement(KbEvals, { lang: 'es' }))
    expect(html).toContain('data-cw-kb-evals="ninguna"')
    expect(html).toContain(`La batería tiene ${KB_BATTERY.length} casos en español e inglés; todavía no hay una corrida real.`)
  })
})

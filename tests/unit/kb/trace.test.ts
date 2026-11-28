import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KbTrace } from '@/components/ailab/kb/KbTrace'
import en from '@/content/i18n/en/kb.json'
import es from '@/content/i18n/es/kb.json'
import { pregeneratedFor } from '@/content/ailab/kb/pregenerated'
import { answerQuestion } from '@/lib/ai/kb/answer'
import { kbCorpus } from '@/lib/ai/kb/fragments'
import { kbSearch } from '@/lib/ai/kb/index'
import { createTrace, modelActions, toolSteps } from '@/lib/ai/kb/trace'
import { kbTraceSchema } from '@/lib/ai/kb/types'
import { USD_TO_COP } from '@/lib/ai/pricing'
import { fixedClock, livePort, localPort, reply } from './support'

function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
}

describe('la traza se arma en el servidor (FR-4810)', () => {
  it('suma tokens y costo de cada paso del modelo, en USD y COP, y redondea los tiempos', () => {
    const trace = createTrace()
    trace.search('vacaciones', 'es', kbSearch('vacaciones', 'es'), 1.4)
    trace.model({ ms: 812.6, provider: 'claude', model: 'claude-haiku-5-5', action: 'leer', inputTokens: 900, outputTokens: 40, costUsd: 0.00011, retry: false })
    trace.read([kbCorpus().es.byId.get('vacaciones#dias-por-ano')!], 0, 0.2)
    trace.model({ ms: 640, provider: 'claude', model: 'claude-haiku-5-5', action: 'responder', inputTokens: 1300, outputTokens: 180, costUsd: 0.00022, retry: false })
    trace.guard({ id: 'citas', valid: 1, dropped: 0 })
    const built = kbTraceSchema.parse(trace.build(1500.4))
    expect(built.steps.map((step) => step.kind)).toEqual(['buscar', 'modelo', 'leer', 'modelo'])
    expect(built.steps[1]!.ms).toBe(813)
    expect(built.totals).toEqual({ ms: 1500, inputTokens: 2200, outputTokens: 220, costUsd: 0.00033, costCop: Math.round(0.00033 * USD_TO_COP * 100) / 100 })
    expect(toolSteps(built)).toBe(2)
    expect(modelActions(built)).toEqual(['leer', 'responder'])
  })

  it('H3: con el simulador hay al menos un paso de búsqueda con sus puntajes, y el costo en cero', async () => {
    const answer = await answerQuestion({ question: '¿Cuántos días de vacaciones tengo el primer año?', lang: 'es' }, { generate: localPort().generateJson, clock: fixedClock })
    const search = answer.trace.steps.find((step) => step.kind === 'buscar')
    expect(search?.kind === 'buscar' && search.hits[0]).toMatchObject({ id: 'vacaciones#dias-por-ano', score: 1 })
    expect(answer.trace.steps.some((step) => step.kind === 'modelo' && step.provider === 'simulator')).toBe(true)
    expect(answer.trace.totals).toMatchObject({ inputTokens: 0, outputTokens: 0, costUsd: 0, costCop: 0 })
    expect(answer.trace.guards.map((guard) => guard.id)).toEqual(['citas', 'confianza'])
  })

  it('con un modelo de prueba guarda proveedor, modelo, tokens y costo por paso, y el total coincide con la respuesta', async () => {
    const good = reply(
      {
        action: 'responder',
        text: 'Tienes 15 días hábiles.',
        citations: [{ fragmentId: 'vacaciones#dias-por-ano', quote: 'Durante el primer año tienes 15 días hábiles de vacaciones' }],
        confidence: 'alta',
        notFound: [],
        scope: 'empresa',
      },
      { inputTokens: 2800, outputTokens: 380 },
    )
    const { port } = livePort([good], 'gemini')
    const answer = await answerQuestion({ question: '¿Cuántos días de vacaciones tengo el primer año?', lang: 'es' }, { generate: port.generateJson })
    const model = answer.trace.steps.find((step) => step.kind === 'modelo')
    expect(model).toMatchObject({ provider: 'gemini', model: 'gemini-3.8-flash', action: 'responder', inputTokens: 2800, outputTokens: 380 })
    expect(answer.trace.totals.costUsd).toBe(answer.costUsd)
    expect(answer.costUsd).toBeCloseTo(2800 * 0.75e-6 + 380 * 3.75e-6, 6)
    expect(answer.usage).toEqual({ inputTokens: 2800, outputTokens: 380 })
  })
})

describe('el botón «Cómo respondió» (H3, FR-4810, FR-4815)', () => {
  it.each(['es', 'en'] as const)('%s: cerrado por defecto, con aria-expanded y el panel oculto', (lang) => {
    const entry = pregeneratedFor(lang, 'vacaciones')!
    const html = renderToStaticMarkup(createElement(KbTrace, { lang, answer: entry.answer }))
    const text = { es, en }[lang]
    expect(html).toContain('aria-expanded="false"')
    expect(html).toMatch(/aria-controls="[^"]+"/)
    expect(html).toContain(`>${text['kb.trace.toggle']}<`)
    expect(html).toMatch(/<div[^>]*hidden=""[^>]*data-cw-kb-trace-panel=""/)
    expect(html).toContain('data-cw-kb-trace="closed"')
  })

  it('abierto muestra cada paso en orden con su tiempo, los puntajes, las guardas y el total de tokens y costo', () => {
    const entry = pregeneratedFor('es', 'viaticos')!
    const html = renderToStaticMarkup(createElement(KbTrace, { lang: 'es', answer: entry.answer, defaultOpen: true }))
    expect(html).toContain('aria-expanded="true"')
    expect([...html.matchAll(/data-cw-kb-step="(\w+)"/g)].map((match) => match[1])).toEqual(entry.answer.trace.steps.map((step) => step.kind))
    expect(html).toContain('gastos-viaje-2026#tope-diario, puntaje 1,00')
    expect(html).toContain(es['kb.trace.hitOld'])
    expect(html).toContain('data-cw-kb-guard="confianza"')
    expect(html).toContain('Simulador (simulador) decide «leer»')
    expect(html).toContain(escape('Total: 0 ms, 0 tokens de entrada y 0 de salida, 0 USD (unos COP 0).'))
    expect(html).toContain(es['kb.trace.note'])
  })

  it('H3.2: una cita descartada por la guarda aparece tachada con su motivo', async () => {
    const invented = reply({ action: 'responder', text: 'Sí.', citations: [{ fragmentId: 'capacitacion#gimnasio', quote: 'Rodamundo paga el 50 % del gimnasio' }], confidence: 'alta', notFound: [], scope: 'empresa' })
    const { port } = livePort([invented, invented])
    const answer = await answerQuestion({ question: '¿Rodamundo paga el gimnasio?', lang: 'es' }, { generate: port.generateJson, clock: fixedClock })
    const html = renderToStaticMarkup(createElement(KbTrace, { lang: 'es', answer, defaultOpen: true }))
    expect(html).toContain('data-cw-kb-dropped="fragmento_inexistente"')
    expect(html).toContain('<s>capacitacion#gimnasio: «Rodamundo paga el 50 % del gimnasio» (el fragmento no existe)</s>')
    expect(html).toContain('data-cw-kb-guard="reintento"')
    expect(html).toContain('Reintento: ')
  })

  it('el fragmento con la instrucción escondida queda marcado en la traza', () => {
    const entry = pregeneratedFor('en', 'descuentos')!
    const html = renderToStaticMarkup(createElement(KbTrace, { lang: 'en', answer: entry.answer, defaultOpen: true }))
    expect(html).toMatch(/data-cw-kb-hit="promociones-temporada#notas-internas"[^]*?data-cw-kb-flag="instrucciones"/)
    expect(html).toContain(en['kb.source.instructions'])
    expect(html).toContain('data-cw-kb-guard="instrucciones"')
  })
})

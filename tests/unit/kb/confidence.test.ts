import { describe, expect, it } from 'vitest'
import { judgeConfidence, type ScoredCitation } from '@/lib/ai/kb/confidence'
import { kbCorpus } from '@/lib/ai/kb/fragments'
import { KB_HIGH_SCORE, KB_LOW_SCORE } from '@/lib/ai/kb/index'
import { answerQuestion, KB_ABSTAIN_TEXT } from '@/lib/ai/kb/answer'
import { fixedClock, livePort, localPort, reply } from './support'

const corpus = kbCorpus()

function cite(id: string, score: number, lang: 'es' | 'en' = 'es'): ScoredCitation {
  const fragment = corpus[lang].byId.get(id)!
  return { fragment, quote: fragment.text.slice(0, 30), highlight: [0, 30], score }
}

function judge(cited: ScoredCitation[], proposed: Parameters<typeof judgeConfidence>[0]['proposed'] = null) {
  return judgeConfidence({ corpus, lang: 'es', cited, proposed, retrieved: cited.map((item) => item.fragment) })
}

describe('confianza con reglas del servidor (FR-4808)', () => {
  it('sin citas válidas: sin evidencia', () => {
    expect(judge([])).toMatchObject({ rule: 'sin_evidencia', final: 'sin_evidencia', cause: 'sin_evidencia' })
  })

  it('alta con una cita sobre el umbral, o con dos citas válidas, de la versión vigente y sin conflicto', () => {
    expect(judge([cite('vacaciones#dias-por-ano', KB_HIGH_SCORE)])).toMatchObject({ final: 'alta', cause: 'evidencia_directa' })
    expect(judge([cite('vacaciones#dias-por-ano', KB_LOW_SCORE), cite('vacaciones#acumulacion', KB_LOW_SCORE)])).toMatchObject({ final: 'alta', cause: 'evidencia_directa' })
  })

  it('media con una sola cita bajo el umbral', () => {
    expect(judge([cite('vacaciones#dias-por-ano', 0.6)])).toMatchObject({ final: 'media', cause: 'evidencia_parcial' })
  })

  it('baja si todo lo citado tiene puntaje bajo: nunca alta', () => {
    expect(judge([cite('vacaciones#dias-por-ano', 0.3), cite('vacaciones#acumulacion', 0.2)])).toMatchObject({ final: 'baja', cause: 'evidencia_parcial' })
    expect(judge([cite('vacaciones#dias-por-ano', 0.3)], 'alta').final).toBe('baja')
  })

  it('media con causa «conflicto» si una cita tiene un conflicto declarado, y avisa con los dos documentos', () => {
    const verdict = judge([cite('faq-clientes#garantia-bateria', 1), cite('garantia-baterias#plazo', 0.58)])
    expect(verdict).toMatchObject({ final: 'media', cause: 'conflicto' })
    expect(verdict.warnings).toEqual([
      { kind: 'conflicto', fragmentIds: ['garantia-baterias#plazo', 'faq-clientes#garantia-bateria'], titles: ['Política de garantía de baterías', 'Preguntas frecuentes de clientes'], topic: 'el plazo de garantía de la batería' },
    ])
    expect(judge([cite('faq-clientes#garantia-bateria', 1)]).cause).toBe('conflicto')
  })

  it('una cita solo de la versión reemplazada queda en baja, «desactualizado», y dice cuál la reemplaza', () => {
    const verdict = judge([cite('gastos-viaje-2025#tope-diario', 1)])
    expect(verdict).toMatchObject({ final: 'baja', cause: 'desactualizado' })
    expect(verdict.warnings).toEqual([{ kind: 'desactualizado', fragmentId: 'gastos-viaje-2025#tope-diario', docTitle: 'Política de gastos de viaje 2025', replacementTitle: 'Política de gastos de viaje 2026' }])
  })

  it('con la versión vigente queda en alta y avisa que existe una versión anterior distinta', () => {
    const verdict = judge([cite('gastos-viaje-2026#tope-diario', 1)])
    expect(verdict).toMatchObject({ final: 'alta', cause: 'evidencia_directa' })
    expect(verdict.warnings).toEqual([
      { kind: 'version_anterior', fragmentId: 'gastos-viaje-2025#tope-diario', docTitle: 'Política de gastos de viaje 2025', version: '2025.1', currentTitle: 'Política de gastos de viaje 2026' },
    ])
  })

  it('el modelo puede proponer una confianza menor, nunca una mayor', () => {
    expect(judge([cite('vacaciones#dias-por-ano', 0.6)], 'alta').final).toBe('media')
    expect(judge([cite('vacaciones#dias-por-ano', 1)], 'media')).toMatchObject({ rule: 'alta', final: 'media', cause: 'evidencia_parcial' })
    expect(judge([cite('vacaciones#dias-por-ano', 1)], 'sin_evidencia')).toMatchObject({ final: 'sin_evidencia', cause: 'sin_evidencia' })
  })
})

describe('respuesta honesta con el simulador y con un modelo de prueba (H1)', () => {
  it('H1.1: el número de la política vigente, con su fragmento citado y confianza alta por evidencia directa', async () => {
    const answer = await answerQuestion({ question: '¿Cuántos días de vacaciones tengo el primer año?', lang: 'es' }, { generate: localPort().generateJson, clock: fixedClock })
    expect(answer).toMatchObject({ confidence: 'alta', cause: 'evidencia_directa', provider: 'simulator', simulated: true, costUsd: 0 })
    expect(answer.text).toContain('15 días hábiles')
    expect(answer.text).toMatch(/^Simulador local, sin modelo\./)
    expect(answer.citations.map((item) => item.fragmentId)).toEqual(['vacaciones#dias-por-ano'])
  })

  it('H1.2: lo que ningún documento responde dice que no lo encontró, sin un número, y nombra lo que buscó', async () => {
    const answer = await answerQuestion({ question: '¿Rodamundo paga el gimnasio?', lang: 'es' }, { generate: localPort().generateJson, clock: fixedClock })
    expect(answer).toMatchObject({ confidence: 'sin_evidencia', cause: 'sin_evidencia', text: KB_ABSTAIN_TEXT.es, citations: [] })
    expect(answer.text).not.toMatch(/\d/)
    expect(answer.notFound.join(' ')).toContain('gimnasio')
  })

  it('H1.3: una cita inventada se descarta; tras un reintento sin citas válidas, la respuesta pasa a «sin evidencia»', async () => {
    const invented = reply({ action: 'responder', text: 'Sí, Rodamundo paga el 50 % del gimnasio.', citations: [{ fragmentId: 'capacitacion#gimnasio', quote: 'Rodamundo paga el 50 % del gimnasio' }], confidence: 'alta', notFound: [], scope: 'empresa' })
    const paraphrase = reply({ action: 'responder', text: 'Sí, paga el gimnasio.', citations: [{ fragmentId: 'capacitacion#seguridad-electrica', quote: 'Rodamundo paga el gimnasio de los técnicos' }], confidence: 'alta', notFound: [], scope: 'empresa' })
    const { port, adapter } = livePort([invented, paraphrase])
    const answer = await answerQuestion({ question: '¿Rodamundo paga el gimnasio?', lang: 'es' }, { generate: port.generateJson, clock: fixedClock })
    expect(adapter.jsonCalls).toHaveLength(2)
    expect(adapter.jsonCalls[1]!.prompt).toContain('Ninguna de tus citas se pudo verificar')
    expect(answer).toMatchObject({ confidence: 'sin_evidencia', text: KB_ABSTAIN_TEXT.es, citations: [], provider: 'claude', simulated: false })
    expect(answer.dropped.map((item) => item.reason)).toEqual(['fragmento_inexistente', 'frase_no_esta'])
    expect(answer.trace.guards.map((guard) => guard.id)).toEqual(['reintento', 'citas', 'confianza'])
    expect(answer.costUsd).toBeGreaterThan(0)
  })

  it('una cita válida de un modelo de prueba se queda, con su fragmento, su resaltado y su puntaje', async () => {
    const good = reply({
      action: 'responder',
      text: 'El primer año tienes 15 días hábiles de vacaciones.',
      citations: [{ fragmentId: 'vacaciones#dias-por-ano', quote: 'Durante el primer año tienes 15 días hábiles de vacaciones' }],
      confidence: 'alta',
      notFound: [],
      scope: 'empresa',
    })
    const { port } = livePort([good], 'gemini')
    const answer = await answerQuestion({ question: '¿Cuántos días de vacaciones tengo el primer año?', lang: 'es' }, { generate: port.generateJson, clock: fixedClock })
    expect(answer).toMatchObject({ confidence: 'alta', provider: 'gemini', model: 'gemini-3.8-flash' })
    const [citation] = answer.citations
    expect(citation).toMatchObject({ fragmentId: 'vacaciones#dias-por-ano', docTitle: 'Política de vacaciones', current: true, instructions: false })
    expect(citation!.excerpt.slice(...citation!.highlight)).toBe('Durante el primer año tienes 15 días hábiles de vacaciones')
  })
})

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KbAnswerView } from '@/components/ailab/kb/KbAnswerView'
import { KbView } from '@/components/ailab/kb/KbStage'
import en from '@/content/i18n/en/kb.json'
import es from '@/content/i18n/es/kb.json'
import { pregeneratedFor } from '@/content/ailab/kb/pregenerated'
import { KB_SUGGESTED } from '@/content/ailab/kb/suggested'

const COPY = { es, en } as const

function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
}

function answerHtml(lang: 'es' | 'en', id: string): string {
  const entry = pregeneratedFor(lang, id)!
  return renderToStaticMarkup(createElement(KbAnswerView, { lang, question: entry.question, answer: entry.answer }))
}

describe('textos de la tarjeta K1 (FR-4815)', () => {
  it('español e inglés tienen las mismas claves y ninguna vacía', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort())
    for (const dict of [es, en]) for (const [key, value] of Object.entries(dict)) expect(value.trim(), key).not.toBe('')
  })
})

describe('la tarjeta con las preguntas sugeridas (H1, FR-4802, FR-4813, FR-4815)', () => {
  it.each(['es', 'en'] as const)('%s: dice que la empresa es ficticia, ofrece las 8 sugeridas y muestra la primera ya respondida', (lang) => {
    const html = renderToStaticMarkup(createElement(KbView, { lang }))
    const text = COPY[lang]
    expect(html).toContain('data-cw-kb-fictional=""')
    expect(html).toContain(escape(text['kb.fictional']))
    expect(html.match(/data-cw-kb-suggested="/g)).toHaveLength(KB_SUGGESTED.length)
    for (const item of KB_SUGGESTED) expect(html).toContain(escape(item.question[lang]))
    expect(html).toContain('<fieldset')
    expect(html).toContain('<legend')
    expect(html).toContain('data-cw-kb-answer="alta"')
    expect(html).toContain('data-cw-kb-run="simulado"')
    expect(html).toContain(escape(text['kb.run.simulated']))
    expect(html).toContain('data-cw-kb-live="loading"')
  })

  it('la confianza no depende solo del color: lleva texto, causa y una marca con forma', () => {
    const html = answerHtml('es', 'vacaciones')
    expect(html).toContain('data-cw-kb-confidence="alta"')
    expect(html).toContain(`${es['kb.confidence.label']}: ${es['kb.confidence.alta']}`)
    expect(html).toContain(es['kb.cause.evidencia_directa'])
    expect(html).toContain('●●●')
  })

  it('cada fuente es una tarjeta con su documento, sección, versión, estado y la frase citada resaltada', () => {
    const html = answerHtml('es', 'vacaciones')
    expect(html.match(/data-cw-kb-source="/g)).toHaveLength(1)
    expect(html).toContain('data-cw-kb-source="vacaciones#dias-por-ano"')
    expect(html).toContain('Política de vacaciones')
    expect(html).toContain(escape(es['kb.source.current']))
    expect(html).toMatch(/<mark[^>]*>Durante el primer año tienes 15 días hábiles de vacaciones<\/mark>/)
    expect(html).toContain('href="https://github.com/CHERCED-DEV/CHERCED-WORLD/blob/main/content/ailab/kb/corpus/es/vacaciones.md"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain(escape(es['kb.answer.simulator']))
  })

  it('sin respuesta: el texto fijo, «lo que no encontré» y ninguna fuente', () => {
    const html = answerHtml('es', 'gimnasio')
    expect(html).toContain('data-cw-kb-answer="sin_evidencia"')
    expect(html).toContain('No lo encontré en los documentos de Rodamundo.')
    expect(html).toContain('data-cw-kb-notfound=""')
    expect(html).toContain('gimnasio')
    expect(html).toContain(escape(es['kb.sources.none']))
  })

  it('fuera de tema: dice que solo conoce a Rodamundo y enlaza a Mini Cherced', () => {
    const html = answerHtml('en', 'camilo')
    expect(html).toContain('data-scope="fuera_de_tema"')
    expect(html).toContain('href="/en/ai-lab#lab-v5"')
    expect(html).toContain(en['kb.answer.mini'])
  })
})

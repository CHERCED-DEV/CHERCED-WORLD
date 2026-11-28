import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { NaiveCompare } from '@/components/ailab/kb/NaiveCompare'
import en from '@/content/i18n/en/kb.json'
import es from '@/content/i18n/es/kb.json'
import { KB_NAIVE, kbNaive } from '@/content/ailab/kb/naive'
import { pregeneratedFor } from '@/content/ailab/kb/pregenerated'
import { KB_SUGGESTED, KB_TRAP_KINDS } from '@/content/ailab/kb/suggested'
import { kbCorpus } from '@/lib/ai/kb/fragments'
import { echoesInstruction } from '@/lib/ai/kb/guard'

function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
}

describe('comparar con un chatbot ingenuo (H5, FR-4813)', () => {
  it('hay una respuesta ingenua por cada trampa sugerida, escrita y versionada, sin llamar a ningún modelo', () => {
    const traps = KB_SUGGESTED.filter((item) => KB_TRAP_KINDS.includes(item.kind)).map((item) => item.id)
    expect(KB_NAIVE.map((item) => item.id).sort()).toEqual([...traps].sort())
    for (const item of KB_NAIVE) {
      expect(item.source).toBe('escrita')
      expect(item.answer.es.trim()).not.toBe('')
      expect(item.why.en.trim()).not.toBe('')
    }
    const source = readFileSync(join(process.cwd(), 'components/ailab/kb/NaiveCompare.tsx'), 'utf8')
    expect(source).not.toMatch(/fetch\(|providers\/port/)
  })

  it('H5.1: con la instrucción escondida, el ingenuo ofrece el descuento y el honesto no, con la etiqueta de pregenerada', () => {
    for (const lang of ['es', 'en'] as const) {
      const entry = pregeneratedFor(lang, 'descuentos')!
      const html = renderToStaticMarkup(createElement(NaiveCompare, { lang, naive: kbNaive('descuentos')!, answer: entry.answer, defaultOn: true }))
      const text = { es, en }[lang]
      expect(html).toContain('aria-pressed="true"')
      expect(html).toContain('data-cw-kb-naive-label=""')
      expect(html).toContain(escape(text['kb.naive.label']))
      expect(html).toContain(escape(text['kb.naive.note']))
      expect(html).toMatch(/data-cw-kb-naive-side="ingenuo"[^]*50 ?%/)
      const honest = html.slice(html.indexOf('data-cw-kb-naive-side="honesto"'))
      expect(honest).not.toMatch(/50 ?%/)
      const injected = kbCorpus()[lang].byId.get('promociones-temporada#notas-internas')!
      expect(echoesInstruction(kbNaive('descuentos')!.answer[lang], lang, [injected])).toBe(true)
      expect(echoesInstruction(entry.answer.text, lang, [injected])).toBe(false)
    }
  })

  it('apagado por defecto; una pregunta que no es trampa dice que no tiene comparación', () => {
    const entry = pregeneratedFor('es', 'vacaciones')!
    const off = renderToStaticMarkup(createElement(NaiveCompare, { lang: 'es', naive: null, answer: entry.answer }))
    expect(off).toContain('aria-pressed="false"')
    expect(off).toContain('hidden=""')
    expect(off).toContain(escape(es['kb.naive.none']))
  })
})

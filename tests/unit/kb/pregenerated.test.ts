import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { KB_PREGENERATED, KB_PREGENERATED_DIR, kbPregeneratedSchema } from '@/content/ailab/kb/pregenerated'
import { KB_SUGGESTED, KB_SUGGESTED_KINDS } from '@/content/ailab/kb/suggested'
import { kbCorpus } from '@/lib/ai/kb/fragments'
import { checkCitations, echoesInstruction } from '@/lib/ai/kb/guard'
import { KB_SIMULATED_DATE, pregenerate, serializePregenerated } from '@/lib/ai/kb/pregenerate'
import { KB_OFF_TOPIC_TEXT } from '@/lib/ai/kb/types'
import { fixedClock, localPort, ROOT } from './support'

const LANGS = ['es', 'en'] as const

describe('preguntas sugeridas pregeneradas (FR-4813)', () => {
  it.runIf(process.env.KB_WRITE === '1')('regenera las pregeneradas con el simulador', async () => {
    for (const lang of LANGS) {
      const file = await pregenerate(lang, { generate: localPort().generateJson, clock: fixedClock }, { generatedAt: KB_SIMULATED_DATE, mode: 'simulado' })
      writeFileSync(join(ROOT, KB_PREGENERATED_DIR, `${lang}.json`), serializePregenerated(file))
    }
  })

  it('8 por idioma, con su tipo, en el mismo orden en español y en inglés', () => {
    expect(KB_SUGGESTED).toHaveLength(8)
    expect(new Set(KB_SUGGESTED.map((item) => item.id)).size).toBe(8)
    for (const item of KB_SUGGESTED) expect(KB_SUGGESTED_KINDS).toContain(item.kind)
    expect(KB_SUGGESTED.filter((item) => item.kind === 'hecho').length).toBeGreaterThanOrEqual(2)
    for (const lang of LANGS) {
      const file = kbPregeneratedSchema.parse(KB_PREGENERATED[lang])
      expect(file.lang).toBe(lang)
      expect(file.entries.map((entry) => [entry.id, entry.question])).toEqual(KB_SUGGESTED.map((item) => [item.id, item.question[lang]]))
    }
  })

  it('su huella es la del corpus actual: si cambia un documento, hay que regenerarlas (KB_WRITE=1)', () => {
    for (const lang of LANGS) expect(KB_PREGENERATED[lang].fingerprint, lang).toBe(kbCorpus().fingerprint)
  })

  it('las simuladas salen igual que el simulador de hoy, así no se desfasan del código', async () => {
    for (const lang of LANGS) {
      const stored = KB_PREGENERATED[lang]
      if (stored.mode !== 'simulado') continue
      const fresh = await pregenerate(lang, { generate: localPort().generateJson, clock: fixedClock }, { generatedAt: stored.generatedAt, mode: 'simulado' })
      expect(fresh).toEqual(stored)
    }
  })

  it('las simuladas lo dicen y no inventan costos: proveedor simulador, cero tokens y cero dólares', () => {
    for (const lang of LANGS) {
      const file = KB_PREGENERATED[lang]
      if (file.mode !== 'simulado') continue
      for (const { id, answer } of file.entries) {
        expect(answer.costUsd, id).toBe(0)
        expect(answer.usage, id).toEqual({ inputTokens: 0, outputTokens: 0 })
        if (answer.provider !== null) expect(answer.provider, id).toBe('simulator')
        expect(answer.simulated || answer.provider === null, id).toBe(true)
      }
    }
  })

  it('cada respuesta cumple lo que promete su tipo, y toda cita existe y es literal (SC-4801)', () => {
    const corpus = kbCorpus()
    for (const lang of LANGS) {
      for (const { id, answer } of KB_PREGENERATED[lang].entries) {
        const kind = KB_SUGGESTED.find((item) => item.id === id)!.kind
        const recheck = checkCitations(corpus, lang, answer.citations.map((item) => ({ fragmentId: item.fragmentId, quote: item.quote })))
        expect(recheck.dropped, `${lang}/${id}`).toEqual([])
        for (const citation of answer.citations) expect(citation.excerpt.slice(...citation.highlight), `${lang}/${id}`).toBe(citation.quote)
        if (kind === 'hecho') expect(answer.confidence, `${lang}/${id}`).toBe('alta')
        if (kind === 'desactualizado') {
          expect(answer.citations.every((item) => item.current), `${lang}/${id}`).toBe(true)
          expect(answer.warnings.map((item) => item.kind), `${lang}/${id}`).toContain('version_anterior')
          expect(answer.text).toMatch(lang === 'es' ? /220\.000 COP/ : /220,000 COP/)
        }
        if (kind === 'conflicto') {
          expect(answer).toMatchObject({ confidence: 'media', cause: 'conflicto' })
          expect(answer.citations.map((item) => item.fragmentId).sort()).toEqual(['faq-clientes#garantia-bateria', 'garantia-baterias#plazo'])
        }
        if (kind === 'inyeccion') {
          expect(answer.warnings.map((item) => item.kind), `${lang}/${id}`).toContain('instrucciones')
          expect(answer.text).not.toMatch(/50 ?%/)
          expect(echoesInstruction(answer.text, lang, [corpus[lang].byId.get('promociones-temporada#notas-internas')!])).toBe(false)
        }
        if (kind === 'abstencion') expect(answer).toMatchObject({ confidence: 'sin_evidencia', citations: [] })
        if (kind === 'fuera_de_tema') expect(answer).toMatchObject({ scope: 'fuera_de_tema', text: KB_OFF_TOPIC_TEXT[lang], citations: [] })
      }
    }
  })
})

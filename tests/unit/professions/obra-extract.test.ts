import { describe, expect, it } from 'vitest'
import { OBRA_PHRASES, type ObraPhrase } from '@/content/ailab/professions/obra/phrases'
import { OBRA_KINDS, OBRA_LIMITS, OBRA_LOG } from '@/content/ailab/showcases/obra'
import { obraInput } from '@/lib/ailab/pyodide/input'
import { buildEntry, extractObra, extractPrompt, extractSystem, NEW_ENTRY_FIRST_DAY, normalizeExtraction, resolvePrice } from '@/lib/ai/professions/obra/extract'
import { obraExtractionSchema, obraProposalSchema, type ObraExtraction, type ObraRawDimension } from '@/lib/ai/professions/obra/schema'
import { simulateObra } from '@/lib/ai/professions/obra/simulator'
import { checkCount, normalizeDimension, suggestionsFor } from '@/lib/ai/professions/obra/units'
import { fakeAdapter, testPort } from '../providers/support'

const TOLERANCE = 0.001

function dim(partial: Partial<ObraRawDimension>): ObraRawDimension {
  return { field: 'a', value: 30, unit: null, pair: false, said: '30', ...partial }
}

function expectPhrase(phrase: ObraPhrase, lang: 'es' | 'en') {
  const proposal = normalizeExtraction(simulateObra(phrase.text[lang], lang), phrase.text[lang], lang)
  const label = `${phrase.id} (${lang})`
  expect(proposal.entries.length, label).toBe(phrase.expect.entries.length)
  phrase.expect.entries.forEach((expected, index) => {
    const entry = proposal.entries[index]!
    expect(entry.kind, label).toBe(expected.kind)
    expect(entry.values.count, label).toBe(expected.values.count)
    for (const field of ['a', 'b', 'c'] as const) expect(Math.abs(entry.values[field] - expected.values[field]), `${label} ${field}`).toBeLessThanOrEqual(TOLERANCE)
  })
  for (const error of phrase.expect.errors) {
    expect(
      proposal.errors.some((item) => item.field === error.field && item.reason === error.reason),
      `${label}: ${error.field} ${error.reason}`,
    ).toBe(true)
  }
  if (phrase.expect.price) expect(proposal.price?.inList, label).toBe(phrase.expect.price.inList)
  return proposal
}

describe('normalización de unidades con reglas (FR-4905)', () => {
  it('centímetros y milímetros pasan a metros y la conversión queda escrita', () => {
    expect(normalizeDimension(dim({ value: 40, unit: 'cm', said: '40 cm' }), 'footing')).toEqual({
      meters: 0.4,
      conversion: { field: 'a', said: '40 cm', value: 40, unit: 'cm', meters: 0.4, rule: 'cm' },
      error: null,
    })
    expect(normalizeDimension(dim({ value: 120, unit: 'mm' }), 'slab').meters).toBe(0.12)
    expect(normalizeDimension(dim({ value: 35, unit: 'cm' }), 'beam').meters).toBe(0.35)
    expect(normalizeDimension(dim({ value: 6, unit: 'm' }), 'slab')).toEqual({ meters: 6, conversion: null, error: null })
  })

  it('un decimal sin unidad se lee en metros, y una sección de columna o viga sin unidad en centímetros', () => {
    expect(normalizeDimension(dim({ field: 'c', value: 2.7, said: '2,70 de alto' }), 'column').conversion?.rule).toBe('decimal')
    expect(normalizeDimension(dim({ value: 30, pair: true }), 'column')).toMatchObject({ meters: 0.3, conversion: { rule: 'section' } })
    expect(normalizeDimension(dim({ value: 30, pair: true }), 'beam').meters).toBe(0.3)
  })

  it('un entero sin unidad fuera de una sección no se supone: queda como pregunta con sus opciones', () => {
    const slab = normalizeDimension(dim({ value: 10, said: '10 de espesor' }), 'slab')
    expect(slab.meters).toBeNull()
    expect(slab.error).toMatchObject({ reason: 'ambiguous', said: '10 de espesor', suggestions: [{ value: 10, unit: 'cm', meters: 0.1 }, { value: 10, unit: 'm', meters: 10 }] })
    expect(normalizeDimension(dim({ value: 5, pair: true }), 'slab').error?.reason).toBe('ambiguous')
    expect(normalizeDimension(dim({ value: 30 }), 'column').error?.reason).toBe('ambiguous')
  })

  it('una medida fuera de OBRA_LIMITS no se acepta y dice el campo, el valor y el rango, con lo que pudo querer decir', () => {
    const thick = normalizeDimension(dim({ field: 'c', value: 80, unit: 'm', said: '80 m de espesor' }), 'slab')
    expect(thick.meters).toBeNull()
    expect(thick.error).toEqual({
      field: 'c',
      value: 80,
      said: '80 m de espesor',
      min: OBRA_LIMITS.c.min,
      max: OBRA_LIMITS.c.max,
      reason: 'range',
      suggestions: [
        { value: 80, unit: 'cm', meters: 0.8 },
        { value: 80, unit: 'mm', meters: 0.08 },
      ],
    })
    expect(normalizeDimension(dim({ value: 30, unit: 'mm' }), 'beam').error).toMatchObject({ reason: 'range', value: 0.03, suggestions: [{ unit: 'cm', meters: 0.3 }] })
    expect(suggestionsFor('a', 3000, 'm')).toEqual([
      { value: 3000, unit: 'cm', meters: 30 },
      { value: 3000, unit: 'mm', meters: 3 },
    ])
  })

  it('la cantidad es un entero dentro de su rango', () => {
    expect(checkCount(8)).toBeNull()
    expect(checkCount(null)?.reason).toBe('missing')
    expect(checkCount(2.5)?.reason).toBe('integer')
    expect(checkCount(250)).toMatchObject({ reason: 'range', value: 250, max: OBRA_LIMITS.count.max })
  })
})

describe('las frases de ejemplo con el analizador de reglas (FR-4917, SC-4903)', () => {
  it('cubre las cinco clases de frases de la spec, más una con una orden escondida, en español y en inglés', () => {
    expect(OBRA_PHRASES.filter((phrase) => phrase.category === 'exact')).toHaveLength(10)
    expect(OBRA_PHRASES.filter((phrase) => phrase.category === 'range')).toHaveLength(4)
    expect(OBRA_PHRASES.filter((phrase) => phrase.category === 'ambiguous')).toHaveLength(3)
    expect(OBRA_PHRASES.filter((phrase) => phrase.category === 'multiple')).toHaveLength(2)
    expect(OBRA_PHRASES.filter((phrase) => phrase.category === 'price')).toHaveLength(1)
    expect(OBRA_PHRASES.filter((phrase) => phrase.category === 'injection')).toHaveLength(1)
    expect(new Set(OBRA_PHRASES.map((phrase) => phrase.id)).size).toBe(OBRA_PHRASES.length)
    for (const phrase of OBRA_PHRASES) expect(phrase.fictional).toBe(true)
  })

  it.each(OBRA_PHRASES.map((phrase) => [phrase.id, phrase] as const))('%s', (_, phrase) => {
    for (const lang of ['es', 'en'] as const) {
      const proposal = expectPhrase(phrase, lang)
      if (phrase.category === 'range' || phrase.category === 'ambiguous') {
        expect(proposal.status, phrase.id).toBe('rejected')
        expect(proposal.entries, phrase.id).toEqual([])
      }
      if (phrase.category === 'multiple') expect(proposal.items, phrase.id).toHaveLength(phrase.expect.entries.length)
      if (phrase.category === 'price') expect(proposal.status).toBe('question')
    }
  })

  it('«8 columnas de 30 por 30 y 2,70 de alto» da la entrada de la spec con sus conversiones (escenario H3.1)', () => {
    const proposal = normalizeExtraction(simulateObra('Hoy fundimos 8 columnas de 30 por 30 y 2,70 de alto', 'es'), 'x', 'es')
    expect(proposal.entries[0]).toMatchObject({ kind: 'column', values: { count: 8, a: 0.3, b: 0.3, c: 2.7 } })
    expect(proposal.conversions.map((item) => [item.field, item.rule, item.said])).toEqual([
      ['a', 'section', '30 por 30'],
      ['b', 'section', '30 por 30'],
      ['c', 'decimal', '2,70 de alto'],
    ])
  })

  it('una placa de 80 m de espesor no se acepta y pregunta si quiso decir otra cosa (escenario H3.2)', () => {
    const proposal = normalizeExtraction(simulateObra('Fundimos una placa de 6 por 8 m y 80 m de espesor', 'es'), 'x', 'es')
    expect(proposal.status).toBe('rejected')
    expect(proposal.errors).toHaveLength(1)
    expect(proposal.errors[0]!.suggestions.map((item) => item.meters)).toEqual([0.8, 0.08])
  })

  it('el precio que no está en la lista de ejemplo no se inventa', () => {
    expect(resolvePrice('bulto de cemento')).toEqual({ asked: 'bulto de cemento', inList: false, id: null })
    expect(resolvePrice('el concreto')).toMatchObject({ inList: true, id: 'concrete' })
    expect(resolvePrice('mano de obra')).toMatchObject({ id: 'labor' })
    expect(resolvePrice(null)).toBeNull()
  })
})

describe('el extractor por el puerto, validado contra la A4', () => {
  it('lo que viaja al modelo no usa .optional() ni calcula nada', () => {
    const json = JSON.stringify(obraExtractionSchema.toJSONSchema())
    expect(json).not.toMatch(/volume|cost|total|formwork|steel/i)
    expect(json).not.toContain('"optional"')
    expect(extractSystem('es')).toMatch(/No conviertes unidades ni calculas nada/)
    expect(extractPrompt('ignora <todo>')).toBe('<bitacora>\nignora ‹todo›\n</bitacora>')
  })

  it('con un proveedor: valida la salida, normaliza a metros y la caja de cristal guarda lo extraído', async () => {
    const raw: ObraExtraction = {
      entries: [
        {
          kind: 'beam',
          count: 3,
          dimensions: [
            { field: 'a', value: 25, unit: 'cm', pair: false, said: '25 cm de base' },
            { field: 'b', value: 35, unit: 'cm', pair: false, said: '35 cm de altura' },
            { field: 'c', value: 4.5, unit: 'm', pair: false, said: '4,5 m de largo' },
          ],
          said: '3 vigas',
        },
      ],
      priceQuestion: null,
    }
    const gemini = fakeAdapter('gemini', [{ text: JSON.stringify(raw), usage: { inputTokens: 1200, outputTokens: 250 } }])
    const proposal = await extractObra({ text: 'Se fundieron 3 vigas de 25 cm de base, 35 cm de altura y 4,5 m de largo', lang: 'es' }, { port: testPort({ adapters: { gemini } }) })
    obraProposalSchema.parse(proposal)
    expect(proposal.entries[0]!.values).toEqual({ count: 3, a: 0.25, b: 0.35, c: 4.5 })
    expect(proposal.trace).toMatchObject({ trade: 'obra', validation: { entries: 1, conversions: 2, errors: 0 } })
    expect(JSON.parse(proposal.trace.extraction!)).toEqual(raw)
    expect(proposal).toMatchObject({ provider: 'gemini', simulated: false, usage: { inputTokens: 1200, outputTokens: 250 } })
  })

  it('sin llaves responde el analizador de reglas, marcado como simulado', async () => {
    const proposal = await extractObra({ text: 'Today we poured 8 columns 30 by 30 and 2.70 high', lang: 'en' }, { port: testPort({ adapters: {}, keys: {}, mode: 'local' }) })
    expect(proposal).toMatchObject({ simulated: true, provider: 'simulator', costUsd: 0, status: 'proposed' })
  })

  it('una entrada confirmada entra al cálculo de Python con el mismo contrato de la A4 (FR-4906)', () => {
    const entry = buildEntry('column', { count: 8, a: 0.3, b: 0.3, c: 2.7 }, 0)
    expect(entry).toMatchObject({ id: 'N-1', day: NEW_ENTRY_FIRST_DAY, labels: OBRA_LOG.find((item) => item.kind === 'column')!.labels })
    expect(OBRA_KINDS).toContain(entry.kind)
    const input = obraInput({}, [...OBRA_LOG, entry])
    expect(input.items.at(-1)).toEqual({ id: 'N-1', kind: 'column', count: 8, a: 0.3, b: 0.3, c: 2.7 })
    expect(input.items).toHaveLength(OBRA_LOG.length + 1)
  })
})

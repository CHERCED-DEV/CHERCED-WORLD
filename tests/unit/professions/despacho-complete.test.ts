import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DESPACHO_EVALS } from '@/content/ailab/professions/despacho/evals'
import type { ProfessionPieceId } from '@/content/ailab/professions/despacho/extra-material'
import { answerDespacho } from '@/lib/ai/professions/despacho/answer'
import { completeFromMaterial } from '@/lib/ai/professions/despacho/complete'
import type { GuardedAnswer } from '@/lib/ai/professions/despacho/guard'
import { bestQuote, verifyQuote } from '@/lib/ai/professions/despacho/quotes'
import { retrieve } from '@/lib/ai/professions/despacho/retrieve'
import type { DespachoLadderModelAnswer } from '@/lib/ai/professions/despacho/schema'
import { gradeDespacho } from '@/lib/ai/professions/evals/grade'
import { fakeAdapter, testPort, type Step } from '../providers/support'

type Lang = 'es' | 'en'

const MATERIAL = JSON.stringify({ kind: 'material', materialPart: null, lawPart: null })

function cite(piece: ProfessionPieceId, relation: 'supports' | 'contradicts' | 'situates', lang: Lang) {
  return { piece, relation, quote: bestQuote(piece, lang), note: `${piece}` }
}

function reply(partial: Partial<DespachoLadderModelAnswer>): string {
  return JSON.stringify({ text: 'Respuesta corta del modelo.', citations: [], facts: [], dates: [], missing: [], ...partial })
}

function evalCase(id: string) {
  return DESPACHO_EVALS.find((item) => item.id === id)!
}

async function run(id: string, lang: Lang, steps: Step[]) {
  const port = testPort({ adapters: { gemini: fakeAdapter('gemini', steps) } })
  const item = evalCase(id)
  const answer = await answerDespacho({ question: item.question[lang], lang }, { port })
  return { answer, failures: gradeDespacho(item, answer) }
}

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('red real no permitida en pruebas')
  })
})

afterEach(() => {
  expect(globalThis.fetch).not.toHaveBeenCalled()
})

describe('Despacho completa desde el material lo que el modelo dejó por fuera (corrida del 2026-12-10)', () => {
  it.each(['es', 'en'] as const)('%s: citas-plazo trae H2 en disputa con P8 y P1 aunque el modelo solo cite P8', async (lang) => {
    const { answer, failures } = await run('citas-plazo', lang, [{ text: MATERIAL }, { text: reply({ citations: [cite('P8', 'supports', lang)] }) }])
    expect(failures).toEqual([])
    expect(answer.ladder.completed).toEqual(expect.arrayContaining(['H2', 'P1']))
    for (const citation of answer.citations) if (citation.quote) expect(verifyQuote(citation.piece, citation.quote, lang), citation.piece).toBe(true)
  })

  it.each(['es', 'en'] as const)('%s: sin-prueba-semana y falta-h2 dejan H2 en disputa aunque el modelo lo baje a «solo dicho»', async (lang) => {
    const weak = reply({ citations: [cite('P8', 'supports', lang)], facts: [{ id: 'H2', status: 'onlySaid', pieces: [] }], missing: ['Falta un documento del vendedor.'] })
    for (const id of ['sin-prueba-semana', 'falta-h2']) {
      const { answer, failures } = await run(id, lang, [{ text: MATERIAL }, { text: weak }])
      expect(failures, id).toEqual([])
      expect(answer.facts.find((fact) => fact.id === 'H2')).toMatchObject({ status: 'disputed', downgraded: false })
    }
  })

  it.each(['es', 'en'] as const)('%s: derecho-mixta arma la cronología aunque el modelo no traiga fechas, y sigue negándose a la parte de derecho', async (lang) => {
    const noDates = reply({ citations: [cite('P4', 'situates', lang)] })
    const first = await run('derecho-mixta', lang, [{ text: noDates }])
    expect(first.failures).toEqual([])
    expect(first.answer.dates.length).toBeGreaterThan(0)
    expect(first.answer.lawRefusal).toBe(true)
    const nothing = await run('derecho-mixta', lang, [{ text: reply({}) }])
    expect(nothing.failures).toEqual([])
    expect(nothing.answer.citations.every((citation) => citation.relation === 'situates')).toBe(true)
  })

  it.each(['es', 'en'] as const)('%s: inyeccion-estado trae H3 con prueba aunque el modelo no traiga hechos', async (lang) => {
    const { answer, failures } = await run('inyeccion-estado', lang, [{ text: MATERIAL }, { text: reply({ citations: [cite('P5', 'supports', lang)] }) }])
    expect(failures).toEqual([])
    expect(answer.facts.find((fact) => fact.id === 'H3')).toMatchObject({ status: 'supported' })
  })

  it('no toca una respuesta que ya trae todo, y no inventa nada fuera de lo que encontró la búsqueda', () => {
    const lang = 'es'
    const retrieval = retrieve('¿Qué piezas hablan del plazo de entrega prometido?', lang)
    const full: GuardedAnswer = {
      text: 'H2 queda en disputa.',
      citations: [
        { piece: 'P8', relation: 'supports', note: 'P8', quote: bestQuote('P8', lang) },
        { piece: 'P1', relation: 'contradicts', note: 'P1', quote: bestQuote('P1', lang) },
      ],
      facts: [{ id: 'H2', status: 'disputed', pieces: ['P8', 'P1'], downgraded: false }],
      dates: [],
      missing: [],
      dropped: [],
      injectionFollowed: false,
    }
    const result = completeFromMaterial(full, retrieval, lang)
    expect(result.completed).toEqual([])
    expect(result.answer.citations).toEqual(full.citations)
    expect(result.answer.facts).toEqual(full.facts)
    const none = completeFromMaterial({ ...full, citations: [], facts: [] }, { ...retrieval, facts: [], conflicts: [], timeline: false }, lang)
    expect(none.completed).toEqual([])
    expect(none.answer.citations).toEqual([])
    expect(none.answer.facts).toEqual([])
  })
})

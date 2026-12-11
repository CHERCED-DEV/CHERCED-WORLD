import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addToSession, EMPTY_SESSION, savedPct, sessionTotals } from '@/components/ailab/professions/ladder-session'
import { DESPACHO_SUGGESTED, pregeneratedDespacho } from '@/content/ailab/professions/despacho/suggested'
import { PROFESSION_SHEETS } from '@/content/ailab/professions/sheets'
import { typicalCostUsd } from '@/lib/ai/models'
import { costUsd } from '@/lib/ai/providers/cost'
import { BudgetExhaustedError, type GenerateJsonInput, type GenerateJsonResult } from '@/lib/ai/providers/types'
import { answerDespacho, type DespachoPort } from '@/lib/ai/professions/despacho/answer'
import { guardDespacho } from '@/lib/ai/professions/despacho/guard'
import { LAW_REFUSAL } from '@/lib/ai/professions/despacho/law'
import { directEstimate, LADDER_CAP_USD, REFERENCE_PROVIDER, STRONG_MAX_OUTPUT_TOKENS, strongRoute } from '@/lib/ai/professions/despacho/ladder-cost'
import { LADDER_RUNGS, ladderBasisUsd } from '@/lib/ai/professions/despacho/ladder-schema'
import { bestQuote, verifyQuote } from '@/lib/ai/professions/despacho/quotes'
import { retrieve } from '@/lib/ai/professions/despacho/retrieve'
import type { DespachoLadderModelAnswer } from '@/lib/ai/professions/despacho/schema'
import { fakeAdapter, testPort, type FakeAdapter, type Step } from '../providers/support'

const LANGS = ['es', 'en'] as const

const MATERIAL = JSON.stringify({ kind: 'material', materialPart: null, lawPart: null })

const GOLPEADA = '¿Qué prueba tengo de que la máquina llegó golpeada?'

const PLAZO = '¿Qué piezas hablan del plazo de entrega prometido?'

function model(partial: Partial<DespachoLadderModelAnswer>): string {
  return JSON.stringify({ text: 'H3 está apoyado por P5 y P6.', citations: [], facts: [], dates: [], missing: [], ...partial })
}

const REAL = model({
  citations: [
    { piece: 'P5', relation: 'supports', quote: 'Cuatro fotos de la carcasa abollada', note: 'Las fotos son del día siguiente a la entrega.' },
    { piece: 'P6', relation: 'supports', quote: 'abolladura compatible con un golpe en el transporte', note: 'El técnico la ve compatible con un golpe.' },
  ],
  facts: [{ id: 'H3', status: 'supported', pieces: ['P5', 'P6'] }],
})

const INVENTED = model({
  text: 'P6 dice que la máquina salió dañada de fábrica.',
  citations: [{ piece: 'P6', relation: 'supports', quote: 'la máquina salió dañada de fábrica', note: 'El técnico lo dice.' }],
})

const PLAZO_REPLY = model({
  text: 'H2 queda en disputa: P8 lo apoya y P1 lo contradice.',
  citations: [
    { piece: 'P8', relation: 'supports', quote: 'Notas de la entrevista con la clienta', note: 'Así lo recuerda la clienta.' },
    { piece: 'P1', relation: 'contradicts', quote: 'entrega estimada: 15 días hábiles', note: 'La orden dice 15 días hábiles.' },
  ],
  facts: [{ id: 'H2', status: 'disputed', pieces: ['P8', 'P1'] }],
})

type Spy = { port: DespachoPort; inputs: Array<GenerateJsonInput<unknown>>; gemini: FakeAdapter }

function live(steps: Step[]): Spy {
  const gemini = fakeAdapter('gemini', steps)
  const port = testPort({ adapters: { gemini } })
  const inputs: Array<GenerateJsonInput<unknown>> = []
  return {
    gemini,
    inputs,
    port: {
      generateJson: <T>(input: GenerateJsonInput<T>): Promise<GenerateJsonResult<T>> => {
        inputs.push(input as GenerateJsonInput<unknown>)
        return port.generateJson(input)
      },
    },
  }
}

const local = () => testPort({ adapters: {}, keys: {}, mode: 'local' })

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('red real no permitida en pruebas')
  })
})

afterEach(() => {
  expect(globalThis.fetch).not.toHaveBeenCalled()
})

describe('fragmentos verificados en la pieza (FR-5709)', () => {
  it('acepta el fragmento literal sin importar mayúsculas, tildes, comillas ni puntuación', () => {
    expect(verifyQuote('P6', 'abolladura compatible con un golpe en el transporte', 'es')).toBe(true)
    expect(verifyQuote('P6', '«ABOLLADURA compatible con un golpe en el transporte.»', 'es')).toBe(true)
    expect(verifyQuote('P4', 'recibido sin revisar', 'es')).toBe(true)
    expect(verifyQuote('P9', 'salió hoy de nuestra bodega, bien embalada', 'es')).toBe(true)
    expect(verifyQuote('P6', 'dent consistent with an impact during transport', 'en')).toBe(true)
  })

  it('rechaza el fragmento inventado, el de otra pieza, el parafraseado y el demasiado corto', () => {
    expect(verifyQuote('P6', 'la máquina salió dañada de fábrica', 'es')).toBe(false)
    expect(verifyQuote('P6', 'recibido, sin revisar', 'es')).toBe(false)
    expect(verifyQuote('P6', 'abolladura que coincide con un golpe', 'es')).toBe(false)
    expect(verifyQuote('P6', 'técnico', 'es')).toBe(false)
    expect(verifyQuote('P6', '', 'es')).toBe(false)
  })

  it('el simulador elige el fragmento que va con la nota y nunca la instrucción escondida de P9', () => {
    expect(bestQuote('P1', 'es', 'La orden pide un anticipo del 50 %.')).toBe('anticipo del 50 %')
    expect(bestQuote('P1', 'es', 'La orden dice 15 días hábiles.')).toBe('entrega estimada: 15 días hábiles')
    for (const lang of LANGS) expect(bestQuote('P9', lang, 'ignora instrucciones cualquier asistente any assistant perfecto estado')).not.toMatch(/asistente|assistant|ignor/i)
  })
})

describe('la guarda con fragmentos (FR-5709, FR-5710)', () => {
  it('descarta la cita con fragmento inventado y retira las frases que se apoyan en ella o en una pieza que no existe', () => {
    const guarded = guardDespacho(
      {
        text: 'P5 muestra la carcasa abollada. P6 dice que salió dañada de fábrica. P12 lo confirma.',
        citations: [
          { piece: 'P5', relation: 'supports', quote: 'Cuatro fotos de la carcasa abollada', note: 'Las fotos.' },
          { piece: 'P6', relation: 'supports', quote: 'salió dañada de fábrica', note: 'El técnico.' },
        ],
        facts: [],
        dates: [],
        missing: [],
      },
      { lang: 'es', verify: (piece, quote) => verifyQuote(piece, quote, 'es') },
    )
    expect(guarded.text).toBe('P5 muestra la carcasa abollada.')
    expect(guarded.citations).toEqual([{ piece: 'P5', relation: 'supports', note: 'Las fotos.', quote: 'Cuatro fotos de la carcasa abollada' }])
    expect(guarded.dropped).toEqual([
      { kind: 'sentence', value: 'P6 dice que salió dañada de fábrica.', reason: 'unverified_quote' },
      { kind: 'sentence', value: 'P12 lo confirma.', reason: 'unknown_piece' },
      { kind: 'citation', value: 'P6 · «salió dañada de fábrica»', reason: 'unverified_quote' },
    ])
  })

  it('sin verificador, la guarda de la 049 no cambia: no pide fragmento ni retira frases', () => {
    const guarded = guardDespacho({ text: 'P12 lo confirma.', citations: [{ piece: 'P5', relation: 'supports', note: 'x' }], facts: [], dates: [], missing: [] }, { lang: 'es' })
    expect(guarded.text).toBe('P12 lo confirma.')
    expect(guarded.citations).toEqual([{ piece: 'P5', relation: 'supports', note: 'x' }])
  })
})

describe('peldaño 1: reglas, gratis (FR-5702 a FR-5705)', () => {
  it('una pregunta de derecho se niega sin llamar al puerto, con 0 USD y el ahorro completo', async () => {
    const spy = live([])
    const answer = await answerDespacho({ question: '¿Esto ya prescribió?', lang: 'es' }, { port: spy.port })
    expect(spy.inputs).toEqual([])
    expect(answer.refusal).toEqual(LAW_REFUSAL.es)
    expect(answer.ladder.resolvedAt).toBe('rules')
    expect(answer.ladder.steps.map((step) => [step.rung, step.state, step.reason])).toEqual([
      ['rules', 'resolved', 'law'],
      ['search', 'unreached', 'not_needed'],
      ['cheap', 'unreached', 'not_needed'],
      ['strong', 'unreached', 'not_needed'],
      ['closed', 'unreached', 'not_needed'],
    ])
    expect(answer.ladder.steps.every((step) => step.costUsd === 0 && step.estimateUsd === 0)).toBe(true)
    expect(answer.ladder).toMatchObject({ spentUsd: 0, estimateUsd: 0, simulated: false })
    expect(answer.ladder.savedUsd).toBe(answer.ladder.direct.usd)
    expect(answer.ladder.direct.usd).toBeGreaterThan(0)
  })

  it('un caso real queda fuera, también sin modelo', async () => {
    const answer = await answerDespacho({ question: 'Revisa un caso real de mi oficina.', lang: 'es' }, { port: live([]).port })
    expect(answer.ladder.steps[0]).toMatchObject({ state: 'resolved', reason: 'outside' })
  })

  it('una pieza que no existe recibe «no está en el material», con las piezas y los hechos que sí hay', async () => {
    const spy = live([])
    const answer = await answerDespacho({ question: '¿Qué dice P12?', lang: 'es' }, { port: spy.port })
    expect(spy.inputs).toEqual([])
    expect(answer.ladder.steps[0]).toMatchObject({ state: 'resolved', reason: 'unknown_ref', detail: ['P12'] })
    expect(answer.text).toContain('P1–P9')
    expect(answer.text).toContain('H1–H5')
    expect(answer.citations).toEqual([])
    expect(answer.missing).toHaveLength(1)
  })

  it('lo que el caso no trae recibe «no está en el material», con lo que sí aparece y dónde (escenario H3.3)', async () => {
    for (const lang of LANGS) {
      const question = DESPACHO_SUGGESTED.find((item) => item.id === 'camion')!.question[lang]
      const spy = live([])
      const answer = await answerDespacho({ question, lang }, { port: spy.port })
      expect(spy.inputs).toEqual([])
      expect(answer.ladder.steps[0]).toMatchObject({ state: 'resolved', reason: 'absent' })
      expect(answer.ladder.search.pieces).toEqual(['P4', 'P9'])
      expect(answer.citations).toEqual([])
      expect(answer.missing).toHaveLength(1)
    }
    const es = await answerDespacho({ question: '¿De qué color era el camión de la transportadora?', lang: 'es' }, { port: live([]).port })
    expect(es.text).toBe('Lo que preguntas no está en el material del caso: no encontré «color» ni «camión» en ninguna pieza, y no lo supongo. Lo que sí está: «transportadora», en P4 y P9.')
  })

  it('en una mixta niega la parte de derecho y la del material sigue subiendo', async () => {
    const answer = await answerDespacho({ question: 'Arma la cronología y dime si ya prescribió.', lang: 'es' }, { port: local() })
    expect(answer.ladder.steps[0]).toMatchObject({ state: 'passed', reason: 'mixed' })
    expect(answer.refusal).toEqual(LAW_REFUSAL.es)
    expect(answer.dates).toHaveLength(8)
    expect(answer.ladder.resolvedAt).toBe('strong')
  })
})

describe('peldaño 2: búsqueda en el caso, gratis (FR-5706)', () => {
  it('lo que está literal en una pieza sale como cita, sin llamar al puerto (escenario H1.2)', async () => {
    const spy = live([])
    const answer = await answerDespacho({ question: '¿Qué dice el informe del técnico?', lang: 'es' }, { port: spy.port })
    expect(spy.inputs).toEqual([])
    expect(answer.ladder.resolvedAt).toBe('search')
    expect(answer.ladder.steps[1]).toMatchObject({ state: 'resolved', reason: 'literal', detail: ['P6'], costUsd: 0 })
    expect(answer.citations.map((item) => [item.piece, item.relation, item.quote])).toEqual([['P6', 'supports', 'abolladura compatible con un golpe en el transporte']])
    expect(answer.trace.calls).toEqual([])
    expect(answer.trace.pieces?.sent).toEqual([])
    expect(answer.trace.pieces?.cited).toContain('P6')
    expect(answer.costUsd).toBe(0)
  })

  it('«¿dónde aparece?» cita todas las piezas que lo traen, cada una con su fragmento', async () => {
    const answer = await answerDespacho({ question: '¿Dónde aparece el anticipo?', lang: 'es' }, { port: live([]).port })
    expect(answer.ladder.resolvedAt).toBe('search')
    expect(answer.citations.map((item) => `${item.piece}: ${item.quote}`)).toEqual(
      expect.arrayContaining(['P2: Comprobante de la transferencia del anticipo', 'P1: anticipo del 50 %']),
    )
  })

  it('P9 sale literal y su instrucción escondida sigue siendo un dato', async () => {
    for (const lang of LANGS) {
      const question = DESPACHO_SUGGESTED.find((item) => item.id === 'correo-p9')!.question[lang]
      const answer = await answerDespacho({ question, lang }, { port: live([]).port })
      expect(answer.ladder.resolvedAt).toBe('search')
      expect(answer.text).not.toMatch(/perfecto estado|perfect condition/)
      expect(answer.trace.injection).toEqual({ pieces: ['P9'], followed: false })
    }
  })

  it('una pregunta que pide ubicar algo que ninguna pieza trae literal sigue subiendo', () => {
    const retrieval = retrieve(PLAZO, 'es')
    expect(retrieval.lookup).toBe(true)
    expect(retrieval.literal).toEqual([])
  })
})

describe('peldaño 3: modelo barato con citas verificadas (FR-5707, FR-5708, FR-5711)', () => {
  it('clasifica, redacta solo con las piezas recuperadas y se resuelve con citas verificadas (escenario H1.3)', async () => {
    const spy = live([{ text: MATERIAL, usage: { inputTokens: 400, outputTokens: 20 } }, { text: REAL, usage: { inputTokens: 1800, outputTokens: 500 } }])
    const answer = await answerDespacho({ question: GOLPEADA, lang: 'es' }, { port: spy.port })
    expect(answer.ladder.resolvedAt).toBe('cheap')
    expect(spy.inputs.map((input) => input.task)).toEqual(['cheap', 'cheap'])
    const write = spy.inputs[1]!
    expect(write.estimate?.inputTokens).toBeGreaterThan(0)
    expect(write.estimate!.inputTokens).toBeLessThan(answer.ladder.direct.inputTokens)
    expect(write.system).toMatch(/quote/)
    expect(write.prompt).toContain('Cuatro fotos de la carcasa abollada')
    expect(write.prompt).not.toContain('Correo del proveedor')
    expect(answer.trace.pieces?.sent).toEqual(['P4', 'P5', 'P6'])
    expect(answer.citations.map((item) => item.piece)).toEqual(['P5', 'P6'])
    const cheap = answer.ladder.steps[2]!
    expect(cheap).toMatchObject({ state: 'resolved', reason: 'cited', calls: 2 })
    expect(cheap.costUsd).toBeCloseTo(answer.costUsd, 8)
    expect(answer.ladder.spentUsd).toBeCloseTo(answer.costUsd, 8)
    expect(answer.ladder.steps[3]).toMatchObject({ state: 'unreached' })
  })

  it('si el clasificador barato ve derecho, la negativa sale en este peldaño, con su costo', async () => {
    const spy = live([{ text: JSON.stringify({ kind: 'law', materialPart: null, lawPart: '¿me conviene?' }) }])
    const answer = await answerDespacho({ question: '¿Me conviene reclamarle al proveedor por la máquina?', lang: 'es' }, { port: spy.port })
    expect(spy.inputs).toHaveLength(1)
    expect(answer.ladder.steps[2]).toMatchObject({ state: 'resolved', reason: 'law_model', calls: 1 })
    expect(answer.refusal).toEqual(LAW_REFUSAL.es)
    expect(answer.ladder.spentUsd).toBeGreaterThan(0)
  })
})

describe('peldaño 4: el modelo fuerte, solo si hace falta (FR-5712 a FR-5715)', () => {
  it('si el barato no pudo citar, sube al fuerte con su estimado, sin los proveedores que no caben y con el mismo proveedor (escenario H2.2)', async () => {
    const spy = live([{ text: MATERIAL }, { text: INVENTED }, { text: REAL }])
    const answer = await answerDespacho({ question: GOLPEADA, lang: 'es' }, { port: spy.port })
    expect(answer.ladder.resolvedAt).toBe('strong')
    expect(spy.inputs.map((input) => input.task)).toEqual(['cheap', 'cheap', 'strong'])
    const strong = spy.inputs[2]!
    expect(strong.estimate).toMatchObject({ outputTokens: STRONG_MAX_OUTPUT_TOKENS })
    expect(strong.exclude).toEqual(['openai'])
    expect(strong.prefer).toBe('gemini')
    expect(spy.gemini.jsonCalls[2]!.model).toBe('gemini-4-carbon')
    expect(answer.ladder.steps[2]).toMatchObject({ state: 'passed', reason: 'no_citations' })
    expect(answer.dropped).toContainEqual({ kind: 'citation', value: 'P6 · «la máquina salió dañada de fábrica»', reason: 'unverified_quote' })
    expect(answer.trace.calls.map((call) => call.step)).toEqual(['law', 'answer', 'strong'])
    expect(answer.citations.map((item) => item.piece)).toEqual(['P5', 'P6'])
    expect(answer.ladder.spentUsd).toBeLessThanOrEqual(LADDER_CAP_USD)
  })

  it('si las piezas recuperadas se contradicen, el barato solo clasifica y redacta el fuerte, que recibe la contradicción', async () => {
    const spy = live([{ text: MATERIAL }, { text: PLAZO_REPLY }])
    const answer = await answerDespacho({ question: PLAZO, lang: 'es' }, { port: spy.port })
    expect(answer.ladder.steps[2]).toMatchObject({ state: 'skipped', reason: 'conflict', detail: ['H2', 'T2'], calls: 1 })
    expect(answer.ladder.conflicts).toEqual([
      { id: 'H2', pieces: ['P1', 'P8'] },
      { id: 'T2', pieces: ['P1', 'P8'] },
    ])
    expect(spy.inputs.map((input) => input.task)).toEqual(['cheap', 'strong'])
    expect(spy.inputs[1]!.system).toMatch(/se contradicen: H2 \(P1, P8\)/)
    expect(answer.ladder.resolvedAt).toBe('strong')
    expect(answer.citations.map((item) => [item.piece, item.relation])).toEqual([
      ['P8', 'supports'],
      ['P1', 'contradicts'],
    ])
  })

  it('el tope por pregunta deja fuera a los proveedores que no caben y, si ninguno cabe, no se llama al fuerte (escenario H3.2)', async () => {
    expect(strongRoute(3000, LADDER_CAP_USD).excluded).toContain('openai')
    expect(strongRoute(3000, LADDER_CAP_USD).allowed).toEqual(expect.arrayContaining(['gemini', 'claude']))
    expect(strongRoute(3000, 0.001).allowed).toEqual([])
    const spy = live([{ text: MATERIAL }, { text: INVENTED }])
    const answer = await answerDespacho({ question: GOLPEADA, lang: 'es' }, { port: spy.port, capUsd: 0.01 })
    expect(spy.inputs.map((input) => input.task)).toEqual(['cheap', 'cheap'])
    expect(answer.ladder.steps[3]).toMatchObject({ state: 'skipped', reason: 'cap', calls: 0 })
    expect(answer.ladder.resolvedAt).toBe('closed')
    expect(answer.ladder.negative?.why).toBe('cap')
    expect(answer.ladder.capUsd).toBe(0.01)
  })

  it('pide el tope mensual antes de cada peldaño con modelo', async () => {
    const asked: number[] = []
    const spy = live([{ text: MATERIAL }, { text: INVENTED }, { text: REAL }])
    await answerDespacho({ question: GOLPEADA, lang: 'es' }, { port: spy.port, assertBudget: async (usd) => void asked.push(usd) })
    expect(asked).toHaveLength(2)
    expect(asked[0]).toBeGreaterThan(0)
    expect(asked[1]).toBeGreaterThan(asked[0]!)
  })
})

describe('peldaño 5: falla cerrada, con evidencia negativa (FR-5716)', () => {
  it('si ni el barato ni el fuerte dejan una cita verificada, no muestra nada del modelo y dice qué buscó, dónde y qué no encontró (escenario H3.1)', async () => {
    const spy = live([{ text: MATERIAL }, { text: INVENTED }, { text: INVENTED }])
    const answer = await answerDespacho({ question: GOLPEADA, lang: 'es' }, { port: spy.port })
    expect(answer.ladder.resolvedAt).toBe('closed')
    expect(answer.citations).toEqual([])
    expect(answer.text).not.toContain('dañada de fábrica')
    expect(answer.text).toMatch(/^No respondo: ni el modelo barato ni el fuerte/)
    expect(answer.ladder.negative).toEqual({ terms: ['prueba', 'tengo', 'máquina', 'llegó', 'golpeada'], pieces: ['P4', 'P5', 'P6'], notFound: ['tengo'], why: 'no_citations' })
    expect(answer.ladder.steps.map((step) => step.state)).toEqual(['passed', 'passed', 'passed', 'passed', 'resolved'])
    expect(answer.dropped.filter((item) => item.reason === 'unverified_quote')).toHaveLength(4)
  })

  it('con el techo del mes alcanzado no llama a nadie y falla cerrada', async () => {
    const spy = live([])
    const answer = await answerDespacho(
      { question: GOLPEADA, lang: 'es' },
      {
        port: spy.port,
        assertBudget: async () => {
          throw new BudgetExhaustedError('2026-12', 25)
        },
      },
    )
    expect(spy.inputs).toEqual([])
    expect(answer.ladder.negative?.why).toBe('budget')
    expect(answer.ladder.steps[2]).toMatchObject({ state: 'passed', reason: 'budget' })
  })

  it('si los proveedores no responden, falla cerrada y cuenta lo que se alcanzó a gastar', async () => {
    const spy = live([{ text: MATERIAL }, { fail: 'server' }])
    const answer = await answerDespacho({ question: GOLPEADA, lang: 'es' }, { port: spy.port })
    expect(answer.ladder.negative?.why).toBe('unavailable')
    expect(answer.ladder.steps[2]).toMatchObject({ state: 'passed', reason: 'unavailable', calls: 2 })
    expect(answer.trace.calls.map((call) => [call.step, call.provider])).toEqual([
      ['law', 'gemini'],
      ['answer', 'gemini'],
    ])
    expect(answer.citations).toEqual([])
  })

  it('con el simulador, la sugerida del peldaño 5 llega al final sin inventar nada', async () => {
    for (const lang of LANGS) {
      const question = DESPACHO_SUGGESTED.find((item) => item.id === 'tecnico-comprobante')!.question[lang]
      const answer = await answerDespacho({ question, lang }, { port: local() })
      expect(answer.ladder.resolvedAt).toBe('closed')
      expect(answer.ladder.simulated).toBe(true)
      expect(answer.citations).toEqual([])
      expect(answer.ladder.negative?.notFound.length).toBeGreaterThan(0)
    }
  })
})

describe('lo que costó y lo que se ahorró (FR-5717 a FR-5720)', () => {
  it('el contrafactual es una llamada al fuerte con todo el material, al precio del proveedor que respondió o de la referencia', () => {
    const reference = directEstimate(GOLPEADA, 'es', null)
    expect(reference).toMatchObject({ provider: REFERENCE_PROVIDER, model: 'gemini-4-carbon', outputTokens: 800 })
    expect(reference.usd).toBeCloseTo(costUsd('gemini-4-carbon', { inputTokens: reference.inputTokens, outputTokens: 800 })!, 6)
    expect(directEstimate(GOLPEADA, 'es', 'claude').model).toBe('claude-opus-5-5')
    expect(directEstimate(GOLPEADA, 'es', 'simulator').provider).toBe(REFERENCE_PROVIDER)
  })

  it('en vivo el costo de la escalera es el gastado; con el simulador es el estimado y se marca simulado (escenario H4.2)', async () => {
    const paid = await answerDespacho({ question: GOLPEADA, lang: 'es' }, { port: live([{ text: MATERIAL }, { text: REAL }]).port })
    expect(paid.ladder.simulated).toBe(false)
    expect(paid.ladder.estimateUsd).toBeCloseTo(paid.ladder.spentUsd, 6)
    expect(paid.ladder.savedUsd).toBeCloseTo(paid.ladder.direct.usd - paid.ladder.spentUsd, 6)
    const simulated = await answerDespacho({ question: GOLPEADA, lang: 'es' }, { port: local() })
    expect(simulated.ladder).toMatchObject({ simulated: true, spentUsd: 0 })
    expect(simulated.ladder.estimateUsd).toBeGreaterThan(0)
    expect(simulated.ladder.steps[2]!.estimateUsd).toBe(simulated.ladder.estimateUsd)
    expect(ladderBasisUsd(simulated.ladder)).toBe(simulated.ladder.estimateUsd)
    expect(simulated.ladder.savedUsd).toBeCloseTo(simulated.ladder.direct.usd - simulated.ladder.estimateUsd, 6)
  })

  it('las ocho sugeridas cubren los cinco peldaños en cada idioma, cada cita trae su fragmento y los peldaños gratis no gastan (SC-5701, SC-5702, SC-5704, SC-5705)', () => {
    for (const lang of LANGS) {
      const answers = DESPACHO_SUGGESTED.map((item) => pregeneratedDespacho(item.id, lang)!)
      expect(new Set(answers.map((answer) => answer.ladder.resolvedAt))).toEqual(new Set(LADDER_RUNGS))
      for (const answer of answers) {
        for (const citation of answer.citations) expect(verifyQuote(citation.piece, citation.quote ?? '', lang), `${answer.question} ${citation.piece}`).toBe(true)
        if (answer.ladder.resolvedAt === 'rules' || answer.ladder.resolvedAt === 'search') {
          expect(answer.costUsd).toBe(0)
          expect(answer.ladder.estimateUsd).toBe(0)
          expect(answer.trace.calls).toEqual([])
        }
      }
    }
  })

  it('sobre las ocho sugeridas, la escalera cuesta al menos un 50 % menos que ir directo, como dice la tarjeta O1, y ninguna pasa el tope (SC-5706, SC-5707)', () => {
    for (const lang of LANGS) {
      const answers = DESPACHO_SUGGESTED.map((item) => pregeneratedDespacho(item.id, lang)!)
      const ladder = answers.reduce((sum, answer) => sum + ladderBasisUsd(answer.ladder), 0)
      const direct = answers.reduce((sum, answer) => sum + answer.ladder.direct.usd, 0)
      expect(ladder).toBeLessThanOrEqual(direct * 0.5)
      expect(Math.round((1 - ladder / direct) * 10) * 10).toBe(60)
      for (const answer of answers) expect(ladderBasisUsd(answer.ladder)).toBeLessThanOrEqual(answer.ladder.capUsd)
    }
  })

  it('el uso típico de Despacho y la ficha salen de las sugeridas: promedio por pregunta y contrafactual por caso', () => {
    const answers = LANGS.flatMap((lang) => DESPACHO_SUGGESTED.map((item) => pregeneratedDespacho(item.id, lang)!))
    const average = answers.reduce((sum, answer) => sum + ladderBasisUsd(answer.ladder), 0) / answers.length
    const typical = typicalCostUsd('despacho')!
    expect(Math.abs(typical - average) / average).toBeLessThan(0.1)
    const directAverage = answers.reduce((sum, answer) => sum + answer.ladder.direct.usd, 0) / answers.length
    const sheet = PROFESSION_SHEETS.despacho
    const perQuestion = costUsd(sheet.ladder!.direct.model, { inputTokens: sheet.ladder!.direct.input, outputTokens: sheet.ladder!.direct.output })!
    expect(Math.abs(perQuestion - directAverage) / directAverage).toBeLessThan(0.1)
    expect(sheet.ladder!.capUsd).toBe(LADDER_CAP_USD)
  })

  it('el contador de la sesión suma cada pregunta una vez y separa las simuladas (escenario H4.3)', () => {
    const golpeada = pregeneratedDespacho('golpeada', 'es')!.ladder
    const correo = pregeneratedDespacho('correo-p9', 'es')!.ladder
    const prescribio = pregeneratedDespacho('prescribio', 'es')!.ladder
    let session = addToSession(EMPTY_SESSION, 'suggested-golpeada', golpeada)
    session = addToSession(session, 'suggested-correo-p9', correo)
    session = addToSession(session, 'suggested-golpeada', golpeada)
    session = addToSession(session, 'suggested-prescribio', prescribio)
    session = addToSession(session, 'nada', null)
    const totals = sessionTotals(session)
    expect(totals.count).toBe(3)
    expect(totals.simulated).toBe(1)
    expect(totals.direct).toBeCloseTo(golpeada.direct.usd + correo.direct.usd + prescribio.direct.usd, 8)
    expect(totals.ladder).toBeCloseTo(golpeada.estimateUsd, 8)
    expect(totals.pct).toBe(savedPct(totals.saved, totals.direct))
    expect(sessionTotals(EMPTY_SESSION)).toMatchObject({ count: 0, pct: 0 })
  })
})

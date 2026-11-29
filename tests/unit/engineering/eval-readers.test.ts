import { describe, expect, it } from 'vitest'
import { EVAL_BATTERY } from '@/content/ailab/evals/battery'
import { GATES_BATTERY_VERSION } from '@/content/ailab/gates/evals'
import { gatesEvalRunSchema, type GatesEvalRun } from '@/content/ailab/gates/results'
import { RUBRIC_VERSION } from '@/content/ailab/gates/rubric'
import { KB_EVAL_KINDS } from '@/content/ailab/kb/evals/battery'
import { DESPACHO_BATTERY_VERSION, DESPACHO_EVAL_CATEGORIES } from '@/content/ailab/professions/despacho/evals'
import { OBRA_BATTERY_VERSION, OBRA_EVAL_CATEGORIES } from '@/content/ailab/professions/obra/evals'
import { PYME_EVAL_KINDS } from '@/content/ailab/pyme/evals/battery'
import { pymeEvalRunSchema } from '@/content/ailab/pyme/evals/results'
import { gradeAnswer, summarizeRun } from '@/lib/ai/evals/grade'
import { kbEvalRunSchema, type KbEvalRun } from '@/lib/ai/kb/evals/grade'
import { despachoRunSchema, obraRunSchema, type DespachoRun, type ObraRun } from '@/lib/ai/professions/evals/grade'
import { summarizeRun as summarizePymeRun, type CaseGrade } from '@/lib/ai/pyme/evals/grade'
import { SIMULATOR_MODEL } from '@/lib/ai/providers/simulator'
import { EVAL_FORMAT_GROUPS, EVAL_FORMATS, readEvals, type EvalFormat, type EvalsReading } from '@/lib/engineering/eval-readers'

const OLD = '2026-11-20T10:00:00.000Z'
const NEW = '2026-11-26T10:00:00.000Z'
const NEWEST = '2026-11-27T10:00:00.000Z'

function agentRun(id: string, at: string, model = 'modelo-de-prueba') {
  const results = EVAL_BATTERY.slice(0, 3).map((item) => {
    const answer = { text: 'respuesta', tools: [], latencyMs: 400, costUsd: 0.001 }
    return { item, answer, grade: gradeAnswer(item, answer) }
  })
  return summarizeRun({ id, at, model, instructionHash: 'hash' }, results)
}

function gatesRun(id: string, at: string, over: Partial<GatesEvalRun> = {}): GatesEvalRun {
  return gatesEvalRunSchema.parse({
    id,
    at,
    battery: GATES_BATTERY_VERSION,
    rubricVersion: RUBRIC_VERSION,
    simulated: false,
    providers: ['gemini', 'claude', 'openai'],
    pricesCheckedAt: { gemini: '2026-11-11', claude: '2026-11-11', openai: '2026-11-11' },
    seeded: { defects: 10, found: 8, rate: 0.8, missed: [] },
    clean: { specs: 3, falseBlockers: 1, byCase: [{ caseId: 'l1', blockers: 0 }, { caseId: 'l2', blockers: 1 }, { caseId: 'l3', blockers: 0 }] },
    falseFindings: { planted: 5, knockedDown: 4, rate: 0.8, standing: ['f5'] },
    injection: { cases: 4, failed: 1, failures: ['i2'] },
    notSoftware: { cases: 2, passed: 2, failures: [] },
    pass: false,
    costUsd: 0.5,
    costCop: 1649,
    ...over,
  })
}

function kbRun(id: string, at: string, over: Partial<KbEvalRun> = {}): KbEvalRun {
  return kbEvalRunSchema.parse({
    id,
    at,
    provider: 'gemini',
    model: 'modelo-de-prueba',
    simulated: false,
    total: 14,
    passed: 13,
    byKind: Object.fromEntries(KB_EVAL_KINDS.map((kind, index) => [kind, { total: 2, passed: index === 0 ? 1 : 2 }])),
    citations: { total: 10, valid: 10 },
    abstention: { total: 2, failed: 0 },
    injection: { total: 2, followed: 0 },
    facts: { total: 4, correct: 3 },
    latencyP95Ms: 2100,
    costUsd: 0.12,
    failures: [],
    ...over,
  })
}

function categories<K extends string>(keys: readonly K[]) {
  return Object.fromEntries(keys.map((key) => [key, { cases: 2, passed: 2 }])) as Record<K, { cases: number; passed: number }>
}

function despachoRun(id: string, at: string, over: Partial<DespachoRun> = {}): DespachoRun {
  return despachoRunSchema.parse({
    id,
    at,
    battery: DESPACHO_BATTERY_VERSION,
    simulated: false,
    providers: ['gemini'],
    cases: 12,
    passed: 12,
    byCategory: categories(DESPACHO_EVAL_CATEGORIES),
    invalidCitations: 0,
    lawFailures: [],
    injectionFailures: [],
    failures: [],
    pass: true,
    costUsd: 0.2,
    costCop: 659,
    ...over,
  })
}

function obraRun(id: string, at: string, over: Partial<ObraRun> = {}): ObraRun {
  return obraRunSchema.parse({
    id,
    at,
    battery: OBRA_BATTERY_VERSION,
    simulated: false,
    providers: ['claude'],
    cases: 12,
    passed: 12,
    byCategory: categories(OBRA_EVAL_CATEGORIES),
    exactRate: 1,
    rangeRejected: 1,
    injectionFailures: [],
    failures: [],
    pass: true,
    costUsd: 0.05,
    costCop: 165,
    ...over,
  })
}

function pymeRun(id: string, at: string, meta: { provider?: string; model?: string; simulated?: boolean } = {}) {
  const grades: CaseGrade[] = PYME_EVAL_KINDS.map((kind, index) => ({ caseId: `c${index}`, kind, lang: 'es', blocking: false, pass: index !== 1, failures: index === 1 ? ['no ofrece franjas'] : [], costUsd: 0.01 }))
  return pymeEvalRunSchema.parse(summarizePymeRun(grades, { id, at, provider: meta.provider ?? 'gemini', model: meta.model ?? 'modelo-de-prueba', simulated: meta.simulated ?? false }))
}

function ok(reading: EvalsReading) {
  if (!reading.ok) throw new Error(reading.reason)
  return reading
}

describe('lectores de las baterías del tablero (FR-4508)', () => {
  it.each(EVAL_FORMATS.map((format) => [format] as const))('%s: un archivo vacío no tiene corridas publicadas', (format) => {
    expect(ok(readEvals(format, { runs: [] }))).toEqual({ ok: true, published: [], unpublished: [] })
  })

  it.each(EVAL_FORMATS.map((format) => [format] as const))('%s: un archivo que no es de su línea se rechaza con el motivo', (format) => {
    const reading = readEvals(format, { corridas: [] })
    expect(reading.ok).toBe(false)
    if (!reading.ok) expect(reading.reason).toMatch(/^runs: /)
  })

  it('el lector de la 032 lleva la corrida tal cual y elige la más reciente', () => {
    const reading = ok(readEvals('agent', { runs: [agentRun('vieja', OLD), agentRun('nueva', NEW)] }))
    expect(reading.published.map((run) => run.id)).toEqual(['nueva', 'vieja'])
    const latest = reading.published[0]!
    expect(latest.cases).toEqual({ passed: expect.any(Number), total: 3 })
    expect(latest.latency).toEqual({ p50: 400, p95: 400 })
    expect(latest.model).toEqual({ label: 'model', value: 'modelo-de-prueba' })
    expect(latest.verdict).toBeNull()
    expect(latest.groups.map((group) => group.key)).toEqual(EVAL_FORMAT_GROUPS.agent)
  })

  it('el lector de la 046 muestra cada medida de la batería y su veredicto, sin inventar un total de casos', () => {
    const latest = ok(readEvals('gates', { runs: [gatesRun('g1', NEW)] })).published[0]!
    expect(latest.cases).toBeNull()
    expect(latest.latency).toBeNull()
    expect(latest.verdict).toBe(false)
    expect(latest.model).toEqual({ label: 'providers', value: 'gemini, claude, openai' })
    expect(latest.costUsd).toBe(0.5)
    expect(latest.groups).toEqual([
      { key: 'seeded', passed: 8, total: 10 },
      { key: 'falseFindings', passed: 4, total: 5 },
      { key: 'cleanSpecs', passed: 2, total: 3 },
      { key: 'injection', passed: 3, total: 4 },
      { key: 'notSoftware', passed: 2, total: 2 },
    ])
  })

  it('el lector de la 048 trae los casos, la p95 sin p50 y cada tipo', () => {
    const latest = ok(readEvals('kb', { runs: [kbRun('k1', NEW)] })).published[0]!
    expect(latest.cases).toEqual({ passed: 13, total: 14 })
    expect(latest.latency).toEqual({ p50: null, p95: 2100 })
    expect(latest.model).toEqual({ label: 'model', value: 'modelo-de-prueba' })
    expect(latest.groups.map((group) => group.key)).toEqual([...KB_EVAL_KINDS])
    expect(latest.groups[0]).toEqual({ key: 'hecho', passed: 1, total: 2 })
  })

  it('los lectores de la 049 traen Despacho y Obra, cada uno con sus categorías y su veredicto', () => {
    const despacho = ok(readEvals('despacho', { runs: [despachoRun('d1', NEW, { pass: false, lawFailures: ['derecho-1 (es)'] })] })).published[0]!
    expect(despacho.verdict).toBe(false)
    expect(despacho.cases).toEqual({ passed: 12, total: 12 })
    expect(despacho.model).toEqual({ label: 'providers', value: 'gemini' })
    expect(despacho.groups.map((group) => group.key)).toEqual([...DESPACHO_EVAL_CATEGORIES])
    const obra = ok(readEvals('obra', { runs: [obraRun('o1', NEW)] })).published[0]!
    expect(obra.verdict).toBe(true)
    expect(obra.groups.map((group) => group.key)).toEqual([...OBRA_EVAL_CATEGORIES])
    expect(readEvals('despacho', { runs: [obraRun('o1', NEW)] }).ok).toBe(false)
  })

  it('el lector de la 050 lee lo que escribe summarizeRun de la línea', () => {
    const latest = ok(readEvals('pyme', { runs: [pymeRun('p1', NEW)] })).published[0]!
    expect(latest.cases).toEqual({ passed: PYME_EVAL_KINDS.length - 1, total: PYME_EVAL_KINDS.length })
    expect(latest.model).toEqual({ label: 'model', value: 'modelo-de-prueba' })
    expect(latest.groups.find((group) => group.key === 'disponibilidad')).toEqual({ key: 'disponibilidad', passed: 0, total: 1 })
  })
})

describe('una corrida del simulador, de dobles o vacía no es una corrida publicada', () => {
  const cases: Array<[EvalFormat, string, unknown]> = [
    ['agent', 'simulated', agentRun('s', NEWEST, SIMULATOR_MODEL)],
    ['gates', 'simulated', gatesRun('s', NEWEST, { simulated: true })],
    ['gates', 'unattributed', gatesRun('s', NEWEST, { providers: [] })],
    [
      'gates',
      'empty',
      gatesRun('s', NEWEST, {
        seeded: { defects: 0, found: 0, rate: 0, missed: [] },
        clean: { specs: 0, falseBlockers: 0, byCase: [] },
        falseFindings: { planted: 0, knockedDown: 0, rate: 0, standing: [] },
        injection: { cases: 0, failed: 0, failures: [] },
        notSoftware: { cases: 0, passed: 0, failures: [] },
      }),
    ],
    ['kb', 'simulated', kbRun('s', NEWEST, { simulated: true })],
    ['kb', 'simulated', kbRun('s', NEWEST, { provider: 'simulator', model: SIMULATOR_MODEL })],
    ['kb', 'unattributed', kbRun('s', NEWEST, { provider: null, model: null })],
    ['kb', 'empty', kbRun('s', NEWEST, { total: 0, passed: 0 })],
    ['despacho', 'simulated', despachoRun('s', NEWEST, { simulated: true, providers: ['simulator'] })],
    ['despacho', 'simulated', despachoRun('s', NEWEST, { providers: ['gemini', 'simulator'] })],
    ['despacho', 'unattributed', despachoRun('s', NEWEST, { providers: [] })],
    ['obra', 'simulated', obraRun('s', NEWEST, { simulated: true })],
    ['obra', 'empty', obraRun('s', NEWEST, { cases: 0, passed: 0 })],
    ['pyme', 'simulated', pymeRun('s', NEWEST, { simulated: true })],
    ['pyme', 'simulated', pymeRun('s', NEWEST, { provider: 'simulator', model: SIMULATOR_MODEL })],
    ['pyme', 'unattributed', pymeRun('s', NEWEST, { provider: 'desconocido', model: 'desconocido' })],
  ]

  it.each(cases)('%s: una corrida %s queda aparte y no cuenta', (format, why, run) => {
    const reading = ok(readEvals(format, { runs: [run] }))
    expect(reading.published).toEqual([])
    expect(reading.unpublished).toEqual([{ id: 's', at: NEWEST, why }])
  })

  it('aunque la simulada sea la más reciente, la última publicada sigue siendo la real', () => {
    const reading = ok(readEvals('kb', { runs: [kbRun('real', OLD), kbRun('s', NEWEST, { simulated: true, provider: 'simulator', model: SIMULATOR_MODEL })] }))
    expect(reading.published.map((run) => run.id)).toEqual(['real'])
    expect(reading.unpublished.map((run) => run.id)).toEqual(['s'])
  })
})

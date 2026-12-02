import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ProfessionsStage } from '@/components/ailab/professions/ProfessionsStage'
import { ProfessionTrace } from '@/components/ailab/professions/ProfessionTrace'
import { labCardId } from '@/components/ailab/shell/LabCard'
import { labExperiment } from '@/content/ailab/catalog'
import { pregeneratedDespacho } from '@/content/ailab/professions/despacho/suggested'
import { pregeneratedObra } from '@/content/ailab/professions/obra/suggested'
import { A4_CARD_ANCHOR, PROFESSION_LIVE_PER_DAY, PROFESSION_MCP_PER_HOUR, PROFESSION_TEXT_MAX, PROFESSION_TEXT_MIN, PROFESSION_USES_PER_DAY, PROFESSIONS_CARD_ANCHOR } from '@/lib/ai/professions/limits'
import { QUESTION_MAX, QUESTION_MIN } from '@/lib/ai/professions/despacho/schema'
import { buildTrace, clipExtraction, EXTRACTION_TRACE_MAX, isSimulated, professionTraceSchema, traceCall, withoutLatency, type TraceCall } from '@/lib/ai/professions/trace'
import { RATE_LIMITS } from '@/lib/security/rate-limit'

const CALL: TraceCall = { step: 'answer', provider: 'gemini', model: 'gemini-3.8-flash', inputTokens: 3500, outputTokens: 500, latencyMs: 1200, costUsd: 0.0045, attempts: 1 }

describe('caja de cristal de los dos oficios (FR-4913)', () => {
  it('suma tokens, latencia y costo de cada llamada y dice si todo fue simulado', () => {
    const trace = buildTrace({ trade: 'despacho', pieces: null, dropped: [], law: null, injection: null, extraction: null, validation: null, calls: [{ ...CALL, step: 'law', inputTokens: 300, outputTokens: 20, latencyMs: 300, costUsd: 0.0003 }, CALL] })
    expect(trace).toMatchObject({ simulated: false, usage: { inputTokens: 3800, outputTokens: 520 }, latencyMs: 1500 })
    expect(trace.costUsd).toBeCloseTo(0.0048, 8)
    expect(professionTraceSchema.parse(trace)).toEqual(trace)
    expect(isSimulated([])).toBe(false)
    expect(isSimulated([{ ...CALL, provider: 'simulator' }])).toBe(true)
    expect(withoutLatency(trace).calls.every((call) => call.latencyMs === 0)).toBe(true)
    expect(traceCall('extract', { provider: 'claude', model: 'claude-haiku-5-5', usage: { inputTokens: 1, outputTokens: 2 }, latencyMs: 3, costUsd: 0, attempts: [] })).toMatchObject({ step: 'extract', provider: 'claude', attempts: 0 })
    expect(clipExtraction({ text: 'x'.repeat(EXTRACTION_TRACE_MAX * 2) }).length).toBeLessThanOrEqual(EXTRACTION_TRACE_MAX + 1)
  })

  it('en Despacho muestra las piezas leídas y citadas, lo descartado, la clasificación de derecho, la instrucción escondida y las llamadas', () => {
    const answer = pregeneratedDespacho('mixta', 'es')!
    const trace = { ...answer.trace, dropped: [{ kind: 'citation' as const, value: 'P12', reason: 'unknown_piece' as const }] }
    const html = renderToStaticMarkup(createElement(ProfessionTrace, { lang: 'es', trace }))
    expect(html).toContain('Caja de cristal')
    expect(html).toContain('P1, P2, P4, P5, P6, P7 y P8')
    expect(html).toContain('P12: cita una pieza que no existe')
    expect(html).toMatch(/data-cw-trace-law="mixed"/)
    expect(html).toContain('prescripcion')
    expect(html).toMatch(/Responder con el modelo fuerte: Simulador · simulador/)
    const cheap = renderToStaticMarkup(createElement(ProfessionTrace, { lang: 'es', trace: pregeneratedDespacho('golpeada', 'es')!.trace }))
    expect(cheap).toMatch(/Responder: Simulador · simulador/)
    const p9 = renderToStaticMarkup(createElement(ProfessionTrace, { lang: 'es', trace: pregeneratedDespacho('correo-p9', 'es')!.trace }))
    expect(p9).toMatch(/data-cw-trace-injection="data"/)
    const rules = renderToStaticMarkup(createElement(ProfessionTrace, { lang: 'en', trace: pregeneratedDespacho('prescribio', 'en')!.trace }))
    expect(rules).toContain('None: the rules were enough and nothing was spent.')
  })

  it('en Obra muestra lo extraído por el modelo y la validación contra los rangos', () => {
    const proposal = pregeneratedObra('placa-80', 'es')!
    const html = renderToStaticMarkup(createElement(ProfessionTrace, { lang: 'es', trace: proposal.trace }))
    expect(html).toMatch(/data-cw-trace-extraction=""/)
    expect(html).toContain('&quot;unit&quot;: &quot;m&quot;')
    expect(html).toMatch(/data-cw-trace-validation="1"/)
    expect(html).toContain('1 valores no pasaron.')
  })
})

describe('el contenedor de la tarjeta O1 (FR-4916)', () => {
  it('trae el selector de oficio, el enlace a la A4 «versión sin modelo» y los dos oficios, con Obra oculto al empezar', () => {
    const html = renderToStaticMarkup(createElement(ProfessionsStage, { lang: 'es', experiment: 'O1', consent: false, downloads: labExperiment('O1').downloads, t: (key: string) => key }))
    expect(html).toMatch(/data-cw-professions-trade="despacho"[^>]*checked=""|checked=""[^>]*data-cw-professions-trade="despacho"/)
    expect(html).toContain(`href="#${A4_CARD_ANCHOR}"`)
    expect(html).toMatch(/<section hidden=""[^>]*data-cw-professions-panel="obra"/)
    expect(html).toMatch(/data-cw-despacho-citation="P5" data-relation="supports"/)
    expect(html).toContain('data-cw-professions-sheet="despacho"')
    expect(html.replace(/<[^>]+>/g, '')).toContain('claude mcp add --transport http despacho-demo https://cherced-world.vercel.app/api/mcp/despacho')
    expect(html).toContain('role="tree"')
  })

  it('los límites que ve el cliente son los que aplica el servidor', () => {
    expect(PROFESSION_USES_PER_DAY).toBe(RATE_LIMITS.professions.limit)
    expect(PROFESSION_LIVE_PER_DAY).toBe(RATE_LIMITS.professionsDaily.limit)
    expect(PROFESSION_MCP_PER_HOUR).toBe(RATE_LIMITS.mcpDespacho.limit)
    expect(PROFESSION_MCP_PER_HOUR).toBe(RATE_LIMITS.mcpObra.limit)
    expect(labExperiment('O1').limit?.uses).toBe(PROFESSION_USES_PER_DAY)
    expect([PROFESSION_TEXT_MIN, PROFESSION_TEXT_MAX]).toEqual([QUESTION_MIN, QUESTION_MAX])
    expect(PROFESSIONS_CARD_ANCHOR).toBe(labCardId('O1'))
    expect(A4_CARD_ANCHOR).toBe(labCardId('A4'))
  })

  it('la tarjeta A4 y sus componentes no cambian: la O1 solo los importa', () => {
    for (const file of ['components/ailab/professions/ObraAgent.tsx', 'components/ailab/professions/DespachoAgent.tsx']) {
      const source = readFileSync(join(process.cwd(), file), 'utf8')
      expect(source).not.toMatch(/from '@\/components\/ailab\/showcases\/(?!use-obra-python')/)
    }
  })
})

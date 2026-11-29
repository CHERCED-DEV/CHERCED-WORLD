import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { callTool, modernRequest, resultOf, send, textOf } from '../mcp/support/rpc'
import { portfolioSetup } from '../mcp/support/setup'

const route = await import('@/app/api/mcp/obra/route')
const { obraServer, OBRA_MCP_INSTRUCTIONS } = await import('@/lib/mcp/servers/obra/server')
const { logOutput, pricesOutput, SAMPLE_ESTIMATE, sampleOutput, validateOutput } = await import('@/lib/mcp/servers/obra/tools')
const { OBRA_LIMITS, OBRA_LOG, OBRA_PRICES } = await import('@/content/ailab/showcases/obra')
const { obraInput } = await import('@/lib/ailab/pyodide/input')
const { ESTIMATE_FILE } = await import('@/lib/ailab/pyodide/estimate-source')
const { RATE_LIMITS } = await import('@/lib/security/rate-limit')

const TOOLS = ['leer_bitacora', 'validar_entrada', 'precios_de_ejemplo', 'estimado_de_la_muestra']

const RUNNER = [
  'import importlib.util, json, sys',
  'spec = importlib.util.spec_from_file_location("estimate", sys.argv[1])',
  'module = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(module)',
  'print(module.estimate_json(sys.stdin.read()))',
].join('\n')

function findPython(): string | null {
  for (const command of ['python3', 'python']) {
    const probe = spawnSync(command, ['-I', '-c', 'import numpy'], { encoding: 'utf8' })
    if (probe.status === 0) return command
  }
  return null
}

const PYTHON = findPython()

beforeEach(portfolioSetup)

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('MCP de Obra en /api/mcp/obra (FR-4908)', () => {
  it('tools/list: cuatro herramientas de solo lectura, en orden fijo y con outputSchema', async () => {
    const tools = resultOf(await send(route, modernRequest('tools/list'))).tools as Array<Record<string, unknown>>
    expect(tools.map((tool) => tool.name)).toEqual(TOOLS)
    for (const tool of tools) {
      expect((tool.annotations as Record<string, unknown>).readOnlyHint).toBe(true)
      expect(tool.outputSchema).toBeDefined()
    }
    expect(obraServer.limits).toEqual({ visitor: 'mcpObra', daily: 'mcpDaily' })
    expect(OBRA_MCP_INSTRUCTIONS).toMatch(/never computed from memory/)
  })

  it('validar_entrada con un valor fuera de rango devuelve el campo, el valor y el rango (escenario H4.2)', async () => {
    const result = await callTool(route, 'validar_entrada', { entrada: { tipo: 'slab', cantidad: 1, a: 6, b: 8, c: 80 } })
    expect(result.isError).toBe(false)
    const structured = validateOutput.parse(result.structuredContent)
    expect(structured.valid).toBe(false)
    expect(structured.entry).toBeNull()
    expect(structured.errors).toEqual([{ field: 'c', value: 80, min: OBRA_LIMITS.c.min, max: OBRA_LIMITS.c.max, reason: 'range' }])
    expect(textOf(result)).toMatch(/allowed 0.05 to 30/)
  })

  it('validar_entrada pasa centímetros a metros, muestra la conversión y rechaza un elemento o una cantidad que no valen', async () => {
    const ok = validateOutput.parse((await callTool(route, 'validar_entrada', { entrada: { tipo: 'Column', cantidad: 8, a: 30, b: 30, c: 270, unidad: 'cm' } })).structuredContent)
    expect(ok).toMatchObject({ valid: true, entry: { kind: 'column', values: { count: 8, a: 0.3, b: 0.3, c: 2.7 } } })
    expect(ok.conversions.map((item) => [item.field, item.meters])).toEqual([
      ['a', 0.3],
      ['b', 0.3],
      ['c', 2.7],
    ])
    const bad = validateOutput.parse((await callTool(route, 'validar_entrada', { entrada: { tipo: 'muro', cantidad: 2.5, a: 1, b: 1, c: 1 } })).structuredContent)
    expect(bad.errors.map((error) => [error.field, error.reason])).toEqual([
      ['kind', 'kind'],
      ['count', 'integer'],
    ])
    expect((await callTool(route, 'validar_entrada', { entrada: { tipo: 'slab' } })).isError).toBe(true)
  })

  it('leer_bitacora y precios_de_ejemplo devuelven la muestra de la A4, marcada como ejemplo', async () => {
    const log = logOutput.parse((await callTool(route, 'leer_bitacora', {})).structuredContent)
    expect(log.log.map((entry) => entry.id)).toEqual(OBRA_LOG.map((entry) => entry.id))
    expect(log.limits).toEqual(OBRA_LIMITS)
    const prices = pricesOutput.parse((await callTool(route, 'precios_de_ejemplo', { idioma: 'en' })).structuredContent)
    expect(prices.example).toBe(true)
    expect(prices.prices.map((price) => [price.id, price.value])).toEqual(OBRA_PRICES.map((price) => [price.id, price.value]))
  })

  it('estimado_de_la_muestra es el pregenerado y versionado, de la bitácora de ejemplo y sin calcular nada nuevo', async () => {
    const structured = sampleOutput.parse((await callTool(route, 'estimado_de_la_muestra', {})).structuredContent)
    expect(structured.computedBy).toBe(ESTIMATE_FILE)
    expect(SAMPLE_ESTIMATE.input).toEqual(obraInput(Object.fromEntries(OBRA_LOG.map((entry) => [entry.id, entry.values]))))
    expect(structured.estimate.lines.map((line) => [line.id, line.quantity, line.cost])).toEqual([
      ['concrete', 13.08, 8_109_600],
      ['steel', 1305, 7_047_000],
      ['formwork', 100.96, 4_240_320],
      ['labor', 13.08, 2_354_400],
    ])
    expect([structured.estimate.subtotal, structured.estimate.contingency, structured.estimate.total]).toEqual([21_751_320, 1_087_566, 22_838_886])
  })

  it.skipIf(!PYTHON)('el pregenerado es lo que da estimate.py hoy con la misma entrada (si Python y numpy están en la máquina)', () => {
    const run = spawnSync(PYTHON!, ['-I', '-c', RUNNER, join(process.cwd(), ESTIMATE_FILE)], { input: JSON.stringify(SAMPLE_ESTIMATE.input), encoding: 'utf8' })
    expect(run.status, run.stderr).toBe(0)
    expect(JSON.parse(run.stdout)).toEqual(SAMPLE_ESTIMATE.estimate)
  })

  it('limita a 60 llamadas por hora por IP con su propia acción (mcpObra)', async () => {
    expect(RATE_LIMITS.mcpObra).toEqual({ limit: 60, windowMs: 60 * 60_000 })
    const ip = '203.0.113.50'
    for (let call = 0; call < RATE_LIMITS.mcpObra.limit; call += 1) expect((await send(route, modernRequest('tools/list', {}, { ip }))).status).toBe(200)
    expect((await send(route, modernRequest('tools/list', {}, { ip }))).status).toBe(429)
  })
})

import { describe, expect, it } from 'vitest'
import { USD_TO_COP } from '@/lib/ai/pricing'
import { detectContact, MASKED_EMAIL, MASKED_PHONE, maskDeep, maskText } from '@/lib/ai/pyme/mask'
import { addStep, finishTrace, newTrace, traceCall } from '@/lib/ai/pyme/trace'
import { conversation, liveTurn, request, SATURDAY, simulate, toolsReply } from './support'

const ASK = 'Quiero un ramo de girasoles para el sábado en el barrio La Castellana, ¿cuánto vale con domicilio?'

describe('enmascarado de teléfonos y correos (FR-5011)', () => {
  it('enmascara teléfonos en varios formatos y correos', () => {
    for (const phone of ['310 555 9988', '+57 310 555 9988', '(310) 555-9988', '3105559988', '310.555.9988', '+1 (415) 555-0100']) {
      expect(maskText(`llámame al ${phone} hoy`), phone).toBe(`llámame al ${MASKED_PHONE} hoy`)
      expect(detectContact(phone).phone, phone).toBe(true)
    }
    expect(maskText('escribe a ana.prueba+flores@ejemplo.com.co')).toBe(`escribe a ${MASKED_EMAIL}`)
    expect(detectContact('ana@ejemplo.com')).toEqual({ phone: false, email: true })
  })

  it('no toca dinero, fechas, horas, franjas, ids ni cantidades', () => {
    const text = 'Total $1.250.000 o COP 1,250,000, el 2026-12-05 de 14:00 a 16:00, franja 09-11, C-1a2b3c, 12 rosas y 300 ramos.'
    expect(maskText(text)).toBe(text)
    expect(detectContact(text)).toEqual({ phone: false, email: false })
  })

  it('enmascara en profundidad sin cambiar números ni la forma', () => {
    expect(maskDeep({ cliente: 'Ana, 310 555 9988', items: [{ sku: 'GIR-06', cantidad: 1 }], notas: ['ana@ejemplo.com'], totalCop: 74_000 })).toEqual({
      cliente: `Ana, ${MASKED_PHONE}`,
      items: [{ sku: 'GIR-06', cantidad: 1 }],
      notas: [MASKED_EMAIL],
      totalCop: 74_000,
    })
  })
})

describe('la traza por turno (H4, FR-5011)', () => {
  it('con el simulador muestra consultar_catalogo y cotizar con sus argumentos y el total del servidor, y el costo en cero', async () => {
    const reply = await simulate(request([{ role: 'cliente', text: ASK }]))
    const [first] = reply.trace.steps
    expect(first!.calls.map((call) => call.tool)).toEqual(['consultar_catalogo', 'cotizar'])
    expect(first!.calls[0]!.args).toEqual({ consulta: 'Ramo de 6 girasoles' })
    expect(first!.calls[1]!.result).toMatchObject({ cotizacion: { productosCop: 65_000, domicilioCop: 9_000, totalCop: 74_000 } })
    for (const step of reply.trace.steps) expect(step).toMatchObject({ provider: 'simulator', model: 'simulador', inputTokens: 0, outputTokens: 0, costUsd: 0 })
    expect(reply.trace).toMatchObject({ costUsd: 0, costCop: 0, inputTokens: 0, outputTokens: 0 })
    expect(reply.trace.guards.map((guard) => guard.id)).toEqual(['agenda', 'ya-quedo', 'cifras'])
  })

  it('en vivo suma tokens, latencia y costo de cada paso, en USD y en COP', async () => {
    const { turn } = liveTurn([
      toolsReply({ calls: [{ name: 'cotizar', args: { items: [{ sku: 'GIR-06', cantidad: 1 }], zona: 'La Castellana', fecha: SATURDAY } }], usage: { inputTokens: 3000, outputTokens: 120 } }),
      toolsReply({ reply: 'Total $74.000, en la tarjeta.', usage: { inputTokens: 3400, outputTokens: 80 } }),
    ])
    const reply = await turn(request([{ role: 'cliente', text: ASK }]))
    expect(reply.trace.inputTokens).toBe(6400)
    expect(reply.trace.outputTokens).toBe(200)
    expect(reply.usage).toEqual({ inputTokens: 6400, outputTokens: 200 })
    const expected = (6400 * 0.75 + 200 * 3.75) / 1_000_000
    expect(reply.trace.costUsd).toBeCloseTo(expected, 8)
    expect(reply.costUsd).toBe(reply.trace.costUsd)
    expect(reply.trace.costCop).toBe(Math.round(reply.trace.costUsd * USD_TO_COP))
    expect(reply.trace.steps.map((step) => [step.provider, step.model])).toEqual([
      ['gemini', 'gemini-3.8-flash'],
      ['gemini', 'gemini-3.8-flash'],
    ])
    expect(reply.model).toBe('gemini-3.8-flash')
  })

  it('enmascara lo que entra en la traza y muestra el nombre de la herramienta con ñ', () => {
    const call = traceCall({ name: 'escalar_al_dueno', args: { motivo: 'Llamar al 310 555 9988' }, ok: true, code: null, result: { aviso: 'ana@ejemplo.com' } })
    expect(call).toEqual({ tool: 'escalar_al_dueño', args: { motivo: `Llamar al ${MASKED_PHONE}` }, ok: true, code: null, result: { aviso: MASKED_EMAIL } })
    const trace = newTrace()
    addStep(trace, { provider: 'claude', model: 'claude-haiku-5-5', inputTokens: 10, outputTokens: 5, latencyMs: 7, costUsd: 0.0000123 }, [])
    expect(finishTrace(trace)).toMatchObject({ inputTokens: 10, outputTokens: 5, latencyMs: 7, costUsd: 0.000012 })
  })

  it('el pedido pendiente y su traza nunca llevan el teléfono que escribió el cliente', async () => {
    const chat = conversation()
    await chat.say(ASK)
    const reply = await chat.say('Sí, a las 2 de la tarde, a nombre de Ana Prueba 310 555 9988')
    expect(JSON.stringify(reply)).not.toContain('310 555 9988')
  })
})

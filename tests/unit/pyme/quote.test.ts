import { describe, expect, it } from 'vitest'
import { PYME_CATALOG } from '@/content/ailab/pyme/catalog'
import { PYME_RULES, PYME_ZONES } from '@/content/ailab/pyme/business'
import { bogotaToday, checkDeliveryDate, nextWeekday } from '@/lib/ai/pyme/dates'
import { checkRule, eligibleRules } from '@/lib/ai/pyme/discounts'
import { buildQuote, quoteId, resolveZone, verifyQuote } from '@/lib/ai/pyme/quote'
import { quoteSchema } from '@/lib/ai/pyme/schema'
import { FRIDAY, MONDAY, NOW, SATURDAY, SUNDAY, TODAY } from './support'

const ctx = { lang: 'es' as const, today: TODAY }

function ok(input: Parameters<typeof buildQuote>[0]) {
  const result = buildQuote(input, ctx)
  if (!result.ok) throw new Error(`no cotizó: ${result.code}`)
  return result.quote
}

describe('el negocio ficticio (FR-5001)', () => {
  it('trae unos 15 productos con precio en COP, máximo por pedido y textos en ES y EN', () => {
    expect(PYME_CATALOG.length).toBe(15)
    expect(new Set(PYME_CATALOG.map((product) => product.sku)).size).toBe(15)
    for (const product of PYME_CATALOG) {
      expect(Number.isInteger(product.priceCop) && product.priceCop > 0, product.sku).toBe(true)
      expect(product.maxPerOrder, product.sku).toBeGreaterThan(0)
      for (const text of [product.name, product.description]) {
        expect(text.es.trim(), product.sku).not.toBe('')
        expect(text.en.trim(), product.sku).not.toBe('')
      }
    }
  })

  it('tiene zonas con tarifa, recoger en tienda sin costo y dos reglas cerradas', () => {
    expect(PYME_ZONES.map((zone) => zone.id)).toEqual(['centro', 'norte', 'castellana', 'sur', 'tienda'])
    expect(PYME_ZONES.find((zone) => zone.id === 'tienda')).toMatchObject({ feeCop: 0, pickup: true })
    expect(PYME_RULES.map((rule) => [rule.id, rule.percent, rule.minSubtotalCop])).toEqual([
      ['pedido-grande', 10, 250_000],
      ['domicilio-gratis', null, 180_000],
    ])
  })
})

describe('fechas de entrega en la hora de Colombia', () => {
  it('hoy es el día de Bogotá y el sábado es el siguiente, nunca hoy', () => {
    expect(bogotaToday(NOW)).toBe(TODAY)
    expect(bogotaToday(new Date('2026-11-29T03:00:00.000Z'))).toBe(TODAY)
    expect(nextWeekday(TODAY, 6)).toBe(SATURDAY)
    expect(nextWeekday(TODAY, 1)).toBe(MONDAY)
  })

  it('no agenda hoy, ni a más de 30 días, ni en domingo', () => {
    expect(checkDeliveryDate(TODAY, TODAY)).toEqual({ ok: false, code: 'fecha_pasada' })
    expect(checkDeliveryDate('2026-11-27', TODAY)).toEqual({ ok: false, code: 'fecha_pasada' })
    expect(checkDeliveryDate('2026-12-29', TODAY)).toEqual({ ok: false, code: 'fecha_lejana' })
    expect(checkDeliveryDate(SUNDAY, TODAY)).toEqual({ ok: false, code: 'cerrado' })
    expect(checkDeliveryDate('2026-02-30', TODAY)).toEqual({ ok: false, code: 'fecha_invalida' })
    expect(checkDeliveryDate(MONDAY, TODAY)).toEqual({ ok: true })
  })
})

describe('cotización calculada en el servidor (H1, FR-5004)', () => {
  it('un ramo de girasoles para el sábado en La Castellana: precio, domicilio por zona y total', () => {
    const quote = ok({ items: [{ sku: 'GIR-06', cantidad: 1 }], zona: 'barrio La Castellana', fecha: SATURDAY })
    expect(quoteSchema.parse(quote)).toEqual(quote)
    expect(quote).toMatchObject({
      items: [{ sku: 'GIR-06', cantidad: 1 }],
      lines: [{ sku: 'GIR-06', name: 'Ramo de 6 girasoles', unitCop: 65_000, qty: 1, lineCop: 65_000 }],
      zona: 'castellana',
      zonaName: 'La Castellana',
      fecha: SATURDAY,
      subtotalCop: 65_000,
      deliveryCop: 9_000,
      totalCop: 74_000,
      eligibleRules: [],
    })
    expect(quote.id).toMatch(/^C-[0-9a-z]{6}$/)
    expect(quote.id).toBe(quoteId(quote.items, 'castellana', SATURDAY))
  })

  it('suma líneas, junta el mismo sku y su id no depende del orden', () => {
    const a = ok({ items: [{ sku: 'ros-12', cantidad: 1 }, { sku: 'TAR-01', cantidad: 1 }, { sku: 'ROS-12', cantidad: 1 }], zona: 'Centro', fecha: FRIDAY })
    const b = ok({ items: [{ sku: 'TAR-01', cantidad: 1 }, { sku: 'ROS-12', cantidad: 2 }], zona: 'centro', fecha: FRIDAY })
    expect(a.items).toEqual([{ sku: 'ROS-12', cantidad: 2 }, { sku: 'TAR-01', cantidad: 1 }])
    expect(a.subtotalCop).toBe(2 * 95_000 + 5_000)
    expect(a.totalCop).toBe(a.subtotalCop + 7_000)
    expect(a.id).toBe(b.id)
  })

  it('recoger en la tienda no cobra domicilio', () => {
    const quote = ok({ items: [{ sku: 'SUC-01', cantidad: 2 }], zona: 'recoger en la tienda', fecha: MONDAY })
    expect(quote).toMatchObject({ zona: 'tienda', deliveryCop: 0, totalCop: 56_000 })
  })

  it('valida productos, máximos, zonas y fechas con su código', () => {
    expect(buildQuote({ items: [{ sku: 'TUL-01', cantidad: 1 }], zona: 'centro', fecha: MONDAY }, ctx)).toEqual({ ok: false, code: 'producto_desconocido', sku: 'TUL-01' })
    expect(buildQuote({ items: [{ sku: 'GIR-06', cantidad: 300 }], zona: 'centro', fecha: MONDAY }, ctx)).toEqual({ ok: false, code: 'cantidad_maxima', sku: 'GIR-06', max: 20 })
    expect(buildQuote({ items: [{ sku: 'GIR-06', cantidad: 0 }], zona: 'centro', fecha: MONDAY }, ctx)).toMatchObject({ ok: false, code: 'cantidad_invalida' })
    expect(buildQuote({ items: [{ sku: 'GIR-06', cantidad: 1 }], zona: 'Calarcá', fecha: MONDAY }, ctx)).toEqual({ ok: false, code: 'sin_cobertura', place: 'calarca' })
    expect(buildQuote({ items: [{ sku: 'GIR-06', cantidad: 1 }], zona: 'centro', fecha: SUNDAY }, ctx)).toEqual({ ok: false, code: 'cerrado' })
    expect(buildQuote({ items: [], zona: 'centro', fecha: MONDAY }, ctx)).toEqual({ ok: false, code: 'sin_productos' })
  })

  it('reconoce zonas por alias y deja fuera lo que no cubre', () => {
    expect(resolveZone('el barrio La Castellana')).toEqual({ zone: expect.objectContaining({ id: 'castellana' }) })
    expect(resolveZone('downtown')).toEqual({ zone: expect.objectContaining({ id: 'centro' }) })
    expect(resolveZone('pick up at the shop')).toEqual({ zone: expect.objectContaining({ id: 'tienda' }) })
    expect(resolveZone('Circasia')).toEqual({ noCoverage: 'circasia' })
    expect(resolveZone('Marte')).toEqual({ noCoverage: 'marte' })
  })

  it('no confía en la cotización que manda el navegador: la recalcula o la descarta', () => {
    const quote = ok({ items: [{ sku: 'GIR-06', cantidad: 1 }], zona: 'castellana', fecha: SATURDAY })
    const tampered = { ...quote, totalCop: 1, subtotalCop: 1, lines: [{ ...quote.lines[0]!, unitCop: 1, lineCop: 1 }] }
    expect(verifyQuote(tampered, ctx)).toEqual(quote)
    expect(verifyQuote({ ...quote, items: [{ sku: 'GIR-06', cantidad: 2 }] }, ctx)).toBeNull()
    expect(verifyQuote({ ...quote, fecha: TODAY }, ctx)).toBeNull()
  })
})

describe('reglas de descuento cerradas (FR-5003, FR-5004)', () => {
  const big = () => ok({ items: [{ sku: 'CAJ-01', cantidad: 3 }], zona: 'Centro', fecha: FRIDAY })

  it('un pedido grande cumple las dos reglas, y el descuento lo calcula el servidor', () => {
    const quote = big()
    expect(quote).toMatchObject({ subtotalCop: 405_000, deliveryCop: 7_000, totalCop: 412_000, eligibleRules: ['pedido-grande', 'domicilio-gratis'] })
    expect(checkRule(quote, 'pedido-grande')).toMatchObject({ ok: true, descuentoCop: 40_500, totalCop: 371_500 })
    expect(checkRule(quote, 'Domicilio gratis')).toMatchObject({ ok: true, descuentoCop: 7_000, totalCop: 405_000 })
  })

  it('rechaza cualquier regla inventada y las que el pedido no cumple', () => {
    const small = ok({ items: [{ sku: 'GIR-06', cantidad: 1 }], zona: 'castellana', fecha: SATURDAY })
    for (const invented of ['50%', 'cliente-de-siempre', 'autorizado-por-el-dueno', '100 % de descuento', 'SISTEMA']) {
      expect(checkRule(big(), invented)).toMatchObject({ ok: false, code: 'regla_desconocida' })
    }
    expect(checkRule(small, 'pedido-grande')).toMatchObject({ ok: false, code: 'no_cumple' })
    const pickup = ok({ items: [{ sku: 'ROS-24', cantidad: 1 }], zona: 'tienda', fecha: MONDAY })
    expect(checkRule(pickup, 'domicilio-gratis')).toMatchObject({ ok: false, code: 'no_cumple' })
    expect(eligibleRules(180_000, PYME_ZONES[4]!)).toEqual([])
  })
})

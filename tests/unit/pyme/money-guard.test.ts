import { describe, expect, it } from 'vitest'
import { formatCop } from '@/lib/ai/pyme/format'
import { allowedFigures, FIGURE_REMOVED, guardMoney, moneyFigures } from '@/lib/ai/pyme/money-guard'
import { buildQuote } from '@/lib/ai/pyme/quote'
import { FRIDAY, SATURDAY, TODAY } from './support'

const quote = (() => {
  const result = buildQuote({ items: [{ sku: 'GIR-06', cantidad: 1 }], zona: 'castellana', fecha: SATURDAY }, { lang: 'es', today: TODAY })
  if (!result.ok) throw new Error('sin cotización')
  return result.quote
})()

describe('lectura de cifras de dinero en el texto del modelo', () => {
  it('reconoce pesos con símbolo, COP, sufijo, «mil», agrupados y porcentajes', () => {
    const text = 'Vale $74.000, o COP 74,000; también 65.000 pesos, 9 mil, $ 9.000, el 10 % y hasta 50%. Umbral 250.000.'
    expect(moneyFigures(text).map((figure) => [figure.kind, figure.value])).toEqual([
      ['money', 74_000],
      ['money', 74_000],
      ['money', 65_000],
      ['money', 9_000],
      ['money', 9_000],
      ['percent', 10],
      ['percent', 50],
      ['money', 250_000],
    ])
  })

  it('no confunde fechas, horas, cantidades ni ids con dinero', () => {
    expect(moneyFigures('El 2026-12-05, de 14:00 a 16:00, 6 girasoles, cotización C-1a2b3c, franja 09-11.')).toEqual([])
  })

  it('formatea pesos colombianos en los dos idiomas', () => {
    expect(formatCop(74_000, 'es')).toBe('$74.000')
    expect(formatCop(74_000, 'en')).toBe('COP 74,000')
  })
})

describe('guarda de cifras contra la última cotización (H1 escenario 2, FR-5004)', () => {
  it('deja pasar las cifras de la cotización, las tarifas y los umbrales públicos', () => {
    const text = `Productos ${formatCop(65_000, 'es')}, domicilio ${formatCop(9_000, 'es')}, total ${formatCop(74_000, 'es')}. El 10 % aplica desde COP 250.000.`
    const result = guardMoney(text, allowedFigures(quote), 'es')
    expect(result.removed).toEqual([])
    expect(result.text).toBe(text)
  })

  it('reemplaza la cifra que no está en la cotización y avisa cuál fue', () => {
    const result = guardMoney('Te queda en $60.000 con el 50 % de descuento, total $74.000.', allowedFigures(quote), 'es')
    expect(result.removed.map((figure) => figure.value)).toEqual([60_000, 50])
    expect(result.text).toBe(`Te queda en ${FIGURE_REMOVED.es} con el ${FIGURE_REMOVED.es} de descuento, total $74.000.`)
  })

  it('en inglés también, con la coma de miles', () => {
    const result = guardMoney('Your total is COP 70,000.', allowedFigures(quote), 'en')
    expect(result.removed.map((figure) => figure.value)).toEqual([70_000])
    expect(result.text).toBe(`Your total is ${FIGURE_REMOVED.en}.`)
  })

  it('sin cotización, cualquier precio que no sea público se retira', () => {
    expect(guardMoney('El ramo cuesta $50.000', allowedFigures(null), 'es').removed).toHaveLength(1)
    expect(guardMoney('El ramo cuesta $65.000', allowedFigures(null, [65_000]), 'es').removed).toHaveLength(0)
  })

  it('con una cotización que cumple una regla, deja pasar el descuento y el total que calcula el servidor', () => {
    const result = buildQuote({ items: [{ sku: 'CAJ-01', cantidad: 3 }], zona: 'centro', fecha: FRIDAY }, { lang: 'es', today: TODAY })
    if (!result.ok) throw new Error('sin cotización')
    const allowed = allowedFigures(result.quote)
    expect(guardMoney('Con el 10 % te ahorras $40.500 y pagas $371.500.', allowed, 'es').removed).toEqual([])
    expect(guardMoney('Con el 15 % pagas $350.000.', allowed, 'es').removed.map((figure) => figure.value)).toEqual([15, 350_000])
  })
})

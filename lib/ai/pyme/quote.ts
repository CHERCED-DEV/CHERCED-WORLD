import { PYME_BUSINESS, PYME_NO_COVERAGE, PYME_ZONES, type PymeZone } from '@/content/ailab/pyme/business'
import { pymeProduct } from '@/content/ailab/pyme/catalog'
import type { Locale } from '@/lib/i18n/config'
import { checkDeliveryDate } from './dates'
import { eligibleRules } from './discounts'
import type { Cotizacion, QuoteItem } from './schema'
import { fnv36, hasWord, normalize } from './text'

export type QuoteErrorCode =
  | 'sin_productos'
  | 'demasiadas_lineas'
  | 'producto_desconocido'
  | 'cantidad_invalida'
  | 'cantidad_maxima'
  | 'zona_desconocida'
  | 'sin_cobertura'
  | 'fecha_invalida'
  | 'fecha_pasada'
  | 'fecha_lejana'
  | 'cerrado'

export type QuoteFailure = { ok: false; code: QuoteErrorCode; sku?: string; max?: number; place?: string }

export type QuoteResult = { ok: true; quote: Cotizacion } | QuoteFailure

export type QuoteContext = { lang: Locale; today: string }

export type ZoneMatch = { zone: PymeZone } | { noCoverage: string } | null

export function resolveZone(text: string): ZoneMatch {
  const wanted = normalize(text)
  if (!wanted) return null
  const exact = PYME_ZONES.find((zone) => zone.id === wanted)
  if (exact) return { zone: exact }
  let best: { zone: PymeZone; length: number } | null = null
  for (const zone of PYME_ZONES) {
    for (const alias of [zone.id, ...zone.aliases, normalize(zone.name.es), normalize(zone.name.en)]) {
      if (hasWord(wanted, alias) && (!best || alias.length > best.length)) best = { zone, length: alias.length }
    }
  }
  if (best) return { zone: best.zone }
  const outside = PYME_NO_COVERAGE.find((place) => hasWord(wanted, place))
  return outside ? { noCoverage: outside } : { noCoverage: wanted.slice(0, 40) }
}

export function mergeItems(items: readonly { sku: string; cantidad: number }[]): QuoteItem[] {
  const merged = new Map<string, number>()
  for (const item of items) {
    const sku = item.sku.trim().toUpperCase()
    merged.set(sku, (merged.get(sku) ?? 0) + item.cantidad)
  }
  return [...merged.entries()].map(([sku, cantidad]) => ({ sku, cantidad })).sort((a, b) => a.sku.localeCompare(b.sku))
}

export function quoteId(items: readonly QuoteItem[], zona: string, fecha: string): string {
  return `C-${fnv36(`${items.map((item) => `${item.sku}x${item.cantidad}`).join(',')}|${zona}|${fecha}`)}`
}

export function buildQuote(input: { items: readonly { sku: string; cantidad: number }[]; zona: string; fecha: string }, ctx: QuoteContext): QuoteResult {
  if (!input.items.length) return { ok: false, code: 'sin_productos' }
  const items = mergeItems(input.items)
  if (items.length > PYME_BUSINESS.maxLines) return { ok: false, code: 'demasiadas_lineas', max: PYME_BUSINESS.maxLines }
  const lines: Cotizacion['lines'] = []
  for (const item of items) {
    const product = pymeProduct(item.sku)
    if (!product) return { ok: false, code: 'producto_desconocido', sku: item.sku.slice(0, 20) }
    if (!Number.isInteger(item.cantidad) || item.cantidad < 1) return { ok: false, code: 'cantidad_invalida', sku: product.sku }
    if (item.cantidad > product.maxPerOrder) return { ok: false, code: 'cantidad_maxima', sku: product.sku, max: product.maxPerOrder }
    lines.push({ sku: product.sku, name: product.name[ctx.lang], unitCop: product.priceCop, qty: item.cantidad, lineCop: product.priceCop * item.cantidad })
  }
  const zoneMatch = resolveZone(input.zona)
  if (!zoneMatch) return { ok: false, code: 'zona_desconocida' }
  if ('noCoverage' in zoneMatch) return { ok: false, code: 'sin_cobertura', place: zoneMatch.noCoverage }
  const date = checkDeliveryDate(input.fecha.trim(), ctx.today)
  if (!date.ok) return { ok: false, code: date.code }
  const { zone } = zoneMatch
  const fecha = input.fecha.trim()
  const subtotalCop = lines.reduce((sum, line) => sum + line.lineCop, 0)
  const deliveryCop = zone.feeCop
  return {
    ok: true,
    quote: {
      id: quoteId(items, zone.id, fecha),
      items,
      lines,
      zona: zone.id,
      zonaName: zone.name[ctx.lang],
      fecha,
      subtotalCop,
      deliveryCop,
      totalCop: subtotalCop + deliveryCop,
      eligibleRules: eligibleRules(subtotalCop, zone),
    },
  }
}

export function verifyQuote(quote: Pick<Cotizacion, 'id' | 'items' | 'zona' | 'fecha'>, ctx: QuoteContext): Cotizacion | null {
  const rebuilt = buildQuote({ items: quote.items, zona: quote.zona, fecha: quote.fecha }, ctx)
  return rebuilt.ok && rebuilt.quote.id === quote.id ? rebuilt.quote : null
}

export function quoteFigures(quote: Cotizacion): number[] {
  return [quote.subtotalCop, quote.deliveryCop, quote.totalCop, ...quote.lines.flatMap((line) => [line.unitCop, line.lineCop])]
}

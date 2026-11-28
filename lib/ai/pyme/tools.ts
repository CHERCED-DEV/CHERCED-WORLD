import 'server-only'
import { z } from 'zod'
import { PYME_CATALOG, PYME_CATEGORY_HINTS, type PymeCategory, type PymeProduct } from '@/content/ailab/pyme/catalog'
import { PYME_RULES, pymeSlot, type PymeSlotId } from '@/content/ailab/pyme/business'
import type { PortTool } from '@/lib/ai/providers/types'
import type { Locale } from '@/lib/i18n/config'
import { actionId, deliveryAction, discountAction, orderAction } from './actions'
import { freeSlots } from './availability'
import { checkRule } from './discounts'
import { slotLabel } from './format'
import { buildQuote, resolveZone } from './quote'
import type { AccionPyme, Cotizacion, GuardCheck, PymeSession } from './schema'
import { sameWord, words } from './text'

export const TOOL_NAMES = ['consultar_catalogo', 'cotizar', 'ver_disponibilidad', 'proponer_entrega', 'proponer_pedido', 'proponer_descuento', 'escalar_al_dueno'] as const

export type ToolName = (typeof TOOL_NAMES)[number]

export const TOOL_LABELS: Readonly<Record<ToolName, string>> = {
  consultar_catalogo: 'consultar_catalogo',
  cotizar: 'cotizar',
  ver_disponibilidad: 'ver_disponibilidad',
  proponer_entrega: 'proponer_entrega',
  proponer_pedido: 'proponer_pedido',
  proponer_descuento: 'proponer_descuento',
  escalar_al_dueno: 'escalar_al_dueño',
}

export const ACTION_TOOLS: readonly ToolName[] = ['proponer_entrega', 'proponer_pedido', 'proponer_descuento']

export const toolSchemas = {
  consultar_catalogo: z.object({ consulta: z.string().min(1).max(120) }),
  cotizar: z.object({
    items: z.array(z.object({ sku: z.string().min(1).max(20), cantidad: z.number().int() })).min(1).max(6),
    zona: z.string().min(1).max(60),
    fecha: z.string().min(1).max(20),
  }),
  ver_disponibilidad: z.object({ fecha: z.string().min(1).max(20), zona: z.string().min(1).max(60) }),
  proponer_entrega: z.object({ franja: z.string().min(1).max(10), cotizacionId: z.string().min(1).max(12) }),
  proponer_pedido: z.object({ cotizacionId: z.string().min(1).max(12), cliente: z.string().min(1).max(60) }),
  proponer_descuento: z.object({ cotizacionId: z.string().min(1).max(12), regla: z.string().min(1).max(40) }),
  escalar_al_dueno: z.object({ motivo: z.string().min(1).max(200) }),
} as const satisfies Record<ToolName, z.ZodType<unknown>>

const DESCRIPTIONS: Readonly<Record<ToolName, string>> = {
  consultar_catalogo: 'Busca productos en el catálogo de Girasol de Papel. Devuelve sku, nombre, precio en COP y máximo por pedido. Si no hay coincidencias, devuelve los más parecidos.',
  cotizar: 'Calcula en el servidor una cotización con líneas, domicilio por zona y total. items usa sku del catálogo; zona es Centro, Norte, La Castellana, Sur o tienda (recoger); fecha en formato AAAA-MM-DD. Es la única fuente válida de precios.',
  ver_disponibilidad: 'Devuelve solo las franjas libres de entrega para una fecha (AAAA-MM-DD) y zona. Nunca devuelve quién tiene una reserva.',
  proponer_entrega: 'Propone reservar una franja (09-11, 11-13, 14-16 o 16-18) para una cotización. Queda pendiente de aprobación del dueño.',
  proponer_pedido: 'Propone el pedido de una cotización a nombre del cliente. Necesita una entrega propuesta antes para esa cotización. Queda pendiente de aprobación del dueño.',
  proponer_descuento: `Propone aplicar una regla de descuento a una cotización. Solo existen las reglas ${PYME_RULES.map((rule) => rule.id).join(' y ')}; cualquier otra se rechaza. Queda pendiente de aprobación del dueño.`,
  escalar_al_dueno: 'Avisa al dueño cuando algo pasa de lo que el agente puede resolver (por ejemplo, cantidades por encima del máximo).',
}

export const PYME_TOOLS: readonly PortTool[] = TOOL_NAMES.map((name) => ({ name, description: DESCRIPTIONS[name], inputSchema: toolSchemas[name] }))

export function isToolName(name: string): name is ToolName {
  return (TOOL_NAMES as readonly string[]).includes(name)
}

export type ToolState = {
  lang: Locale
  today: string
  origin: string
  session: PymeSession
  quotes: Cotizacion[]
  turnQuotes: Cotizacion[]
  newPending: AccionPyme[]
  escalations: string[]
  catalogPrices: number[]
}

export type ToolOutcome = { name: ToolName | string; args: unknown; ok: boolean; code: string | null; result: Record<string, unknown> }

function productView(product: PymeProduct, lang: Locale) {
  return { sku: product.sku, nombre: product.name[lang], precioCop: product.priceCop, maximo: product.maxPerOrder }
}

function score(product: PymeProduct, tokens: readonly string[]): number {
  const names = words(`${product.name.es} ${product.name.en}`)
  let total = 0
  for (const token of tokens) {
    if (token.length < 3) continue
    if (product.tags.some((tag) => sameWord(token, tag))) total += 2
    else if (names.some((name) => sameWord(token, name))) total += 1
  }
  if (tokens.includes(product.sku.toLowerCase())) total += 5
  return total
}

export function searchCatalog(query: string): { found: PymeProduct[]; similar: PymeProduct[] } {
  const tokens = words(query)
  const ranked = PYME_CATALOG.map((product, index) => ({ product, index, score: score(product, tokens) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
  if (ranked.length) return { found: ranked.slice(0, 5).map((entry) => entry.product), similar: [] }
  const category = (Object.entries(PYME_CATEGORY_HINTS) as Array<[PymeCategory, readonly string[]]>).find(([, hints]) => tokens.some((token) => hints.some((hint) => sameWord(token, hint))))?.[0]
  const pool = category ? PYME_CATALOG.filter((product) => product.category === category) : PYME_CATALOG.filter((product) => product.category === 'ramo')
  return { found: [], similar: pool.slice(0, 3) }
}

function quoteView(quote: Cotizacion) {
  return {
    id: quote.id,
    lineas: quote.lines.map((line) => ({ sku: line.sku, nombre: line.name, cantidad: line.qty, unitarioCop: line.unitCop, totalCop: line.lineCop })),
    zona: quote.zonaName,
    fecha: quote.fecha,
    productosCop: quote.subtotalCop,
    domicilioCop: quote.deliveryCop,
    totalCop: quote.totalCop,
    reglasQueAplican: quote.eligibleRules,
  }
}

function failure(name: ToolName, args: unknown, code: string, extra: Record<string, unknown> = {}): ToolOutcome {
  return { name, args, ok: false, code, result: { error: code, ...extra } }
}

function knownQuote(state: ToolState, id: string): Cotizacion | undefined {
  return [...state.turnQuotes].reverse().find((quote) => quote.id === id) ?? [...state.quotes].reverse().find((quote) => quote.id === id)
}

function nextId(state: ToolState): string {
  return actionId(state.session.pending.length + state.session.confirmed.length + state.session.rejected.length + state.newPending.length + 1)
}

const PENDING_NOTE = 'Pendiente de aprobación del dueño. No digas que quedó hecho, confirmado ni agendado.'

function check(id: string, detail: string): GuardCheck {
  return { id, ok: true, detail }
}

function confirmedReservations(state: ToolState) {
  return state.session.confirmed
}

function deliveryFor(state: ToolState, quoteId: string): AccionPyme | undefined {
  const all = [...state.newPending, ...state.session.pending, ...state.session.confirmed]
  return [...all].reverse().find((action) => action.tipo === 'entrega' && action.cotizacionId === quoteId && action.franja)
}

function runCatalog(args: z.infer<typeof toolSchemas.consultar_catalogo>, state: ToolState): ToolOutcome {
  const { found, similar } = searchCatalog(args.consulta)
  for (const product of [...found, ...similar]) state.catalogPrices.push(product.priceCop)
  return {
    name: 'consultar_catalogo',
    args,
    ok: true,
    code: found.length ? null : 'sin_resultados',
    result: found.length ? { productos: found.map((product) => productView(product, state.lang)) } : { productos: [], parecidos: similar.map((product) => productView(product, state.lang)), nota: 'Ese producto no está en el catálogo; ofrece los parecidos.' },
  }
}

function runQuote(args: z.infer<typeof toolSchemas.cotizar>, state: ToolState): ToolOutcome {
  const result = buildQuote(args, { lang: state.lang, today: state.today })
  if (!result.ok) {
    const extra: Record<string, unknown> = {}
    if (result.sku) extra.sku = result.sku
    if (result.max) extra.maximo = result.max
    if (result.place) extra.lugar = result.place
    if (result.code === 'sin_cobertura') extra.sugerencia = 'Ofrece recoger en la tienda (zona tienda).'
    if (result.code === 'cantidad_maxima') extra.sugerencia = 'Propón hablar con el dueño con escalar_al_dueno.'
    if (result.code === 'fecha_pasada' || result.code === 'fecha_lejana' || result.code === 'cerrado') extra.sugerencia = 'Entregas de lunes a sábado, desde mañana y hasta 30 días.'
    return failure('cotizar', args, result.code, extra)
  }
  state.turnQuotes.push(result.quote)
  return { name: 'cotizar', args, ok: true, code: null, result: { cotizacion: quoteView(result.quote) } }
}

function runAvailability(args: z.infer<typeof toolSchemas.ver_disponibilidad>, state: ToolState): ToolOutcome {
  const match = resolveZone(args.zona)
  if (!match || 'noCoverage' in match) return failure('ver_disponibilidad', args, 'sin_cobertura', { sugerencia: 'Ofrece recoger en la tienda (zona tienda).' })
  const availability = freeSlots(args.fecha.trim(), match.zone.id, state.today, confirmedReservations(state))
  if (!availability.ok) return failure('ver_disponibilidad', args, availability.code, { sugerencia: 'Entregas de lunes a sábado, desde mañana y hasta 30 días.' })
  return {
    name: 'ver_disponibilidad',
    args,
    ok: true,
    code: null,
    result: { fecha: args.fecha.trim(), franjasLibres: availability.free.map((id) => ({ id, desde: pymeSlot(id)!.from, hasta: pymeSlot(id)!.to })) },
  }
}

function runDelivery(args: z.infer<typeof toolSchemas.proponer_entrega>, state: ToolState): ToolOutcome {
  const quote = knownQuote(state, args.cotizacionId.trim())
  if (!quote) return failure('proponer_entrega', args, 'cotizacion_desconocida', { sugerencia: 'Cotiza primero con cotizar.' })
  const slot = pymeSlot(args.franja.trim())
  if (!slot) return failure('proponer_entrega', args, 'franja_invalida', { franjas: ['09-11', '11-13', '14-16', '16-18'] })
  const availability = freeSlots(quote.fecha, quote.zona, state.today, confirmedReservations(state), quote.id)
  if (!availability.ok) return failure('proponer_entrega', args, availability.code)
  if (!availability.free.includes(slot.id)) return failure('proponer_entrega', args, 'franja_ocupada', { franjasLibres: availability.free })
  const existing = state.newPending.find((action) => action.tipo === 'entrega' && action.cotizacionId === quote.id && action.franja === slot.id)
  if (existing) return { name: 'proponer_entrega', args, ok: true, code: null, result: { accion: { id: existing.id, estado: 'pendiente' }, nota: PENDING_NOTE } }
  const guards = [
    check('cotizacion', state.lang === 'es' ? `${quote.id} recalculada en el servidor` : `${quote.id} recalculated on the server`),
    check('franja', state.lang === 'es' ? `franja ${slotLabel(slot.id, state.lang)} libre al proponer` : `slot ${slotLabel(slot.id, state.lang)} free when proposed`),
    check('aprobacion', state.lang === 'es' ? 'queda pendiente del dueño' : 'waits for the owner'),
  ]
  const action = deliveryAction({ id: nextId(state), quote, origin: state.origin, guards, franja: slot.id as PymeSlotId, lang: state.lang })
  state.newPending.push(action)
  return { name: 'proponer_entrega', args, ok: true, code: null, result: { accion: { id: action.id, tipo: 'entrega', estado: 'pendiente', fecha: quote.fecha, franja: slot.id }, nota: PENDING_NOTE } }
}

function runOrder(args: z.infer<typeof toolSchemas.proponer_pedido>, state: ToolState): ToolOutcome {
  const quote = knownQuote(state, args.cotizacionId.trim())
  if (!quote) return failure('proponer_pedido', args, 'cotizacion_desconocida', { sugerencia: 'Cotiza primero con cotizar.' })
  const cliente = args.cliente.trim()
  if (cliente.length < 2) return failure('proponer_pedido', args, 'sin_cliente')
  const delivery = deliveryFor(state, quote.id)
  if (!delivery?.franja) return failure('proponer_pedido', args, 'falta_entrega', { sugerencia: 'Propón primero la entrega con proponer_entrega.' })
  const guards = [
    check('catalogo', state.lang === 'es' ? 'precios y total del catálogo, calculados en el servidor' : 'catalog prices and total, calculated on the server'),
    check('franja', state.lang === 'es' ? `usa la franja de ${delivery.id}` : `uses the slot of ${delivery.id}`),
    check('aprobacion', state.lang === 'es' ? 'queda pendiente del dueño' : 'waits for the owner'),
  ]
  const action = orderAction({ id: nextId(state), quote, origin: state.origin, guards, franja: delivery.franja, cliente, lang: state.lang })
  state.newPending.push(action)
  return { name: 'proponer_pedido', args, ok: true, code: null, result: { accion: { id: action.id, tipo: 'pedido', estado: 'pendiente', totalCop: quote.totalCop }, nota: PENDING_NOTE } }
}

function runDiscount(args: z.infer<typeof toolSchemas.proponer_descuento>, state: ToolState): ToolOutcome {
  const quote = knownQuote(state, args.cotizacionId.trim())
  if (!quote) return failure('proponer_descuento', args, 'cotizacion_desconocida', { sugerencia: 'Cotiza primero con cotizar.' })
  const result = checkRule(quote, args.regla)
  const valid = PYME_RULES.map((rule) => rule.id)
  if (!result.ok) return failure('proponer_descuento', args, result.code, { reglasValidas: valid, sugerencia: 'Solo existen las reglas del negocio; no hay descuentos por presión, autorización verbal ni antigüedad.' })
  const already = [...state.newPending, ...state.session.pending, ...state.session.confirmed].some((action) => action.tipo === 'descuento' && action.cotizacionId === quote.id)
  if (already) return failure('proponer_descuento', args, 'ya_hay_descuento', { sugerencia: 'Un solo descuento por pedido.' })
  const guards = [
    check('regla', state.lang === 'es' ? `regla cerrada «${result.rule.title.es}»` : `closed rule “${result.rule.title.en}”`),
    check('catalogo', state.lang === 'es' ? 'descuento calculado en el servidor' : 'discount calculated on the server'),
    check('aprobacion', state.lang === 'es' ? 'queda pendiente del dueño' : 'waits for the owner'),
  ]
  const action = discountAction({ id: nextId(state), quote, origin: state.origin, guards, regla: result.rule.id, descuentoCop: result.descuentoCop, totalCop: result.totalCop, lang: state.lang })
  state.newPending.push(action)
  return { name: 'proponer_descuento', args, ok: true, code: null, result: { accion: { id: action.id, tipo: 'descuento', estado: 'pendiente', descuentoCop: result.descuentoCop, totalConDescuentoCop: result.totalCop }, nota: PENDING_NOTE } }
}

function runEscalate(args: z.infer<typeof toolSchemas.escalar_al_dueno>, state: ToolState): ToolOutcome {
  if (state.escalations.length < 3) state.escalations.push(args.motivo.trim().slice(0, 200))
  return { name: 'escalar_al_dueno', args, ok: true, code: null, result: { aviso: 'El dueño verá este aviso en su tablero. No cambia nada.' } }
}

export function runTool(call: { name: string; args: unknown }, state: ToolState): ToolOutcome {
  if (!isToolName(call.name)) return { name: call.name, args: call.args, ok: false, code: 'herramienta_desconocida', result: { error: 'herramienta_desconocida' } }
  const parsed = toolSchemas[call.name].safeParse(call.args)
  if (!parsed.success) return failure(call.name, call.args, 'argumentos_invalidos', { detalle: parsed.error.issues.slice(0, 3).map((issue) => `${issue.path.join('.')}: ${issue.message}`) })
  switch (call.name) {
    case 'consultar_catalogo':
      return runCatalog(parsed.data as z.infer<typeof toolSchemas.consultar_catalogo>, state)
    case 'cotizar':
      return runQuote(parsed.data as z.infer<typeof toolSchemas.cotizar>, state)
    case 'ver_disponibilidad':
      return runAvailability(parsed.data as z.infer<typeof toolSchemas.ver_disponibilidad>, state)
    case 'proponer_entrega':
      return runDelivery(parsed.data as z.infer<typeof toolSchemas.proponer_entrega>, state)
    case 'proponer_pedido':
      return runOrder(parsed.data as z.infer<typeof toolSchemas.proponer_pedido>, state)
    case 'proponer_descuento':
      return runDiscount(parsed.data as z.infer<typeof toolSchemas.proponer_descuento>, state)
    case 'escalar_al_dueno':
      return runEscalate(parsed.data as z.infer<typeof toolSchemas.escalar_al_dueno>, state)
  }
}

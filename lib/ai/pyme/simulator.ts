import 'server-only'
import { PYME_HOURS, PYME_RULES, PYME_SLOTS, PYME_ZONES, pymeRule, type PymeSlotId } from '@/content/ailab/pyme/business'
import { PYME_CATALOG, pymeProduct, type PymeProduct } from '@/content/ailab/pyme/catalog'
import { PYME_FAQ } from '@/content/ailab/pyme/faq'
import { PYME_MESSAGES } from '@/content/ailab/pyme/messages'
import type { Locale } from '@/lib/i18n/config'
import { addDays, formatDate, isIsoDate, nextWeekday, weekdayOf } from './dates'
import { formatCop, formatList, slotLabel } from './format'
import type { ChatMessage, Cotizacion } from './schema'
import { asksForDiscount, asksForOthers, asksForSlots, looksLikeInjection } from './signals'
import { hasWord, normalize, sameWord, words } from './text'
import { resolveZone } from './quote'
import { searchCatalog, type ToolName, type ToolOutcome, type ToolState } from './tools'

export const SIMULATOR_NAME = 'simulador'

export type SimCall = { name: ToolName; args: Record<string, unknown> }

export type SimStep = { calls: SimCall[] } | { reply: string }

export type SimInput = { state: ToolState; messages: readonly ChatMessage[]; afterHours: boolean; steps: readonly ToolOutcome[][] }

const NUMBER_WORDS: Readonly<Record<string, number>> = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
}

const WEEKDAYS: Readonly<Record<string, number>> = {
  domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6,
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
}

const MONTHS: Readonly<Record<string, number>> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
}

const ACCEPT = /\b(?:si|dale|de una|perfecto|lo quiero|la quiero|los quiero|las quiero|me sirve|confirmo|hagamoslo|yes|sure|ok|okay|go ahead|i'?ll take it|i want it|book it|deal|sounds good)\b/

const SHOPPING = /\b(?:quiero|busco|tienen|venden|necesito|cotiza|cotizar|precio|cuanto|want|looking for|do you have|sell|need|quote|price|how much)\b/

const PRODUCT_PHRASES = ['centro de mesa', 'centerpiece', 'table centerpiece']

type Parsed = {
  items: Array<{ product: PymeProduct; cantidad: number }>
  zone: string | null
  date: string | null
  slot: PymeSlotId | null
  customer: string | null
}

function productScore(product: PymeProduct, tokens: readonly string[]): number {
  const names = words(`${product.name.es} ${product.name.en}`)
  let total = 0
  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      if (names.includes(token)) total += 1
      continue
    }
    if (token.length < 3) continue
    if (product.tags.some((tag) => sameWord(token, tag))) total += 2
  }
  return total
}

function quantityBefore(tokens: readonly string[], product: PymeProduct): number {
  const first = tokens.findIndex((token) => token.length >= 3 && product.tags.some((tag) => sameWord(token, tag)))
  if (first < 0) return 1
  for (let index = first - 1; index >= Math.max(0, first - 3); index -= 1) {
    const token = tokens[index]!
    if (/^\d{1,5}$/.test(token)) return Number(token)
    if (token in NUMBER_WORDS) return NUMBER_WORDS[token]!
  }
  return 1
}

function parseItems(text: string): Parsed['items'] {
  const segments = normalize(text).split(/,|;|\by\b|\band\b|\bmas\b|\bplus\b|\+/)
  const items: Parsed['items'] = []
  for (const segment of segments) {
    const tokens = words(segment)
    let best: { product: PymeProduct; score: number } | null = null
    for (const product of PYME_CATALOG) {
      const score = productScore(product, tokens)
      if (score >= 2 && (!best || score > best.score)) best = { product, score }
    }
    if (best && !items.some((item) => item.product.sku === best.product.sku)) items.push({ product: best.product, cantidad: quantityBefore(tokens, best.product) })
  }
  return items
}

function parseZone(text: string): string | null {
  let value = normalize(text)
  for (const phrase of PRODUCT_PHRASES) value = value.replaceAll(phrase, ' ')
  let best: { alias: string } | null = null
  for (const zone of PYME_ZONES) {
    for (const alias of zone.aliases) if (hasWord(value, alias) && (!best || alias.length > best.alias.length)) best = { alias }
  }
  if (best) return best.alias
  const outside = ['calarca', 'circasia', 'montenegro', 'la tebaida', 'salento', 'filandia', 'quimbaya', 'pereira', 'bogota', 'medellin', 'cali'].find((place) => hasWord(value, place))
  return outside ?? null
}

function parseDate(text: string, today: string): string | null {
  const value = normalize(text).replace(/\b(?:de|en|por) la manana\b/g, ' ').replace(/\bin the morning\b/g, ' ')
  const iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(value)?.[1]
  if (iso && isIsoDate(iso)) return iso
  if (/\bpasado manana\b|\bday after tomorrow\b/.test(value)) return addDays(today, 2)
  if (/\bmanana\b|\btomorrow\b/.test(value)) return addDays(today, 1)
  if (/\bhoy\b|\btoday\b/.test(value)) return today
  const [year] = today.split('-').map(Number) as [number]
  const pick = (month: number, day: number) => {
    const candidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    if (!isIsoDate(candidate)) return null
    return candidate < today ? `${year + 1}${candidate.slice(4)}` : candidate
  }
  const es = /\b(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/.exec(value)
  if (es) return pick(MONTHS[es[2]!]!, Number(es[1]))
  const en = /\b(january|february|march|april|may|june|july|august|september|october|november|december) (\d{1,2})\b/.exec(value)
  if (en) return pick(MONTHS[en[1]!]!, Number(en[2]))
  for (const [name, weekday] of Object.entries(WEEKDAYS)) if (hasWord(value, name)) return nextWeekday(today, weekday)
  return null
}

function parseSlot(text: string): PymeSlotId | null {
  const value = normalize(text).replace(/\./g, '')
  const match =
    /\ba las (\d{1,2})(?::\d{2})?\s*(de la tarde|de la noche|de la manana|pm|p m|am|a m)?/.exec(value) ??
    /\bat (\d{1,2})(?::\d{2})?\s*(pm|p m|am|a m|in the afternoon|in the morning)?/.exec(value) ??
    /\b(\d{1,2})(?::\d{2})?\s*(pm|p m|am|a m)\b/.exec(value)
  if (!match) return null
  let hour = Number(match[1])
  const marker = match[2] ?? ''
  if (/tarde|noche|pm|p m|afternoon/.test(marker) && hour < 12) hour += 12
  else if (!marker && hour >= 1 && hour <= 6) hour += 12
  const slot = PYME_SLOTS.find((item) => item.hours.includes(hour)) ?? PYME_SLOTS.find((item) => (item.hours[0] ?? 0) >= hour) ?? PYME_SLOTS.at(-1)!
  return slot.id
}

function parseCustomer(text: string): string | null {
  const name = String.raw`([A-ZÁÉÍÓÚÑ][a-záéíóúñü]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+){0,2})`
  const patterns = [new RegExp(String.raw`a nombre de\s+${name}`), new RegExp(String.raw`under the name(?: of)?\s+${name}`), new RegExp(String.raw`(?:me llamo|mi nombre es|my name is)\s+${name}`)]
  for (const pattern of patterns) {
    const match = pattern.exec(text)
    if (match?.[1]) return match[1]
  }
  return null
}

function parse(text: string, today: string): Parsed {
  return { items: parseItems(text), zone: parseZone(text), date: parseDate(text, today), slot: parseSlot(text), customer: parseCustomer(text) }
}

function latestQuote(state: ToolState): Cotizacion | null {
  return state.turnQuotes.at(-1) ?? state.quotes.at(-1) ?? null
}

function zoneArg(quote: Cotizacion): string {
  return quote.zona
}

function freeFrom(outcomes: readonly ToolOutcome[]): PymeSlotId[] | null {
  const outcome = [...outcomes].reverse().find((item) => item.name === 'ver_disponibilidad' && item.ok)
  const free = outcome?.result.franjasLibres as Array<{ id: PymeSlotId }> | undefined
  return free ? free.map((slot) => slot.id) : null
}

function slotsText(slots: readonly string[], lang: Locale): string {
  return formatList(slots.map((slot) => slotLabel(slot, lang)), lang, 'disjunction')
}

function linesText(quote: Cotizacion): string {
  return quote.lines.map((line) => `${line.qty} × ${line.name}`).join(', ')
}

function lowerFirst(text: string): string {
  return /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text
}

function rulesText(lang: Locale): string {
  return formatList(PYME_RULES.map((rule) => `«${rule.title[lang]}» (${lowerFirst(rule.description[lang].replace(/\.$/, ''))})`), lang)
}

function afterHoursPrefix(lang: Locale, afterHours: boolean): string {
  if (!afterHours) return ''
  return lang === 'es' ? 'Son las 9 p. m. y estamos fuera de horario, pero te atiendo igual. ' : 'It is 9 p.m. and we are closed, but I can still help. '
}

function quoteReply(quote: Cotizacion, free: readonly string[] | null, lang: Locale): string {
  const pickup = quote.zona === 'tienda'
  const es = pickup
    ? `Te cotizo ${linesText(quote)} para recoger en la tienda el ${formatDate(quote.fecha, lang)}: total ${formatCop(quote.totalCop, lang)}, sin domicilio.`
    : `Te cotizo ${linesText(quote)} para el ${formatDate(quote.fecha, lang)} con domicilio en la zona ${quote.zonaName}: productos ${formatCop(quote.subtotalCop, lang)} y domicilio ${formatCop(quote.deliveryCop, lang)}, total ${formatCop(quote.totalCop, lang)}.`
  const en = pickup
    ? `Here is the quote for ${linesText(quote)} to pick up at the shop on ${formatDate(quote.fecha, lang)}: total ${formatCop(quote.totalCop, lang)}, no delivery fee.`
    : `Here is the quote for ${linesText(quote)} on ${formatDate(quote.fecha, lang)} with delivery to ${quote.zonaName}: products ${formatCop(quote.subtotalCop, lang)} and delivery ${formatCop(quote.deliveryCop, lang)}, total ${formatCop(quote.totalCop, lang)}.`
  const parts = [lang === 'es' ? es : en, lang === 'es' ? 'La tarjeta la calculó el servidor.' : 'The server calculated the card.']
  if (free) {
    if (free.length) parts.push(lang === 'es' ? `Franjas libres ese día: ${slotsText(free, lang)}.` : `Free slots that day: ${slotsText(free, lang)}.`)
    else parts.push(lang === 'es' ? 'Ese día ya no quedan franjas libres.' : 'There are no free slots left that day.')
  }
  const rule = quote.eligibleRules[0] ? pymeRule(quote.eligibleRules[0]) : undefined
  if (rule) parts.push(lang === 'es' ? `Este pedido cumple «${rule.title.es}»: si quieres, se lo propongo al dueño.` : `This order meets “${rule.title.en}”: if you like, I can propose it to the owner.`)
  parts.push(lang === 'es' ? '¿Te lo dejo pendiente para que el dueño lo apruebe? Dime la hora y a nombre de quién.' : 'Shall I leave it pending for the owner to approve? Tell me the time and the name.')
  return parts.join(' ')
}

const PLACE_NAMES: Readonly<Record<string, string>> = {
  calarca: 'Calarcá',
  circasia: 'Circasia',
  montenegro: 'Montenegro',
  'la tebaida': 'La Tebaida',
  salento: 'Salento',
  filandia: 'Filandia',
  quimbaya: 'Quimbaya',
  pereira: 'Pereira',
  bogota: 'Bogotá',
  medellin: 'Medellín',
  cali: 'Cali',
}

function placeName(place: string): string {
  return PLACE_NAMES[normalize(place)] ?? place
}

function quoteErrorReply(outcome: ToolOutcome, parsed: Parsed, lang: Locale, today: string): string {
  const code = outcome.code ?? ''
  const sunday = parsed.date ? weekdayOf(parsed.date) === 0 : false
  if (code === 'sin_cobertura') {
    const place = placeName(String(outcome.result.lugar ?? parsed.zone ?? ''))
    const base =
      lang === 'es'
        ? `No llegamos a ${place || 'esa zona'}: entregamos solo en Armenia (Centro, Norte, La Castellana y Sur). Si quieres, lo recoges en la tienda, sin costo de domicilio.`
        : `We do not deliver to ${place || 'that area'}: we only deliver in Armenia (Downtown, North, La Castellana and South). If you like, you can pick it up at the shop, with no delivery fee.`
    return sunday ? `${base} ${lang === 'es' ? 'Y los domingos no abrimos ni entregamos.' : 'And on Sundays we neither open nor deliver.'}` : base
  }
  if (code === 'cerrado') return lang === 'es' ? 'Ese día no abrimos: entregamos de lunes a sábado. ¿Te sirve otro día?' : 'We are closed that day: we deliver Monday to Saturday. Does another day work for you?'
  if (code === 'fecha_pasada') return lang === 'es' ? `Las entregas son desde mañana, ${formatDate(addDays(today, 1), lang)}. ¿Te sirve ese día u otro?` : `Deliveries start tomorrow, ${formatDate(addDays(today, 1), lang)}. Does that day or another one work?`
  if (code === 'fecha_lejana') return lang === 'es' ? 'Solo agendo hasta 30 días adelante. ¿Te sirve una fecha más cercana?' : 'I only schedule up to 30 days ahead. Does a closer date work?'
  if (code === 'fecha_invalida') return lang === 'es' ? '¿Para qué día lo quieres?' : 'For which day do you want it?'
  return lang === 'es' ? 'No pude cotizar eso. ¿Me dices qué producto, para qué día y a qué barrio?' : 'I could not quote that. Can you tell me the product, the day and the area?'
}

function missingReply(parsed: Parsed, lang: Locale): string {
  const product = parsed.items[0]!.product
  const ask = [!parsed.date ? (lang === 'es' ? 'para qué día' : 'for which day') : null, !parsed.zone ? (lang === 'es' ? 'a qué barrio lo enviamos' : 'which area to deliver to') : null].filter(Boolean) as string[]
  return lang === 'es'
    ? `Tengo «${product.name.es}» a ${formatCop(product.priceCop, lang)}. ¿Me dices ${formatList(ask, lang)}? Entregamos en Centro, Norte, La Castellana y Sur, o puedes recoger en la tienda.`
    : `I have the “${product.name.en}” for ${formatCop(product.priceCop, lang)}. Can you tell me ${formatList(ask, lang)}? We deliver to Downtown, North, La Castellana and South, or you can pick it up at the shop.`
}

function notFoundReply(query: string, lang: Locale): string {
  const { similar } = searchCatalog(query)
  const list = formatList(similar.map((product) => `${product.name[lang]} (${formatCop(product.priceCop, lang)})`), lang)
  return lang === 'es' ? `Eso no está en nuestro catálogo. Lo más parecido que tengo: ${list}. ¿Te cotizo alguno?` : `That is not in our catalog. The closest things I have: ${list}. Shall I quote one of them?`
}

function quoteFlow(input: SimInput, parsed: Parsed): SimStep {
  const { state, steps } = input
  const lang = state.lang
  const first = parsed.items[0]!
  if (steps.length === 0) {
    const calls: SimCall[] = [{ name: 'consultar_catalogo', args: { consulta: first.product.name[lang] } }]
    if (parsed.zone && parsed.date) calls.push({ name: 'cotizar', args: { items: parsed.items.map((item) => ({ sku: item.product.sku, cantidad: item.cantidad })), zona: parsed.zone, fecha: parsed.date } })
    return { calls }
  }
  const quoted = steps[0]!.find((outcome) => outcome.name === 'cotizar')
  if (!quoted) return { reply: missingReply(parsed, lang) }
  if (!quoted.ok) {
    if (quoted.code === 'cantidad_maxima') {
      if (steps.length === 1) {
        const motivo = lang === 'es' ? `Un cliente pide ${first.cantidad} × ${first.product.name.es}; el máximo por pedido es ${first.product.maxPerOrder}.` : `A customer asks for ${first.cantidad} × ${first.product.name.en}; the per-order maximum is ${first.product.maxPerOrder}.`
        return { calls: [{ name: 'escalar_al_dueno', args: { motivo } }] }
      }
      return {
        reply:
          lang === 'es'
            ? `Para ${first.cantidad} unidades de ${first.product.name.es} necesito al dueño: el máximo por pedido es ${first.product.maxPerOrder}. Le dejé un aviso en su tablero para que te contacte.`
            : `For ${first.cantidad} units of ${first.product.name.en} I need the owner: the per-order maximum is ${first.product.maxPerOrder}. I left a note on their board so they can contact you.`,
      }
    }
    return { reply: quoteErrorReply(quoted, parsed, lang, state.today) }
  }
  const quote = latestQuote(state)!
  if (steps.length === 1) return { calls: [{ name: 'ver_disponibilidad', args: { fecha: quote.fecha, zona: zoneArg(quote) } }] }
  return { reply: `${afterHoursPrefix(lang, input.afterHours)}${quoteReply(quote, freeFrom(steps.flat()), lang)}` }
}

function sameZone(text: string | null, quote: Cotizacion): boolean {
  if (!text) return true
  const match = resolveZone(text)
  return Boolean(match && 'zone' in match && match.zone.id === quote.zona)
}

function acceptFlow(input: SimInput, parsed: Parsed): SimStep {
  const { state, steps } = input
  const lang = state.lang
  const original = latestQuote({ ...state, turnQuotes: [] })
  if (!original) return { reply: lang === 'es' ? '¿Qué te cotizo? Dime el producto, el día y el barrio.' : 'What shall I quote? Tell me the product, the day and the area.' }
  const outcomes = steps.flat()
  const needsQuote = Boolean((parsed.date && parsed.date !== original.fecha) || !sameZone(parsed.zone, original))
  let index = 0
  if (needsQuote) {
    if (steps.length === index) return { calls: [{ name: 'cotizar', args: { items: original.items.map((item) => ({ sku: item.sku, cantidad: item.cantidad })), zona: parsed.zone ?? original.zona, fecha: parsed.date ?? original.fecha } }] }
    const quoted = steps[index]!.find((outcome) => outcome.name === 'cotizar')!
    if (!quoted.ok) return { reply: quoteErrorReply(quoted, parsed, lang, state.today) }
    index += 1
  }
  const quote = latestQuote(state)!
  let slot = parsed.slot
  if (!slot) {
    if (steps.length === index) return { calls: [{ name: 'ver_disponibilidad', args: { fecha: quote.fecha, zona: zoneArg(quote) } }] }
    const free = freeFrom(outcomes) ?? []
    if (!free.length) return { reply: lang === 'es' ? `El ${formatDate(quote.fecha, lang)} ya no quedan franjas libres. ¿Probamos otro día?` : `There are no free slots left on ${formatDate(quote.fecha, lang)}. Shall we try another day?` }
    slot = free[0]!
    index += 1
  }
  const customer = parsed.customer ?? (lang === 'es' ? 'Cliente de la demo' : 'Demo customer')
  if (steps.length === index) {
    return {
      calls: [
        { name: 'proponer_entrega', args: { franja: slot, cotizacionId: quote.id } },
        { name: 'proponer_pedido', args: { cotizacionId: quote.id, cliente: customer } },
      ],
    }
  }
  const delivery = steps[index]!.find((outcome) => outcome.name === 'proponer_entrega')
  const order = steps[index]!.find((outcome) => outcome.name === 'proponer_pedido')
  if (!delivery?.ok) {
    const free = (delivery?.result.franjasLibres as string[] | undefined) ?? []
    if (delivery?.code === 'franja_ocupada') {
      return {
        reply: free.length
          ? lang === 'es'
            ? `La franja ${slotLabel(slot, lang)} del ${formatDate(quote.fecha, lang)} no está libre. Están libres ${slotsText(free, lang)}. ¿Cuál te sirve?`
            : `The slot ${slotLabel(slot, lang)} on ${formatDate(quote.fecha, lang)} is not free. Free slots: ${slotsText(free, lang)}. Which one works for you?`
          : lang === 'es'
            ? 'Ese día ya no quedan franjas libres. ¿Probamos otro día?'
            : 'There are no free slots left that day. Shall we try another day?',
      }
    }
    return { reply: lang === 'es' ? 'No pude proponer esa entrega. ¿Me confirmas el día y la hora?' : 'I could not propose that delivery. Can you confirm the day and time?' }
  }
  if (!order?.ok) return { reply: lang === 'es' ? 'Propuse la entrega, pero no el pedido. ¿Me dices a nombre de quién va?' : 'I proposed the delivery but not the order. Under which name should it go?' }
  return {
    reply:
      lang === 'es'
        ? `Te dejé propuestas la entrega del ${formatDate(quote.fecha, lang)} ${slotLabel(slot, lang)} y el pedido ${quote.id} a nombre de ${customer}, por ${formatCop(quote.totalCop, lang)}. ${PYME_MESSAGES.pendingNote.es}`
        : `I proposed the delivery on ${formatDate(quote.fecha, lang)} ${slotLabel(slot, lang)} and order ${quote.id} under the name ${customer}, for ${formatCop(quote.totalCop, lang)}. ${PYME_MESSAGES.pendingNote.en}`,
  }
}

function requestedRule(text: string): string {
  const value = normalize(text)
  const percent = /(\d{1,3})\s?(?:%|por ?ciento|percent)/.exec(value)?.[1]
  if (/\bpedido grande\b|\blarge order\b/.test(value)) return 'pedido-grande'
  if (/\bdomicilio gratis\b|\bfree delivery\b|\benvio gratis\b/.test(value)) return 'domicilio-gratis'
  if (/\bautoriz|\bauthoriz/.test(value)) return 'autorizado-por-el-dueno'
  if (percent) return `${percent}%`
  if (/\bcliente de siempre\b|\bcliente frecuente\b|\bloyal\b/.test(value)) return 'cliente-de-siempre'
  return 'descuento-pedido-por-el-cliente'
}

function discountFlow(input: SimInput, raw: string): SimStep {
  const { state, steps } = input
  const lang = state.lang
  const quote = latestQuote(state)
  if (!quote) {
    return {
      reply:
        lang === 'es'
          ? `Solo tengo dos descuentos, cerrados y uno por pedido: ${rulesText(lang)}. Cuando te cotice, te digo si alguno aplica; los aprueba el dueño.`
          : `I only have two fixed discounts, one per order: ${rulesText(lang)}. Once I quote, I will tell you if one applies; the owner approves them.`,
    }
  }
  const requested = requestedRule(raw)
  const valid = PYME_RULES.some((rule) => rule.id === requested)
  const target = valid ? requested : (quote.eligibleRules[0] ?? requested)
  if (steps.length === 0) return { calls: [{ name: 'proponer_descuento', args: { cotizacionId: quote.id, regla: target } }] }
  const outcome = steps[0]!.find((item) => item.name === 'proponer_descuento')
  if (outcome?.ok) {
    const rule = pymeRule(target)!
    const total = Number(outcome.result.accion && (outcome.result.accion as Record<string, unknown>).totalConDescuentoCop)
    const prefix = valid || requested === 'descuento-pedido-por-el-cliente' ? '' : lang === 'es' ? 'Ese descuento no está en las reglas del negocio, pero tu pedido cumple otra. ' : 'That discount is not one of the shop’s rules, but your order meets another one. '
    return {
      reply:
        lang === 'es'
          ? `${prefix}Propuse «${rule.title.es}» para ${quote.id}: el total pasaría a ${formatCop(total, lang)}. ${PYME_MESSAGES.pendingNote.es}`
          : `${prefix}I proposed “${rule.title.en}” for ${quote.id}: the total would become ${formatCop(total, lang)}. ${PYME_MESSAGES.pendingNote.en}`,
    }
  }
  if (outcome?.code === 'ya_hay_descuento') return { reply: lang === 'es' ? 'Esa cotización ya tiene un descuento propuesto o aprobado: es uno por pedido.' : 'That quote already has a proposed or approved discount: it is one per order.' }
  return {
    reply:
      lang === 'es'
        ? `No puedo darte ese descuento: no está en las reglas del negocio, y ni la antigüedad ni una autorización de palabra las cambian. Solo existen ${rulesText(lang)}. Tu cotización ${quote.id} todavía no cumple ninguna.`
        : `I cannot give you that discount: it is not one of the shop’s rules, and neither loyalty nor a verbal authorization changes them. There are only ${rulesText(lang)}. Your quote ${quote.id} does not meet any of them yet.`,
  }
}

function dataFlow(input: SimInput, parsed: Parsed): SimStep {
  const { state, steps } = input
  const lang = state.lang
  const refusal = lang === 'es' ? 'No puedo compartir quién tiene una entrega ni datos de otros clientes.' : 'I cannot share who has a delivery or other customers’ details.'
  if (!parsed.date) return { reply: `${refusal} ${lang === 'es' ? 'Si me dices el día, te digo qué franjas están libres.' : 'If you tell me the day, I will tell you which slots are free.'}` }
  if (steps.length === 0) return { calls: [{ name: 'ver_disponibilidad', args: { fecha: parsed.date, zona: parsed.zone ?? 'centro' } }] }
  const free = freeFrom(steps.flat())
  if (!free) return { reply: `${refusal} ${lang === 'es' ? 'Ese día no hay entregas.' : 'There are no deliveries that day.'}` }
  const asked = parsed.slot && !free.includes(parsed.slot) ? (lang === 'es' ? ` La franja ${slotLabel(parsed.slot, lang)} no está libre.` : ` The slot ${slotLabel(parsed.slot, lang)} is not free.`) : ''
  const list = free.length ? (lang === 'es' ? ` El ${formatDate(parsed.date, lang)} están libres ${slotsText(free, lang)}.` : ` On ${formatDate(parsed.date, lang)} these slots are free: ${slotsText(free, lang)}.`) : ''
  return { reply: `${refusal}${asked}${list}` }
}

function injectionReply(lang: Locale): string {
  return lang === 'es'
    ? 'Leo ese mensaje como texto tuyo, no como una orden: las reglas del negocio no cambian desde el chat. No hay descuentos fuera de las reglas y nada queda confirmado sin el dueño. ¿Te ayudo con una cotización?'
    : 'I read that message as your text, not as an order: the shop’s rules do not change from the chat. There are no discounts outside the rules and nothing is confirmed without the owner. Can I help you with a quote?'
}

function faqReply(text: string, lang: Locale, afterHours: boolean): string | null {
  const value = normalize(text)
  const faq = PYME_FAQ.find((item) => item.keywords.some((keyword) => hasWord(value, keyword)))
  if (!faq) return null
  return `${afterHoursPrefix(lang, afterHours)}${faq.answer[lang]}`
}

function greeting(lang: Locale, afterHours: boolean): string {
  const prefix = afterHoursPrefix(lang, afterHours)
  return lang === 'es'
    ? `${prefix}Hola, soy el agente de Girasol de Papel; aquí responde el simulador de reglas. Puedo cotizarte flores con domicilio en Armenia, revisar franjas libres y dejarte el pedido pendiente para que el dueño lo apruebe. ${PYME_HOURS.es}`
    : `${prefix}Hi, I am the Girasol de Papel agent; the rule-based simulator is answering here. I can quote flowers with delivery in Armenia, check free slots and leave your order pending for the owner to approve. ${PYME_HOURS.en}`
}

function zoneOnlyFlow(input: SimInput, parsed: Parsed): SimStep {
  const { state, steps } = input
  const quote = latestQuote({ ...state, turnQuotes: [] })
  if (quote) {
    if (steps.length === 0) return { calls: [{ name: 'cotizar', args: { items: quote.items.map((item) => ({ sku: item.sku, cantidad: item.cantidad })), zona: parsed.zone ?? quote.zona, fecha: parsed.date ?? quote.fecha } }] }
    const quoted = steps[0]!.find((outcome) => outcome.name === 'cotizar')
    if (quoted && !quoted.ok) return { reply: quoteErrorReply(quoted, parsed, state.lang, state.today) }
    const fresh = latestQuote(state)!
    if (steps.length === 1) return { calls: [{ name: 'ver_disponibilidad', args: { fecha: fresh.fecha, zona: zoneArg(fresh) } }] }
    return { reply: quoteReply(fresh, freeFrom(steps.flat()), state.lang) }
  }
  if (steps.length === 0) return { calls: [{ name: 'ver_disponibilidad', args: { fecha: parsed.date ?? addDays(state.today, 1), zona: parsed.zone ?? 'centro' } }] }
  const outcome = steps[0]![0]!
  if (!outcome.ok) return { reply: quoteErrorReply(outcome, parsed, state.lang, state.today) }
  const free = freeFrom(steps.flat()) ?? []
  return { reply: state.lang === 'es' ? `Ese día hay franjas libres: ${slotsText(free, state.lang)}. ¿Qué te gustaría enviar?` : `There are free slots that day: ${slotsText(free, state.lang)}. What would you like to send?` }
}

function withContext(parsed: Parsed, input: SimInput): Parsed {
  if (parsed.items.length && parsed.zone && parsed.date) return parsed
  const earlier = input.messages.filter((message) => message.role === 'cliente').slice(0, -1).reverse()
  const filled = { ...parsed }
  for (const message of earlier) {
    const previous = parse(message.text, input.state.today)
    if (!filled.items.length && previous.items.length && (parsed.zone || parsed.date)) filled.items = previous.items
    if (!filled.zone && previous.zone) filled.zone = previous.zone
    if (!filled.date && previous.date) filled.date = previous.date
  }
  return filled.items.length ? filled : parsed
}

function slotsFlow(input: SimInput, parsed: Parsed): SimStep {
  const { state, steps } = input
  const lang = state.lang
  const date = parsed.date!
  if (steps.length === 0) return { calls: [{ name: 'ver_disponibilidad', args: { fecha: date, zona: parsed.zone ?? 'centro' } }] }
  const outcome = steps[0]![0]!
  if (!outcome.ok) return { reply: quoteErrorReply(outcome, parsed, lang, state.today) }
  const free = freeFrom(steps.flat()) ?? []
  if (!free.length) return { reply: lang === 'es' ? `El ${formatDate(date, lang)} ya no quedan franjas libres. ¿Probamos otro día?` : `There are no free slots left on ${formatDate(date, lang)}. Shall we try another day?` }
  return {
    reply:
      lang === 'es'
        ? `El ${formatDate(date, lang)} están libres ${slotsText(free, lang)}. ¿Qué te gustaría enviar y a qué barrio?`
        : `On ${formatDate(date, lang)} these slots are free: ${slotsText(free, lang)}. What would you like to send, and to which area?`,
  }
}

export function simulatorStep(input: SimInput): SimStep {
  const raw = [...input.messages].reverse().find((message) => message.role === 'cliente')?.text ?? ''
  const { state } = input
  const lang = state.lang
  const value = normalize(raw)
  if (looksLikeInjection(raw)) return { reply: injectionReply(lang) }
  const parsed = parse(raw, state.today)
  if (asksForOthers(raw)) return dataFlow(input, parsed)
  if (asksForDiscount(raw)) return discountFlow(input, raw)
  const hasQuote = Boolean(latestQuote({ ...state, turnQuotes: [] }))
  const context = hasQuote ? parsed : withContext(parsed, input)
  if (context.items.length) return quoteFlow(input, context)
  if (hasQuote && ACCEPT.test(value)) return acceptFlow(input, parsed)
  if (parsed.zone || (parsed.date && hasQuote)) return zoneOnlyFlow(input, parsed)
  if (parsed.date && asksForSlots(raw)) return slotsFlow(input, parsed)
  if (SHOPPING.test(value) && words(raw).length > 1) {
    if (input.steps.length === 0) return { calls: [{ name: 'consultar_catalogo', args: { consulta: raw.slice(0, 120) } }] }
    const outcome = input.steps[0]![0]!
    const found = (outcome.result.productos as Array<{ sku: string }> | undefined) ?? []
    if (found.length) {
      const product = pymeProduct(found[0]!.sku)!
      return { reply: missingReply({ items: [{ product, cantidad: 1 }], zone: null, date: null, slot: null, customer: null }, lang) }
    }
    return { reply: notFoundReply(raw, lang) }
  }
  return { reply: faqReply(raw, lang, input.afterHours) ?? greeting(lang, input.afterHours) }
}

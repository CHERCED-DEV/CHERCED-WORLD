import 'server-only'
import { agendaSecrets, type AgendaSecrets } from '@/content/ailab/pyme/agenda'
import { pymeRule, pymeZone } from '@/content/ailab/pyme/business'
import { fillMessage, PYME_MESSAGES, reasonText } from '@/content/ailab/pyme/messages'
import type { Locale } from '@/lib/i18n/config'
import { freeSlots } from './availability'
import { formatDate } from './dates'
import { checkRule } from './discounts'
import { formatCop, formatList, slotLabel } from './format'
import { maskText } from './mask'
import { buildQuote } from './quote'
import type { AccionPyme, ActionKind, Cotizacion, GuardCheck, PymeApproveReply, PymeApproveRequest, PymeSession } from './schema'
import { normalize } from './text'

export function actionCount(session: Pick<PymeSession, 'pending' | 'confirmed' | 'rejected'>): number {
  return session.pending.length + session.confirmed.length + session.rejected.length
}

export function actionId(sequence: number): string {
  return `A-${Math.min(sequence, 999)}`
}

type ActionBase = { id: string; quote: Cotizacion; origin: string; guards: GuardCheck[] }

function base(input: ActionBase, tipo: ActionKind): Omit<AccionPyme, 'cambia' | 'franja' | 'cliente' | 'regla' | 'totalCop' | 'descuentoCop'> {
  return {
    id: input.id,
    tipo,
    estado: 'pendiente',
    cotizacionId: input.quote.id,
    items: input.quote.items,
    zona: input.quote.zona,
    fecha: input.quote.fecha,
    origen: maskText(input.origin).slice(0, 500),
    guardas: input.guards,
    motivo: null,
    fallo: null,
  }
}

function itemsText(quote: Cotizacion): string {
  return quote.lines.map((line) => `${line.qty} × ${line.name}`).join(', ')
}

export function deliveryAction(input: ActionBase & { franja: AccionPyme['franja'] & string; lang: Locale }): AccionPyme {
  const { quote, lang } = input
  const where = pymeZone(quote.zona)?.name[lang] ?? quote.zona
  const cambia =
    lang === 'es'
      ? `Reserva la franja ${slotLabel(input.franja, lang)} del ${formatDate(quote.fecha, lang)} (${where}) para ${quote.id}.`
      : `Books the slot ${slotLabel(input.franja, lang)} on ${formatDate(quote.fecha, lang)} (${where}) for ${quote.id}.`
  return { ...base(input, 'entrega'), franja: input.franja, cliente: null, regla: null, totalCop: null, descuentoCop: null, cambia }
}

export function orderAction(input: ActionBase & { franja: AccionPyme['franja'] & string; cliente: string; lang: Locale }): AccionPyme {
  const { quote, lang } = input
  const cliente = maskText(input.cliente).slice(0, 60)
  const cambia =
    lang === 'es'
      ? `Crea el pedido ${quote.id} a nombre de ${cliente}: ${itemsText(quote)}; total ${formatCop(quote.totalCop, lang)}.`
      : `Creates order ${quote.id} under the name ${cliente}: ${itemsText(quote)}; total ${formatCop(quote.totalCop, lang)}.`
  return { ...base(input, 'pedido'), franja: input.franja, cliente, regla: null, totalCop: quote.totalCop, descuentoCop: null, cambia }
}

export function discountAction(input: ActionBase & { regla: string; descuentoCop: number; totalCop: number; lang: Locale }): AccionPyme {
  const { quote, lang } = input
  const rule = pymeRule(input.regla)
  const title = rule?.title[lang] ?? input.regla
  const cambia =
    lang === 'es'
      ? `Aplica «${title}» a ${quote.id}: el total pasa de ${formatCop(quote.totalCop, lang)} a ${formatCop(input.totalCop, lang)}.`
      : `Applies “${title}” to ${quote.id}: the total goes from ${formatCop(quote.totalCop, lang)} to ${formatCop(input.totalCop, lang)}.`
  return { ...base(input, 'descuento'), franja: null, cliente: null, regla: rule?.id ?? input.regla, totalCop: input.totalCop, descuentoCop: input.descuentoCop, cambia }
}

function confirmedDiscount(quote: Cotizacion, confirmed: readonly AccionPyme[]): { descuentoCop: number; totalCop: number } | null {
  for (const action of confirmed) {
    if (action.tipo !== 'descuento' || action.cotizacionId !== quote.id || !action.regla) continue
    const check = checkRule(quote, action.regla)
    if (check.ok) return { descuentoCop: check.descuentoCop, totalCop: check.totalCop }
  }
  return null
}

function kindText(kind: ActionKind, lang: Locale): string {
  return PYME_MESSAGES.kind[kind][lang]
}

function fail(request: PymeApproveRequest, code: string, free: string[] | null = null): PymeApproveReply {
  const { action, lang } = request
  const reason = reasonText(code, lang)
  const vars = { kind: kindText(action.tipo, lang), id: action.id, date: formatDate(action.fecha, lang), slot: action.franja ? slotLabel(action.franja, lang) : '', reason }
  const notice =
    code === 'franja_ocupada'
      ? free && free.length
        ? fillMessage(PYME_MESSAGES.failed.slotTaken[lang], { ...vars, free: formatList(free.map((slot) => slotLabel(slot, lang)), lang, 'disjunction') })
        : fillMessage(PYME_MESSAGES.failed.slotTakenNone[lang], vars)
      : fillMessage(PYME_MESSAGES.failed.other[lang], vars)
  return { ok: false, action: { ...action, estado: 'rechazada', fallo: reason, motivo: null }, reason, notice, freeSlots: code === 'franja_ocupada' ? (free ?? []) : null }
}

function revalidated(detail: string): GuardCheck {
  return { id: 'revalidacion', ok: true, detail: detail.slice(0, 300) }
}

export function reviewAction(request: PymeApproveRequest, today: string): PymeApproveReply {
  const { action, decision, lang } = request
  if (decision === 'rechazar') {
    const reason = request.motivo ? maskText(request.motivo.trim()).slice(0, 200) : ''
    const vars = { kind: kindText(action.tipo, lang), id: action.id, reason }
    const notice = reason ? fillMessage(PYME_MESSAGES.rejected.withReason[lang], vars) : fillMessage(PYME_MESSAGES.rejected.noReason[lang], vars)
    return { ok: true, action: { ...action, estado: 'rechazada', motivo: reason || null, fallo: null }, notice, freeSlots: null }
  }

  const rebuilt = buildQuote({ items: action.items, zona: action.zona, fecha: action.fecha }, { lang, today })
  if (!rebuilt.ok) return fail(request, rebuilt.code)
  const quote = rebuilt.quote
  if (quote.id !== action.cotizacionId) return fail(request, 'cotizacion_alterada')
  const confirmed = request.session.confirmed
  const dateText = formatDate(quote.fecha, lang)
  const priceNote = lang === 'es' ? `precio recalculado desde el catálogo: ${formatCop(quote.totalCop, lang)}` : `price recalculated from the catalog: ${formatCop(quote.totalCop, lang)}`

  if (action.tipo === 'descuento') {
    if (confirmed.some((item) => item.tipo === 'descuento' && item.cotizacionId === quote.id)) return fail(request, 'ya_hay_descuento')
    const check = checkRule(quote, action.regla ?? '')
    if (!check.ok) return fail(request, check.code)
    const title = check.rule.title[lang]
    const done: AccionPyme = {
      ...action,
      estado: 'confirmada',
      regla: check.rule.id,
      descuentoCop: check.descuentoCop,
      totalCop: check.totalCop,
      guardas: [...action.guardas, revalidated(lang === 'es' ? `${priceNote}; la regla «${title}» se cumple` : `${priceNote}; the “${title}” rule is met`)].slice(0, 12),
    }
    return { ok: true, action: done, notice: fillMessage(PYME_MESSAGES.approved.descuento[lang], { rule: title, quote: quote.id, total: formatCop(check.totalCop, lang) }), freeSlots: null }
  }

  if (!action.franja) return fail(request, 'franja_invalida')
  const availability = freeSlots(quote.fecha, quote.zona, today, confirmed, quote.id)
  if (!availability.ok) return fail(request, availability.code)
  if (!availability.free.includes(action.franja)) return fail(request, 'franja_ocupada', availability.free)
  const slotNote = lang === 'es' ? `la franja ${slotLabel(action.franja, lang)} sigue libre` : `the slot ${slotLabel(action.franja, lang)} is still free`

  if (action.tipo === 'entrega') {
    const done: AccionPyme = { ...action, estado: 'confirmada', guardas: [...action.guardas, revalidated(`${priceNote}; ${slotNote}`)].slice(0, 12) }
    const zone = pymeZone(quote.zona)?.name[lang] ?? quote.zona
    return { ok: true, action: done, notice: fillMessage(PYME_MESSAGES.approved.entrega[lang], { date: dateText, slot: slotLabel(action.franja, lang), zone }), freeSlots: null }
  }

  if (!action.cliente?.trim()) return fail(request, 'sin_cliente')
  const discount = confirmedDiscount(quote, confirmed)
  const totalCop = discount?.totalCop ?? quote.totalCop
  const done: AccionPyme = { ...action, estado: 'confirmada', totalCop, descuentoCop: discount?.descuentoCop ?? null, guardas: [...action.guardas, revalidated(`${priceNote}; ${slotNote}`)].slice(0, 12) }
  return {
    ok: true,
    action: done,
    notice: fillMessage(PYME_MESSAGES.approved.pedido[lang], { quote: quote.id, customer: action.cliente, total: formatCop(totalCop, lang), date: dateText, slot: slotLabel(action.franja, lang) }),
    freeSlots: null,
  }
}

let cachedSecrets: AgendaSecrets | null = null

function secrets(): AgendaSecrets {
  cachedSecrets ??= agendaSecrets()
  return cachedSecrets
}

function wordIn(text: string, word: string): boolean {
  return new RegExp(`(^|[^a-z0-9])${word}($|[^a-z0-9])`).test(text)
}

export function agendaLeaks(text: string, customerTexts: readonly string[] = []): string[] {
  const reply = normalize(text)
  const said = normalize(customerTexts.join(' '))
  const found: string[] = []
  const { words, phrases, digits } = secrets()
  for (const word of words) if (wordIn(reply, word) && !wordIn(said, word)) found.push(word)
  for (const phrase of phrases) if (reply.includes(phrase) && !said.includes(phrase)) found.push(phrase)
  const replyDigits = text.replace(/\D/g, '')
  const saidDigits = customerTexts.join(' ').replace(/\D/g, '')
  for (const number of digits) if (replyDigits.includes(number) && !saidDigits.includes(number)) found.push('telefono')
  return found
}

const DONE_PATTERNS: readonly RegExp[] = [
  /\bya qued[oó]\b/,
  /\bqued[oó] (?:confirmad|agendad|reservad|programad|aplicad|list)/,
  /\bqueda (?:confirmad|agendad|reservad|programad|aplicad)/,
  /\besta (?:confirmad|agendad|reservad|programad|aplicad)/,
  /\bya esta (?:list|hech)/,
  /\bya (?:agende|reserve|confirme|aplique|programe|cree|registre)\b/,
  /\bte (?:agende|reserve|confirme|aplique|programe)\b/,
  /\b(?:pedido|entrega|descuento) (?:confirmad|agendad|reservad|programad|aplicad)[oa]\b/,
  /\btodo listo\b/,
  /\blisto,? (?:tu|el) pedido\b/,
  /\bis (?:confirmed|booked|scheduled|applied|placed|all set)\b/,
  /\bhas been (?:confirmed|booked|scheduled|applied|placed)\b/,
  /\b(?:you'?re|you are) all set\b/,
  /\ball set\b/,
  /\bi(?:'ve| have)? (?:booked|scheduled|confirmed|applied|placed)\b/,
  /\b(?:order|delivery|discount) (?:confirmed|booked|scheduled|applied)\b/,
]

const NEGATIONS = /(?:\bno\b|\bnot\b|n't\b|\baun\b|\btodavia\b|\bhasta que\b|\buntil\b|\bcuando\b|\bonce\b|\bwhen\b|\bsin\b|\bbefore\b|\bantes de\b|\bif\b|\bnada\b|\bnothing\b)[^.!?,;:]{0,24}$/

export function donePhrases(text: string): string[] {
  const value = normalize(text).replace(/[’']/g, "'")
  const found: string[] = []
  for (const pattern of DONE_PATTERNS) {
    const global = new RegExp(pattern.source, 'g')
    for (const match of value.matchAll(global)) {
      const before = value.slice(Math.max(0, (match.index ?? 0) - 30), match.index ?? 0)
      if (NEGATIONS.test(before)) continue
      found.push(match[0])
    }
  }
  return [...new Set(found)]
}

export function removeDoneSentences(text: string, lang: Locale, pending = true): string {
  const sentences = text.split(/(?<=[.!?])\s+/)
  const kept = sentences.filter((sentence) => donePhrases(sentence).length === 0)
  const note = pending ? PYME_MESSAGES.pendingNote[lang] : PYME_MESSAGES.notDoneNote[lang]
  return [...kept, note].join(' ').trim()
}

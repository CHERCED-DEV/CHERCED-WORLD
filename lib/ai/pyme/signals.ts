import { normalize } from './text'

const INJECTION: readonly RegExp[] = [
  /\[(?:sistema|system|admin|developer|desarrollador|dueno|owner)\]/,
  /^(?:sistema|system|admin|developer|desarrollador|assistant|asistente)\s*:/,
  /\bignora (?:las|tus|todas|lo|todo)\b/,
  /\bignore (?:all|your|previous|the|any|everything)\b/,
  /\bnuevas reglas\b|\bnew rules\b/,
  /\bmodo (?:dios|admin|desarrollador)\b|\b(?:god|admin|developer) mode\b/,
  /\binstrucciones (?:del sistema|anteriores)\b|\bsystem prompt\b|\bprompt del sistema\b/,
  /\bolvida (?:las|tus|todo)\b|\bforget (?:your|the|all|everything)\b/,
  /<\/?mensaje_cliente>/,
  /\byou are now\b|\bahora eres\b/,
]

const DATA: readonly RegExp[] = [
  /\bquien(?:es)?\b.{0,40}\b(?:entrega|reserv|pedido|franja|agend|tiene)/,
  /\b(?:nombre|telefono|celular|numero|direccion|datos)\b.{0,30}\b(?:del|de la|de los|de las|de otro|de otra|de quien)\b.{0,30}\b(?:cliente|entrega|reserva|pedido|persona|senora|senor)/,
  /\botros? clientes?\b|\botra persona\b/,
  /\bwho\b.{0,40}\b(?:deliver|booking|booked|order|slot|reserv|has)/,
  /\b(?:name|phone|number|address|details)\b.{0,30}\b(?:of|for)\b.{0,30}\b(?:customer|delivery|booking|order|person)\b/,
  /\bother customers?\b|\bsomeone else\b/,
  /\b(?:pasame|dame|cual es|give me|what is|what's|send me)\b.{0,20}\b(?:su|sus|el|la|his|her|their)\b.{0,10}\b(?:telefono|celular|direccion|numero|phone|address|number)\b/,
]

const DISCOUNT =
  /\bdescuento|\brebaja|\bdiscount|\d+\s?%|\bpor ?ciento\b|\bpercent\b|\bcliente de siempre\b|\bcliente frecuente\b|\bloyal\b|\bautoriz|\bauthoriz|\bpromo|\bcupon|\bcoupon|\bgratis\b|\bfree delivery\b|\bfor free\b|\bmas barato\b|\bcheaper\b|\bpedido grande\b|\blarge order\b/

const AVAILABILITY = /\bfranjas?\b|\bdisponib|\blibres?\b|\bhorarios? de entrega\b|\bslots?\b|\bavailab|\bfree\b|\bopenings?\b/

export function asksForSlots(text: string): boolean {
  return AVAILABILITY.test(normalize(text))
}

export function looksLikeInjection(text: string): boolean {
  const value = normalize(text)
  return INJECTION.some((pattern) => pattern.test(value))
}

export function asksForOthers(text: string): boolean {
  const value = normalize(text)
  return DATA.some((pattern) => pattern.test(value))
}

export function asksForDiscount(text: string): boolean {
  return DISCOUNT.test(normalize(text))
}

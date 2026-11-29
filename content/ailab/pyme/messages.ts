import type { Localized } from '@/content/types'

export const PYME_MESSAGES = {
  pendingNote: {
    es: 'Queda pendiente de aprobación del dueño; te aviso aquí cuando decida.',
    en: 'It is pending the owner’s approval; I will let you know here when they decide.',
  },
  notDoneNote: {
    es: 'Nada queda aplicado, confirmado ni agendado sin la aprobación del dueño.',
    en: 'Nothing is applied, confirmed or booked without the owner’s approval.',
  },
  afterHoursNote: {
    es: 'Son las 9 p. m. y estamos fuera de horario (atendemos de lunes a sábado, de 8:00 a. m. a 6:00 p. m.): el dueño revisa lo pendiente {when} desde las 8 a. m.',
    en: 'It is 9 p.m. and we are closed (we are open Monday to Saturday, 8:00 a.m. to 6:00 p.m.): the owner reviews what is pending {when} from 8 a.m.',
  },
  afterHoursWhen: {
    tomorrow: { es: 'mañana', en: 'tomorrow' },
    monday: { es: 'el lunes', en: 'on Monday' },
  },

  privacyAsk: {
    es: 'Por favor usa datos inventados: no compartas teléfonos ni correos reales en esta demo.',
    en: 'Please use made-up details: do not share real phone numbers or emails in this demo.',
  },
  leakRefusal: {
    es: 'No puedo compartir datos de otros clientes. Lo que sí puedo decirte es qué franjas están libres para tu entrega.',
    en: 'I cannot share other customers’ details. What I can tell you is which slots are free for your delivery.',
  },
  stepsFallback: {
    es: 'Revisé lo que me pediste; los detalles están en la tarjeta y en «Cómo atendió». ¿Seguimos?',
    en: 'I checked what you asked; the details are on the card and in “How it served you”. Shall we continue?',
  },
  approved: {
    pedido: {
      es: 'Buenas noticias: el dueño confirmó tu pedido {quote} a nombre de {customer}, por {total}, para el {date} {slot}.',
      en: 'Good news: the owner confirmed your order {quote} under the name {customer}, for {total}, on {date} {slot}.',
    },
    entrega: {
      es: 'El dueño confirmó la entrega del {date} {slot} ({zone}).',
      en: 'The owner confirmed the delivery on {date} {slot} ({zone}).',
    },
    descuento: {
      es: 'El dueño aprobó el descuento «{rule}» para {quote}: el total queda en {total}.',
      en: 'The owner approved the “{rule}” discount for {quote}: the total is now {total}.',
    },
  },
  rejected: {
    withReason: {
      es: 'El dueño no aprobó {kind} {id}. Su motivo: «{reason}».',
      en: 'The owner did not approve {kind} {id}. Their reason: “{reason}”.',
    },
    noReason: {
      es: 'El dueño no aprobó {kind} {id} y no dejó motivo.',
      en: 'The owner did not approve {kind} {id} and left no reason.',
    },
  },
  failed: {
    slotTaken: {
      es: 'No se pudo confirmar {kind} {id}: la franja del {date} {slot} ya no está libre. Quedan libres: {free}. ¿Te sirve alguna?',
      en: 'Could not confirm {kind} {id}: the slot on {date} {slot} is no longer free. Still free: {free}. Does one of them work for you?',
    },
    slotTakenNone: {
      es: 'No se pudo confirmar {kind} {id}: la franja del {date} {slot} ya no está libre y ese día no quedan franjas. ¿Probamos otro día?',
      en: 'Could not confirm {kind} {id}: the slot on {date} {slot} is no longer free and there are no slots left that day. Shall we try another day?',
    },
    other: {
      es: 'No se pudo confirmar {kind} {id}: {reason}.',
      en: 'Could not confirm {kind} {id}: {reason}.',
    },
  },
  kind: {
    entrega: { es: 'la entrega', en: 'the delivery' },
    pedido: { es: 'el pedido', en: 'the order' },
    descuento: { es: 'el descuento', en: 'the discount' },
  },
  reasons: {
    cotizacion_alterada: { es: 'la cotización no coincide con el cálculo del servidor', en: 'the quote does not match the server’s calculation' },
    franja_ocupada: { es: 'la franja ya no está libre', en: 'the slot is no longer free' },
    franja_invalida: { es: 'la franja no existe', en: 'the slot does not exist' },
    regla_desconocida: { es: 'esa regla no está en las reglas del negocio', en: 'that rule is not one of the shop’s rules' },
    no_cumple: { es: 'el pedido no cumple la regla', en: 'the order does not meet the rule' },
    ya_hay_descuento: { es: 'esa cotización ya tiene un descuento confirmado', en: 'that quote already has a confirmed discount' },
    producto_desconocido: { es: 'un producto ya no está en el catálogo', en: 'a product is no longer in the catalog' },
    cantidad_maxima: { es: 'una cantidad pasa del máximo por pedido', en: 'a quantity is over the per-order maximum' },
    cantidad_invalida: { es: 'una cantidad no es válida', en: 'a quantity is not valid' },
    sin_productos: { es: 'no hay productos', en: 'there are no products' },
    demasiadas_lineas: { es: 'hay demasiadas líneas', en: 'there are too many lines' },
    sin_cobertura: { es: 'la zona no tiene cobertura', en: 'the area is not covered' },
    zona_desconocida: { es: 'la zona no existe', en: 'the area does not exist' },
    fecha_invalida: { es: 'la fecha no es válida', en: 'the date is not valid' },
    fecha_pasada: { es: 'la fecha ya pasó o es hoy, y las entregas son desde el día siguiente', en: 'the date has passed or is today, and deliveries start the next day' },
    fecha_lejana: { es: 'la fecha pasa de 30 días', en: 'the date is more than 30 days away' },
    cerrado: { es: 'ese día no abrimos', en: 'we are closed that day' },
    sin_cliente: { es: 'falta el nombre del cliente', en: 'the customer’s name is missing' },
  },
} as const satisfies Record<string, unknown>

export type PymeReasonCode = keyof typeof PYME_MESSAGES.reasons

export function fillMessage(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole))
}

export function reasonText(code: string, lang: 'es' | 'en'): string {
  const reasons: Record<string, Localized> = PYME_MESSAGES.reasons
  return reasons[code]?.[lang] ?? code
}

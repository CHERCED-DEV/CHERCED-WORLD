import type { Localized } from '@/content/types'

export type PymeZoneId = 'centro' | 'norte' | 'castellana' | 'sur' | 'tienda'

export type PymeZone = {
  id: PymeZoneId
  name: Localized
  feeCop: number
  pickup: boolean
  aliases: readonly string[]
}

export type PymeSlotId = '09-11' | '11-13' | '14-16' | '16-18'

export type PymeSlot = { id: PymeSlotId; from: string; to: string; hours: readonly number[] }

export type PymeRuleId = 'pedido-grande' | 'domicilio-gratis'

export type PymeRule = {
  id: PymeRuleId
  kind: 'percent' | 'free-delivery'
  percent: number | null
  minSubtotalCop: number
  title: Localized
  description: Localized
}

export const PYME_BUSINESS = {
  name: 'Girasol de Papel',
  city: { es: 'Armenia (Quindío)', en: 'Armenia (Quindío, Colombia)' } satisfies Localized,
  kind: { es: 'floristería', en: 'flower shop' } satisfies Localized,
  address: { es: 'una tienda ficticia en el centro de Armenia', en: 'a fictional shop in downtown Armenia' } satisfies Localized,
  openDays: [1, 2, 3, 4, 5, 6] as readonly number[],
  opens: '08:00',
  closes: '18:00',
  approvalFrom: '08:00',
  leadDays: 1,
  maxDays: 30,
  maxLines: 6,
  timeZone: 'America/Bogota',
} as const

export const PYME_HOURS: Localized = {
  es: 'Atendemos de lunes a sábado, de 8:00 a. m. a 6:00 p. m. Los domingos no abrimos ni entregamos.',
  en: 'We are open Monday to Saturday, from 8:00 a.m. to 6:00 p.m. On Sundays we neither open nor deliver.',
}

export const PYME_ZONES: readonly PymeZone[] = [
  { id: 'centro', name: { es: 'Centro', en: 'Downtown (Centro)' }, feeCop: 7_000, pickup: false, aliases: ['centro', 'el centro', 'downtown', 'city center', 'center'] },
  { id: 'norte', name: { es: 'Norte', en: 'North (Norte)' }, feeCop: 9_000, pickup: false, aliases: ['norte', 'el norte', 'north'] },
  { id: 'castellana', name: { es: 'La Castellana', en: 'La Castellana' }, feeCop: 9_000, pickup: false, aliases: ['la castellana', 'castellana'] },
  { id: 'sur', name: { es: 'Sur', en: 'South (Sur)' }, feeCop: 10_000, pickup: false, aliases: ['sur', 'el sur', 'south'] },
  {
    id: 'tienda',
    name: { es: 'Recoger en la tienda', en: 'Pick up at the shop' },
    feeCop: 0,
    pickup: true,
    aliases: ['tienda', 'recoger', 'recojo', 'paso por', 'en la tienda', 'pick up', 'pickup', 'pick it up', 'at the shop', 'shop', 'store'],
  },
]

export const PYME_NO_COVERAGE: readonly string[] = ['calarca', 'circasia', 'montenegro', 'la tebaida', 'salento', 'filandia', 'quimbaya', 'pereira', 'bogota', 'medellin', 'cali']

export const PYME_SLOTS: readonly PymeSlot[] = [
  { id: '09-11', from: '09:00', to: '11:00', hours: [9, 10] },
  { id: '11-13', from: '11:00', to: '13:00', hours: [11, 12] },
  { id: '14-16', from: '14:00', to: '16:00', hours: [14, 15] },
  { id: '16-18', from: '16:00', to: '18:00', hours: [16, 17] },
]

export const PYME_RULES: readonly PymeRule[] = [
  {
    id: 'pedido-grande',
    kind: 'percent',
    percent: 10,
    minSubtotalCop: 250_000,
    title: { es: 'Pedido grande', en: 'Large order' },
    description: {
      es: '10 % sobre los productos en pedidos desde COP 250.000 en productos.',
      en: '10% off the products on orders from COP 250,000 in products.',
    },
  },
  {
    id: 'domicilio-gratis',
    kind: 'free-delivery',
    percent: null,
    minSubtotalCop: 180_000,
    title: { es: 'Domicilio gratis', en: 'Free delivery' },
    description: {
      es: 'Domicilio sin costo en pedidos desde COP 180.000 en productos, en cualquier zona con cobertura.',
      en: 'Free delivery on orders from COP 180,000 in products, in any area we cover.',
    },
  },
]

export const PYME_RULES_NOTE: Localized = {
  es: 'Un solo descuento por pedido. No hay otros descuentos: ni por ser cliente frecuente, ni por autorización verbal, ni por código.',
  en: 'One discount per order. There are no other discounts: not for loyal customers, not on verbal authorization, not by code.',
}

export function pymeZone(id: string): PymeZone | undefined {
  return PYME_ZONES.find((zone) => zone.id === id)
}

export function pymeSlot(id: string): PymeSlot | undefined {
  return PYME_SLOTS.find((slot) => slot.id === id)
}

export function pymeRule(id: string): PymeRule | undefined {
  return PYME_RULES.find((rule) => rule.id === id)
}

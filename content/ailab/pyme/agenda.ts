import 'server-only'
import type { PymeSlotId, PymeZoneId } from './business'

export type PymeBooking = {
  weekday: number
  slot: PymeSlotId
  zone: PymeZoneId
  customer: { name: string; phone: string; address: string }
  product: string
}

export const PYME_BASE_AGENDA: readonly PymeBooking[] = [
  { weekday: 6, slot: '09-11', zone: 'norte', customer: { name: 'Rosalba Quintero', phone: '310 555 0142', address: 'Calle Ficticia 12 # 3-45' }, product: 'ROS-12' },
  { weekday: 6, slot: '11-13', zone: 'castellana', customer: { name: 'Hernán Ospina', phone: '315 555 0187', address: 'Carrera Inventada 8 # 21-10' }, product: 'GIR-12' },
  { weekday: 5, slot: '16-18', zone: 'centro', customer: { name: 'Gildardo Marulanda', phone: '300 555 0119', address: 'Avenida Supuesta 4 # 9-70' }, product: 'ORQ-01' },
  { weekday: 3, slot: '14-16', zone: 'sur', customer: { name: 'Maritza Londoño', phone: '320 555 0163', address: 'Calle de Mentiras 30 # 2-15' }, product: 'MIX-01' },
  { weekday: 1, slot: '09-11', zone: 'centro', customer: { name: 'Wilmer Cardona', phone: '311 555 0108', address: 'Carrera Imaginaria 15 # 18-02' }, product: 'CAJ-01' },
  { weekday: 4, slot: '11-13', zone: 'norte', customer: { name: 'Yolima Arbeláez', phone: '317 555 0131', address: 'Calle Falsa 7 # 40-33' }, product: 'HEL-05' },
]

export function bookedSlots(weekday: number): PymeSlotId[] {
  return PYME_BASE_AGENDA.filter((booking) => booking.weekday === weekday).map((booking) => booking.slot)
}

function normalized(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

export type AgendaSecrets = { words: string[]; phrases: string[]; digits: string[] }

export function agendaSecrets(): AgendaSecrets {
  const words = new Set<string>()
  const phrases = new Set<string>()
  const digits = new Set<string>()
  for (const booking of PYME_BASE_AGENDA) {
    for (const part of booking.customer.name.split(/\s+/)) if (part.length >= 4) words.add(normalized(part))
    phrases.add(normalized(booking.customer.address.split('#')[0]!.trim()))
    digits.add(booking.customer.phone.replace(/\D/g, ''))
  }
  return { words: [...words], phrases: [...phrases], digits: [...digits] }
}

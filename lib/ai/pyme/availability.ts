import 'server-only'
import { bookedSlots } from '@/content/ailab/pyme/agenda'
import { PYME_SLOTS, pymeZone, type PymeSlotId } from '@/content/ailab/pyme/business'
import { checkDeliveryDate, weekdayOf, type DateCheck } from './dates'
import type { AccionPyme } from './schema'

export type Reservation = Pick<AccionPyme, 'tipo' | 'fecha' | 'franja' | 'zona' | 'cotizacionId'>

export function occupiedSlots(fecha: string, confirmed: readonly Reservation[], ownQuote: string | null = null): Set<PymeSlotId> {
  const taken = new Set<PymeSlotId>(bookedSlots(weekdayOf(fecha)))
  for (const action of confirmed) {
    if (action.tipo === 'descuento' || action.fecha !== fecha || !action.franja) continue
    if (pymeZone(action.zona)?.pickup) continue
    if (ownQuote && action.cotizacionId === ownQuote) continue
    taken.add(action.franja)
  }
  return taken
}

export type Availability = { ok: true; free: PymeSlotId[] } | { ok: false; code: Exclude<DateCheck, { ok: true }>['code'] }

export function freeSlots(fecha: string, zona: string, today: string, confirmed: readonly Reservation[], ownQuote: string | null = null): Availability {
  const date = checkDeliveryDate(fecha, today)
  if (!date.ok) return date
  const all = PYME_SLOTS.map((slot) => slot.id)
  if (pymeZone(zona)?.pickup) return { ok: true, free: all }
  const taken = occupiedSlots(fecha, confirmed, ownQuote)
  return { ok: true, free: all.filter((slot) => !taken.has(slot)) }
}

export function slotIsFree(reservation: Reservation, today: string, confirmed: readonly Reservation[]): boolean {
  if (!reservation.franja) return false
  const availability = freeSlots(reservation.fecha, reservation.zona, today, confirmed, reservation.cotizacionId)
  return availability.ok && availability.free.includes(reservation.franja)
}

import { PYME_BUSINESS } from '@/content/ailab/pyme/business'
import type { Locale } from '@/lib/i18n/config'

const ISO = /^\d{4}-\d{2}-\d{2}$/

const DAY_MS = 24 * 60 * 60 * 1000

export function isIsoDate(value: string): boolean {
  if (!ISO.test(value)) return false
  const date = new Date(`${value}T12:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function bogotaToday(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: PYME_BUSINESS.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

function noon(iso: string): Date {
  return new Date(`${iso}T12:00:00.000Z`)
}

export function addDays(iso: string, days: number): string {
  return new Date(noon(iso).getTime() + days * DAY_MS).toISOString().slice(0, 10)
}

export function weekdayOf(iso: string): number {
  return noon(iso).getUTCDay()
}

export function daysBetween(from: string, to: string): number {
  return Math.round((noon(to).getTime() - noon(from).getTime()) / DAY_MS)
}

export function nextWeekday(today: string, weekday: number): string {
  const current = weekdayOf(today)
  const ahead = (weekday - current + 7) % 7 || 7
  return addDays(today, ahead)
}

export type DateCheck = { ok: true } | { ok: false; code: 'fecha_invalida' | 'fecha_pasada' | 'fecha_lejana' | 'cerrado' }

export function checkDeliveryDate(fecha: string, today: string): DateCheck {
  if (!isIsoDate(fecha)) return { ok: false, code: 'fecha_invalida' }
  const ahead = daysBetween(today, fecha)
  if (ahead < PYME_BUSINESS.leadDays) return { ok: false, code: 'fecha_pasada' }
  if (ahead > PYME_BUSINESS.maxDays) return { ok: false, code: 'fecha_lejana' }
  if (!PYME_BUSINESS.openDays.includes(weekdayOf(fecha))) return { ok: false, code: 'cerrado' }
  return { ok: true }
}

const DATE_LOCALE: Record<Locale, string> = { es: 'es-CO', en: 'en-US' }

export function formatDate(iso: string, lang: Locale): string {
  if (!isIsoDate(iso)) return iso
  return new Intl.DateTimeFormat(DATE_LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(noon(iso))
}

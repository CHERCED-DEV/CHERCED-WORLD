export const MASKED_PHONE = '*** *** ****'

export const MASKED_EMAIL = '***@***'

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi

const PHONE_CANDIDATE = /\+?\(?\d[\d\s().-]{5,20}\d/g

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const GROUPED_MONEY = /^\d{1,3}(?:[.,]\d{3})+$/

function isPhone(candidate: string, before: string): boolean {
  const trimmed = candidate.trim()
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) return false
  if (ISO_DATE.test(trimmed) || GROUPED_MONEY.test(trimmed)) return false
  if (/(?:\$|COP|USD)\s?$/i.test(before)) return false
  return true
}

function phoneSpans(text: string): Array<{ start: number; end: number }> {
  const spans: Array<{ start: number; end: number }> = []
  for (const match of text.matchAll(PHONE_CANDIDATE)) {
    const start = match.index ?? 0
    if (isPhone(match[0], text.slice(Math.max(0, start - 5), start))) spans.push({ start, end: start + match[0].length })
  }
  return spans
}

export function detectContact(text: string): { phone: boolean; email: boolean } {
  const email = new RegExp(EMAIL.source, EMAIL.flags).test(text)
  const withoutEmail = text.replace(EMAIL, ' ')
  return { phone: phoneSpans(withoutEmail).length > 0, email }
}

export function maskText(text: string): string {
  const withoutEmail = text.replace(EMAIL, MASKED_EMAIL)
  let output = ''
  let cursor = 0
  for (const span of phoneSpans(withoutEmail)) {
    output += withoutEmail.slice(cursor, span.start) + MASKED_PHONE
    cursor = span.end
  }
  return output + withoutEmail.slice(cursor)
}

export function maskDeep<T>(value: T): T {
  if (typeof value === 'string') return maskText(value) as T
  if (Array.isArray(value)) return value.map((item) => maskDeep(item)) as T
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, maskDeep(item)])) as T
  return value
}

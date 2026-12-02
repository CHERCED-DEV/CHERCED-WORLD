import type { Locale } from '@/lib/i18n/config'
import { byteLength, visorDocument } from './document'
import { sanitizeHtml } from './sanitize'
import type { Sanitized } from './types'

export type VisorView = { sanitized: Sanitized; doc: string; inputBytes: number; docBytes: number }

export function visorView(input: string, options: { lang: Locale; title: string }): VisorView {
  const sanitized = sanitizeHtml(input)
  const doc = visorDocument(sanitized.html, options)
  return { sanitized, doc, inputBytes: byteLength(input), docBytes: byteLength(doc) }
}

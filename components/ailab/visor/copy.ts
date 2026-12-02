import en from '@/content/i18n/en/visor.json'
import es from '@/content/i18n/es/visor.json'
import type { DraftLabels } from '@/lib/ailab/visor/draft'
import type { VisorCspDirective, VisorDenied } from '@/lib/ailab/visor/document'
import type { VisorRemovalKind } from '@/lib/ailab/visor/types'
import type { Locale } from '@/lib/i18n/config'
import { t } from '@/lib/i18n/translate'

export type VisorCopyKey = keyof typeof es & keyof typeof en

export type VisorText = (key: VisorCopyKey, vars?: Record<string, string | number>) => string

const DICTIONARIES = { es, en } as const

export function visorText(lang: Locale): VisorText {
  const dict = DICTIONARIES[lang]
  return (key, vars) => t(dict, key, vars)
}

export function visorKind(lang: Locale, kind: VisorRemovalKind): { label: string; reason: string } {
  const dict = DICTIONARIES[lang]
  return { label: t(dict, `visor.kind.${kind}`), reason: t(dict, `visor.reason.${kind}`) }
}

export function visorDenied(lang: Locale, permission: VisorDenied): string {
  return t(DICTIONARIES[lang], `visor.deny.${permission}`)
}

export function visorDirective(lang: Locale, directive: VisorCspDirective): string {
  return t(DICTIONARIES[lang], `visor.csp.${directive}`)
}

export function visorDraftLabels(lang: Locale): DraftLabels {
  const text = visorText(lang)
  return {
    title: text('visor.draft.doc.title'),
    pieces: text('visor.draft.doc.pieces'),
    gaps: text('visor.draft.doc.gaps'),
    noGaps: text('visor.draft.doc.noGaps'),
    newPiece: text('visor.draft.doc.newPiece'),
    levels: { primitiva: text('visor.level.primitiva'), composicion: text('visor.level.composicion'), modulo: text('visor.level.modulo') },
  }
}

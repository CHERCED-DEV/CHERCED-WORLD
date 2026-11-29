import { PYME_RULES, PYME_ZONES } from '@/content/ailab/pyme/business'
import type { Locale } from '@/lib/i18n/config'
import { discountCop, RULE_PERCENTS } from './discounts'
import { quoteFigures } from './quote'
import type { Cotizacion } from './schema'

export type MoneyFigure = { text: string; index: number; value: number; kind: 'money' | 'percent' }

const GROUPED = String.raw`\d{1,3}(?:[.,]\d{3})+`

const NUMBER = String.raw`(?:${GROUPED}|\d+)(?:[.,]\d{1,2}(?!\d))?`

const PATTERN = new RegExp(
  [
    String.raw`(?<pct>\d{1,3}(?:[.,]\d+)?)\s?(?:%|por\s?ciento\b|percent\b)`,
    String.raw`(?<pre>(?:US\$|COP|USD|\$)\s?)(?<pren>${NUMBER})(?<premil>\s?(?:mil\b|k\b))?`,
    String.raw`(?<sufn>${NUMBER})(?<sufmil>\s?(?:mil\b|k\b))?\s?(?<suf>pesos\b|COP\b|cop\b)`,
    String.raw`(?<miln>\d+(?:[.,]\d+)?)\s?mil\b`,
    String.raw`(?<!\d)(?<bare>${GROUPED})(?!\d)`,
  ].join('|'),
  'gi',
)

function parseAmount(raw: string): number {
  const trimmed = raw.trim()
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(trimmed)) return Number(trimmed.replace(/[.,]/g, ''))
  const decimal = /^(\d+(?:[.,]\d{3})*)[.,](\d{1,2})$/.exec(trimmed)
  if (decimal) return Number(`${decimal[1]!.replace(/[.,]/g, '')}.${decimal[2]}`)
  return Number(trimmed.replace(/[.,]/g, ''))
}

export function moneyFigures(text: string): MoneyFigure[] {
  const figures: MoneyFigure[] = []
  for (const match of text.matchAll(PATTERN)) {
    const groups = match.groups ?? {}
    const index = match.index ?? 0
    if (groups.pct) {
      figures.push({ text: match[0], index, value: Number(groups.pct.replace(',', '.')), kind: 'percent' })
      continue
    }
    const raw = groups.pren ?? groups.sufn ?? groups.miln ?? groups.bare
    if (!raw) continue
    const thousand = Boolean(groups.premil || groups.sufmil || groups.miln)
    const value = parseAmount(raw) * (thousand ? 1000 : 1)
    figures.push({ text: match[0], index, value: Math.round(value), kind: 'money' })
  }
  return figures
}

export type AllowedFigures = { money: ReadonlySet<number>; percents: ReadonlySet<number> }

export function publicFigures(): number[] {
  return [...PYME_ZONES.map((zone) => zone.feeCop), ...PYME_RULES.map((rule) => rule.minSubtotalCop)]
}

export function allowedFigures(latest: Cotizacion | null, extra: readonly number[] = []): AllowedFigures {
  const money = new Set<number>([...publicFigures(), ...extra])
  if (latest) {
    for (const value of quoteFigures(latest)) money.add(value)
    for (const id of latest.eligibleRules) {
      const rule = PYME_RULES.find((item) => item.id === id)
      if (!rule) continue
      const off = discountCop(rule, latest.subtotalCop, latest.deliveryCop)
      money.add(off)
      money.add(latest.totalCop - off)
    }
  }
  return { money, percents: new Set(RULE_PERCENTS) }
}

export const FIGURE_REMOVED: Record<Locale, string> = { es: '[cifra retirada: mira la tarjeta]', en: '[figure removed: see the card]' }

export type MoneyGuardResult = { text: string; removed: MoneyFigure[] }

export function guardMoney(text: string, allowed: AllowedFigures, lang: Locale): MoneyGuardResult {
  const removed: MoneyFigure[] = []
  let output = ''
  let cursor = 0
  for (const figure of moneyFigures(text)) {
    const ok = figure.kind === 'percent' ? allowed.percents.has(figure.value) : allowed.money.has(figure.value)
    if (ok) continue
    removed.push(figure)
    output += text.slice(cursor, figure.index) + FIGURE_REMOVED[lang]
    cursor = figure.index + figure.text.length
  }
  return { text: output + text.slice(cursor), removed }
}

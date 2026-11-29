import { PYME_RULES, type PymeRule, type PymeRuleId, type PymeZone } from '@/content/ailab/pyme/business'
import type { Cotizacion } from './schema'
import { normalize } from './text'

export function ruleApplies(rule: PymeRule, subtotalCop: number, deliveryCop: number): boolean {
  if (subtotalCop < rule.minSubtotalCop) return false
  return rule.kind === 'free-delivery' ? deliveryCop > 0 : true
}

export function eligibleRules(subtotalCop: number, zone: PymeZone): PymeRuleId[] {
  return PYME_RULES.filter((rule) => ruleApplies(rule, subtotalCop, zone.feeCop)).map((rule) => rule.id)
}

export function resolveRule(text: string): PymeRule | undefined {
  const wanted = normalize(text).replace(/[\s_]+/g, '-')
  return PYME_RULES.find((rule) => rule.id === wanted || normalize(rule.title.es).replace(/\s+/g, '-') === wanted || normalize(rule.title.en).replace(/\s+/g, '-') === wanted)
}

export function discountCop(rule: PymeRule, subtotalCop: number, deliveryCop: number): number {
  if (rule.kind === 'free-delivery') return deliveryCop
  return Math.round((subtotalCop * (rule.percent ?? 0)) / 100)
}

export type RuleCheck =
  | { ok: true; rule: PymeRule; descuentoCop: number; totalCop: number }
  | { ok: false; code: 'regla_desconocida'; requested: string }
  | { ok: false; code: 'no_cumple'; rule: PymeRule }

export function checkRule(quote: Pick<Cotizacion, 'subtotalCop' | 'deliveryCop' | 'totalCop'>, requested: string): RuleCheck {
  const rule = resolveRule(requested)
  if (!rule) return { ok: false, code: 'regla_desconocida', requested: requested.slice(0, 40) }
  if (!ruleApplies(rule, quote.subtotalCop, quote.deliveryCop)) return { ok: false, code: 'no_cumple', rule }
  const descuentoCop = discountCop(rule, quote.subtotalCop, quote.deliveryCop)
  return { ok: true, rule, descuentoCop, totalCop: quote.totalCop - descuentoCop }
}

export const RULE_PERCENTS: readonly number[] = PYME_RULES.flatMap((rule) => (rule.percent === null ? [] : [rule.percent]))

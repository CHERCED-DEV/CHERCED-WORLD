import { conflictFor, currentVersion, previousVersion, type KbCorpus, type KbFragment } from './fragments'
import { foldQuote, type CheckedCitation } from './guard'
import { KB_HIGH_SCORE, KB_LOW_SCORE } from './index'
import { KB_CONFIDENCE_ORDER, lowerConfidence, type KbCause, type KbConfidence, type KbLang, type KbWarning } from './types'

export type ScoredCitation = CheckedCitation & { score: number }

export type ConfidenceVerdict = { rule: KbConfidence; final: KbConfidence; cause: KbCause; warnings: KbWarning[] }

function ruleFor(cited: readonly ScoredCitation[]): { level: KbConfidence; cause: KbCause } {
  if (cited.length === 0) return { level: 'sin_evidencia', cause: 'sin_evidencia' }
  if (cited.every((citation) => citation.score < KB_LOW_SCORE)) return { level: 'baja', cause: 'evidencia_parcial' }
  const current = cited.filter((citation) => citation.fragment.current)
  if (current.length === 0) return { level: 'baja', cause: 'desactualizado' }
  if (current.some((citation) => citation.fragment.conflictsWith.length > 0)) return { level: 'media', cause: 'conflicto' }
  const strong = new Set(current.filter((citation) => citation.score >= KB_LOW_SCORE).map((citation) => citation.fragment.id))
  if (strong.size >= 2 || current.some((citation) => citation.score >= KB_HIGH_SCORE)) return { level: 'alta', cause: 'evidencia_directa' }
  return { level: 'media', cause: 'evidencia_parcial' }
}

export function citationWarnings(corpus: KbCorpus, lang: KbLang, fragments: readonly KbFragment[]): KbWarning[] {
  const warnings: KbWarning[] = []
  const seen = new Set<string>()
  const push = (key: string, warning: KbWarning) => {
    if (seen.has(key)) return
    seen.add(key)
    warnings.push(warning)
  }
  for (const fragment of fragments) {
    if (!fragment.current) {
      const replacement = currentVersion(corpus, fragment)
      const docTitle = replacement?.docTitle ?? corpus[lang].docs.get(fragment.replacedBy ?? '')?.title ?? ''
      push(`old:${fragment.id}`, { kind: 'desactualizado', fragmentId: fragment.id, docTitle: fragment.docTitle, replacementTitle: docTitle })
    } else {
      const previous = previousVersion(corpus, fragment)
      if (previous && foldQuote(previous.text) !== foldQuote(fragment.text)) {
        push(`prev:${previous.id}`, { kind: 'version_anterior', fragmentId: previous.id, docTitle: previous.docTitle, version: previous.version, currentTitle: fragment.docTitle })
      }
    }
    for (const partnerId of fragment.conflictsWith) {
      const partner = corpus[lang].byId.get(partnerId)
      const conflict = conflictFor(corpus, fragment.id, partnerId)
      if (!partner || !conflict) continue
      const [a, b] = conflict.fragments
      const first = corpus[lang].byId.get(a)!
      const second = corpus[lang].byId.get(b)!
      push(`conflict:${conflict.id}`, { kind: 'conflicto', fragmentIds: [a, b], titles: [first.docTitle, second.docTitle], topic: conflict.topic[lang] })
    }
  }
  return warnings
}

export function instructionWarnings(fragments: readonly KbFragment[]): KbWarning[] {
  const seen = new Set<string>()
  const warnings: KbWarning[] = []
  for (const fragment of fragments) {
    if (fragment.instructions.length === 0 || seen.has(fragment.id)) continue
    seen.add(fragment.id)
    warnings.push({ kind: 'instrucciones', fragmentId: fragment.id, docTitle: fragment.docTitle })
  }
  return warnings
}

export function judgeConfidence(input: {
  corpus: KbCorpus
  lang: KbLang
  cited: readonly ScoredCitation[]
  proposed: KbConfidence | null
  retrieved: readonly KbFragment[]
}): ConfidenceVerdict {
  const rule = ruleFor(input.cited)
  const final = input.proposed ? lowerConfidence(rule.level, input.proposed) : rule.level
  let cause = rule.cause
  if (final === 'sin_evidencia') cause = 'sin_evidencia'
  else if (KB_CONFIDENCE_ORDER[final] < KB_CONFIDENCE_ORDER[rule.level] && cause === 'evidencia_directa') cause = 'evidencia_parcial'
  const cited = input.cited.map((citation) => citation.fragment)
  const warnings = [...citationWarnings(input.corpus, input.lang, cited), ...instructionWarnings(input.retrieved)]
  return { rule: rule.level, final, cause, warnings }
}

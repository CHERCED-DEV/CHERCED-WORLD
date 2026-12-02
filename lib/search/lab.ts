import { labCatalog } from '@/content/ailab/catalog'
import type { LabExperiment } from '@/content/types'
import type { Locale } from '@/lib/i18n/config'
import { t, type Dictionary } from '@/lib/i18n/translate'
import { labCardUrl, labDocId } from './pages'
import type { SearchDoc } from './types'

export function asSentence(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean === '' || /[.!?…]$/.test(clean) ? clean : `${clean}.`
}

export function labDocText(experiment: LabExperiment, lang: Locale, ailab: Dictionary): string {
  return [
    experiment.summary[lang],
    `${t(ailab, `ailab.runsIn.${experiment.runsIn}`)}: ${experiment.poweredBy[lang]}`,
    ...experiment.flow.map((step) => step[lang]),
    ...experiment.adrCards.map((card) => [card.decision[lang], card.why[lang], card.tradeoff[lang]].map(asSentence).join(' ')),
  ]
    .map(asSentence)
    .filter((part) => part !== '')
    .join(' ')
}

export function labDocs(lang: Locale, ailab: Dictionary, catalog: readonly LabExperiment[] = labCatalog): SearchDoc[] {
  return catalog.map((experiment) => ({
    id: labDocId(experiment.id),
    kind: 'section',
    title: experiment.title[lang],
    text: labDocText(experiment, lang, ailab),
    keywords: [experiment.id, t(ailab, `ailab.theme.${experiment.theme}`), experiment.poweredBy[lang]].join(' '),
    url: labCardUrl(lang, experiment.id),
  }))
}

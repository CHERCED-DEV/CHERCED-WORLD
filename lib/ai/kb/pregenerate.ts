import type { KbPregenerated } from '@/content/ailab/kb/pregenerated'
import { KB_SUGGESTED } from '@/content/ailab/kb/suggested'
import { answerQuestion, type KbDeps } from './answer'
import { kbCorpus } from './fragments'
import type { KbLang } from './types'

export const KB_SIMULATED_DATE = '2026-11-28'

export async function pregenerate(lang: KbLang, deps: KbDeps, meta: { generatedAt: string; mode: KbPregenerated['mode'] }): Promise<KbPregenerated> {
  const corpus = deps.corpus ?? kbCorpus()
  const entries: KbPregenerated['entries'] = []
  for (const item of KB_SUGGESTED) {
    const question = item.question[lang]
    entries.push({ id: item.id, question, answer: await answerQuestion({ question, lang }, { ...deps, corpus }) })
  }
  return { version: 1, lang, fingerprint: corpus.fingerprint, generatedAt: meta.generatedAt, mode: meta.mode, entries }
}

export function serializePregenerated(file: KbPregenerated): string {
  return `${JSON.stringify(file, null, 2)}\n`
}

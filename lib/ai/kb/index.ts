import { createSearcher, type Searcher } from '@/lib/search/searcher'
import { tokenize } from '@/lib/search/text'
import { kbCorpus, type KbCorpus, type KbFragment } from './fragments'
import type { KbLang } from './types'

export const KB_HIGH_SCORE = 0.7

export const KB_LOW_SCORE = 0.5

export const KB_SEARCH_LIMIT = 6

export const KB_SEARCH_MAX = 8

const POOL = 30

const STOPWORDS: Readonly<Record<KbLang, ReadonlySet<string>>> = {
  es: new Set(
    'a al algo alguna alguno algun ante asi cada como con cual cuales cuando cuanto cuanta cuantos cuantas de del dime donde el ella ellas ellos en entre es esa ese eso esta este esto estos estas esta estan ha hay hace hacen hacer hago la las le les lo los me mi mis muy mas nos nuestra nuestro o para pero por puedo puede pueden puedes que quien quienes rodamundo se ser si sin sobre son su sus te tengo tiene tienen tienes toda todo todos tu tus un una uno unos unas usted y ya yo debo debe deben decir dice sabes saber cuantos alla aqui hoy'.split(' '),
  ),
  en: new Set(
    'a about after all an and any are as at be been by can could did do does for from get got has have how i if in into is it its me much many my no not of on or our often should so tell than that the their them there these they this those to us was we were what when where which who whom why will with would you your rodamundo long'.split(' '),
  ),
}

export type KbHit = { fragment: KbFragment; score: number; raw: number }

export function stem(token: string): string {
  let base = token
  if (base.length > 4 && base.endsWith('es')) base = base.slice(0, -2)
  else if (base.length > 3 && base.endsWith('s')) base = base.slice(0, -1)
  return base.length > 5 ? base.slice(0, 5) : base
}

export function queryStems(query: string, lang: KbLang): string[] {
  const stops = STOPWORDS[lang]
  return [...new Set(tokenize(query).filter((token) => !stops.has(token) && (token.length > 1 || /\d/.test(token))).map(stem))]
}

type Prepared = { searcher: Searcher<KbSearchable>; stems: Map<string, Set<string>>; df: Map<string, number>; size: number }

type KbSearchable = { id: string; title: string; text: string; keywords: string; current: boolean }

const prepared = new WeakMap<KbCorpus, Partial<Record<KbLang, Prepared>>>()

function prepare(corpus: KbCorpus, lang: KbLang): Prepared {
  const entry = prepared.get(corpus) ?? {}
  const existing = entry[lang]
  if (existing) return existing
  const fragments = corpus[lang].fragments
  const docs: KbSearchable[] = fragments.map((fragment) => ({
    id: fragment.id,
    title: `${fragment.docTitle} ${fragment.title}`,
    text: fragment.text,
    keywords: fragment.keywords,
    current: fragment.current,
  }))
  const stems = new Map<string, Set<string>>()
  const df = new Map<string, number>()
  for (const doc of docs) {
    const set = new Set(tokenize(`${doc.title} ${doc.text}`).map(stem))
    stems.set(doc.id, set)
    for (const value of set) df.set(value, (df.get(value) ?? 0) + 1)
  }
  const built: Prepared = { searcher: createSearcher(docs, { weight: (doc) => (doc.current ? 1 : 0.85) }), stems, df, size: docs.length }
  prepared.set(corpus, { ...entry, [lang]: built })
  return built
}

function idf(index: Prepared, value: string): number {
  return Math.log((index.size + 1) / ((index.df.get(value) ?? 0) + 1)) + 1
}

export function stemWeight(corpus: KbCorpus, lang: KbLang, value: string): number {
  return idf(prepare(corpus, lang), value)
}

export function coverage(corpus: KbCorpus, lang: KbLang, fragmentId: string, stems: readonly string[]): number {
  const index = prepare(corpus, lang)
  const own = index.stems.get(fragmentId)
  if (!own || stems.length === 0) return 0
  let total = 0
  let matched = 0
  for (const value of stems) {
    const weight = idf(index, value)
    total += weight
    if (own.has(value)) matched += weight
  }
  return total === 0 ? 0 : matched / total
}

export function uncoveredStems(corpus: KbCorpus, lang: KbLang, fragmentIds: readonly string[], stems: readonly string[]): string[] {
  const index = prepare(corpus, lang)
  return stems.filter((value) => !fragmentIds.some((id) => index.stems.get(id)?.has(value)))
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

export function kbSearch(query: string, lang: KbLang, options: { limit?: number; corpus?: KbCorpus } = {}): KbHit[] {
  const corpus = options.corpus ?? kbCorpus()
  const limit = Math.min(options.limit ?? KB_SEARCH_LIMIT, KB_SEARCH_MAX)
  const stems = queryStems(query, lang)
  if (stems.length === 0) return []
  const index = prepare(corpus, lang)
  const byId = corpus[lang].byId
  return index.searcher
    .search(query, { limit: POOL })
    .map((hit) => ({ fragment: byId.get(hit.doc.id)!, raw: hit.score, score: round(coverage(corpus, lang, hit.doc.id, stems)) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || b.raw - a.raw)
    .slice(0, limit)
}

export function questionWords(query: string, lang: KbLang): string[] {
  const stops = STOPWORDS[lang]
  return [...new Set(tokenize(query).filter((token) => !stops.has(token) && token.length > 2))]
}

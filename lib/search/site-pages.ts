import { evalsCopy } from '@/content/ailab/evals/copy'
import type { Locale } from '@/lib/i18n/config'
import { localizedPath } from '@/lib/i18n/paths'
import { t, type Dictionary } from '@/lib/i18n/translate'
import { asSentence } from './lab'
import { SITE_PAGE_IDS, SITE_PAGE_KEYWORDS, SITE_PAGE_PATHS, sitePageDocId, type SitePageId } from './pages'
import type { SearchDoc, SitePageFact } from './types'

export const SITE_PAGE_NAMESPACES = ['ailab', 'engineering', 'fabrica', 'mcp', 'route'] as const

export type SitePageDictionaries = Record<(typeof SITE_PAGE_NAMESPACES)[number], Dictionary>

type PageCopy = { title: string; text: string[]; sections: string[] }

const ENGINEERING_SECTION_KEYS = [
  'engineering.deploy.title',
  'engineering.specs.title',
  'engineering.tests.title',
  'engineering.delivery.title',
  'engineering.evals.title',
  'engineering.spend.title',
  'engineering.budgets.title',
]

const FABRICA_SECTION_KEYS = ['fabrica.nav.flow', 'fabrica.nav.method', 'fabrica.nav.waves', 'fabrica.nav.tests', 'fabrica.nav.cotejo', 'fabrica.nav.specs', 'fabrica.nav.next']

const COPY: Record<SitePageId, (dicts: SitePageDictionaries, lang: Locale) => PageCopy> = {
  engineering: ({ engineering }) => ({
    title: t(engineering, 'engineering.title'),
    text: [t(engineering, 'engineering.meta.description'), t(engineering, 'engineering.lead')],
    sections: ENGINEERING_SECTION_KEYS.map((key) => t(engineering, key)),
  }),
  'how-its-built': ({ fabrica }) => ({
    title: t(fabrica, 'fabrica.title'),
    text: [t(fabrica, 'fabrica.meta.description'), t(fabrica, 'fabrica.lead')],
    sections: FABRICA_SECTION_KEYS.map((key) => t(fabrica, key)),
  }),
  mcp: ({ mcp }) => ({
    title: t(mcp, 'mcp.meta.title'),
    text: [t(mcp, 'mcp.meta.description'), t(mcp, 'mcp.lead')],
    sections: [t(mcp, 'mcp.title')],
  }),
  route: ({ route }) => ({
    title: t(route, 'route.meta.title'),
    text: [t(route, 'route.meta.description'), t(route, 'route.intro')],
    sections: [],
  }),
  'code-tour': ({ ailab }) => ({
    title: t(ailab, 'ailab.codeTour.meta.title'),
    text: [t(ailab, 'ailab.codeTour.meta.description')],
    sections: [],
  }),
  evals: (_dicts, lang) => ({
    title: evalsCopy[lang].title,
    text: [evalsCopy[lang].description, evalsCopy[lang].intro],
    sections: [],
  }),
}

export function sitePageDocs(lang: Locale, dicts: SitePageDictionaries): SearchDoc[] {
  return SITE_PAGE_IDS.map((id) => {
    const copy = COPY[id](dicts, lang)
    return {
      id: sitePageDocId(id),
      kind: 'page',
      title: copy.title,
      text: copy.text.map(asSentence).filter((part) => part !== '').join(' '),
      keywords: [SITE_PAGE_KEYWORDS[id], ...copy.sections].join(' '),
      url: localizedPath(lang, SITE_PAGE_PATHS[id]),
    }
  })
}

export function sitePageFacts(docs: readonly SearchDoc[]): SitePageFact[] {
  return docs.map((doc) => ({ id: doc.id, title: doc.title, url: doc.url }))
}

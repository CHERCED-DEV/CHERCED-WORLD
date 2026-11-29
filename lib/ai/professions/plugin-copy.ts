import {
  PROFESSION_PLUGIN_ROOTS,
  PROFESSION_PLUGIN_SPECS,
  PROFESSION_PLUGINS_DIR,
  PROFESSION_PLUGINS_REPO,
  type ProfessionPluginKind,
  type ProfessionPluginLanguage,
} from '@/content/ailab/professions/plugins'
import sources from '@/content/ailab/professions/plugins/sources.json'
import type { Locale } from '@/lib/i18n/config'
import type { ProfessionTrade } from './trace'

export type ProfessionPluginFile = { path: string; kind: ProfessionPluginKind; language: ProfessionPluginLanguage; content: string; what: string; trade: string }

export type ProfessionPlugin = { trade: ProfessionTrade; lang: Locale; root: string; repoDir: string; files: ProfessionPluginFile[] }

export const PLUGIN_SOURCES_FILE = `${PROFESSION_PLUGINS_DIR}/sources.json`

const SOURCES: Readonly<Record<string, string>> = sources

export function pluginSourceKey(trade: ProfessionTrade, lang: Locale, path: string): string {
  return `${trade}/${lang}/${PROFESSION_PLUGIN_ROOTS[trade]}/${path}`
}

export function pluginRepoDir(trade: ProfessionTrade, lang: Locale): string {
  return `${PROFESSION_PLUGINS_DIR}/${trade}/${lang}/${PROFESSION_PLUGIN_ROOTS[trade]}`
}

export function pluginFileHref(plugin: Pick<ProfessionPlugin, 'repoDir'>, path: string): string {
  return `${PROFESSION_PLUGINS_REPO}/${plugin.repoDir}/${path}`
}

export function professionPlugin(trade: ProfessionTrade, lang: Locale): ProfessionPlugin {
  return {
    trade,
    lang,
    root: PROFESSION_PLUGIN_ROOTS[trade],
    repoDir: pluginRepoDir(trade, lang),
    files: PROFESSION_PLUGIN_SPECS[trade].map((spec) => {
      const key = pluginSourceKey(trade, lang, spec.path[lang])
      const content = SOURCES[key]
      if (content === undefined) throw new Error(`El plugin de demostración no tiene ${key}`)
      return { path: spec.path[lang], kind: spec.kind, language: spec.language, content, what: spec.what[lang], trade: spec.trade[lang] }
    }),
  }
}

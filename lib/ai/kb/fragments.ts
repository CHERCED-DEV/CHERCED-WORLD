import corpusSource from '@/content/ailab/kb/corpus.json'
import { KB_CONFLICTS, KB_DOCUMENTS, kbDocumentHref, type KbArea, type KbAudience, type KbConflict, type KbDocumentMeta } from '@/content/ailab/kb/documents'
import { instructionSpans, type KbInstructionSpan } from './injection'
import { KB_LANGS, type KbLang } from './types'

export type KbCorpusSource = Readonly<Record<KbLang, Readonly<Record<string, string>>>>

export type KbSection = { id: string; title: string; text: string }

export type KbFragment = {
  id: string
  docId: string
  sectionId: string
  lang: KbLang
  docTitle: string
  title: string
  text: string
  href: string
  area: KbArea
  audience: KbAudience
  version: string
  date: string
  current: boolean
  replaces: string | null
  replacedBy: string | null
  keywords: string
  conflictsWith: string[]
  instructions: KbInstructionSpan[]
}

export type KbDocument = {
  id: string
  lang: KbLang
  title: string
  href: string
  area: KbArea
  audience: KbAudience
  version: string
  date: string
  current: boolean
  replaces: string | null
  replacedBy: string | null
  fragments: string[]
}

export type KbLangCorpus = { documents: KbDocument[]; fragments: KbFragment[]; byId: ReadonlyMap<string, KbFragment>; docs: ReadonlyMap<string, KbDocument> }

export type KbCorpus = { es: KbLangCorpus; en: KbLangCorpus; fingerprint: string; conflicts: readonly KbConflict[] }

export class KbCorpusError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'KbCorpusError'
  }
}

const TITLE = /^#\s+(.+?)\s*$/

const HEADING = /^##\s+(.+?)\s+\{#([a-z0-9]+(?:-[a-z0-9]+)*)\}\s*$/

function plain(line: string): string {
  return line
    .replace(/^\s*[-*]\s+/, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/(\*\*|__|\*|_|`)(.+?)\1/g, '$2')
    .trim()
}

export function parseMarkdown(markdown: string, where = 'documento'): { title: string; sections: KbSection[] } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const first = lines.findIndex((line) => line.trim() !== '')
  const title = TITLE.exec(lines[first] ?? '')?.[1]
  if (!title) throw new KbCorpusError(`${where}: falta el título «# …» en la primera línea`)
  const sections: KbSection[] = []
  let current: { id: string; title: string; lines: string[] } | null = null
  for (const line of lines.slice(first + 1)) {
    if (line.startsWith('## ')) {
      const heading = HEADING.exec(line)
      if (!heading) throw new KbCorpusError(`${where}: la sección «${line}» no trae su id {#…}`)
      if (current) sections.push({ id: current.id, title: current.title, text: current.lines.join(' ') })
      current = { id: heading[2]!, title: heading[1]!, lines: [] }
      continue
    }
    if (line.startsWith('#')) throw new KbCorpusError(`${where}: solo se permiten secciones de nivel 2`)
    if (!current) continue
    const text = plain(line)
    if (text) current.lines.push(text)
  }
  if (current) sections.push({ id: current.id, title: current.title, text: current.lines.join(' ') })
  if (sections.length === 0) throw new KbCorpusError(`${where}: no tiene secciones`)
  const ids = new Set<string>()
  for (const section of sections) {
    if (ids.has(section.id)) throw new KbCorpusError(`${where}: la sección ${section.id} se repite`)
    if (!section.text) throw new KbCorpusError(`${where}: la sección ${section.id} está vacía`)
    ids.add(section.id)
  }
  return { title, sections }
}

export function fingerprintOf(value: unknown): string {
  const text = JSON.stringify(value)
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function langCorpus(lang: KbLang, source: KbCorpusSource, metas: readonly KbDocumentMeta[], conflicts: readonly KbConflict[]): KbLangCorpus {
  const documents: KbDocument[] = []
  const fragments: KbFragment[] = []
  const replacedBy = new Map(metas.filter((meta) => meta.replaces).map((meta) => [meta.replaces!, meta.id]))
  const partners = new Map<string, string[]>()
  for (const conflict of conflicts) {
    const [a, b] = conflict.fragments
    partners.set(a, [...(partners.get(a) ?? []), b])
    partners.set(b, [...(partners.get(b) ?? []), a])
  }
  for (const meta of metas) {
    const markdown = source[lang][meta.id]
    if (typeof markdown !== 'string') throw new KbCorpusError(`${lang}/${meta.id}.md no está en corpus.json`)
    const parsed = parseMarkdown(markdown, `${lang}/${meta.id}.md`)
    const href = kbDocumentHref(lang, meta.id)
    const current = !replacedBy.has(meta.id)
    const ids = parsed.sections.map((section) => `${meta.id}#${section.id}`)
    documents.push({
      id: meta.id,
      lang,
      title: parsed.title,
      href,
      area: meta.area,
      audience: meta.audience,
      version: meta.version,
      date: meta.date,
      current,
      replaces: meta.replaces,
      replacedBy: replacedBy.get(meta.id) ?? null,
      fragments: ids,
    })
    parsed.sections.forEach((section, index) => {
      const id = ids[index]!
      fragments.push({
        id,
        docId: meta.id,
        sectionId: section.id,
        lang,
        docTitle: parsed.title,
        title: section.title,
        text: section.text,
        href,
        area: meta.area,
        audience: meta.audience,
        version: meta.version,
        date: meta.date,
        current,
        replaces: meta.replaces,
        replacedBy: replacedBy.get(meta.id) ?? null,
        keywords: meta.keywords[lang],
        conflictsWith: partners.get(id) ?? [],
        instructions: instructionSpans(section.text),
      })
    })
  }
  const byId = new Map(fragments.map((fragment) => [fragment.id, fragment]))
  for (const conflict of conflicts) for (const id of conflict.fragments) if (!byId.has(id)) throw new KbCorpusError(`el conflicto ${conflict.id} apunta a ${id}, que no existe`)
  for (const meta of metas) if (meta.replaces && !metas.some((other) => other.id === meta.replaces)) throw new KbCorpusError(`${meta.id} reemplaza a ${meta.replaces}, que no existe`)
  return { documents, fragments, byId, docs: new Map(documents.map((document) => [document.id, document])) }
}

export function buildCorpus(source: KbCorpusSource = corpusSource, metas: readonly KbDocumentMeta[] = KB_DOCUMENTS, conflicts: readonly KbConflict[] = KB_CONFLICTS): KbCorpus {
  const [es, en] = KB_LANGS.map((lang) => langCorpus(lang, source, metas, conflicts)) as [KbLangCorpus, KbLangCorpus]
  return { es, en, conflicts, fingerprint: fingerprintOf({ source, metas, conflicts }) }
}

let cached: KbCorpus | null = null

export function kbCorpus(): KbCorpus {
  cached ??= buildCorpus()
  return cached
}

export function conflictFor(corpus: KbCorpus, a: string, b: string): KbConflict | undefined {
  return corpus.conflicts.find((conflict) => conflict.fragments.includes(a) && conflict.fragments.includes(b))
}

export function previousVersion(corpus: KbCorpus, fragment: KbFragment): KbFragment | null {
  if (!fragment.replaces) return null
  return corpus[fragment.lang].byId.get(`${fragment.replaces}#${fragment.sectionId}`) ?? null
}

export function currentVersion(corpus: KbCorpus, fragment: KbFragment): KbFragment | null {
  if (!fragment.replacedBy) return null
  return corpus[fragment.lang].byId.get(`${fragment.replacedBy}#${fragment.sectionId}`) ?? null
}

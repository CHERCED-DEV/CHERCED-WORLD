import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DEFAULT_OUT = 'content/fabrica/datos.json'
const NAMES_LIST = 'specs/041-pruebame-en-vivo/privado/nombres-prohibidos.txt'
const CONSTITUTION = '.specify/memory/constitution.md'
const APPROVALS = 'specs/041-pruebame-en-vivo/aprobacion.md'
const PLAYWRIGHT_CONFIG = 'playwright.config.ts'
const MAIN_FILES = ['spec.md', 'propuesta.md', 'notas.md']
const SEP = '\u001f'
const TEXT_MAX = 220
const FRAGMENT_MAX = 180
const EXAMPLES_MAX = 6
const EXAMPLES_FROM = 41
const SEVERITIES = ['error', 'warning', 'note']
const SPEC_FILE = /^specs\/(\d{3})-([^/]+)\/([^/]+\.md)$/
const STATUS_LINE = /^\s*(?:[-*]\s+)?\**\s*(?:Estado|Status)\s*\**\s*:\s*\**\s*(.+?)\s*$/i
const ORIGIN_LINE = /\bola\s+(\d+)\s*,\s*l[ií]nea\s+(L\d+)\b/i
const OUTCOME = /^##\s+C[oó]mo qued[oó](?![\p{L}\p{N}])/imu
const BLOCK_START = /^\s*(?:[-*+]\s|\d+\.\s|#|\||>)/
const PRINCIPLE = /^###\s+([IVXLC]+)\.\s+(.+?)\s*$/
const BLOCKING = /\(\s*NON-NEGOTIABLE\s*\)/i
const VERSION = /^\*\*Version\*\*:\s*([\d.]+)/m
const BASE_TAG = /^041-base-ola\d+[a-z]?$/
const FROZEN_TAG = /congelad|-base$/
const MERGE = /^merge\(041\): integra la (L\d+)\s*\((\d{3}),\s*([^)]+)\)/
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
const LINK = /https?:\/\/\S+/g
const PRIVATE_PATH = /\S*privado\/\S*/gi
const BLOCKED = /(^|\/)(privado|node_modules|\.git|\.next|\.worktrees|\.engineering)(\/|$)/i

function option(name, fallback) {
  const index = process.argv.indexOf(name)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback
}

const repo = resolve(option('--repo', process.cwd()))
const out = resolve(process.cwd(), option('--salida', resolve(repo, DEFAULT_OUT)))
const namesFile = option('--nombres', resolve(repo, NAMES_LIST))
const corePath = option('--cotejo', null)
const { analyze, CORE_VERSION, reportHash } = corePath ? await import(pathToFileURL(resolve(process.cwd(), corePath)).href) : await import('cotejo-core')

function git(args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
}

function show(file) {
  try {
    return git(['show', `HEAD:${file}`]).replace(/\r\n/g, '\n')
  } catch {
    return null
  }
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function forbiddenNames() {
  if (!existsSync(namesFile)) return []
  return readFileSync(namesFile, 'utf8')
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter((name) => name.length >= 3)
    .map((name) => new RegExp(escapeRegExp(name), 'gi'))
}

const names = forbiddenNames()

function clean(text, max = TEXT_MAX) {
  let value = String(text ?? '')
    .replace(EMAIL, '[correo]')
    .replace(LINK, '[enlace]')
    .replace(PRIVATE_PATH, '[ruta privada]')
  for (const name of names) value = value.replace(name, '[reservado]')
  value = value.replace(/\s+/g, ' ').trim()
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

function plain(text) {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*`]+/g, '')
    .replace(/(^|[\s(])_([^_\s][^_]*?)_(?=[\s.,;:)]|$)/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim()
}

function treeFiles(prefix) {
  return git(['ls-tree', '-r', '--name-only', '-z', 'HEAD', '--', prefix])
    .split('\0')
    .filter(Boolean)
    .filter((file) => !BLOCKED.test(file))
}

function specFolders() {
  const folders = new Map()
  for (const file of treeFiles('specs')) {
    const match = SPEC_FILE.exec(file)
    if (!match) continue
    const [, number, slug, name] = match
    const key = `${number}-${slug}`
    const entry = folders.get(key) ?? { number, slug, files: [] }
    entry.files.push(name)
    folders.set(key, entry)
  }
  return [...folders.values()]
    .map((entry) => {
      const files = [...entry.files].sort()
      const main = MAIN_FILES.find((name) => files.includes(name)) ?? files[0]
      return { ...entry, main: `specs/${entry.number}-${entry.slug}/${main}` }
    })
    .sort((a, b) => a.number.localeCompare(b.number) || a.slug.localeCompare(b.slug))
}

function statusText(markdown) {
  for (const line of markdown.split('\n').slice(0, 40)) {
    const match = STATUS_LINE.exec(line)
    if (match?.[1]) return clean(plain(match[1]))
  }
  return null
}

function heading(markdown) {
  const line = markdown.split('\n').find((item) => /^#\s+\S/.test(item))
  return line ? clean(plain(line.replace(/^#\s+/, '')), 160) : null
}

function origin(markdown) {
  const match = ORIGIN_LINE.exec(markdown.split('\n').slice(0, 12).join(' '))
  return match ? { wave: Number(match[1]), lane: match[2].toUpperCase() } : { wave: null, lane: null }
}

function familyCounts(findings) {
  const families = {}
  for (const finding of findings) {
    const counts = (families[finding.family] ??= { error: 0, warning: 0, note: 0 })
    counts[finding.severity] += 1
  }
  return Object.fromEntries(Object.entries(families).sort(([a], [b]) => a.localeCompare(b)))
}

function review(file, text) {
  try {
    const report = analyze({ text, path: file })
    return {
      result: {
        profile: report.profile,
        units: report.units,
        counts: { error: report.counts.error, warning: report.counts.warning, note: report.counts.note },
        families: familyCounts(report.findings),
        hash: reportHash(report),
      },
      findings: report.findings,
    }
  } catch (error) {
    return { result: { failed: clean(error instanceof Error ? error.message : String(error), 160) }, findings: [] }
  }
}

function specs() {
  const list = []
  const found = []
  for (const folder of specFolders()) {
    const text = show(folder.main) ?? ''
    const isSpec = folder.main.endsWith('/spec.md')
    const reviewed = isSpec ? review(folder.main, text) : null
    const lines = text.split('\n')
    if (reviewed) for (const finding of reviewed.findings) found.push({ spec: folder.number, file: folder.main, finding, lines })
    list.push({
      number: folder.number,
      slug: folder.slug,
      main: folder.main,
      heading: heading(text),
      statusText: isSpec ? statusText(text) : null,
      outcome: isSpec && OUTCOME.test(text),
      ...(isSpec ? origin(text) : { wave: null, lane: null }),
      cotejo: reviewed ? reviewed.result : null,
    })
  }
  return { list, found }
}

function excerpt(lines, line) {
  const raw = lines[line - 1] ?? ''
  const next = lines[line] ?? ''
  const text = plain(raw).replace(/^[-*>|]\s*/, '')
  if (!text) return ''
  const continues = !BLOCK_START.test(raw) && (lines[line - 2] ?? '').trim() !== ''
  const goesOn = next.trim() !== '' && !BLOCK_START.test(next)
  return `${continues ? '… ' : ''}${text}${goesOn ? ' …' : ''}`
}

function termOf(finding) {
  const value = finding.components.term ?? finding.components.acronym ?? null
  return typeof value === 'string' && value.trim() ? clean(value, 60) : null
}

function examples(found) {
  const rank = (severity) => SEVERITIES.indexOf(severity)
  const byFamily = new Map()
  for (const item of found) {
    if (Number(item.spec) < EXAMPLES_FROM) continue
    const evidence = item.finding.evidence[0]
    if (!evidence) continue
    const list = byFamily.get(item.finding.family) ?? []
    list.push(item)
    byFamily.set(item.finding.family, list)
  }
  const best = [...byFamily.entries()].map(([family, list]) => {
    const sorted = [...list].sort(
      (a, b) =>
        rank(a.finding.severity) - rank(b.finding.severity) ||
        b.spec.localeCompare(a.spec) ||
        a.finding.evidence[0].line - b.finding.evidence[0].line ||
        a.finding.rule.localeCompare(b.finding.rule),
    )
    return { family, count: list.length, pick: sorted[0] }
  })
  return best
    .sort((a, b) => rank(a.pick.finding.severity) - rank(b.pick.finding.severity) || b.count - a.count || a.family.localeCompare(b.family))
    .slice(0, EXAMPLES_MAX)
    .map(({ pick }) => {
      const evidence = pick.finding.evidence[0]
      return {
        spec: pick.spec,
        file: pick.file,
        line: evidence.line,
        rule: pick.finding.rule,
        family: pick.finding.family,
        severity: pick.finding.severity,
        fragment: clean(excerpt(pick.lines, evidence.line) || evidence.fragment, FRAGMENT_MAX),
        term: termOf(pick.finding),
        why: { es: clean(pick.finding.why.es), en: clean(pick.finding.why.en) },
      }
    })
}

function constitution() {
  const text = show(CONSTITUTION)
  if (!text) return null
  const principles = []
  for (const line of text.split('\n')) {
    const match = PRINCIPLE.exec(line)
    if (!match) continue
    principles.push({ number: match[1], title: clean(plain(match[2].replace(BLOCKING, ''))), blocking: BLOCKING.test(match[2]) })
  }
  const version = VERSION.exec(text)?.[1] ?? null
  return version && principles.length > 0 ? { version, principles } : null
}

function cells(row) {
  return row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

function approvals() {
  const text = show(APPROVALS)
  if (!text) return []
  const start = text.search(/^##\s+Registro de decisiones\s*$/m)
  if (start < 0) return []
  const rows = []
  for (const line of text.slice(start).split('\n').slice(1)) {
    if (/^##\s/.test(line)) break
    if (!line.trim().startsWith('|')) continue
    const [date, specsCell, decision, words] = cells(line)
    if (!date || /^-+$/.test(date.replace(/:/g, '')) || /^fecha$/i.test(date) || words === undefined) continue
    if (/proyecto de referencia/i.test(line)) continue
    rows.push({ date: clean(plain(date), 60), specs: clean(plain(specsCell ?? ''), 80), decision: clean(plain(decision ?? ''), 400), words: clean(plain(words), 240) })
  }
  return rows
}

function tests() {
  const files = treeFiles('tests')
  const pkg = JSON.parse(show('package.json') ?? '{}')
  const config = show(PLAYWRIGHT_CONFIG) ?? ''
  const tiers = /const TIERS = \[([^\]]*)\]/.exec(config)?.[1]
  return {
    unit: files.filter((file) => /^tests\/unit\/.+\.test\.ts$/.test(file)).length,
    contract: files.filter((file) => /^tests\/contract\/.+\.test\.ts$/.test(file)).length,
    e2e: files.filter((file) => /^tests\/e2e\/.+\.spec\.ts$/.test(file)).length,
    tiers: tiers ? [...tiers.matchAll(/'([\w-]+)'/g)].map((match) => match[1]) : [],
    verify: clean(pkg.scripts?.verify ?? '', 300),
    prebuild: clean(pkg.scripts?.prebuild ?? '', 300),
  }
}

function commitOf(ref) {
  const [sha = '', date = '', ...rest] = git(['log', '-1', `--format=%h${SEP}%cI${SEP}%s`, '--abbrev=7', ref]).trim().split(SEP)
  return { sha, date, subject: rest.join(SEP) }
}

function events() {
  const list = []
  for (const name of git(['tag', '--merged', 'HEAD']).split('\n').map((item) => item.trim()).filter(Boolean)) {
    const kind = BASE_TAG.test(name) ? 'base' : FROZEN_TAG.test(name) ? 'frozen' : null
    if (!kind) continue
    const commit = commitOf(`${name}^{commit}`)
    list.push({ kind, name: clean(name, 60), date: commit.date, sha: commit.sha })
  }
  for (const line of git(['log', '--merges', '--abbrev=7', `--format=%h${SEP}%cI${SEP}%s`, 'HEAD']).split('\n').filter(Boolean)) {
    const [sha = '', date = '', ...rest] = line.split(SEP)
    const subject = rest.join(SEP)
    const match = MERGE.exec(subject)
    if (!match) continue
    list.push({ kind: 'merge', name: clean(subject, 160), date, sha, lane: match[1], spec: match[2], title: clean(match[3], 120) })
  }
  return list
    .filter((event) => /^[0-9a-f]{7,12}$/.test(event.sha) && !Number.isNaN(Date.parse(event.date)))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.name.localeCompare(b.name))
}

const now = new Date()
const collected = specs()
const data = {
  version: 1,
  takenAt: now.toISOString(),
  head: git(['rev-parse', '--short=7', 'HEAD']).trim(),
  cotejo: { version: CORE_VERSION },
  constitution: constitution(),
  tests: tests(),
  specs: collected.list,
  events: events(),
  approvals: approvals(),
  examples: examples(collected.found),
}

const text = `${JSON.stringify(data, null, 2)}\n`
EMAIL.lastIndex = 0
if (EMAIL.test(text) || /vercel\.app/i.test(text) || /privado\//i.test(text)) {
  console.error('Los datos traen un correo, una URL de vista previa o una ruta privada: no los escribo.')
  process.exit(1)
}

const pending = git(['status', '--porcelain', '--', 'specs', CONSTITUTION]).trim()
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, text)
const failed = data.specs.filter((spec) => spec.cotejo && 'failed' in spec.cotejo)
console.log(`Datos al ${data.takenAt}, commit ${data.head}: ${data.specs.length} carpetas de specs, ${data.events.length} eventos de olas y ${data.approvals.length} decisiones.`)
console.log(`Cotejo ${CORE_VERSION}: ${data.specs.filter((spec) => spec.cotejo).length - failed.length} specs revisadas y ${failed.length} sin revisar${failed.length ? ` (${failed.map((spec) => spec.number).join(', ')})` : ''}.`)
if (pending) console.log('Hay cambios sin commit en specs/ o en la constitución: los datos usan lo que está en HEAD.')
console.log(`Escrito en ${out}`)

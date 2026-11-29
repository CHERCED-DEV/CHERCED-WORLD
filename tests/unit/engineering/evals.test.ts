import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { labCardId } from '@/components/ailab/shell/LabCard'
import { EVAL_BATTERY } from '@/content/ailab/evals/battery'
import { labCatalog } from '@/content/ailab/catalog'
import { publishedEvals } from '@/content/engineering/evals'
import en from '@/content/i18n/en/engineering.json'
import es from '@/content/i18n/es/engineering.json'
import { gradeAnswer, summarizeRun } from '@/lib/ai/evals/grade'
import { EVAL_FORMAT_GROUPS, EVAL_FORMATS, readEvals } from '@/lib/engineering/eval-readers'
import { checkEvalResults, latestRun } from '@/lib/engineering/evals'

const ROOT = process.cwd()

const SCRIPTS = (JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts

function run(id: string, at: string) {
  const item = EVAL_BATTERY[0]!
  const answer = { text: 'respuesta', tools: [], latencyMs: 500, costUsd: 0.001 }
  return summarizeRun({ id, at, model: 'modelo-de-prueba', instructionHash: 'hash' }, [{ item, answer, grade: gradeAnswer(item, answer) }])
}

describe('registro de evals publicadas (FR-4508, US5)', () => {
  it.each(publishedEvals.map((entry) => [entry.id, entry] as const))('%s cumple el esquema de su línea', (_id, entry) => {
    const reading = readEvals(entry.format, entry.results)
    expect(reading.ok, reading.ok ? '' : reading.reason).toBe(true)
  })

  it('cada entrada apunta a su spec, a su archivo versionado y a una página interna, con su comando y su costo', () => {
    const specs = readdirSync(join(ROOT, 'specs'))
    const ids = new Set<string>()
    for (const entry of publishedEvals) {
      expect(ids.has(entry.id), entry.id).toBe(false)
      ids.add(entry.id)
      expect(EVAL_FORMATS).toContain(entry.format)
      expect(specs.some((folder) => folder.startsWith(`${entry.spec}-`)), entry.spec).toBe(true)
      expect(existsSync(join(ROOT, entry.resultsFile)), entry.resultsFile).toBe(true)
      expect(JSON.parse(readFileSync(join(ROOT, entry.resultsFile), 'utf8'))).toEqual(entry.results)
      expect(entry.href).toMatch(/^\/[a-z0-9/-]+(#[a-z0-9-]+)?$/)
      expect(entry.title.es.trim()).not.toBe('')
      expect(entry.title.en.trim()).not.toBe('')
      expect(entry.command).toMatch(/^npm run [\w:-]+$/)
      expect(SCRIPTS[entry.command.replace('npm run ', '')], entry.command).toBeDefined()
      expect(entry.costPerRun.es).toMatch(/USD/)
      expect(entry.costPerRun.en).toMatch(/USD/)
    }
  })

  it('los enlaces llevan al tablero de la batería o a la tarjeta de su demo en el AI Lab', () => {
    const cards = new Set(labCatalog.map((experiment) => labCardId(experiment.id)))
    for (const entry of publishedEvals) {
      if (entry.link === 'board') {
        expect(entry.href, entry.id).not.toContain('#')
        expect(existsSync(join(ROOT, 'app', '[lang]', ...entry.href.split('/').filter(Boolean), 'page.tsx')), entry.href).toBe(true)
      } else {
        const [path, anchor] = entry.href.split('#')
        expect(path, entry.id).toBe('/ai-lab')
        expect(cards.has(anchor!), `${entry.id}: ${anchor}`).toBe(true)
      }
    }
  })

  it('están las baterías de la 032, la 046, la 048, la 049 (Despacho y Obra) y la 050, cada una con su comando', () => {
    expect(publishedEvals.map((entry) => [entry.id, entry.spec, entry.format, entry.command, entry.resultsFile])).toEqual([
      ['mini-cherced', '032', 'agent', 'npm run evals:agent', 'content/ailab/evals/results.json'],
      ['gates', '046', 'gates', 'npm run evals:gates', 'content/ailab/gates/results.json'],
      ['kb', '048', 'kb', 'npm run evals:kb', 'content/ailab/kb/evals/results.json'],
      ['despacho', '049', 'despacho', 'npm run evals:professions', 'content/ailab/professions/despacho/results.json'],
      ['obra', '049', 'obra', 'npm run evals:professions', 'content/ailab/professions/obra/results.json'],
      ['pyme', '050', 'pyme', 'npm run evals:pyme', 'content/ailab/pyme/evals/results.json'],
    ])
    for (const entry of publishedEvals) expect(entry.link).toBe(entry.spec === '032' ? 'board' : 'card')
  })

  it('cada grupo de las baterías nuevas tiene su texto en español y en inglés', () => {
    const dicts = { es: es as Record<string, string>, en: en as Record<string, string> }
    for (const format of EVAL_FORMATS.filter((item) => item !== 'agent')) {
      for (const key of EVAL_FORMAT_GROUPS[format]) {
        for (const lang of ['es', 'en'] as const) expect(dicts[lang][`engineering.evals.group.${format}.${key}`]?.trim(), `${lang} ${format}.${key}`).toBeTruthy()
      }
    }
  })

  it('la batería de la 032 está registrada y, sin corridas, no tiene una última corrida', () => {
    const mini = publishedEvals.find((entry) => entry.spec === '032')
    expect(mini?.resultsFile).toBe('content/ailab/evals/results.json')
    const check = checkEvalResults(mini!.results)
    expect(check.ok).toBe(true)
    if (check.ok) expect(latestRun(check.results) === null).toBe(check.results.runs.length === 0)
  })

  it('acepta una corrida bien formada y elige la más reciente', () => {
    const check = checkEvalResults({ runs: [run('vieja', '2026-11-20T10:00:00Z'), run('nueva', '2026-11-25T10:00:00Z')] })
    expect(check.ok).toBe(true)
    if (check.ok) expect(latestRun(check.results)?.id).toBe('nueva')
  })

  it('falla con el motivo cuando una línea entrega un archivo que no cumple el esquema', () => {
    const good = run('r1', '2026-11-25T10:00:00Z')
    const broken = checkEvalResults({ runs: [{ ...good, totals: { cases: 1, passed: 3 } }] })
    expect(broken.ok).toBe(false)
    if (!broken.ok) expect(broken.reason).toMatch(/runs\.0\.totals/)
    const missing = checkEvalResults({ runs: [{ ...good, byKind: { fact: { total: 1, passed: 1 } } }] })
    expect(missing.ok).toBe(false)
    if (!missing.ok) expect(missing.reason).toMatch(/byKind/)
    expect(checkEvalResults({ corridas: [] }).ok).toBe(false)
  })
})

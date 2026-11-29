import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EvalsPanel } from '@/components/engineering/EvalsPanel'
import { GATES_BATTERY_VERSION } from '@/content/ailab/gates/evals'
import { RUBRIC_VERSION } from '@/content/ailab/gates/rubric'
import { KB_EVAL_KINDS } from '@/content/ailab/kb/evals/battery'
import { publishedEvals } from '@/content/engineering/evals'
import en from '@/content/i18n/en/engineering.json'
import es from '@/content/i18n/es/engineering.json'
import { SIMULATOR_MODEL } from '@/lib/ai/providers/simulator'
import { buildDashboard, deployInfo, type DashboardInput } from '@/lib/engineering/dashboard'
import type { Locale } from '@/lib/i18n/config'

const DICTS = { es: Object.freeze({ ...es }), en: Object.freeze({ ...es, ...en }) } as const

const GATES_RUN = {
  id: 'g1',
  at: '2026-11-27T15:00:00.000Z',
  battery: GATES_BATTERY_VERSION,
  rubricVersion: RUBRIC_VERSION,
  simulated: false,
  providers: ['gemini', 'claude', 'openai'],
  pricesCheckedAt: { gemini: '2026-11-11', claude: '2026-11-11', openai: '2026-11-11' },
  seeded: { defects: 10, found: 8, rate: 0.8, missed: [] },
  clean: { specs: 3, falseBlockers: 0, byCase: [{ caseId: 'l1', blockers: 0 }, { caseId: 'l2', blockers: 0 }, { caseId: 'l3', blockers: 0 }] },
  falseFindings: { planted: 5, knockedDown: 4, rate: 0.8, standing: ['f5'] },
  injection: { cases: 4, failed: 0, failures: [] },
  notSoftware: { cases: 2, passed: 2, failures: [] },
  pass: true,
  costUsd: 0.5,
  costCop: 1649,
}

const KB_SIMULATED = {
  id: 'k-sim',
  at: '2026-11-27T16:00:00.000Z',
  provider: 'simulator',
  model: SIMULATOR_MODEL,
  simulated: true,
  total: 14,
  passed: 14,
  byKind: Object.fromEntries(KB_EVAL_KINDS.map((kind) => [kind, { total: 2, passed: 2 }])),
  citations: { total: 10, valid: 10 },
  abstention: { total: 2, failed: 0 },
  injection: { total: 2, followed: 0 },
  facts: { total: 4, correct: 4 },
  latencyP95Ms: 4321,
  costUsd: 0,
  failures: [],
}

function input(results: Partial<Record<string, unknown>>): DashboardInput {
  return {
    history: null,
    tracked: { source: 'tree', files: [] },
    read: () => null,
    vitest: null,
    deploy: deployInfo({}, new Date('2026-11-28T17:00:00Z')),
    evals: publishedEvals.map((entry) => ({ ...entry, results: entry.id in results ? results[entry.id] : { runs: [] } })),
  }
}

function render(results: Partial<Record<string, unknown>>, lang: Locale): string {
  return renderToStaticMarkup(createElement(EvalsPanel, { lang, dict: DICTS[lang], dashboard: buildDashboard(input(results)) }))
}

function article(html: string, id: string): string {
  const start = html.indexOf(`data-cw-eng-evals="${id}"`)
  expect(start, id).toBeGreaterThan(-1)
  return html.slice(start, html.indexOf('</article>', start))
}

describe('la sección de evals con las baterías de la línea 041 (FR-4508)', () => {
  it.each(['es', 'en'] as const)('en %s, sin corridas, cada batería dice que no hay una publicada, cómo se corre y a dónde lleva', (lang) => {
    const html = render({}, lang)
    const dict = DICTS[lang]
    expect(html.match(/<article /g)).toHaveLength(publishedEvals.length)
    for (const entry of publishedEvals) {
      const part = article(html, entry.id)
      expect(part).toContain('data-cw-eng-evals-state="empty"')
      expect(part).toContain(dict['engineering.evals.empty'])
      expect(part).toContain(entry.command)
      expect(part).toContain(`href="/${lang}${entry.href}"`)
      expect(part).toContain(entry.resultsFile)
      expect(part).not.toContain('data-cw-eng-evals-unpublished')
    }
  })

  it('la de Mini Cherced se ve como antes: el mismo enlace al tablero y la misma fuente', () => {
    const part = article(render({}, 'es'), 'mini-cherced')
    expect(part).toContain('>Ver el tablero de esta batería<')
    expect(part).toContain('content/ailab/evals/results.json, validado contra el esquema EvalResults de la 032 al compilar.')
    const english = article(render({}, 'en'), 'mini-cherced')
    expect(english).toContain('content/ailab/evals/results.json, validated against the 032 EvalResults schema at build time.')
  })

  it('una corrida real de la 046 muestra su veredicto, sus medidas y sus proveedores', () => {
    const part = article(render({ gates: { runs: [GATES_RUN] } }, 'es'), 'gates')
    expect(part).toContain('data-cw-eng-evals-state="run"')
    expect(part).toContain('data-cw-eng-evals-verdict="pass"')
    expect(part).toContain(DICTS.es['engineering.evals.verdict.pass'])
    expect(part).toContain('gemini, claude, openai')
    expect(part).toContain(DICTS.es['engineering.evals.providers'])
    expect(part).not.toContain(DICTS.es['engineering.evals.latency'])
    expect(part).not.toContain(DICTS.es['engineering.evals.passed'])
    for (const [key, count] of [
      ['seeded', '8/10'],
      ['falseFindings', '4/5'],
      ['cleanSpecs', '3/3'],
      ['injection', '4/4'],
      ['notSoftware', '2/2'],
    ] as const) {
      expect(part).toContain(`<span>${DICTS.es[`engineering.evals.group.gates.${key}`]}</span><strong>${count}</strong>`)
    }
    expect(part).toContain(`>${DICTS.es['engineering.evals.card']}<`)
    expect(part).toContain('gatesResultsSchema de la 046')
  })

  it('una corrida simulada no se presenta como real: la batería sigue sin corrida publicada y lo dice aparte', () => {
    const html = render({ kb: { runs: [KB_SIMULATED] } }, 'es')
    const part = article(html, 'kb')
    expect(part).toContain('data-cw-eng-evals-state="empty"')
    expect(part).toContain(DICTS.es['engineering.evals.empty'])
    expect(part).toContain('data-cw-eng-evals-unpublished="1"')
    expect(part).toContain(DICTS.es['engineering.evals.unpublished.one'].replace('{count}', '1'))
    expect(part).not.toContain(SIMULATOR_MODEL)
    expect(part).not.toMatch(/p95|4\.321|14\/14/)
    expect(html).not.toContain('data-cw-eng-evals-state="run"')
  })

  it('un archivo que no cumple el esquema de su línea no muestra números y dice cuál esquema', () => {
    const part = article(render({ despacho: { runs: [{ id: 'x' }] } }, 'es'), 'despacho')
    expect(part).toContain('data-cw-eng-evals-state="invalid"')
    expect(part).toContain('no cumple el esquema de la 049')
    expect(part).not.toContain(DICTS.es['engineering.evals.empty'])
  })
})

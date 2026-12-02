import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { analyze, CORE_VERSION } from 'cotejo-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { parseFabricaData, type FabricaData } from '@/lib/fabrica/data'

const ROOT = process.cwd()
const SCRIPT = join(ROOT, 'scripts', 'fabrica-datos.mjs')
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/

function hasGit(): boolean {
  try {
    execFileSync('git', ['--version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

const SPEC_042 = [
  '# 042 — Tres',
  '',
  'Pedido del autor, 26 de noviembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 1, línea L1). Para probar.',
  '',
  'Estado: aprobada por el autor y construida.',
  '',
  '## Requisitos',
  '',
  '- **FR-4201** La página responde rápido y avisa a tercera@example.com cuando Tercera Persona escribe.',
  '- **FR-4202** El tablero usa XYZ y XYZ en cada fila.',
  '',
  '## Cómo quedó (26 de noviembre de 2026)',
  '',
  'Lista y probada.',
  '',
].join('\n')

const SPEC_043 = ['# 043 — Rota', '', 'Estado: borrador para aprobación del autor.', '', '- Node 22 y jsdom', '  28.', '', 'ROMPE-COTEJO', ''].join('\n')

const FAKE_CORE = [
  "export const CORE_VERSION = '9.9.9-prueba'",
  'export function analyze({ text }) {',
  "  if (text.includes('ROMPE-COTEJO')) throw new Error('falla de prueba')",
  '  return { profile: null, units: 1, counts: { error: 0, warning: 0, note: 0 }, findings: [] }',
  '}',
  'export function reportHash() {',
  "  return 'f'.repeat(64)",
  '}',
  '',
].join('\n')

const SPEC_001 = ['# Feature Specification: Uno', '', '**Status**: Draft', '', '## Requirements', '', '- **FR-001** El sitio carga rápido.', ''].join('\n')

const CONSTITUTION = [
  '# Constitución',
  '',
  '### I. Evolución (NON-NEGOTIABLE)',
  '',
  'Texto.',
  '',
  '### II. Glass sobre movimiento',
  '',
  'Texto.',
  '',
  '**Version**: 9.9.9 | **Ratified**: 2026-11-01',
  '',
].join('\n')

const APPROVALS = [
  '# Aprobación',
  '',
  '## Registro de decisiones',
  '',
  '| Fecha | Spec | Decisión | Palabras del autor |',
  '|---|---|---|---|',
  '| 26 de noviembre de 2026 | 042 | Aprobada con `valores` por defecto | «Apruebo la 042» |',
  '| 27 de noviembre de 2026 | 043 | Escribir a tercera@example.com | «Sí, dale» |',
  '| 28 de noviembre de 2026 | 044 | Nada del proyecto de referencia sale en la página | «Ok» |',
  '',
  '## Otra sección',
  '',
  '| 1 | no | es | registro |',
  '',
].join('\n')

describe.skipIf(!hasGit())('recolector de «Así se construye» sobre un repo de prueba (FR-5208, FR-5210, FR-5212, FR-5215, FR-5216, SC-5203)', () => {
  let dir = ''
  let repo = ''
  let out = ''
  let names = ''
  let env = process.env
  let data: FabricaData | null = null
  let text = ''

  function git(args: string[], date?: string): string {
    return execFileSync('git', ['-c', 'user.name=Tercera Persona', '-c', 'user.email=tercera@example.com', ...args], {
      cwd: repo,
      env: date ? { ...env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  }

  function write(file: string, content: string): void {
    mkdirSync(join(repo, file, '..'), { recursive: true })
    writeFileSync(join(repo, file), content)
  }

  function commit(message: string, date: string): void {
    git(['add', '.'])
    git(['commit', '-q', '-m', message], date)
  }

  function collect(extra: string[] = [], target = out): string {
    execFileSync(process.execPath, [SCRIPT, '--repo', repo, '--salida', target, '--nombres', names, ...extra], { cwd: dir, env, stdio: 'pipe' })
    return readFileSync(target, 'utf8')
  }

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'cw-fabrica-'))
    repo = join(dir, 'repo')
    out = join(dir, 'datos.json')
    names = join(dir, 'nombres.txt')
    writeFileSync(names, 'Tercera Persona\n')
    const config = join(dir, 'gitconfig')
    writeFileSync(config, '')
    env = { ...process.env, GIT_CONFIG_GLOBAL: config, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' }
    mkdirSync(repo, { recursive: true })
    git(['init', '-q'])
    git(['symbolic-ref', 'HEAD', 'refs/heads/main'])
    write('specs/001-uno/spec.md', SPEC_001)
    write('specs/002-dos/propuesta.md', '# Propuesta 002: Dos\n\nIdea.\n')
    write('specs/041-pruebame-en-vivo/aprobacion.md', APPROVALS)
    write('specs/041-pruebame-en-vivo/privado/notas.md', 'privado\n')
    write('specs/042-tres/spec.md', SPEC_042)
    write('specs/043-rota/spec.md', SPEC_043)
    write('.specify/memory/constitution.md', CONSTITUTION)
    write('package.json', JSON.stringify({ scripts: { verify: 'npm run lint && npm test', prebuild: 'npm run lint' } }))
    write('playwright.config.ts', "const TIERS = ['fast', 'full'] as const\n")
    write('tests/unit/a/a.test.ts', '')
    write('tests/contract/b.test.ts', '')
    write('tests/e2e/c.spec.ts', '')
    commit('docs: el repo de prueba', '2026-11-20T10:00:00-05:00')
    git(['tag', 'contrato-congelado'])
    write('notas.txt', 'base\n')
    commit('feat(041): base de la ola 1', '2026-11-26T09:00:00-05:00')
    git(['tag', '041-base-ola1'])
    git(['checkout', '-q', '-b', 'lane/042'])
    write('lane.txt', 'línea\n')
    commit('feat(042): la línea', '2026-11-26T10:00:00-05:00')
    git(['tag', '042-base'])
    git(['checkout', '-q', 'main'])
    git(['merge', '--no-ff', '-q', '-m', 'merge(041): integra la L1 (042, tres con tercera@example.com)', 'lane/042'], '2026-11-26T12:30:00-05:00')
    git(['checkout', '-q', '-b', 'otra'])
    write('otra.txt', 'otra\n')
    commit('feat: otra cosa', '2026-11-26T13:00:00-05:00')
    git(['checkout', '-q', 'main'])
    git(['merge', '--no-ff', '-q', '-m', 'merge: otra cosa', 'otra'], '2026-11-26T13:30:00-05:00')
    git(['tag', 'v1.0.0'])
    git(['checkout', '-q', '-b', 'suelta'])
    write('suelta.txt', 'suelta\n')
    commit('feat: suelta', '2026-11-27T10:00:00-05:00')
    git(['tag', '099-base'])
    git(['checkout', '-q', 'main'])
    text = collect()
    data = parseFabricaData(JSON.parse(text))
  }, 120_000)

  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true })
  })

  it('cumple el esquema, dice su commit y la versión de Cotejo que corrió', () => {
    expect(data).not.toBeNull()
    expect(data!.cotejo.version).toBe(CORE_VERSION)
    expect(data!.head).toBe(git(['rev-parse', '--short=7', 'HEAD']).trim())
    expect(data!.version).toBe(1)
  })

  it('trae una fila por carpeta numerada, con su archivo principal, sin leer privado/ (FR-5208, FR-5216)', () => {
    expect(data!.specs.map((spec) => `${spec.number}:${spec.main.split('/').pop()}`)).toEqual(['001:spec.md', '002:propuesta.md', '041:aprobacion.md', '042:spec.md', '043:spec.md'])
    expect(text).not.toMatch(/privado\//)
    const tres = data!.specs.find((spec) => spec.number === '042')!
    expect(tres).toMatchObject({ heading: '042 — Tres', statusText: 'aprobada por el autor y construida.', outcome: true, wave: 1, lane: 'L1' })
    expect(data!.specs.find((spec) => spec.number === '001')).toMatchObject({ statusText: 'Draft', outcome: false, wave: null, lane: null })
    expect(data!.specs.find((spec) => spec.number === '002')).toMatchObject({ statusText: null, cotejo: null })
  })

  it('cuenta con cotejo-core lo mismo que correrlo sobre el archivo, por severidad y por familia (FR-5212, SC-5203)', () => {
    const report = analyze({ text: SPEC_042, path: 'specs/042-tres/spec.md' })
    const tres = data!.specs.find((spec) => spec.number === '042')!.cotejo
    expect(tres && !('failed' in tres)).toBe(true)
    if (!tres || 'failed' in tres) return
    expect(tres.counts).toEqual(report.counts)
    const families: Record<string, number> = {}
    for (const finding of report.findings) families[finding.family] = (families[finding.family] ?? 0) + 1
    expect(Object.fromEntries(Object.entries(tres.families).map(([family, counts]) => [family, counts!.error + counts!.warning + counts!.note]))).toEqual(families)
    expect(tres.units).toBe(report.units)
  })

  it('una spec que rompe a Cotejo queda con su motivo y no como cero hallazgos; las demás se revisan igual (FR-5214)', { timeout: 60_000 }, () => {
    const core = join(dir, 'nucleo-falso.mjs')
    writeFileSync(core, FAKE_CORE)
    const fake = parseFabricaData(JSON.parse(collect(['--cotejo', core], join(dir, 'datos-falsos.json'))))
    expect(fake!.cotejo.version).toBe('9.9.9-prueba')
    expect(fake!.specs.find((spec) => spec.number === '043')!.cotejo).toEqual({ failed: 'falla de prueba' })
    expect(fake!.specs.find((spec) => spec.number === '042')!.cotejo).toMatchObject({ counts: { error: 0, warning: 0, note: 0 }, hash: 'f'.repeat(64) })
  })

  it('lee la versión de la constitución, sus principios y cuáles bloquean (FR-5204)', () => {
    expect(data!.constitution).toEqual({
      version: '9.9.9',
      principles: [
        { number: 'I', title: 'Evolución', blocking: true },
        { number: 'II', title: 'Glass sobre movimiento', blocking: false },
      ],
    })
  })

  it('lee solo la tabla del registro de decisiones, limpia el Markdown y los correos, y deja fuera las filas del proyecto de referencia (FR-5205)', () => {
    expect(data!.approvals).toEqual([
      { date: '26 de noviembre de 2026', specs: '042', decision: 'Aprobada con valores por defecto', words: '«Apruebo la 042»' },
      { date: '27 de noviembre de 2026', specs: '043', decision: 'Escribir a [correo]', words: '«Sí, dale»' },
    ])
  })

  it('cuenta los archivos de prueba por nivel y lee los niveles y los comandos (FR-5207)', () => {
    expect(data!.tests).toEqual({ unit: 1, contract: 1, e2e: 1, tiers: ['fast', 'full'], verify: 'npm run lint && npm test', prebuild: 'npm run lint' })
  })

  it('toma solo las etiquetas de los patrones alcanzables desde HEAD y los merges de las líneas (FR-5210)', () => {
    expect(data!.events.map((event) => [event.kind, event.name])).toEqual([
      ['frozen', 'contrato-congelado'],
      ['base', '041-base-ola1'],
      ['frozen', '042-base'],
      ['merge', 'merge(041): integra la L1 (042, tres con [correo])'],
    ])
    const merge = data!.events.find((event) => event.kind === 'merge')!
    expect(merge).toMatchObject({ lane: 'L1', spec: '042', title: 'tres con [correo]', date: '2026-11-26T12:30:00-05:00' })
  })

  it('los ejemplos salen de la 041 en adelante, con su línea, y sin correos ni nombres reservados (FR-5213, FR-5216)', () => {
    expect(data!.examples.length).toBeGreaterThan(0)
    for (const example of data!.examples) expect(Number(example.spec)).toBeGreaterThanOrEqual(41)
    const vague = data!.examples.find((example) => example.rule === 'language.vague')
    expect(vague).toMatchObject({ spec: '042', file: 'specs/042-tres/spec.md', line: 9, term: 'rápido' })
    expect(vague!.fragment).toContain('[correo]')
    expect(vague!.fragment).toContain('[reservado]')
    expect(text).not.toMatch(EMAIL)
    expect(text).not.toContain('Tercera Persona')
  })

  it('dos corridas sobre el mismo commit dan lo mismo, salvo la fecha de la toma', { timeout: 60_000 }, () => {
    const again = JSON.parse(collect()) as Record<string, unknown>
    const first = JSON.parse(text) as Record<string, unknown>
    delete again.takenAt
    delete first.takenAt
    expect(again).toEqual(first)
  })
})

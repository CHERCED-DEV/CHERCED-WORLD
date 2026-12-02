import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { labDemos } from '@/components/ailab/shell/demos'

const ROOT = process.cwd()

type Edges = { value: string[]; dynamic: string[]; client: boolean }

const cache = new Map<string, Edges>()

function resolveFile(base: string): string | null {
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

function target(from: string, specifier: string): string {
  if (specifier.startsWith('@/')) return resolveFile(join(ROOT, specifier.slice(2))) ?? specifier
  if (specifier.startsWith('.')) return resolveFile(join(dirname(from), specifier)) ?? specifier
  return specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]!
}

function typeOnly(node: ts.ImportDeclaration | ts.ExportDeclaration): boolean {
  if (ts.isImportDeclaration(node)) {
    const clause = node.importClause
    if (!clause) return false
    if (clause.isTypeOnly) return true
    const named = clause.namedBindings
    return !clause.name && named !== undefined && ts.isNamedImports(named) && named.elements.length > 0 && named.elements.every((element) => element.isTypeOnly)
  }
  if (node.isTypeOnly) return true
  const clause = node.exportClause
  return clause !== undefined && ts.isNamedExports(clause) && clause.elements.length > 0 && clause.elements.every((element) => element.isTypeOnly)
}

function edges(file: string): Edges {
  const known = cache.get(file)
  if (known) return known
  const text = readFileSync(file, 'utf8')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const value: string[] = []
  const dynamic: string[] = []
  for (const statement of source.statements) {
    if ((ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
      if (!typeOnly(statement)) value.push(target(file, statement.moduleSpecifier.text))
    }
  }
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [first] = node.arguments
      if (first && ts.isStringLiteral(first)) dynamic.push(target(file, first.text))
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  const first = source.statements[0]
  const client = first !== undefined && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === 'use client'
  const result = { value: value.filter((path) => !/\.(s?css|json)$/.test(path)), dynamic, client }
  cache.set(file, result)
  return result
}

function isProject(path: string): boolean {
  return path.startsWith(ROOT)
}

function clientGraph(serverEntries: string[]) {
  const clientEntries = new Set<string>()
  const seenServer = new Set<string>()
  const serverQueue = [...serverEntries]
  while (serverQueue.length) {
    const file = serverQueue.pop()!
    if (seenServer.has(file) || !isProject(file)) continue
    seenServer.add(file)
    const node = edges(file)
    if (node.client) {
      clientEntries.add(file)
      continue
    }
    serverQueue.push(...node.value)
  }
  const modules = new Set<string>()
  const packages = new Set<string>()
  const dynamic = new Set<string>()
  const queue = [...clientEntries]
  while (queue.length) {
    const file = queue.pop()!
    if (!isProject(file)) {
      packages.add(file)
      continue
    }
    if (modules.has(file)) continue
    modules.add(file)
    const node = edges(file)
    queue.push(...node.value)
    for (const path of node.dynamic) dynamic.add(path)
  }
  const rel = (path: string) => relative(ROOT, path).replace(/\\/g, '/')
  return { clientEntries: [...clientEntries].map(rel).sort(), modules: [...modules].map(rel).sort(), packages: [...packages].sort(), dynamic: [...dynamic].map(rel).sort() }
}

const page = clientGraph([join(ROOT, 'components/ailab/shell/LabPage.tsx')])

describe('lo que el AI Lab manda al navegador (FR-5909, FR-5910)', () => {
  it('el shell entra al cliente por sus componentes con "use client"', () => {
    const shell = page.clientEntries.filter((path) => path.startsWith('components/ailab/shell/'))
    expect(shell).toEqual(expect.arrayContaining(['components/ailab/shell/ConsentDialog.tsx', 'components/ailab/shell/LabClearButton.tsx', 'components/ailab/shell/LabLazy.tsx', 'components/ailab/shell/LabTry.tsx']))
  })

  it('zod no baja con la página: el esquema de los eventos se queda en el servidor', () => {
    expect(page.packages).not.toContain('zod')
    expect(page.modules).not.toContain('lib/ai/lab/events.ts')
    expect(page.modules).toEqual(expect.arrayContaining(['lib/ai/lab/event-client.ts', 'lib/ai/lab/event-rules.ts']))
  })

  it('ninguna demo entra por un import estático: el registro solo las carga con import()', () => {
    const demos = page.modules.filter((path) => path.startsWith('components/ailab/') && !path.startsWith('components/ailab/shell/'))
    expect(demos).toEqual([])
    expect(page.modules).toEqual(expect.arrayContaining(['components/ailab/shell/demo-loader.tsx', 'components/ailab/shell/demos/index.ts', 'components/ailab/shell/demos/l12-pizarra.ts']))
    const loaded = page.dynamic.filter((path) => path.startsWith('components/ailab/'))
    expect(loaded).toEqual(expect.arrayContaining(['components/ailab/saga/SagaSimulator.tsx', 'components/ailab/pizarra/PizarraStage.tsx', 'components/ailab/games/Rally.tsx']))
    expect(loaded.length).toBeGreaterThanOrEqual(Object.keys(labDemos).length - 1)
    expect(loaded.filter((path) => !/^components\/ailab\/(?!shell\/)[\w-]+\/\w+\.tsx$/.test(path))).toEqual([])
  })
})

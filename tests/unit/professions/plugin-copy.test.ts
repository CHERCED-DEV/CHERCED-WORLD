import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { labRepoHref } from '@/content/ailab/catalog'
import { PROFESSION_PLUGIN_ROOTS, PROFESSION_PLUGIN_SPECS, PROFESSION_PLUGINS_DIR, type ProfessionPluginKind } from '@/content/ailab/professions/plugins'
import { connectLine, PROFESSION_MCP_NAMES, PROFESSION_MCP_PATHS, publicMcpUrl } from '@/lib/ai/professions/connect'
import { PLUGIN_SOURCES_FILE, pluginFileHref, pluginSourceKey, professionPlugin } from '@/lib/ai/professions/plugin-copy'
import { PROFESSION_TRADES } from '@/lib/ai/professions/trace'
import { absoluteUrl, SITE_ORIGIN } from '@/lib/site-url'

const ROOT = process.cwd()
const BASE = join(ROOT, PROFESSION_PLUGINS_DIR)
const LANGS = ['es', 'en'] as const
const WRITE = process.env.PROFESSIONS_WRITE_PLUGIN === '1'
const temp = mkdtempSync(join(tmpdir(), 'cw-049-'))

afterAll(() => rmSync(temp, { recursive: true, force: true }))

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

function disk(): Record<string, string> {
  return Object.fromEntries(
    PROFESSION_TRADES.flatMap((trade) => walk(join(BASE, trade)))
      .sort()
      .map((file) => [relative(BASE, file).split('\\').join('/'), readFileSync(file, 'utf8').replace(/\r\n/g, '\n')]),
  )
}

function hook(trade: 'despacho' | 'obra', lang: 'es' | 'en') {
  const plugin = professionPlugin(trade, lang)
  const script = plugin.files.find((file) => file.kind === 'hook-script')!
  return (file: string) =>
    spawnSync(process.execPath, [join(BASE, trade, lang, plugin.root, script.path)], { input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: file } }), encoding: 'utf8', timeout: 15_000 })
}

describe('el plugin de demostración de cada oficio es real y la copia mostrada es fiel (FR-4909)', () => {
  it('sources.json es copia byte a byte de los archivos del repo, sin sobrantes', () => {
    const files = disk()
    if (WRITE) writeFileSync(join(ROOT, PLUGIN_SOURCES_FILE), `${JSON.stringify(files, null, 2)}\n`)
    expect(JSON.parse(readFileSync(join(ROOT, PLUGIN_SOURCES_FILE), 'utf8'))).toEqual(files)
  })

  it.each(PROFESSION_TRADES.flatMap((trade) => LANGS.map((lang) => [trade, lang] as const)))('%s en %s: manifiesto, skills, MCP remoto, hooks y su programa', (trade, lang) => {
    const plugin = professionPlugin(trade, lang)
    const kinds = plugin.files.map((file) => file.kind)
    expect(kinds[0]).toBe('manifest')
    expect(new Set(kinds)).toEqual(new Set<ProfessionPluginKind>(['manifest', 'skill', 'mcp', 'hooks', 'hook-script']))
    expect(plugin.files).toHaveLength(PROFESSION_PLUGIN_SPECS[trade].length)
    const keys = Object.keys(JSON.parse(readFileSync(join(ROOT, PLUGIN_SOURCES_FILE), 'utf8'))).filter((key) => key.startsWith(`${trade}/${lang}/`))
    expect(keys.sort()).toEqual(plugin.files.map((file) => pluginSourceKey(trade, lang, file.path)).sort())
    for (const file of plugin.files) {
      expect(file.content.trim(), file.path).not.toBe('')
      expect(file.what.trim(), file.path).not.toBe('')
      expect(file.trade.trim(), file.path).not.toBe('')
      expect(pluginFileHref(plugin, file.path)).toBe(labRepoHref(`${PROFESSION_PLUGINS_DIR}/${trade}/${lang}/${plugin.root}/${file.path}`))
    }
  })

  it.each(PROFESSION_TRADES.flatMap((trade) => LANGS.map((lang) => [trade, lang] as const)))('%s en %s: los JSON son válidos y el .mcp.json apunta por HTTP al MCP del sitio', (trade, lang) => {
    const plugin = professionPlugin(trade, lang)
    const read = (kind: ProfessionPluginKind) => JSON.parse(plugin.files.find((file) => file.kind === kind)!.content)
    const manifest = read('manifest')
    expect(manifest.name).toBe(PROFESSION_PLUGIN_ROOTS[trade])
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/)
    const mcp = read('mcp') as { mcpServers: Record<string, { type: string; url: string }> }
    expect(Object.keys(mcp.mcpServers)).toEqual([PROFESSION_MCP_NAMES[trade]])
    const server = mcp.mcpServers[PROFESSION_MCP_NAMES[trade]]!
    expect(server).toEqual({ type: 'http', url: publicMcpUrl(trade) })
    expect(server.url).toBe(absoluteUrl(PROFESSION_MCP_PATHS[trade], { VERCEL_ENV: 'production' }))
    expect(server.url.startsWith(SITE_ORIGIN)).toBe(true)
    const hooks = read('hooks') as { hooks: Record<string, Array<{ matcher: string; hooks: Array<{ type: string; command: string }> }>> }
    const [entry] = hooks.hooks.PostToolUse![0]!.hooks
    expect(entry!.type).toBe('command')
    expect(plugin.files.map((file) => file.path)).toContain(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)/.exec(entry!.command)![1])
    for (const skill of plugin.files.filter((file) => file.kind === 'skill')) {
      const name = /^---\nname: ([a-z-]+)\n/.exec(skill.content)?.[1]
      expect(skill.path, skill.path).toBe(`skills/${name}/SKILL.md`)
      expect(skill.content).toMatch(/\ndescription: ".{40,}"\n---\n/)
    }
  })

  it('la línea para conectar usa claude mcp add por HTTP con la URL que da lib/site-url.ts (FR-4910)', () => {
    expect(connectLine('despacho')).toBe(`claude mcp add --transport http despacho-demo ${SITE_ORIGIN}/api/mcp/despacho`)
    expect(connectLine('obra', 'http://localhost:3148/api/mcp/obra')).toBe('claude mcp add --transport http obra-demo http://localhost:3148/api/mcp/obra')
  })

  it('es neutral e inventado: ni herramientas corporativas, ni rutas privadas, ni el repo del espacio legal (P-4903)', () => {
    const corpus = readFileSync(join(ROOT, PLUGIN_SOURCES_FILE), 'utf8') + JSON.stringify(PROFESSION_PLUGIN_SPECS)
    for (const pattern of [/sistecr/i, /factor[ií]a/i, /azure devops/i, /datadog/i, /fluid attacks/i, /[A-Z]:\\Users/i, /\/Users\/[A-Za-z]/, /github\.com\/(?!CHERCED-DEV\/CHERCED-WORLD)/i]) {
      expect(corpus, String(pattern)).not.toMatch(pattern)
    }
    expect(corpus).toMatch(/demostraci[oó]n|demo/)
  })
})

describe.each([
  { trade: 'despacho' as const, lang: 'es' as const, folder: 'borradores', good: '# Borrador\n\nH3 lo sostienen P5 y P6.\n', unknown: '# Borrador\n\nVer P12.\n', law: '# Borrador\n\nSegún el artículo 934 ya prescribió.\n' },
  { trade: 'despacho' as const, lang: 'en' as const, folder: 'drafts', good: '# Draft\n\nH3 rests on P5 and P6.\n', unknown: '# Draft\n\nSee P12.\n', law: '# Draft\n\nUnder the statute it is time-barred.\n' },
])('el hook de guarda de Despacho ($lang), probado con Node (P-4906)', ({ trade, lang, folder, good, unknown, law }) => {
  it('frena el borrador que cita una pieza que no existe o una norma, y deja pasar lo demás', () => {
    const run = hook(trade, lang)
    const dir = join(temp, trade, lang, folder)
    mkdirSync(dir, { recursive: true })
    const files = { good: join(dir, 'bien.md'), unknown: join(dir, 'ajena.md'), law: join(dir, 'norma.md'), outside: join(temp, trade, lang, 'notas.md') }
    writeFileSync(files.good, good)
    writeFileSync(files.unknown, unknown)
    writeFileSync(files.law, law)
    writeFileSync(files.outside, law)
    expect(run(files.good).status).toBe(0)
    const blocked = run(files.unknown)
    expect(blocked.status).toBe(2)
    expect(blocked.stderr).toContain('P12')
    expect(run(files.law).status).toBe(2)
    expect(run(files.outside).status).toBe(0)
    expect(run(join(dir, 'no-existe.md')).status).toBe(0)
  }, 60_000)
})

describe.each([
  { lang: 'es' as const, folder: 'bitacora', good: 'Fundimos 8 columnas de 30 cm por 30 cm y 2,70 m de alto.\n', bad: 'Fundimos 6 columnas de 30 de ancho.\n', said: '30 de ancho' },
  { lang: 'en' as const, folder: 'site-log', good: 'We poured 8 columns 30 cm by 30 cm and 2.70 m high.\n', bad: 'We poured 6 columns 30 wide.\n', said: '30 wide' },
])('el hook de guarda de Obra ($lang), probado con Node (P-4906)', ({ lang, folder, good, bad, said }) => {
  it('frena una medida sin unidad en la bitácora y deja pasar la que la dice', () => {
    const run = hook('obra', lang)
    const dir = join(temp, 'obra', lang, folder)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'bien.md'), good)
    writeFileSync(join(dir, 'mal.md'), bad)
    expect(run(join(dir, 'bien.md')).status).toBe(0)
    const blocked = run(join(dir, 'mal.md'))
    expect(blocked.status).toBe(2)
    expect(blocked.stderr).toContain(said)
  }, 60_000)
})

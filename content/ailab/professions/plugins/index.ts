import type { Localized } from '@/content/types'
import type { ProfessionTrade } from '@/lib/ai/professions/trace'

export const PROFESSION_PLUGINS_DIR = 'content/ailab/professions/plugins'

export const PROFESSION_PLUGINS_REPO = 'https://github.com/CHERCED-DEV/CHERCED-WORLD/blob/main'

export type ProfessionPluginKind = 'manifest' | 'skill' | 'mcp' | 'hooks' | 'hook-script'

export type ProfessionPluginLanguage = 'json' | 'markdown' | 'javascript'

export type ProfessionPluginSpec = {
  kind: ProfessionPluginKind
  language: ProfessionPluginLanguage
  path: Localized
  what: Localized
  trade: Localized
}

export const PROFESSION_PLUGIN_ROOTS: Readonly<Record<ProfessionTrade, string>> = {
  despacho: 'despacho-demo',
  obra: 'obra-demo',
}

const MANIFEST = (trade: Localized): ProfessionPluginSpec => ({
  kind: 'manifest',
  language: 'json',
  path: { es: '.claude-plugin/plugin.json', en: '.claude-plugin/plugin.json' },
  what: {
    es: 'El manifiesto: el nombre, la versión, la descripción y el autor. Claude Code lo busca en .claude-plugin/plugin.json; las demás piezas las descubre por la carpeta en la que viven.',
    en: 'The manifest: name, version, description and author. Claude Code looks for it in .claude-plugin/plugin.json; it finds the other pieces by the folder they live in.',
  },
  trade,
})

const MCP: ProfessionPluginSpec = {
  kind: 'mcp',
  language: 'json',
  path: { es: '.mcp.json', en: '.mcp.json' },
  what: {
    es: 'Declara el servidor MCP del plugin. Aquí no arranca un programa local: apunta por HTTP al MCP remoto del sitio, de solo lectura y sin modelo.',
    en: 'It declares the plugin’s MCP server. No local program starts here: it points over HTTP to the site’s remote MCP server, read-only and with no model.',
  },
  trade: {
    es: 'Las herramientas del oficio viven en un servidor; el modelo las llama y explica lo que devuelven. Con material real, ese servidor correría en el equipo del profesional.',
    en: 'The tools of the trade live on a server; the model calls them and explains what they return. With real material, that server would run on the professional’s own machine.',
  },
}

const HOOKS = (trade: Localized): ProfessionPluginSpec => ({
  kind: 'hooks',
  language: 'json',
  path: { es: 'hooks/hooks.json', en: 'hooks/hooks.json' },
  what: {
    es: 'Los hooks corren un programa en un momento fijo, sin que Claude lo decida. Este, después de cada Write o Edit, le pasa el archivo que cambió al programa de la carpeta hooks.',
    en: 'Hooks run a program at a fixed moment, without Claude deciding to. This one, after every Write or Edit, hands the file that changed to the program in the hooks folder.',
  },
  trade,
})

const HOOK_SCRIPT = (path: Localized, trade: Localized): ProfessionPluginSpec => ({
  kind: 'hook-script',
  language: 'javascript',
  path,
  what: {
    es: 'El programa del hook. Recibe por la entrada estándar un JSON con el archivo que se tocó; si sale con código 2, lo que escribe en stderr le llega a Claude para que lo corrija.',
    en: 'The hook program. It receives on standard input a JSON with the file that was touched; if it exits with code 2, what it writes to stderr reaches Claude so it can fix it.',
  },
  trade,
})

export const PROFESSION_PLUGIN_SPECS: Readonly<Record<ProfessionTrade, readonly ProfessionPluginSpec[]>> = {
  despacho: [
    MANIFEST({
      es: 'Dice para quién es (una abogada) y qué resuelve: ordenar el material sin afirmar nada que no esté en una pieza.',
      en: 'It says who it is for (a lawyer) and what it solves: sorting the material without stating anything that is not in a piece.',
    }),
    {
      kind: 'skill',
      language: 'markdown',
      path: { es: 'skills/ordenar-el-caso/SKILL.md', en: 'skills/sort-the-case/SKILL.md' },
      what: {
        es: 'Una skill: el método que Claude carga cuando hace falta. Del frontmatter, name y description son lo que tiene presente siempre.',
        en: 'A skill: the method Claude loads when it is needed. From the frontmatter, name and description are what it keeps in mind at all times.',
      },
      trade: {
        es: 'El método del oficio: cada hecho con su prueba y su relación, cada fecha con su certeza y lo que falta dicho en voz alta.',
        en: 'The method of the trade: every fact with its evidence and relation, every date with its certainty and what is missing said out loud.',
      },
    },
    {
      kind: 'skill',
      language: 'markdown',
      path: { es: 'skills/limite-del-derecho/SKILL.md', en: 'skills/law-boundary/SKILL.md' },
      what: {
        es: 'Otra skill, para el momento en que la pregunta deja de ser sobre el material.',
        en: 'Another skill, for the moment the question stops being about the material.',
      },
      trade: {
        es: 'La regla que hace confiable al plugin: no responde derecho de memoria. Lo dice y ofrece una tarea sobre el material.',
        en: 'The rule that makes the plugin trustworthy: it does not answer law from memory. It says so and offers a task over the material.',
      },
    },
    MCP,
    HOOKS({
      es: 'La regla que no puede depender de que alguien se acuerde: un borrador solo cita piezas del caso y nunca normas ni plazos legales.',
      en: 'The rule that cannot depend on someone remembering: a draft only cites pieces of the case and never statutes or legal deadlines.',
    }),
    HOOK_SCRIPT(
      { es: 'hooks/revisar-citas.mjs', en: 'hooks/check-citations.mjs' },
      {
        es: 'La guarda queda en código: revisa los borradores y frena el que cita una pieza que no existe o una norma.',
        en: 'The guard lives in code: it checks drafts and stops one that cites a piece that does not exist or a statute.',
      },
    ),
  ],
  obra: [
    MANIFEST({
      es: 'Dice para quién es (un ingeniero estructural) y qué resuelve: pasar la bitácora a cantidades sin errores de unidades.',
      en: 'It says who it is for (a structural engineer) and what it solves: turning the site log into quantities with no unit mistakes.',
    }),
    {
      kind: 'skill',
      language: 'markdown',
      path: { es: 'skills/bitacora-a-cantidades/SKILL.md', en: 'skills/log-to-quantities/SKILL.md' },
      what: {
        es: 'Una skill: el método que Claude carga cuando hace falta. Del frontmatter, name y description son lo que tiene presente siempre.',
        en: 'A skill: the method Claude loads when it is needed. From the frontmatter, name and description are what it keeps in mind at all times.',
      },
      trade: {
        es: 'El método del oficio: cada medida con su unidad, cada conversión escrita, los rangos revisados y las cuentas en código.',
        en: 'The method of the trade: every measurement with its unit, every conversion written down, the ranges checked and the math in code.',
      },
    },
    MCP,
    HOOKS({
      es: 'La regla que no puede depender de que alguien se acuerde: en la bitácora escrita, cada medida dice su unidad.',
      en: 'The rule that cannot depend on someone remembering: in the written log, every measurement states its unit.',
    }),
    HOOK_SCRIPT(
      { es: 'hooks/revisar-unidades.mjs', en: 'hooks/check-units.mjs' },
      {
        es: 'La guarda queda en código: un «30 de ancho» sin unidad no pasa, porque un error de centímetros por metros dispara el presupuesto.',
        en: 'The guard lives in code: a "30 wide" with no unit does not pass, because a centimeters-for-meters mistake blows up the budget.',
      },
    ),
  ],
}

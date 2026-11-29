import { z } from 'zod'
import { labRepoHref } from '@/content/ailab/catalog'
import sample from '@/content/ailab/professions/obra/sample-estimate.json'
import {
  OBRA_CONTINGENCY,
  OBRA_CURRENCY,
  OBRA_DIMENSIONS,
  OBRA_KINDS,
  OBRA_LIMITS,
  OBRA_LOG,
  OBRA_PRICE_IDS,
  OBRA_PRICES,
  OBRA_SAMPLE,
  OBRA_STEEL_RATIOS,
  type ObraKind,
} from '@/content/ailab/showcases/obra'
import { ESTIMATE_FILE } from '@/lib/ailab/pyodide/estimate-source'
import { entryText, formatDecimal } from '@/lib/ailab/pyodide/input'
import { PROFESSIONS_CARD_ANCHOR } from '@/lib/ai/professions/limits'
import { OBRA_ERROR_FIELDS, OBRA_ERROR_REASONS, OBRA_INPUT_UNITS } from '@/lib/ai/professions/obra/schema'
import { checkCount, normalizeDimension } from '@/lib/ai/professions/obra/units'
import type { Locale } from '@/lib/i18n/config'
import { defineTool, type McpContext, type McpSource } from '@/lib/mcp/core/types'

const langSchema = z.enum(['es', 'en']).optional().describe('Language of the labels and texts: "es" (Spanish, the original) or "en" (English). Default: "es".')

const sourceSchema = z.object({ title: z.string().min(1), url: z.url() })

const sourcesSchema = z.array(sourceSchema).min(1)

const lang = z.enum(['es', 'en'])

const OBRA_FILE = 'content/ailab/showcases/obra.ts'

const SAMPLE_FILE = 'content/ailab/professions/obra/sample-estimate.json'

const EXAMPLE: Readonly<Record<Locale, string>> = {
  es: 'Bitácora, precios y cuantías de ejemplo: no son de ningún proveedor ni de una obra real.',
  en: 'Sample log, prices and steel ratios: they are not from any supplier or real site.',
}

function langOf(value: Locale | undefined): Locale {
  return value ?? 'es'
}

export function obraSources(ctx: Pick<McpContext, 'origin'>, language: Locale, files: readonly string[] = [OBRA_FILE]): McpSource[] {
  return [
    { title: language === 'es' ? 'AI Lab: Oficios con agente (O1)' : 'AI Lab: Trades with an agent (O1)', url: new URL(`/${language}/ai-lab#${PROFESSIONS_CARD_ANCHOR}`, ctx.origin).toString() },
    ...files.map((file) => ({ title: file, url: labRepoHref(file) })),
  ]
}

function withSources(body: string, sources: readonly McpSource[]): string {
  return `${body.trim()}\n\n${sources.map((item) => `- [${item.title}](${item.url})`).join('\n')}`
}

const valuesSchema = z.object({ count: z.number(), a: z.number(), b: z.number(), c: z.number() })

const limitSchema = z.object({ min: z.number(), max: z.number(), integer: z.boolean() })

export const logOutput = z.object({
  lang,
  fictional: z.literal(true),
  units: z.literal('m'),
  log: z.array(z.object({ id: z.string(), day: z.number().int(), kind: z.enum(OBRA_KINDS), values: valuesSchema, text: z.string(), labels: z.object({ a: z.string(), b: z.string(), c: z.string() }) })),
  limits: z.object({ count: limitSchema, a: limitSchema, b: limitSchema, c: limitSchema }),
  sources: sourcesSchema,
})

export const leerBitacoraTool = defineTool({
  name: 'leer_bitacora',
  title: 'Read the site log',
  description:
    'Returns the sample site log of the Obra demo (the structure of a two-story house): four pours with their element, count and measurements in meters, plus the allowed ranges. Everything is made up. The model does not compute quantities: estimate.py does.',
  readOnly: true,
  inputSchema: z.object({ idioma: langSchema }),
  outputSchema: logOutput,
  async handler(args, ctx) {
    const language = langOf(args.idioma)
    const log = OBRA_LOG.map((entry) => {
      const row = Object.fromEntries((['count', ...OBRA_DIMENSIONS] as const).map((field) => [field, formatDecimal(entry.values[field], language)])) as Record<'count' | 'a' | 'b' | 'c', string>
      return { id: entry.id, day: entry.day, kind: entry.kind, values: entry.values, text: entryText(entry, row, language), labels: { a: entry.labels.a[language], b: entry.labels.b[language], c: entry.labels.c[language] } }
    })
    const sources = obraSources(ctx, language)
    const body = [`## ${OBRA_SAMPLE.title[language]}`, EXAMPLE[language], ...log.map((entry) => `- \`${entry.id}\` (${entry.kind}): ${entry.text}`)].join('\n')
    return { text: withSources(body, sources), structured: { lang: language, fictional: true as const, units: 'm' as const, log, limits: { ...OBRA_LIMITS }, sources }, sources }
  },
})

export const validateInput = z.object({
  entrada: z
    .object({
      tipo: z.string().trim().min(1).max(20).describe(`Element: ${OBRA_KINDS.join(', ')}.`),
      cantidad: z.number().describe('How many elements were poured. A whole number.'),
      a: z.number().describe('First measurement (length or width, by element).'),
      b: z.number().describe('Second measurement.'),
      c: z.number().describe('Third measurement (height, length or thickness, by element).'),
      unidad: z.enum(OBRA_INPUT_UNITS).optional().describe('Unit of a, b and c: m, cm or mm. Default: m.'),
    })
    .describe('The entry to check.'),
})

export const validateOutput = z.object({
  valid: z.boolean(),
  entry: z.object({ kind: z.enum(OBRA_KINDS), values: valuesSchema }).nullable(),
  errors: z.array(z.object({ field: z.enum(OBRA_ERROR_FIELDS), value: z.number().nullable(), min: z.number().nullable(), max: z.number().nullable(), reason: z.enum(OBRA_ERROR_REASONS) })),
  conversions: z.array(z.object({ field: z.enum(OBRA_DIMENSIONS), value: z.number(), unit: z.enum(OBRA_INPUT_UNITS), meters: z.number() })),
  sources: sourcesSchema,
})

function isKind(value: string): value is ObraKind {
  return (OBRA_KINDS as readonly string[]).includes(value)
}

export const validarEntradaTool = defineTool({
  name: 'validar_entrada',
  title: 'Validate a log entry',
  description:
    'Checks one pour against the Obra demo rules: the element must be footing, column, beam or slab, the count a whole number from 0 to 200 and each measurement, once in meters, from 0.05 to 30 m. Returns the entry in meters, each conversion, and for every value that does not pass, the field, the value and the allowed range. It does not compute quantities or prices.',
  readOnly: true,
  inputSchema: validateInput,
  outputSchema: validateOutput,
  async handler(args, ctx) {
    const { tipo, cantidad, unidad = 'm' } = args.entrada
    const kind = tipo.trim().toLowerCase()
    const errors: Array<{ field: (typeof OBRA_ERROR_FIELDS)[number]; value: number | null; min: number | null; max: number | null; reason: (typeof OBRA_ERROR_REASONS)[number] }> = []
    const conversions: Array<{ field: (typeof OBRA_DIMENSIONS)[number]; value: number; unit: (typeof OBRA_INPUT_UNITS)[number]; meters: number }> = []
    if (!isKind(kind)) errors.push({ field: 'kind', value: null, min: null, max: null, reason: 'kind' })
    const count = checkCount(cantidad)
    if (count) errors.push({ field: count.field, value: count.value, min: count.min, max: count.max, reason: count.reason })
    const meters: Partial<Record<(typeof OBRA_DIMENSIONS)[number], number>> = {}
    for (const field of OBRA_DIMENSIONS) {
      const value = args.entrada[field]
      const normalized = normalizeDimension({ field, value, unit: unidad, pair: false, said: `${value} ${unidad}` }, isKind(kind) ? kind : null)
      if (unidad !== 'm' && normalized.conversion) conversions.push({ field, value, unit: unidad, meters: normalized.conversion.meters })
      if (normalized.error) errors.push({ field, value: normalized.error.value, min: normalized.error.min, max: normalized.error.max, reason: normalized.error.reason })
      else if (normalized.meters !== null) meters[field] = normalized.meters
    }
    const valid = errors.length === 0 && isKind(kind)
    const entry = valid ? { kind: kind as ObraKind, values: { count: cantidad, a: meters.a!, b: meters.b!, c: meters.c! } } : null
    const sources = obraSources(ctx, 'es')
    const body = valid
      ? `Valid entry: ${entry!.kind}, count ${cantidad}, ${entry!.values.a} × ${entry!.values.b} × ${entry!.values.c} m.${conversions.length ? `\n${conversions.map((item) => `- ${item.field}: ${item.value} ${item.unit} → ${item.meters} m`).join('\n')}` : ''}`
      : ['The entry does not pass:', ...errors.map((error) => `- ${error.field}: ${error.reason}${error.value !== null ? ` (${error.value})` : ''}${error.min !== null ? `, allowed ${error.min} to ${error.max}` : ''}`)].join('\n')
    return { text: withSources(body, sources), structured: { valid, entry, errors, conversions, sources }, sources }
  },
})

export const pricesOutput = z.object({
  lang,
  example: z.literal(true),
  currency: z.literal(OBRA_CURRENCY),
  prices: z.array(z.object({ id: z.enum(OBRA_PRICE_IDS), label: z.string(), unit: z.enum(['m3', 'kg', 'm2']), value: z.number() })),
  steelRatios: z.array(z.object({ kind: z.enum(OBRA_KINDS), kgPerM3: z.number() })),
  contingency: z.number(),
  note: z.string(),
  sources: sourcesSchema,
})

export const preciosDeEjemploTool = defineTool({
  name: 'precios_de_ejemplo',
  title: 'Sample prices',
  description:
    'Returns the only prices the Obra demo knows, all of them examples in COP: concrete, reinforcing steel, formwork and pouring labor, plus the sample steel ratios and the contingency rate. If someone asks for a price that is not here, say it is not on the list; do not make it up.',
  readOnly: true,
  inputSchema: z.object({ idioma: langSchema }),
  outputSchema: pricesOutput,
  async handler(args, ctx) {
    const language = langOf(args.idioma)
    const prices = OBRA_PRICES.map((price) => ({ id: price.id, label: price.label[language], unit: price.unit, value: price.value }))
    const steelRatios = OBRA_KINDS.map((kind) => ({ kind, kgPerM3: OBRA_STEEL_RATIOS[kind].value }))
    const sources = obraSources(ctx, language)
    const body = [`## ${language === 'es' ? 'Precios de ejemplo' : 'Sample prices'} (${OBRA_CURRENCY})`, EXAMPLE[language], ...prices.map((price) => `- ${price.id}: ${price.label}, ${price.value} / ${price.unit}`)].join('\n')
    return {
      text: withSources(body, sources),
      structured: { lang: language, example: true as const, currency: 'COP' as const, prices, steelRatios, contingency: OBRA_CONTINGENCY.value, note: OBRA_SAMPLE.examplePrices[language], sources },
      sources,
    }
  },
})

const estimateSchema = z.object({
  items: z.array(z.object({ id: z.string(), volume: z.number(), formwork: z.number(), steel: z.number() })),
  lines: z.array(z.object({ id: z.enum(OBRA_PRICE_IDS), quantity: z.number(), unit: z.enum(['m3', 'kg', 'm2']), price: z.number(), cost: z.number() })),
  subtotal: z.number(),
  contingency: z.number(),
  total: z.number(),
})

export const sampleEstimateSchema = z.object({
  example: z.literal(true),
  computedBy: z.literal(ESTIMATE_FILE),
  python: z.string(),
  numpy: z.string(),
  generatedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  currency: z.literal(OBRA_CURRENCY),
  input: z.object({
    items: z.array(z.object({ id: z.string(), kind: z.enum(OBRA_KINDS), count: z.number(), a: z.number(), b: z.number(), c: z.number() })),
    prices: z.record(z.string(), z.number()),
    ratios: z.record(z.string(), z.number()),
    contingency: z.number(),
  }),
  estimate: estimateSchema,
})

export type SampleEstimate = z.infer<typeof sampleEstimateSchema>

export const SAMPLE_ESTIMATE: SampleEstimate = sampleEstimateSchema.parse(sample)

export const sampleOutput = sampleEstimateSchema.extend({ sources: sourcesSchema })

export const estimadoDeLaMuestraTool = defineTool({
  name: 'estimado_de_la_muestra',
  title: 'Estimate of the sample log',
  description:
    'Returns the pregenerated estimate of the sample log, computed once by estimate.py (Python with numpy) and versioned in the repo: quantities per pour and the cost lines in COP with sample prices. It does not compute new entries: that runs in the visitor’s browser on the site.',
  readOnly: true,
  inputSchema: z.object({}),
  outputSchema: sampleOutput,
  async handler(_args, ctx) {
    const sources = obraSources(ctx, 'es', [SAMPLE_FILE, ESTIMATE_FILE])
    const { estimate } = SAMPLE_ESTIMATE
    const body = [
      `## Estimate of the sample log (${OBRA_CURRENCY}, sample prices)`,
      `Computed by ${ESTIMATE_FILE} with Python ${SAMPLE_ESTIMATE.python} and numpy ${SAMPLE_ESTIMATE.numpy} on ${SAMPLE_ESTIMATE.generatedOn}.`,
      ...estimate.lines.map((line) => `- ${line.id}: ${line.quantity} ${line.unit} × ${line.price} = ${line.cost}`),
      `- subtotal: ${estimate.subtotal}`,
      `- contingency: ${estimate.contingency}`,
      `- total: ${estimate.total}`,
    ].join('\n')
    return { text: withSources(body, sources), structured: { ...SAMPLE_ESTIMATE, sources }, sources }
  },
})

export const obraTools = [leerBitacoraTool, validarEntradaTool, preciosDeEjemploTool, estimadoDeLaMuestraTool]

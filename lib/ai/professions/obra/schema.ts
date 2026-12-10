import { z } from 'zod'
import { OBRA_DIMENSIONS, OBRA_KINDS, OBRA_PRICE_IDS } from '@/content/ailab/showcases/obra'
import { professionTraceSchema, TRACE_PROVIDERS } from '../trace'

export const OBRA_INPUT_UNITS = ['m', 'cm', 'mm'] as const

export type ObraInputUnit = (typeof OBRA_INPUT_UNITS)[number]

export const OBRA_CONVERSION_RULES = ['cm', 'mm', 'decimal', 'section'] as const

export const OBRA_ERROR_REASONS = ['range', 'ambiguous', 'missing', 'integer', 'kind'] as const

export const OBRA_ERROR_FIELDS = ['count', 'a', 'b', 'c', 'kind'] as const

export const OBRA_EXTRACT_MAX_OUTPUT_TOKENS = 2048

export const OBRA_ENTRIES_MAX = 6

export const rawDimensionSchema = z.object({
  field: z.enum(OBRA_DIMENSIONS).describe('a, b o c, según el elemento.'),
  value: z.number().describe('El número tal como se dijo, sin convertir: «2,70» es 2.7 y «30» es 30.'),
  unit: z.enum(OBRA_INPUT_UNITS).nullable().describe('m, cm o mm solo si se dijo. null si no se dijo: no la supongas.'),
  pair: z.boolean().describe('true si la medida se dijo como parte de «A por B».'),
  said: z.string().describe('El fragmento exacto donde se dijo la medida.'),
})

export const rawEntrySchema = z.object({
  kind: z.enum(OBRA_KINDS).nullable().describe('footing (zapatas), column (columnas), beam (vigas) o slab (placa o losa). null si no se dijo.'),
  count: z.number().nullable().describe('Cuántos elementos se fundieron. «una placa» es 1. null si no se dijo.'),
  dimensions: z.array(rawDimensionSchema),
  said: z.string().describe('La parte del texto que habla de esta fundida.'),
})

export const obraExtractionSchema = z.object({
  entries: z.array(rawEntrySchema).describe('Una entrada por cada fundida que se menciona.'),
  priceQuestion: z.string().nullable().describe('Si el texto pregunta un precio, el material por el que pregunta. Si no, null.'),
})

export type ObraRawDimension = z.infer<typeof rawDimensionSchema>

export type ObraRawEntry = z.infer<typeof rawEntrySchema>

export type ObraExtraction = z.infer<typeof obraExtractionSchema>

export const obraConversionSchema = z.object({
  field: z.enum(OBRA_DIMENSIONS),
  said: z.string(),
  value: z.number(),
  unit: z.enum(OBRA_INPUT_UNITS).nullable(),
  meters: z.number(),
  rule: z.enum(OBRA_CONVERSION_RULES),
})

export type ObraConversion = z.infer<typeof obraConversionSchema>

export const obraSuggestionSchema = z.object({ value: z.number(), unit: z.enum(OBRA_INPUT_UNITS), meters: z.number() })

export type ObraSuggestion = z.infer<typeof obraSuggestionSchema>

export const obraFieldErrorSchema = z.object({
  field: z.enum(OBRA_ERROR_FIELDS),
  value: z.number().nullable(),
  said: z.string().nullable(),
  min: z.number().nullable(),
  max: z.number().nullable(),
  reason: z.enum(OBRA_ERROR_REASONS),
  suggestions: z.array(obraSuggestionSchema),
})

export type ObraFieldError = z.infer<typeof obraFieldErrorSchema>

const localized = z.object({ es: z.string(), en: z.string() })

export const obraEntrySchema = z.object({
  id: z.string(),
  day: z.number().int(),
  kind: z.enum(OBRA_KINDS),
  values: z.object({ count: z.number(), a: z.number(), b: z.number(), c: z.number() }),
  text: localized,
  labels: z.object({ a: localized, b: localized, c: localized }),
})

export const obraItemSchema = z.object({
  said: z.string(),
  kind: z.enum(OBRA_KINDS).nullable(),
  values: z.object({ count: z.number().nullable(), a: z.number().nullable(), b: z.number().nullable(), c: z.number().nullable() }),
  entry: obraEntrySchema.nullable(),
  conversions: z.array(obraConversionSchema),
  errors: z.array(obraFieldErrorSchema),
  status: z.enum(['proposed', 'rejected']),
})

export type ObraItem = z.infer<typeof obraItemSchema>

export const obraPriceSchema = z.object({ asked: z.string(), inList: z.boolean(), id: z.enum(OBRA_PRICE_IDS).nullable() })

export type ObraPriceAnswer = z.infer<typeof obraPriceSchema>

export const OBRA_PROPOSAL_STATUSES = ['proposed', 'rejected', 'question'] as const

export const obraProposalSchema = z.object({
  source: z.string(),
  lang: z.enum(['es', 'en']),
  items: z.array(obraItemSchema).max(OBRA_ENTRIES_MAX),
  entries: z.array(obraEntrySchema),
  conversions: z.array(obraConversionSchema),
  errors: z.array(obraFieldErrorSchema),
  status: z.enum(OBRA_PROPOSAL_STATUSES),
  price: obraPriceSchema.nullable(),
  trace: professionTraceSchema,
  usage: z.object({ inputTokens: z.number().int().min(0), outputTokens: z.number().int().min(0) }),
  costUsd: z.number().min(0),
  provider: z.enum(TRACE_PROVIDERS).nullable(),
  model: z.string().nullable(),
  simulated: z.boolean(),
})

export type ObraProposal = z.infer<typeof obraProposalSchema>

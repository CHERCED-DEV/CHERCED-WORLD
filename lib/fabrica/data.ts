import { z } from 'zod'
import raw from '@/content/fabrica/datos.json'

export const FABRICA_DATA_FILE = 'content/fabrica/datos.json'

export const COTEJO_SEVERITIES = ['error', 'warning', 'note'] as const

export type CotejoSeverity = (typeof COTEJO_SEVERITIES)[number]

export const COTEJO_FAMILIES = [
  'structure',
  'ids',
  'references',
  'glossary',
  'numbers',
  'language',
  'duplicates',
  'value-conflict',
  'polarity-conflict',
  'coverage',
] as const

export type CotejoFamily = (typeof COTEJO_FAMILIES)[number]

const SHA = /^[0-9a-f]{7,12}$/

const date = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'fecha ISO')

const counts = z.object({ error: z.number().int().min(0), warning: z.number().int().min(0), note: z.number().int().min(0) })

const family = z.enum(COTEJO_FAMILIES)

const reviewed = z.object({
  profile: z.enum(['speckit', 'cherced', 'breve']).nullable(),
  units: z.number().int().min(0),
  counts,
  families: z.partialRecord(family, counts),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
})

const failed = z.object({ failed: z.string().min(1) })

const spec = z.object({
  number: z.string().regex(/^\d{3}$/),
  slug: z.string().min(1),
  main: z.string().regex(/^specs\/\d{3}-[^/]+\/[^/]+\.md$/),
  heading: z.string().nullable(),
  statusText: z.string().nullable(),
  outcome: z.boolean(),
  wave: z.number().int().min(1).nullable(),
  lane: z.string().regex(/^L\d+$/).nullable(),
  cotejo: z.union([reviewed, failed]).nullable(),
})

const event = z.object({
  kind: z.enum(['base', 'frozen', 'merge']),
  name: z.string().min(1),
  date,
  sha: z.string().regex(SHA),
  lane: z.string().regex(/^L\d+$/).optional(),
  spec: z.string().regex(/^\d{3}$/).optional(),
  title: z.string().optional(),
})

const approval = z.object({ date: z.string().min(1), specs: z.string(), decision: z.string(), words: z.string().min(1) })

const example = z.object({
  spec: z.string().regex(/^\d{3}$/),
  file: z.string().regex(/^specs\/\d{3}-[^/]+\/spec\.md$/),
  line: z.number().int().min(1),
  rule: z.string().min(1),
  family,
  severity: z.enum(COTEJO_SEVERITIES),
  fragment: z.string().min(1),
  term: z.string().nullable(),
  why: z.object({ es: z.string().min(1), en: z.string().min(1) }),
})

export const fabricaDataSchema = z.object({
  version: z.literal(1),
  takenAt: date,
  head: z.string().regex(SHA),
  cotejo: z.object({ version: z.string().min(1) }),
  constitution: z
    .object({
      version: z.string().min(1),
      principles: z.array(z.object({ number: z.string().regex(/^[IVXLC]+$/), title: z.string().min(1), blocking: z.boolean() })).min(1),
    })
    .nullable(),
  tests: z.object({
    unit: z.number().int().min(0),
    contract: z.number().int().min(0),
    e2e: z.number().int().min(0),
    tiers: z.array(z.string()),
    verify: z.string(),
    prebuild: z.string(),
  }),
  specs: z.array(spec),
  events: z.array(event),
  approvals: z.array(approval),
  examples: z.array(example),
})

export type FabricaData = z.infer<typeof fabricaDataSchema>

export type FabricaSpec = FabricaData['specs'][number]

export type FabricaEvent = FabricaData['events'][number]

export type FabricaExample = FabricaData['examples'][number]

export type CotejoCounts = z.infer<typeof counts>

export type CotejoReviewed = z.infer<typeof reviewed>

export function parseFabricaData(input: unknown): FabricaData | null {
  const parsed = fabricaDataSchema.safeParse(input)
  return parsed.success ? parsed.data : null
}

let loaded: FabricaData | null | undefined

export function loadFabricaData(): FabricaData | null {
  if (loaded === undefined) loaded = parseFabricaData(raw)
  return loaded
}

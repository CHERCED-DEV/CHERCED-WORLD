import { z } from 'zod'
import { kbAnswerSchema, type KbLang } from '@/lib/ai/kb/types'
import en from './pregenerated/en.json'
import es from './pregenerated/es.json'

export const KB_PREGENERATED_DIR = 'content/ailab/kb/pregenerated'

export const kbPregeneratedSchema = z.object({
  version: z.literal(1),
  lang: z.enum(['es', 'en']),
  fingerprint: z.string().regex(/^[0-9a-f]{8}$/),
  generatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mode: z.enum(['simulado', 'real']),
  entries: z.array(z.object({ id: z.string(), question: z.string(), answer: kbAnswerSchema })),
})

export type KbPregenerated = z.infer<typeof kbPregeneratedSchema>

export type KbPregeneratedEntry = KbPregenerated['entries'][number]

export const KB_PREGENERATED: Readonly<Record<KbLang, KbPregenerated>> = { es: es as KbPregenerated, en: en as KbPregenerated }

export function pregeneratedFor(lang: KbLang, id: string): KbPregeneratedEntry | undefined {
  return KB_PREGENERATED[lang].entries.find((entry) => entry.id === id)
}

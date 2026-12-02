import type { GenerateJsonInput, GenerateJsonResult } from '@/lib/ai/providers/types'
import type { Locale } from '@/lib/i18n/config'
import { climbLadder } from './ladder'
import type { DespachoAnswer } from './schema'

export type DespachoPort = { generateJson: <T>(input: GenerateJsonInput<T>) => Promise<GenerateJsonResult<T>> }

export type DespachoDeps = { port: DespachoPort; assertBudget?: (estimateUsd: number) => Promise<void>; capUsd?: number }

export type DespachoQuestion = { question: string; lang: Locale }

export async function answerDespacho(question: DespachoQuestion, deps: DespachoDeps): Promise<DespachoAnswer> {
  return climbLadder(question, deps)
}

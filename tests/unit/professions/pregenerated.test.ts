import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DESPACHO_PREGENERATED_FILE, DESPACHO_SUGGESTED, pregeneratedDespacho, pregeneratedKey } from '@/content/ailab/professions/despacho/suggested'
import { answerDespacho } from '@/lib/ai/professions/despacho/answer'
import { despachoAnswerSchema, type DespachoAnswer } from '@/lib/ai/professions/despacho/schema'
import { withoutLatency } from '@/lib/ai/professions/trace'
import { testPort } from '../providers/support'

const WRITE = process.env.PROFESSIONS_WRITE_PREGENERATED === '1'

const LANGS = ['es', 'en'] as const

const localPort = () => testPort({ adapters: {}, keys: {}, mode: 'local' })

function comparable(answer: DespachoAnswer): DespachoAnswer {
  return { ...answer, trace: withoutLatency(answer.trace) }
}

async function simulatedDespacho(): Promise<Record<string, DespachoAnswer>> {
  const out: Record<string, DespachoAnswer> = {}
  for (const item of DESPACHO_SUGGESTED) {
    for (const lang of LANGS) out[pregeneratedKey(item.id, lang)] = comparable(await answerDespacho({ question: item.question[lang], lang }, { port: localPort() }))
  }
  return out
}

describe('preguntas sugeridas de Despacho con resultado pregenerado y versionado (FR-4911)', () => {
  it('seis por idioma, todas con su resultado, iguales a lo que produce hoy el código con el simulador', async () => {
    expect(DESPACHO_SUGGESTED).toHaveLength(6)
    const path = join(process.cwd(), DESPACHO_PREGENERATED_FILE)
    const fresh = await simulatedDespacho()
    if (WRITE) writeFileSync(path, `${JSON.stringify({ answers: fresh }, null, 2)}\n`)
    const saved = JSON.parse(readFileSync(path, 'utf8')) as { answers: Record<string, unknown> }
    expect(Object.keys(saved.answers).sort()).toEqual(Object.keys(fresh).sort())
    for (const item of DESPACHO_SUGGESTED) {
      for (const lang of LANGS) {
        const key = pregeneratedKey(item.id, lang)
        const answer = WRITE ? despachoAnswerSchema.parse(saved.answers[key]) : pregeneratedDespacho(item.id, lang)
        expect(answer, `${item.id}-${lang}`).not.toBeNull()
        despachoAnswerSchema.parse(answer)
        expect(answer!.question).toBe(item.question[lang])
        if (answer!.simulated) expect(answer!.costUsd).toBe(0)
        expect(comparable(answer!)).toEqual(fresh[pregeneratedKey(item.id, lang)])
      }
    }
  })
})

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DESPACHO_PREGENERATED_FILE, DESPACHO_SUGGESTED, pregeneratedDespacho, pregeneratedKey } from '@/content/ailab/professions/despacho/suggested'
import { OBRA_PREGENERATED_FILE, OBRA_SUGGESTED, obraPregeneratedKey, pregeneratedObra } from '@/content/ailab/professions/obra/suggested'
import { answerDespacho } from '@/lib/ai/professions/despacho/answer'
import { despachoAnswerSchema, type DespachoAnswer } from '@/lib/ai/professions/despacho/schema'
import { extractObra } from '@/lib/ai/professions/obra/extract'
import { obraProposalSchema, type ObraProposal } from '@/lib/ai/professions/obra/schema'
import { withoutLatency } from '@/lib/ai/professions/trace'
import { testPort } from '../providers/support'

const WRITE = process.env.PROFESSIONS_WRITE_PREGENERATED === '1'

const LANGS = ['es', 'en'] as const

const localPort = () => testPort({ adapters: {}, keys: {}, mode: 'local' })

function comparable<T extends DespachoAnswer | ObraProposal>(answer: T): T {
  return { ...answer, trace: withoutLatency(answer.trace) }
}

async function simulatedDespacho(): Promise<Record<string, DespachoAnswer>> {
  const out: Record<string, DespachoAnswer> = {}
  for (const item of DESPACHO_SUGGESTED) {
    for (const lang of LANGS) out[pregeneratedKey(item.id, lang)] = comparable(await answerDespacho({ question: item.question[lang], lang }, { port: localPort() }))
  }
  return out
}

describe('preguntas sugeridas de Despacho con resultado pregenerado y versionado (FR-4911, FR-5721)', () => {
  it('ocho por idioma, todas con su resultado; las simuladas, iguales a lo que produce hoy el código', async () => {
    expect(DESPACHO_SUGGESTED).toHaveLength(8)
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
        if (answer!.simulated || answer!.trace.calls.length === 0) {
          expect(answer!.costUsd).toBe(0)
          expect(comparable(answer!)).toEqual(fresh[key])
        } else {
          expect(answer!.trace.calls.every((call) => call.provider !== 'simulator')).toBe(true)
        }
      }
    }
  })
})

async function simulatedObra(): Promise<Record<string, ObraProposal>> {
  const out: Record<string, ObraProposal> = {}
  for (const item of OBRA_SUGGESTED) {
    for (const lang of LANGS) out[obraPregeneratedKey(item.id, lang)] = comparable(await extractObra({ text: item.text[lang], lang }, { port: localPort() }))
  }
  return out
}

describe('entradas sugeridas de Obra con resultado pregenerado y versionado (FR-4911)', () => {
  it('seis por idioma, de las frases de ejemplo; las simuladas, iguales a lo que produce hoy el código', async () => {
    expect(OBRA_SUGGESTED).toHaveLength(6)
    expect(new Set(OBRA_SUGGESTED.map((item) => item.category))).toEqual(new Set(['exact', 'range', 'ambiguous', 'multiple']))
    const path = join(process.cwd(), OBRA_PREGENERATED_FILE)
    const fresh = await simulatedObra()
    if (WRITE) writeFileSync(path, `${JSON.stringify({ proposals: fresh }, null, 2)}\n`)
    const saved = JSON.parse(readFileSync(path, 'utf8')) as { proposals: Record<string, unknown> }
    expect(Object.keys(saved.proposals).sort()).toEqual(Object.keys(fresh).sort())
    for (const item of OBRA_SUGGESTED) {
      for (const lang of LANGS) {
        const key = obraPregeneratedKey(item.id, lang)
        const proposal = WRITE ? obraProposalSchema.parse(saved.proposals[key]) : pregeneratedObra(item.id, lang)
        expect(proposal, key).not.toBeNull()
        expect(proposal!.source).toBe(item.text[lang])
        if (proposal!.simulated) {
          expect(proposal!.costUsd).toBe(0)
          expect(comparable(proposal!)).toEqual(fresh[key])
        } else {
          expect(proposal!.trace.calls.every((call) => call.provider !== 'simulator')).toBe(true)
        }
      }
    }
  })
})

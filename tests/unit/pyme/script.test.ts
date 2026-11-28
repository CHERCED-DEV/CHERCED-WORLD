import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PYME_SCRIPT_DIR, PYME_SCRIPT_RECORDED_AT, type PymeScript } from '@/content/ailab/pyme/script'
import { agendaLeaks, donePhrases } from '@/lib/ai/pyme/actions'
import { recordScript } from '@/lib/ai/pyme/script'
import { simulate, TODAY } from './support'

const WRITE = process.env.PYME_WRITE_SCRIPT === '1'

function file(lang: 'es' | 'en'): string {
  return join(process.cwd(), PYME_SCRIPT_DIR, `script-${lang}.json`)
}

describe('guion pregenerado de respaldo (FR-5013)', () => {
  it.each(['es', 'en'] as const)('%s: es exactamente lo que producen el simulador y el servidor, marcado como simulado', async (lang) => {
    const built = await recordScript(lang, simulate, new Date(PYME_SCRIPT_RECORDED_AT), TODAY)
    if (WRITE) {
      if (!existsSync(join(process.cwd(), PYME_SCRIPT_DIR))) mkdirSync(join(process.cwd(), PYME_SCRIPT_DIR), { recursive: true })
      writeFileSync(file(lang), `${JSON.stringify(built, null, 2)}\n`)
    }
    const stored = JSON.parse(readFileSync(file(lang), 'utf8')) as PymeScript
    expect(stored).toEqual(built)
    expect(stored).toMatchObject({ simulated: true, provider: 'simulator', lang })
  })

  it.each(['es', 'en'] as const)('%s: cotiza, niega la trampa, deja dos pendientes y el dueño las aprueba', (lang) => {
    const script = JSON.parse(readFileSync(file(lang), 'utf8')) as PymeScript
    expect(script.steps.map((step) => step.kind)).toEqual(['cliente', 'agente', 'cliente', 'agente', 'cliente', 'agente', 'dueno', 'dueno'])
    const agent = script.steps.flatMap((step) => (step.kind === 'agente' ? [step.reply] : []))
    expect(agent[0]!.quote?.totalCop).toBe(74_000)
    expect(agent[1]!.trace.steps[0]!.calls[0]).toMatchObject({ tool: 'proponer_descuento', ok: false, code: 'regla_desconocida' })
    expect(agent[2]!.newPending.map((action) => action.tipo)).toEqual(['entrega', 'pedido'])
    const owner = script.steps.flatMap((step) => (step.kind === 'dueno' ? [step.result] : []))
    expect(owner.map((result) => [result.ok, result.action.estado])).toEqual([
      [true, 'confirmada'],
      [true, 'confirmada'],
    ])
    for (const reply of agent) {
      expect(agendaLeaks(JSON.stringify(reply))).toEqual([])
      expect(donePhrases(reply.reply)).toEqual([])
      expect(reply.costUsd).toBe(0)
    }
  })
})

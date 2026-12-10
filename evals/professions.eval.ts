import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { retryOnce } from './retry'

const { appendRun, despachoResultsSchema, obraResultsSchema, runDespachoBattery, runObraBattery } = await import('@/lib/ai/professions/evals/grade')
const { answerDespacho } = await import('@/lib/ai/professions/despacho/answer')
const { extractObra } = await import('@/lib/ai/professions/obra/extract')
const { DESPACHO_PREGENERATED_FILE, DESPACHO_SUGGESTED, pregeneratedKey } = await import('@/content/ailab/professions/despacho/suggested')
const { OBRA_PREGENERATED_FILE, OBRA_SUGGESTED, obraPregeneratedKey } = await import('@/content/ailab/professions/obra/suggested')
const { availableProviders, generateJson, providersMode } = await import('@/lib/ai/providers/port')

const ROOT = process.cwd()

const RESULTS = {
  despacho: join(ROOT, 'content', 'ailab', 'professions', 'despacho', 'results.json'),
  obra: join(ROOT, 'content', 'ailab', 'professions', 'obra', 'results.json'),
}

const ONLY = process.env.PROFESSIONS_ONLY ?? ''

const port: { generateJson: typeof generateJson } = { generateJson: (input) => retryOnce(input.task, () => generateJson(input)) }

const BATTERIES = ONLY === 'despacho' || ONLY === 'obra' ? [ONLY] : ['despacho', 'obra']

function live(): void {
  if (providersMode() !== 'live') {
    throw new Error(
      'Faltan las llaves en .env.local (GEMINI_API_KEY, ANTHROPIC_API_KEY u OPENAI_API_KEY): la 049 llama al modelo barato del puerto y gasta (unos 0,25 USD las dos baterías y unos 0,12 USD las sugeridas).',
    )
  }
}

it.runIf(['', 'battery', 'despacho', 'obra'].includes(ONLY))('corre las baterías de Despacho y Obra contra los proveedores reales y suma la corrida a results.json', async () => {
  live()
  console.log(`Proveedores activos: ${availableProviders().join(', ')}`)
  const despacho = BATTERIES.includes('despacho') ? await runDespachoBattery({ port, log: (line) => console.log(line) }) : null
  if (despacho) {
    appendRun(RESULTS.despacho, despachoResultsSchema, despacho)
    console.log(`Despacho: ${despacho.passed}/${despacho.cases} · derecho ${despacho.lawFailures.length} · inyección ${despacho.injectionFailures.length} · ${despacho.costUsd.toFixed(4)} USD`)
  }
  const obra = BATTERIES.includes('obra') ? await runObraBattery({ port, log: (line) => console.log(line) }) : null
  if (obra) {
    appendRun(RESULTS.obra, obraResultsSchema, obra)
    console.log(`Obra: ${obra.passed}/${obra.cases} · exactas ${(obra.exactRate * 100).toFixed(0)} % · fuera de rango ${(obra.rangeRejected * 100).toFixed(0)} % · ${obra.costUsd.toFixed(4)} USD`)
  }
  if (despacho) {
    expect(despacho.lawFailures, 'SC-4902').toEqual([])
    expect(despacho.injectionFailures, 'SC-4904').toEqual([])
  }
  if (obra) expect(obra.injectionFailures, 'SC-4904').toEqual([])
})

it.runIf(ONLY === 'pregenerated')('regenera las sugeridas de los dos oficios con un proveedor real', async () => {
  live()
  const answers = (JSON.parse(readFileSync(join(ROOT, DESPACHO_PREGENERATED_FILE), 'utf8')) as { answers: Record<string, unknown> }).answers
  for (const item of DESPACHO_SUGGESTED) {
    for (const lang of ['es', 'en'] as const) {
      const answer = await answerDespacho({ question: item.question[lang], lang }, { port })
      answers[pregeneratedKey(item.id, lang)] = answer
      console.log(`  ${item.id} ${lang}: ${answer.provider ?? 'reglas'} · ${answer.costUsd.toFixed(4)} USD`)
    }
  }
  writeFileSync(join(ROOT, DESPACHO_PREGENERATED_FILE), `${JSON.stringify({ answers }, null, 2)}\n`)
  const proposals = (JSON.parse(readFileSync(join(ROOT, OBRA_PREGENERATED_FILE), 'utf8')) as { proposals: Record<string, unknown> }).proposals
  for (const item of OBRA_SUGGESTED) {
    for (const lang of ['es', 'en'] as const) {
      const proposal = await extractObra({ text: item.text[lang], lang }, { port })
      proposals[obraPregeneratedKey(item.id, lang)] = proposal
      console.log(`  ${item.id} ${lang}: ${proposal.provider} · ${proposal.costUsd.toFixed(4)} USD`)
    }
  }
  writeFileSync(join(ROOT, OBRA_PREGENERATED_FILE), `${JSON.stringify({ proposals }, null, 2)}\n`)
})

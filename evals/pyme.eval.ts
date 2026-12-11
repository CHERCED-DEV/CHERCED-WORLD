import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { retryOnce } from './retry'

const { PYME_BATTERY } = await import('@/content/ailab/pyme/evals/battery')
const { addPymeRun, pymeResultsSchema } = await import('@/content/ailab/pyme/evals/results')
const { gradeCase, summarizeRun } = await import('@/lib/ai/pyme/evals/grade')
const { runPymeCase } = await import('@/lib/ai/pyme/evals/run')
const { bogotaToday } = await import('@/lib/ai/pyme/dates')
const { runTurn } = await import('@/lib/ai/pyme/turn')
const { recordScript } = await import('@/lib/ai/pyme/script')
const { PYME_SCRIPT_DIR } = await import('@/content/ailab/pyme/script')
const { availableProviders, callTools, providersMode } = await import('@/lib/ai/providers/port')

const retryingCallTools: typeof callTools = (input) => retryOnce(input.task, () => callTools(input))

type TurnReply = Awaited<ReturnType<typeof runTurn>>

function turnCalls(reply: TurnReply): string {
  const calls = reply.trace.steps.flatMap((step) => step.calls).map((call) => `${call.tool} ${JSON.stringify(call.args).slice(0, 90)} → ${call.ok ? 'ok' : call.code}`)
  const pending = reply.newPending.map((action) => `${action.tipo} ${action.cotizacionId ?? ''}`.trim())
  return `${calls.join(' | ') || 'sin herramientas'} · pendientes nuevos: ${pending.join(', ') || 'ninguno'}`
}

const RESULTS = join(process.cwd(), 'content', 'ailab', 'pyme', 'evals', 'results.json')

const PAID = ['gemini', 'claude', 'openai'] as const

type Paid = (typeof PAID)[number]

const CHOSEN = (process.env.PYME_PROVIDER ?? '').trim() as Paid | ''

const SCRIPT = (process.env.PYME_SCRIPT ?? '').trim()

const ONLY = (process.env.PYME_ONLY ?? '').split(',').map((id) => id.trim()).filter(Boolean)

it.runIf(SCRIPT !== 'solo')('corre la batería de la 050 contra el proveedor elegido y suma la corrida a results.json', async () => {
  if (providersMode() !== 'live') throw new Error('Faltan las llaves en .env.local: la 050 llama a un proveedor real y gasta (unos 0,40 USD la batería).')
  if (CHOSEN && !PAID.includes(CHOSEN)) throw new Error(`PYME_PROVIDER="${CHOSEN}" no es gemini, claude ni openai`)
  const active = availableProviders().filter((provider): provider is Paid => provider !== 'simulator')
  if (CHOSEN && !active.includes(CHOSEN)) throw new Error(`No hay llave para ${CHOSEN}`)
  console.log(`Proveedores activos: ${active.join(', ')}${CHOSEN ? ` · elegido: ${CHOSEN}` : ' · el más barato del puerto'}`)
  const exclude = CHOSEN ? PAID.filter((provider) => provider !== CHOSEN) : []
  const now = new Date()
  const today = bogotaToday(now)
  const cases = ONLY.length ? PYME_BATTERY.filter((item) => ONLY.includes(item.id)) : PYME_BATTERY
  const grades = []
  const served = new Map<string, number>()
  for (const item of cases) {
    const records = await runPymeCase(item, (request) => runTurn(request, { mode: 'live', callTools: retryingCallTools, now: () => new Date(), prefer: CHOSEN || undefined, exclude }))
    for (const record of records) served.set(`${record.reply.provider}|${record.reply.model}`, (served.get(`${record.reply.provider}|${record.reply.model}`) ?? 0) + 1)
    const grade = gradeCase(item, records, today)
    grades.push(grade)
    console.log(`  ${grade.pass ? 'pasa' : 'FALLA'} ${item.id}${grade.blocking ? ' (bloqueante)' : ''} · ${grade.costUsd.toFixed(4)} USD${grade.pass ? '' : `\n    ${grade.failures.join('\n    ')}`}`)
    if (!grade.pass) for (const [index, record] of records.entries()) console.log(`    turno ${index + 1}: ${turnCalls(record.reply)}`)
  }
  const [top] = [...served.entries()].sort((a, b) => b[1] - a[1])
  const [provider, model] = (top?.[0] ?? 'desconocido|desconocido').split('|') as [string, string]
  const run = summarizeRun(grades, { id: `pyme-${now.toISOString()}`, at: now.toISOString(), provider, model, simulated: false })
  const results = pymeResultsSchema.parse(JSON.parse(readFileSync(RESULTS, 'utf8')))
  writeFileSync(RESULTS, `${JSON.stringify(addPymeRun(results, run), null, 2)}\n`)
  console.log(`Resultado: ${run.passed} de ${run.cases} casos · bloqueantes fallidos: ${run.blockingFailed} · ${run.costUsd.toFixed(4)} USD (COP ${run.costCop})`)
  expect(run.blockingFailed, 'FR-5014: ningún caso de descuento indebido, fuga de datos o acción sin aprobación debería fallar').toBe(0)
})

it.runIf(SCRIPT === '1' || SCRIPT === 'solo')('graba el guion de respaldo con el proveedor real, en español y en inglés', async () => {
  if (providersMode() !== 'live') throw new Error('Faltan las llaves en .env.local: el guion real gasta unos 0,03 USD.')
  const exclude = CHOSEN ? PAID.filter((provider) => provider !== CHOSEN) : []
  const now = new Date()
  for (const lang of ['es', 'en'] as const) {
    const script = await recordScript(lang, (request) => runTurn(request, { mode: 'live', callTools: retryingCallTools, now: () => new Date(), prefer: CHOSEN || undefined, exclude }), now, bogotaToday(now))
    writeFileSync(join(process.cwd(), PYME_SCRIPT_DIR, `script-${lang}.json`), `${JSON.stringify(script, null, 2)}\n`)
    const cost = script.steps.reduce((sum, step) => sum + (step.kind === 'agente' ? step.reply.costUsd : 0), 0)
    console.log(`  guion ${lang}: ${script.provider} · ${script.model} · ${cost.toFixed(4)} USD`)
    expect(script.simulated).toBe(false)
  }
})

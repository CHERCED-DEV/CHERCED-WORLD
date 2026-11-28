import '@/lib/data/mongo/register'
import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { getAccountState } from '@/lib/auth/accounts'
import { answerQuestion, KbInputError, validateQuestion } from '@/lib/ai/kb/answer'
import { json } from '@/lib/ai/lab/route'
import { typicalCostUsd } from '@/lib/ai/models'
import { SPEND_GLOBAL_KEY } from '@/lib/ai/spend'
import { assertMonthlyBudget, BudgetExhaustedError, BudgetUnavailableError, generateJson, providersMode } from '@/lib/ai/providers/port'
import { getRepos } from '@/lib/data'
import { defaultLocale } from '@/lib/i18n/config'
import { logServerError } from '@/lib/security/log'
import { hitRateLimit } from '@/lib/security/rate-limit'

export const dynamic = 'force-dynamic'

export const maxDuration = 60

const KB_FALLBACK_ESTIMATE_USD = 0.004

const bodySchema = z.object({
  lang: z.enum(['es', 'en']).optional(),
  question: z.string().max(10_000),
  consent: z.boolean().optional(),
})

type Account = { id: string } | null | 'unavailable'

async function kbAccount(): Promise<Account> {
  try {
    const state = await getAccountState()
    return state ? { id: state.account.id } : null
  } catch (error) {
    logServerError('ailab.kb.account', error)
    return 'unavailable'
  }
}

export async function GET() {
  const account = await kbAccount()
  return json({ mode: providersMode(), signedIn: Boolean(account && account !== 'unavailable') })
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'forbidden' }, 403)
  const mode = providersMode()
  if (mode === 'off') return json({ error: 'off' }, 503)

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: 'invalid' }, 400)
  let question: string
  try {
    question = validateQuestion(parsed.data.question)
  } catch (error) {
    if (error instanceof KbInputError) return json({ error: error.code }, error.code === 'too_long' ? 413 : 400)
    throw error
  }
  if (parsed.data.consent !== true) return json({ error: 'consent' }, 400)

  const account = await kbAccount()
  if (account === 'unavailable') return json({ error: 'off' }, 503)
  if (!account) return json({ error: 'account' }, 401)

  const live = mode === 'live'
  try {
    if (live) await assertMonthlyBudget(typicalCostUsd('kb') ?? KB_FALLBACK_ESTIMATE_USD)
  } catch (error) {
    if (error instanceof BudgetExhaustedError) return json({ error: 'budget' }, 503)
    logServerError('ailab.kb.budget', error)
    return json({ error: 'off' }, 503)
  }

  if (live && process.env.NODE_ENV !== 'development') {
    const now = new Date()
    const repo = getRepos().rateLimits
    const visitor = await hitRateLimit(repo, 'kb', account.id, now)
    if (!visitor.allowed) return json({ error: 'rate_limited' }, 429)
    const daily = await hitRateLimit(repo, 'kbDaily', SPEND_GLOBAL_KEY, now)
    if (!daily.allowed) return json({ error: 'daily_cap' }, 429)
  }

  try {
    const answer = await answerQuestion({ question, lang: parsed.data.lang ?? defaultLocale }, { generate: generateJson })
    return json({ answer })
  } catch (error) {
    if (error instanceof BudgetExhaustedError) return json({ error: 'budget' }, 503)
    logServerError('ailab.kb', error)
    if (error instanceof BudgetUnavailableError) return json({ error: 'off' }, 503)
    return json({ error: 'failed' }, 502)
  }
}

import '@/lib/data/mongo/register'
import type { NextRequest } from 'next/server'
import { json } from '@/lib/ai/lab/route'
import { conversationError, conversationStatus, pymeAccount, PYME_TURN_ESTIMATE_USD, turnFailure } from '@/lib/ai/pyme/http'
import { turnRequestSchema } from '@/lib/ai/pyme/schema'
import { runTurn } from '@/lib/ai/pyme/turn'
import { SPEND_GLOBAL_KEY } from '@/lib/ai/spend'
import { assertMonthlyBudget, BudgetExhaustedError, callTools, providersMode } from '@/lib/ai/providers/port'
import { getRepos } from '@/lib/data'
import { logServerError } from '@/lib/security/log'
import { hitRateLimit } from '@/lib/security/rate-limit'

export const dynamic = 'force-dynamic'

export const maxDuration = 60

export async function GET() {
  const mode = providersMode()
  const account = mode === 'live' ? await pymeAccount((error) => logServerError('ailab.pyme.account', error)) : null
  return json({ mode, signedIn: Boolean(account && account !== 'unavailable') })
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'forbidden' }, 403)
  const mode = providersMode()
  if (mode === 'off') return json({ error: 'off' }, 503)

  const parsed = turnRequestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: 'invalid' }, 400)
  const problem = conversationError(parsed.data)
  if (problem) return json({ error: problem }, conversationStatus(problem))

  const live = mode === 'live'
  if (live) {
    if (parsed.data.consent !== true) return json({ error: 'consent' }, 400)
    const account = await pymeAccount((error) => logServerError('ailab.pyme.account', error))
    if (account === 'unavailable') return json({ error: 'off' }, 503)
    if (!account) return json({ error: 'account' }, 401)
    try {
      await assertMonthlyBudget(PYME_TURN_ESTIMATE_USD)
    } catch (error) {
      if (error instanceof BudgetExhaustedError) return json({ error: 'budget' }, 503)
      logServerError('ailab.pyme.budget', error)
      return json({ error: 'off' }, 503)
    }
    if (process.env.NODE_ENV !== 'development') {
      const now = new Date()
      const repo = getRepos().rateLimits
      const visitor = await hitRateLimit(repo, 'pymeTurn', account.id, now)
      if (!visitor.allowed) return json({ error: 'rate_limited' }, 429)
      const daily = await hitRateLimit(repo, 'pymeTurnDaily', SPEND_GLOBAL_KEY, now)
      if (!daily.allowed) return json({ error: 'daily_cap' }, 429)
    }
  }

  try {
    const reply = await runTurn(parsed.data, { mode: live ? 'live' : 'local', callTools, now: () => new Date() })
    return json(reply)
  } catch (error) {
    const failure = turnFailure(error)
    if (failure.code !== 'budget') logServerError('ailab.pyme.turn', error)
    return json({ error: failure.code }, failure.status)
  }
}

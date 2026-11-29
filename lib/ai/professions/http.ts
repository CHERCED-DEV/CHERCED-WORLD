import 'server-only'
import type { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAccountState } from '@/lib/auth/accounts'
import { json } from '@/lib/ai/lab/route'
import { typicalCostUsd } from '@/lib/ai/models'
import { assertMonthlyBudget, BudgetExhaustedError, BudgetUnavailableError, providersMode, type ProvidersMode } from '@/lib/ai/providers/port'
import { SPEND_GLOBAL_KEY } from '@/lib/ai/spend'
import { getRepos } from '@/lib/data'
import { defaultLocale, type Locale } from '@/lib/i18n/config'
import { logServerError } from '@/lib/security/log'
import { hitRateLimit } from '@/lib/security/rate-limit'
import { PROFESSION_MCP_PATHS, siteMcpUrl } from './connect'
import { PROFESSION_TEXT_MAX, PROFESSION_TEXT_MIN } from './limits'
import type { ProfessionTrade } from './trace'

export const PROFESSION_BODY_MAX = 5000

export const PROFESSION_FALLBACK_USD = 0.01

const bodySchema = z.object({
  lang: z.enum(['es', 'en']).nullable().optional(),
  text: z.string().max(PROFESSION_BODY_MAX).nullable().optional(),
  consent: z.boolean().nullable().optional(),
})

export type ProfessionStatus = { mode: ProvidersMode; signedIn: boolean; mcpUrl: string }

export type ProfessionGate = { ok: false; response: NextResponse } | { ok: true; live: boolean; lang: Locale; text: string; accountId: string; estimateUsd: number }

type Account = { id: string } | null | 'unavailable'

async function account(scope: string): Promise<Account> {
  try {
    const state = await getAccountState()
    return state ? { id: state.account.id } : null
  } catch (error) {
    logServerError(scope, error)
    return 'unavailable'
  }
}

function fail(error: string, status: number): { ok: false; response: NextResponse } {
  return { ok: false, response: json({ error }, status) }
}

export function statusOrigin(request: Pick<NextRequest, 'nextUrl'> | null): string | null {
  if (process.env.VERCEL_ENV === 'production' || !request) return null
  return request.nextUrl.origin
}

export async function professionStatus(trade: ProfessionTrade, request: Pick<NextRequest, 'nextUrl'> | null = null): Promise<ProfessionStatus> {
  const found = await account(`ailab.professions.${trade}.account`)
  const origin = statusOrigin(request)
  return { mode: providersMode(), signedIn: Boolean(found && found !== 'unavailable'), mcpUrl: origin ? new URL(PROFESSION_MCP_PATHS[trade], origin).toString() : siteMcpUrl(trade) }
}

export function professionEstimateUsd(trade: ProfessionTrade): number {
  return typicalCostUsd(trade) ?? PROFESSION_FALLBACK_USD
}

export async function professionGate(request: NextRequest, trade: ProfessionTrade): Promise<ProfessionGate> {
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('forbidden', 403)
  const mode = providersMode()
  if (mode === 'off') return fail('off', 503)

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return fail('invalid', 400)
  const text = (parsed.data.text ?? '').trim()
  if (text.length > PROFESSION_TEXT_MAX) return fail('too_long', 413)
  if (text.length < PROFESSION_TEXT_MIN) return fail('too_short', 400)
  if (parsed.data.consent !== true) return fail('consent', 400)

  const found = await account(`ailab.professions.${trade}.account`)
  if (found === 'unavailable') return fail('off', 503)
  if (!found) return fail('account', 401)

  const live = mode === 'live'
  const estimateUsd = live ? professionEstimateUsd(trade) : 0
  try {
    if (live) await assertMonthlyBudget(estimateUsd)
  } catch (error) {
    if (error instanceof BudgetExhaustedError) return fail('budget', 503)
    logServerError(`ailab.professions.${trade}.budget`, error)
    return fail('off', 503)
  }

  if (live && process.env.NODE_ENV !== 'development') {
    const now = new Date()
    const repo = getRepos().rateLimits
    const visitor = await hitRateLimit(repo, 'professions', found.id, now)
    if (!visitor.allowed) return fail('rate_limited', 429)
    const daily = await hitRateLimit(repo, 'professionsDaily', SPEND_GLOBAL_KEY, now)
    if (!daily.allowed) return fail('daily_cap', 429)
  }

  return { ok: true, live, lang: parsed.data.lang ?? defaultLocale, text, accountId: found.id, estimateUsd }
}

export function professionFailure(scope: string, error: unknown): NextResponse {
  if (error instanceof BudgetExhaustedError) return json({ error: 'budget' }, 503)
  logServerError(scope, error)
  if (error instanceof BudgetUnavailableError) return json({ error: 'off' }, 503)
  return json({ error: 'failed' }, 502)
}

import '@/lib/data/mongo/register'
import type { NextRequest } from 'next/server'
import { json } from '@/lib/ai/lab/route'
import { answerDespacho } from '@/lib/ai/professions/despacho/answer'
import { professionFailure, professionGate, professionStatus } from '@/lib/ai/professions/http'
import { assertMonthlyBudget, generateJson } from '@/lib/ai/providers/port'

export const dynamic = 'force-dynamic'

export const maxDuration = 60

export async function GET(request: NextRequest) {
  return json(await professionStatus('despacho', request))
}

export async function POST(request: NextRequest) {
  const gate = await professionGate(request, 'despacho')
  if (!gate.ok) return gate.response
  try {
    const answer = await answerDespacho({ question: gate.text, lang: gate.lang }, { port: { generateJson }, ...(gate.live ? { assertBudget: assertMonthlyBudget } : {}) })
    return json({ answer })
  } catch (error) {
    return professionFailure('ailab.professions.despacho', error)
  }
}

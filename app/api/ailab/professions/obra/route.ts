import '@/lib/data/mongo/register'
import type { NextRequest } from 'next/server'
import { json } from '@/lib/ai/lab/route'
import { professionFailure, professionGate, professionStatus } from '@/lib/ai/professions/http'
import { extractObra } from '@/lib/ai/professions/obra/extract'
import { generateJson } from '@/lib/ai/providers/port'

export const dynamic = 'force-dynamic'

export const maxDuration = 60

export async function GET(request: NextRequest) {
  return json(await professionStatus('obra', request))
}

export async function POST(request: NextRequest) {
  const gate = await professionGate(request, 'obra')
  if (!gate.ok) return gate.response
  try {
    const proposal = await extractObra({ text: gate.text, lang: gate.lang }, { port: { generateJson } })
    return json({ proposal })
  } catch (error) {
    return professionFailure('ailab.professions.obra', error)
  }
}

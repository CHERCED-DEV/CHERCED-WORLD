import type { NextRequest } from 'next/server'
import { json } from '@/lib/ai/lab/route'
import { reviewAction } from '@/lib/ai/pyme/actions'
import { bogotaToday } from '@/lib/ai/pyme/dates'
import { approveRequestSchema } from '@/lib/ai/pyme/schema'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'forbidden' }, 403)
  const parsed = approveRequestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: 'invalid' }, 400)
  if (parsed.data.action.estado !== 'pendiente') return json({ error: 'already' }, 409)
  return json(reviewAction(parsed.data, bogotaToday(new Date())))
}

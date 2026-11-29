import { obraMcp } from '@/lib/mcp/servers/obra/server'

export const runtime = 'nodejs'

export const dynamic = 'force-dynamic'

export const maxDuration = 30

export function POST(request: Request): Promise<Response> {
  return obraMcp.POST(request)
}

export function GET(): Response {
  return obraMcp.GET()
}

export function DELETE(): Response {
  return obraMcp.DELETE()
}

export function OPTIONS(): Response {
  return obraMcp.OPTIONS()
}

import { empresaMcp } from '@/lib/mcp/servers/empresa/server'

export const runtime = 'nodejs'

export const dynamic = 'force-dynamic'

export const maxDuration = 30

export function POST(request: Request): Promise<Response> {
  return empresaMcp.POST(request)
}

export function GET(): Response {
  return empresaMcp.GET()
}

export function DELETE(): Response {
  return empresaMcp.DELETE()
}

export function OPTIONS(): Response {
  return empresaMcp.OPTIONS()
}

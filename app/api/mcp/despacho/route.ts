import { despachoMcp } from '@/lib/mcp/servers/despacho/server'

export const runtime = 'nodejs'

export const dynamic = 'force-dynamic'

export const maxDuration = 30

export function POST(request: Request): Promise<Response> {
  return despachoMcp.POST(request)
}

export function GET(): Response {
  return despachoMcp.GET()
}

export function DELETE(): Response {
  return despachoMcp.DELETE()
}

export function OPTIONS(): Response {
  return despachoMcp.OPTIONS()
}

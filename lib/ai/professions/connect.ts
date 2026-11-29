import { absoluteUrl, SITE_ORIGIN } from '@/lib/site-url'
import type { ProfessionTrade } from './trace'

export const PROFESSION_MCP_PATHS: Readonly<Record<ProfessionTrade, string>> = {
  despacho: '/api/mcp/despacho',
  obra: '/api/mcp/obra',
}

export const PROFESSION_MCP_NAMES: Readonly<Record<ProfessionTrade, string>> = {
  despacho: 'despacho-demo',
  obra: 'obra-demo',
}

export const PROFESSION_ENDPOINTS: Readonly<Record<ProfessionTrade, string>> = {
  despacho: '/api/ailab/professions/despacho',
  obra: '/api/ailab/professions/obra',
}

export function publicMcpUrl(trade: ProfessionTrade): string {
  return absoluteUrl(PROFESSION_MCP_PATHS[trade], { VERCEL_ENV: 'production' })
}

export function siteMcpUrl(trade: ProfessionTrade, env?: Record<string, string | undefined>): string {
  return absoluteUrl(PROFESSION_MCP_PATHS[trade], env)
}

export function connectLine(trade: ProfessionTrade, url: string = publicMcpUrl(trade)): string {
  return `claude mcp add --transport http ${PROFESSION_MCP_NAMES[trade]} ${url}`
}

export const PUBLIC_ORIGIN = SITE_ORIGIN

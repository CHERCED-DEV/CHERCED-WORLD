import { PROFESSION_MCP_PATHS } from '@/lib/ai/professions/connect'
import { createMcpHandler } from '@/lib/mcp/core/handler'
import type { McpServerOptions } from '@/lib/mcp/core/types'
import { obraTools } from './tools'

export const OBRA_MCP_PATH = PROFESSION_MCP_PATHS.obra

export const OBRA_MCP_NAME = 'cherced-world-obra-demo'

export const OBRA_MCP_TITLE = 'Obra demo (CHERCED-WORLD)'

export const OBRA_MCP_VERSION = '1.0.0'

export const OBRA_MCP_INSTRUCTIONS =
  'Read-only server with the SAMPLE site log of the Obra demo (CHERCED-WORLD AI Lab, card O1). No model runs here and tool arguments are not stored. Rules of the trade: every measurement carries its unit and is converted to meters before anything else, and the conversion is shown; an entry out of range is not accepted, you ask what was meant; quantities and costs are never computed from memory: estimate.py computes them, and estimado_de_la_muestra returns the one for the sample log; prices are only the sample ones from precios_de_ejemplo. There is no structural design or seismic code check here.'

export const obraServer: McpServerOptions = {
  name: OBRA_MCP_NAME,
  title: OBRA_MCP_TITLE,
  version: OBRA_MCP_VERSION,
  instructions: OBRA_MCP_INSTRUCTIONS,
  tools: obraTools,
  limits: { visitor: 'mcpObra', daily: 'mcpDaily' },
}

export const obraMcp = createMcpHandler(obraServer)

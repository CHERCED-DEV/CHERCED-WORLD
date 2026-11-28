import type { RouteStation } from '@/content/ailab/route/stations'
import type { Localized } from '@/content/types'
import { PROFESSIONS_CARD_ANCHOR } from '@/lib/ai/professions/limits'

export const PROFESSIONS_STATION_ID = 'un-oficio-un-plugin'

export const PROFESSIONS_EVIDENCE_TEXT: Readonly<Record<'oficio-respuesta' | 'oficio-costo' | 'oficio-mcp', Localized>> = {
  'oficio-respuesta': {
    es: 'La pregunta y la respuesta de Despacho con sus piezas citadas, o la entrada de Obra extraída con su validación (049).',
    en: 'The Despacho question and answer with its cited pieces, or the extracted Obra entry with its validation (049).',
  },
  'oficio-costo': {
    es: 'El costo del caso de la ficha de producto, con las horas marcadas como supuesto (049).',
    en: 'The cost per case from the product sheet, with the hours marked as an assumption (049).',
  },
  'oficio-mcp': {
    es: 'La línea claude mcp add para sumar el MCP del oficio a tu Claude Code (049).',
    en: 'The claude mcp add line to add the trade’s MCP server to your Claude Code (049).',
  },
}

export const professionsStation: RouteStation = {
  id: PROFESSIONS_STATION_ID,
  proof: 2,
  title: { es: 'Un oficio, un plugin: la abogada y el ingeniero', en: 'One trade, one plugin: the lawyer and the engineer' },
  minutes: 2,
  steps: [
    {
      es: 'Abre la tarjeta «Oficios con agente» y elige un oficio: Despacho, para una abogada, u Obra, para un ingeniero estructural.',
      en: 'Open the "Trades with an agent" card and pick a trade: Despacho, for a lawyer, or Obra, for a structural engineer.',
    },
    {
      es: 'Haz una pregunta sugerida en Despacho y mira las piezas citadas, o elige una entrada de Obra y mira sus conversiones a metros y su validación.',
      en: 'Ask a suggested question in Despacho and look at the cited pieces, or pick an Obra entry and look at its conversions to meters and its validation.',
    },
    {
      es: 'Abre la ficha con las horas y el costo por caso, y copia la línea para conectar el MCP del oficio a tu Claude Code.',
      en: 'Open the sheet with the hours and the cost per case, and copy the line to connect the trade’s MCP server to your Claude Code.',
    },
  ],
  href: `/ai-lab#${PROFESSIONS_CARD_ANCHOR}`,
  evidence: ['oficio-respuesta', 'oficio-costo', 'oficio-mcp'],
  spec: '049',
}

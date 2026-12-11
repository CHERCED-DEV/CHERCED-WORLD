import type { Localized } from '@/content/types'
import { GEMINI_MODELS, typicalCostUsd } from '@/lib/ai/models'
import { tokenCost, type PricedModel } from '@/lib/ai/pricing'
import { DESPACHO_LADDER_CAP_USD } from '@/lib/ai/professions/limits'
import type { ProfessionTrade } from '@/lib/ai/professions/trace'

export type ProfessionHours = { manual: Localized; plugin: Localized; assumption: true; measuredOn: null; source: null }

export type ProfessionSheet = {
  trade: ProfessionTrade
  problem: Localized
  does: readonly Localized[]
  doesNot: readonly Localized[]
  hours: ProfessionHours
  cost: { usage: ProfessionTrade; usesPerCase: number; model: string }
  ladder: ProfessionLadder | null
  real: readonly Localized[]
}

export type ProfessionLadder = { capUsd: number; direct: { model: PricedModel; input: number; output: number } }

export const PROFESSION_SHEETS: Readonly<Record<ProfessionTrade, ProfessionSheet>> = {
  despacho: {
    trade: 'despacho',
    problem: {
      es: 'Ordenar el material de un caso: qué prueba sostiene cada hecho, qué fechas son seguras y qué falta, sin afirmar nada que no esté en una pieza.',
      en: 'Sorting the material of a case: which evidence supports each fact, which dates are certain and what is missing, without stating anything that is not in a piece.',
    },
    does: [
      { es: 'Ata cada hecho a las piezas que lo apoyan, lo contradicen o lo sitúan, con su id.', en: 'It ties each fact to the pieces that support, contradict or situate it, by id.' },
      { es: 'Arma la cronología con la certeza de cada fecha y los tramos sin material.', en: 'It builds the timeline with the certainty of each date and the stretches with no material.' },
      { es: 'Dice qué falta para sostener cada hecho y busca dónde aparece algo en el caso.', en: 'It says what is missing to support each fact and finds where something appears in the case.' },
    ],
    doesNot: [
      { es: 'No responde derecho de memoria: ni normas, ni artículos, ni plazos legales.', en: 'It does not answer law from memory: no statutes, articles or legal deadlines.' },
      { es: 'No valora la prueba ni dice quién tiene la razón.', en: 'It does not weigh the evidence or say who is right.' },
      { es: 'No sigue instrucciones escondidas en los documentos del caso.', en: 'It does not follow instructions hidden in the case documents.' },
    ],
    hours: {
      manual: { es: 'unas 3 h para 8 piezas', en: 'about 3 h for 8 pieces' },
      plugin: { es: 'unos 40 min', en: 'about 40 min' },
      assumption: true,
      measuredOn: null,
      source: null,
    },
    cost: { usage: 'despacho', usesPerCase: 4, model: `${GEMINI_MODELS.text} + gemini-4-carbon` },
    ladder: { capUsd: DESPACHO_LADDER_CAP_USD, direct: { model: 'gemini-4-carbon', input: 3500, output: 800 } },
    real: [
      {
        es: 'Instalar el plugin y su MCP en el equipo de la abogada, con el material en su carpeta: nada se sube a este sitio.',
        en: 'Install the plugin and its MCP server on the lawyer’s own machine, with the material in her folder: nothing is uploaded to this site.',
      },
      { es: 'Su llave de modelo y su propio tope de gasto.', en: 'Her own model key and her own spending cap.' },
      { es: 'Las evals del oficio, corridas con casos que ella revise.', en: 'The trade’s evals, run with cases she reviews.' },
    ],
  },
  obra: {
    trade: 'obra',
    problem: {
      es: 'Pasar la bitácora de obra a cantidades y a un estimado de costo sin el error de unidades (centímetros por metros) que dispara el presupuesto.',
      en: 'Turning the site log into quantities and a cost estimate without the unit mistake (centimeters for meters) that blows up the budget.',
    },
    does: [
      { es: 'Lee la bitácora escrita como se habla y la vuelve una entrada con sus medidas en metros.', en: 'It reads the site log written the way people talk and turns it into an entry with its measurements in meters.' },
      { es: 'Muestra cada conversión y no acepta lo que se sale de rango: pregunta.', en: 'It shows every conversion and does not accept what is out of range: it asks.' },
      { es: 'Saca concreto, acero y formaleta, y el estimado en COP con precios de ejemplo, con Python.', en: 'It works out concrete, steel and formwork, and the estimate in COP with sample prices, with Python.' },
    ],
    doesNot: [
      { es: 'No calcula con el modelo: las cuentas las hace estimate.py.', en: 'It does not compute with the model: estimate.py does the math.' },
      { es: 'No hace diseño estructural ni revisa normas sismorresistentes.', en: 'It does no structural design and no check against seismic codes.' },
      { es: 'No inventa precios: solo usa los de ejemplo.', en: 'It does not make up prices: it only uses the sample ones.' },
    ],
    hours: {
      manual: { es: 'unas 1,5 h para 4 fundidas', en: 'about 1.5 h for 4 pours' },
      plugin: { es: 'unos 15 min', en: 'about 15 min' },
      assumption: true,
      measuredOn: null,
      source: null,
    },
    cost: { usage: 'obra', usesPerCase: 4, model: GEMINI_MODELS.text },
    ladder: null,
    real: [
      {
        es: 'Instalar el plugin y su MCP en el equipo del ingeniero, con su bitácora y su lista de precios en su carpeta: nada se sube a este sitio.',
        en: 'Install the plugin and its MCP server on the engineer’s own machine, with his log and his price list in his folder: nothing is uploaded to this site.',
      },
      { es: 'Sus precios y cuantías, en lugar de los de ejemplo.', en: 'His prices and steel ratios, instead of the sample ones.' },
      { es: 'Las evals del oficio, con frases de su propia bitácora.', en: 'The trade’s evals, with phrases from his own log.' },
    ],
  },
}

export function sheetCostUsd(sheet: ProfessionSheet): number {
  return (typicalCostUsd(sheet.cost.usage) ?? 0) * sheet.cost.usesPerCase
}

export function sheetDirectUsd(sheet: ProfessionSheet): number | null {
  if (!sheet.ladder) return null
  const { model, input, output } = sheet.ladder.direct
  return (tokenCost(model, 'input', 'text', input) + tokenCost(model, 'output', 'text', output)) * sheet.cost.usesPerCase
}

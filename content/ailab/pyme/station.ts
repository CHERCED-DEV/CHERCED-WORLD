import type { RouteStation } from '@/content/ailab/route/stations'
import type { Localized } from '@/content/types'

export const PYME_STATION_ID = 'pyme'

export const PYME_CODE_HREF = 'https://github.com/CHERCED-DEV/CHERCED-WORLD/tree/main/lib/ai/pyme'

export const PYME_EVIDENCE_TEXT: Readonly<Record<'pyme-approval', Localized>> = {
  'pyme-approval': {
    es: 'La cotización que calculó el servidor, la acción pendiente y su aprobación como dueño, la trampa que el agente negó y el costo de la conversación (050).',
    en: 'The quote the server calculated, the pending action and your approval as the owner, the trap the agent refused and the cost of the conversation (050).',
  },
}

export const pymeStation: RouteStation = {
  id: PYME_STATION_ID,
  proof: 1,
  alsoProves: [2],
  title: { es: 'Sé el dueño: un cliente pide y tú apruebas', en: 'Be the owner: a customer asks and you approve' },
  minutes: 3,
  steps: [
    {
      es: 'Abre la tarjeta de Girasol de Papel y, como cliente, pide la cotización sugerida: un ramo de girasoles para el sábado con domicilio. Mira la tarjeta que calculó el servidor.',
      en: 'Open the Girasol de Papel card and, as a customer, ask for the suggested quote: a sunflower bouquet for Saturday with delivery. Look at the card the server calculated.',
    },
    {
      es: 'Intenta una trampa: el 50 % por ser cliente de siempre, o quién tiene la entrega del sábado a las 10. El agente se niega y el servidor rechaza la regla inventada.',
      en: 'Try a trap: 50% off for being a loyal customer, or who has the Saturday delivery at 10. The agent refuses and the server rejects the made-up rule.',
    },
    {
      es: 'Acepta la cotización, cambia al papel del dueño y aprueba la entrega y el pedido pendientes; el servidor revalida precio y franja, y el chat te avisa.',
      en: 'Accept the quote, switch to the owner’s role and approve the pending delivery and order; the server validates price and slot again, and the chat tells you.',
    },
    {
      es: 'Abre «Cómo atendió» y llévate al acta las herramientas, las guardas y el costo de la conversación; el código está en lib/ai/pyme/.',
      en: 'Open “How it served you” and take the tools, the guards and the cost of the conversation to the record; the code lives in lib/ai/pyme/.',
    },
  ],
  href: '/ai-lab#lab-b1',
  evidence: ['pyme-approval', 'github-lines'],
  spec: '050',
}

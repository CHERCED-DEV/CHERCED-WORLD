import type { RouteStation } from '@/content/ailab/route/stations'
import type { Localized } from '@/content/types'

export const PIZARRA_STATION_ID = 'pizarra'

export const PIZARRA_CODE_HREF = 'https://github.com/CHERCED-DEV/CHERCED-WORLD/tree/main/lib/ailab/pizarra'

export const PIZARRA_EVIDENCE_TEXT: Readonly<Record<'pizarra-conflicts', Localized>> = {
  'pizarra-conflicts': {
    es: 'Los contadores de los dos modos con la misma semilla (escrituras perdidas sin versiones y cero con versiones) y un 409 leído en la caja de cristal: la versión que mandó el agente, la que tenía la API y si mezcló o cedió (053).',
    en: 'The counters of both modes with the same seed (lost writes without versions and zero with versions) and a 409 read in the glass box: the version the agent sent, the one the API had and whether it merged or yielded (053).',
  },
}

export const pizarraStation: RouteStation = {
  id: PIZARRA_STATION_ID,
  proof: 1,
  alsoProves: [3],
  title: { es: 'Tres agentes, una pizarra: el 409 a la vista', en: 'Three agents, one whiteboard: the 409 in plain sight' },
  minutes: 2,
  steps: [
    {
      es: 'Abre la pizarra multiagente y reprodúcela sin versiones: cuenta las escrituras que la API confirmó y que ya no están, tachadas con quién las borró.',
      en: 'Open the multi-agent whiteboard and play it without versions: count the writes the API confirmed that are gone, struck out with who erased them.',
    },
    {
      es: 'Cambia a «Con versiones» con la misma semilla y reprodúcela: cero escrituras perdidas, y los 409 y el 412 a la vista.',
      en: 'Switch to “With versions” with the same seed and play it: zero lost writes, with the 409s and the 412 in plain sight.',
    },
    {
      es: 'Reinicia y avanza paso a paso hasta el primer 409: qué versión mandó el agente en If-Match, cuál tenía la API y si mezcló su aporte o cedió.',
      en: 'Reset and step through to the first 409: which version the agent sent in If-Match, which one the API had and whether it merged its contribution or yielded.',
    },
    {
      es: 'Copia el bloque «Para pegar» y abre el código de la API y de los agentes en lib/ailab/pizarra/.',
      en: 'Copy the “To paste” block and open the code of the API and the agents in lib/ailab/pizarra/.',
    },
  ],
  href: '/ai-lab#lab-a14',
  evidence: ['pizarra-conflicts', 'github-lines'],
  spec: '053',
}

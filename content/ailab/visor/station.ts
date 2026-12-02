import type { RouteStation } from '@/content/ailab/route/stations'
import type { Localized } from '@/content/types'

export const VISOR_STATION_ID = 'visor-html'

export const VISOR_CODE_HREF = 'https://github.com/CHERCED-DEV/CHERCED-WORLD/tree/main/lib/ailab/visor'

export const VISOR_EVIDENCE_TEXT: Readonly<Record<'visor-attack', Localized>> = {
  'visor-attack': {
    es: 'El ataque que elegiste en la galería, lo que quitó el saneador y la comprobación de que el visor no tiene permisos y el título de la página no cambió (054).',
    en: 'The attack you picked in the gallery, what the sanitizer removed and the check that the viewer has no permissions and the page title did not change (054).',
  },
}

export const visorStation: RouteStation = {
  id: VISOR_STATION_ID,
  proof: 3,
  alsoProves: [1],
  title: { es: 'Rómpelo con HTML: un visor donde no corre nada', en: 'Break it with HTML: a viewer where nothing runs' },
  minutes: 3,
  steps: [
    {
      es: 'Abre la tarjeta «De captura a componentes» y, en el visor seguro, elige un ataque de la galería: un script, un onerror o un formulario que exfiltra.',
      en: 'Open the “From screenshot to components” card and, in the safe viewer, pick an attack from the gallery: a script, an onerror or a form that exfiltrates.',
    },
    {
      es: 'Mira lo que quitó el saneador y abre la caja de cristal: el sandbox sin permisos, la CSP directiva por directiva y el peso del documento.',
      en: 'Look at what the sanitizer removed and open the glass box: the sandbox with no permissions, the CSP directive by directive and the document size.',
    },
    {
      es: 'Pega el HTML que te dio otra IA, o un ataque tuyo, y míralo en el mismo visor; no sale de tu navegador.',
      en: 'Paste the HTML another AI gave you, or an attack of your own, and see it in the same viewer; it never leaves your browser.',
    },
    {
      es: 'Analiza la captura de ejemplo y descarga el borrador HTML que sale del árbol, sin modelo; el código está en lib/ailab/visor/.',
      en: 'Analyze the sample screenshot and download the HTML draft that comes out of the tree, with no model; the code lives in lib/ailab/visor/.',
    },
  ],
  href: '/ai-lab#lab-a8',
  evidence: ['visor-attack', 'github-lines'],
  spec: '054',
}

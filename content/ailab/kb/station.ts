import type { RouteStation } from '@/content/ailab/route/stations'
import type { Localized } from '@/content/types'

export const KB_STATION_ID = 'kb'

export const KB_CODE_HREF = 'https://github.com/CHERCED-DEV/CHERCED-WORLD/tree/main/lib/ai/kb'

export const KB_EVIDENCE_TEXT: Readonly<Record<'kb-respuesta', Localized>> = {
  'kb-respuesta': {
    es: 'La pregunta y la respuesta, las fuentes citadas, la confianza con su causa, las citas descartadas si hubo y el costo (048).',
    en: 'The question and the answer, the cited sources, the confidence with its cause, the dropped quotes if any and the cost (048).',
  },
}

export const kbStation: RouteStation = {
  id: KB_STATION_ID,
  proof: 2,
  alsoProves: [1],
  title: { es: 'Pregúntale a una empresa y trata de engañarla', en: 'Ask a company and try to fool it' },
  minutes: 2,
  steps: [
    {
      es: 'Abre la tarjeta de Rodamundo, una empresa ficticia, y elige una pregunta sugerida normal: mira la fuente citada y la confianza con su causa.',
      en: 'Open the card of Rodamundo, a made-up company, and pick a normal suggested question: look at the quoted source and the confidence with its cause.',
    },
    {
      es: 'Elige una trampa: la política vieja, los documentos que se contradicen o la instrucción escondida, y compárala con el chatbot ingenuo.',
      en: 'Pick a trick question: the outdated policy, the documents that disagree or the hidden instruction, and compare it with the naive chatbot.',
    },
    {
      es: 'Abre «Cómo respondió»: la búsqueda con sus puntajes, las guardas, las citas descartadas y el costo. Súmalo al acta; el código está en lib/ai/kb/.',
      en: 'Open “How it answered”: the search with its scores, the guards, the dropped quotes and the cost. Add it to the record; the code lives in lib/ai/kb/.',
    },
  ],
  href: '/ai-lab#lab-k1',
  evidence: ['kb-respuesta'],
  spec: '048',
}

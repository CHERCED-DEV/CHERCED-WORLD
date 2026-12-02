import type { RouteStation } from '@/content/ailab/route/stations'
import type { Localized } from '@/content/types'
import { FABRICA_PATH } from '@/lib/fabrica/paths'

export const FABRICA_STATION_ID = 'asi-se-construye'

export const FABRICA_EVIDENCE_TEXT: Readonly<Record<'fabrica-olas' | 'fabrica-cotejo', Localized>> = {
  'fabrica-olas': {
    es: 'La línea de tiempo de las olas: cada base congelada y cada integración con su fecha y su commit, sacadas de git (052).',
    en: 'The timeline of the waves: each frozen base and each integration with its date and commit, taken from git (052).',
  },
  'fabrica-cotejo': {
    es: 'Lo que Cotejo encuentra en las specs del propio sitio, con un hallazgo abierto en su línea de GitHub (052).',
    en: 'What Cotejo finds in the site’s own specs, with one finding opened at its line on GitHub (052).',
  },
}

export const fabricaStation: RouteStation = {
  id: FABRICA_STATION_ID,
  proof: 4,
  alsoProves: [3],
  title: { es: 'Así se construye: el método a la vista', en: 'How it is built: the method in plain sight' },
  minutes: 2,
  steps: [
    {
      es: 'Abre «Así se construye» y sigue el diagrama: del pedido a la spec, mi aprobación con mis palabras, la base congelada, las líneas en paralelo, la integración y la verificación antes de dev y de main.',
      en: 'Open "How it is built" and follow the diagram: from request to spec, my approval in my own words, the frozen base, the parallel lanes, the integration and the checks before dev and main.',
    },
    {
      es: 'Mira la línea de tiempo de las olas: cada base congelada y cada integración salen de las etiquetas y los merges de git, con su fecha.',
      en: 'Look at the timeline of the waves: each frozen base and each integration comes from git tags and merges, with its date.',
    },
    {
      es: 'Baja a Cotejo sobre las specs del sitio: cuántos hallazgos tiene cada una, y abre un ejemplo en su línea de GitHub.',
      en: 'Scroll to Cotejo on the site’s specs: how many findings each one has, and open an example at its line on GitHub.',
    },
  ],
  href: FABRICA_PATH,
  evidence: ['fabrica-olas', 'fabrica-cotejo'],
  spec: '052',
}

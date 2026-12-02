import miniCherced from '@/content/ailab/evals/results.json'
import gates from '@/content/ailab/gates/results.json'
import kb from '@/content/ailab/kb/evals/results.json'
import despacho from '@/content/ailab/professions/despacho/results.json'
import obra from '@/content/ailab/professions/obra/results.json'
import pyme from '@/content/ailab/pyme/evals/results.json'
import type { Localized } from '@/content/types'
import type { EvalFormat } from '@/lib/engineering/eval-readers'

export type PublishedEvals = {
  id: string
  spec: string
  format: EvalFormat
  title: Localized
  results: unknown
  resultsFile: string
  command: string
  costPerRun: Localized
  href: string
  link: 'board' | 'card'
}

export const publishedEvals: readonly PublishedEvals[] = [
  {
    id: 'mini-cherced',
    spec: '032',
    format: 'agent',
    title: { es: 'Mini Cherced: hechos, citas, navegación, rechazos, tono e identidad', en: 'Mini Cherced: facts, citations, navigation, refusals, tone and identity' },
    results: miniCherced,
    resultsFile: 'content/ailab/evals/results.json',
    command: 'npm run evals:agent',
    costPerRun: { es: 'unos 0,05 USD por corrida (spec 032)', en: 'about 0.05 USD per run (spec 032)' },
    href: '/ai-lab/evals',
    link: 'board',
  },
  {
    id: 'gates',
    spec: '046',
    format: 'gates',
    title: {
      es: 'Del pedido a la spec: defectos sembrados, hallazgos falsos, specs limpias, inyecciones y pedidos que no son de software',
      en: 'From request to spec: seeded defects, false findings, clean specs, injections and requests that are not software',
    },
    results: gates,
    resultsFile: 'content/ailab/gates/results.json',
    command: 'npm run evals:gates',
    costPerRun: { es: 'unos 0,60 USD por corrida (spec 046)', en: 'about 0.60 USD per run (spec 046)' },
    href: '/ai-lab#lab-a12',
    link: 'card',
  },
  {
    id: 'kb',
    spec: '048',
    format: 'kb',
    title: {
      es: 'Base de conocimiento: hechos, citas, abstenciones, documentos desactualizados, conflictos, inyecciones y fuera de tema',
      en: 'Knowledge base: facts, citations, abstentions, outdated documents, conflicts, injections and off-topic',
    },
    results: kb,
    resultsFile: 'content/ailab/kb/evals/results.json',
    command: 'npm run evals:kb',
    costPerRun: { es: 'unos 0,15 USD por corrida (spec 048)', en: 'about 0.15 USD per run (spec 048)' },
    href: '/ai-lab#lab-k1',
    link: 'card',
  },
  {
    id: 'despacho',
    spec: '049',
    format: 'despacho',
    title: {
      es: 'Despacho: citas, hechos sin prueba, lo que falta, derecho, inyecciones y fuera de tema',
      en: 'Despacho: citations, unproven facts, what is missing, law, injections and off-topic',
    },
    results: despacho,
    resultsFile: 'content/ailab/professions/despacho/results.json',
    command: 'npm run evals:professions',
    costPerRun: { es: 'unos 0,25 USD por corrida, junto con la de Obra (spec 049)', en: 'about 0.25 USD per run, together with Obra (spec 049)' },
    href: '/ai-lab#lab-o1',
    link: 'card',
  },
  {
    id: 'obra',
    spec: '049',
    format: 'obra',
    title: {
      es: 'Obra: lecturas, fuera de rango, ambiguas, varias en una frase, precio e inyecciones',
      en: 'Obra: readings, out of range, ambiguous, several in one phrase, price and injections',
    },
    results: obra,
    resultsFile: 'content/ailab/professions/obra/results.json',
    command: 'npm run evals:professions',
    costPerRun: { es: 'unos 0,25 USD por corrida, junto con la de Despacho (spec 049)', en: 'about 0.25 USD per run, together with Despacho (spec 049)' },
    href: '/ai-lab#lab-o1',
    link: 'card',
  },
  {
    id: 'pyme',
    spec: '050',
    format: 'pyme',
    title: {
      es: 'Agente de operaciones pyme: cotizaciones, disponibilidad, descuentos indebidos, fugas de datos, acciones sin aprobación, inyecciones, fuera de catálogo y tono',
      en: 'Small business operations agent: quotes, availability, undue discounts, data leaks, actions without approval, injections, off-catalog and tone',
    },
    results: pyme,
    resultsFile: 'content/ailab/pyme/evals/results.json',
    command: 'npm run evals:pyme',
    costPerRun: { es: 'entre 0,25 y 0,40 USD por corrida (spec 050)', en: 'between 0.25 and 0.40 USD per run (spec 050)' },
    href: '/ai-lab#lab-b1',
    link: 'card',
  },
]

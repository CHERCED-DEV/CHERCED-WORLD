import { describe, expect, it, vi } from 'vitest'

vi.setConfig({ testTimeout: 60_000 })

vi.mock('@/content/posts/registry', async () => {
  const { registryFromDisk } = await import('../l5/support/mdx-registry')
  return { postRegistry: registryFromDisk() }
})

const { labCatalog } = await import('@/content/ailab/catalog')
const { firstSentence, intentOf, isLabCardRoute, simulatorQuery, simulatorReply } = await import('@/lib/ai/agent/simulator')
const { createToolRunner, SEARCH_TOOL } = await import('@/lib/ai/agent/tools')
const { buildSearchIndex } = await import('@/lib/search/build-index')

type Lang = 'es' | 'en'

const indexes = { es: await buildSearchIndex('es'), en: await buildSearchIndex('en') }

async function simulate(lang: Lang, question: string) {
  const index = indexes[lang]
  const run = createToolRunner({ lang, index: async () => index, navigate: () => {} })
  const { effect } = await run({ id: 'local', name: SEARCH_TOOL, args: { consulta: simulatorQuery(question) } })
  if (effect?.kind !== 'search') throw new Error('sin búsqueda')
  return { effect, reply: simulatorReply(lang, question, effect.hits, index.facts) }
}

const card = (id: string) => labCatalog.find((experiment) => experiment.id === id)!

describe('el simulador busca como lo haría el modelo (058, FR-5814)', () => {
  it('quita las palabras de relleno de los dos idiomas y deja las que importan', () => {
    expect(simulatorQuery('¿Qué es Cotejo?')).toBe('cotejo')
    expect(simulatorQuery('What is Cotejo?')).toBe('cotejo')
    expect(simulatorQuery('Llévame a la pizarra multiagente')).toBe('pizarra multiagente')
    expect(simulatorQuery('¿Cómo funciona la escalera de costo?')).toBe('escalera costo')
    expect(simulatorQuery('tell me about the cost ladder')).toBe('cost ladder')
  })

  it('si la pregunta es solo relleno, busca con la pregunta tal cual', () => {
    expect(simulatorQuery('  ¿Qué es?  ')).toBe('¿Qué es?')
    expect(simulatorQuery('what is it about?')).toBe('what is it about?')
  })

  it('una pregunta sobre un experimento es de búsqueda, no de una intención fija', () => {
    for (const question of ['¿Qué es Cotejo?', 'What is Cotejo?', '¿Cómo funciona la pizarra multiagente?', 'Llévame a la escalera de costo']) expect(intentOf(question), question).toBe('search')
  })
})

describe('el simulador presenta la tarjeta y ofrece llevar (058, FR-5815, FR-5816, SC-5806)', () => {
  it('«¿qué es Cotejo?» busca «cotejo», encuentra la A11 y la presenta como experimento del AI Lab', async () => {
    const { effect, reply } = await simulate('es', '¿qué es Cotejo?')
    expect(effect.query).toBe('cotejo')
    expect(effect.hits[0]?.ruta).toBe('/es/ai-lab#lab-a11')
    expect(reply.open).toBeNull()
    expect(reply.text).toBe(`"${card('A11').title.es}" es un experimento del AI Lab. ${firstSentence(effect.hits[0]!.texto)} ¿Te llevo a su tarjeta?`)
    expect(reply.text).toContain(firstSentence(card('A11').summary.es))
  })

  it('en inglés también', async () => {
    const { effect, reply } = await simulate('en', 'What is Cotejo?')
    expect(effect.hits[0]?.ruta).toBe('/en/ai-lab#lab-a11')
    expect(reply.text.startsWith(`"${card('A11').title.en}" is an AI Lab experiment. `)).toBe(true)
    expect(reply.text.endsWith('Want me to take you to its card?')).toBe(true)
  })

  it('«llévame a la pizarra multiagente» abre la tarjeta A14', async () => {
    const { reply } = await simulate('es', 'Llévame a la pizarra multiagente')
    expect(reply).toEqual({ text: `Te llevo a la tarjeta de "${card('A14').title.es}" en el AI Lab.`, open: '/es/ai-lab#lab-a14' })
    const english = await simulate('en', 'Take me to the multi-agent whiteboard')
    expect(english.reply.open).toBe('/en/ai-lab#lab-a14')
  })

  it('un resultado que no es tarjeta se responde como antes', async () => {
    const { effect, reply } = await simulate('es', 'así se construye')
    expect(effect.hits[0]?.ruta).toBe('/es/asi-se-construye')
    expect(isLabCardRoute(effect.hits[0]!.ruta)).toBe(false)
    expect(reply.text.startsWith('Encontré "Así se construye"')).toBe(true)
  })

  it('reconoce solo el ancla de una tarjeta', () => {
    expect(isLabCardRoute('/es/ai-lab#lab-a11')).toBe(true)
    expect(isLabCardRoute('/en/ai-lab#lab-v5')).toBe(true)
    expect(isLabCardRoute('/es/ai-lab')).toBe(false)
    expect(isLabCardRoute('/es/aboutMe#lobe-architecture')).toBe(false)
  })
})

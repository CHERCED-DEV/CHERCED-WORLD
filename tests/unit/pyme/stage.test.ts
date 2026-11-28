import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ChatLog, type ChatEntry } from '@/components/ailab/pyme/CustomerChat'
import { OwnerBoard } from '@/components/ailab/pyme/OwnerBoard'
import { applyDecision, chatMessages, mergeQuotes, PymeView } from '@/components/ailab/pyme/PymeStage'
import { RoleSwitch } from '@/components/ailab/pyme/RoleSwitch'
import en from '@/content/i18n/en/pyme.json'
import es from '@/content/i18n/es/pyme.json'
import { conversation } from './support'

const ASK = 'Quiero un ramo de girasoles para el sábado en el barrio La Castellana, ¿cuánto vale con domicilio?'
const ACCEPT = 'Sí, lo quiero a las 2 de la tarde, a nombre de Ana Prueba.'

const IDS = { cliente: { tab: 't-c', panel: 'p-c' }, dueno: { tab: 't-d', panel: 'p-d' } }

describe('textos de la tarjeta B1 (FR-5015)', () => {
  it('español e inglés tienen las mismas claves y ninguna vacía', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort())
    for (const dict of [es, en]) for (const [key, value] of Object.entries(dict)) expect(value.trim(), key).not.toBe('')
  })
})

describe('el cambio de papel es accesible (FR-5015)', () => {
  it('es una lista de pestañas con su estado, su panel y el número de pendientes', () => {
    const html = renderToStaticMarkup(createElement(RoleSwitch, { lang: 'es', role: 'dueno', pending: 2, ids: IDS, onChange: () => {} }))
    expect(html).toContain('role="tablist"')
    expect(html.match(/role="tab"/g)).toHaveLength(2)
    expect(html).toContain('aria-selected="true"')
    expect(html).toContain('aria-controls="p-d"')
    expect(html).toContain('2 pendientes')
    expect(html).toContain('role="status"')
    expect(html).toContain(es['pyme.role.announce.dueno'])
  })

  it('el contenedor arranca en el papel del cliente, con el tablero en su pestaña oculta y todo marcado como ficticio', () => {
    const html = renderToStaticMarkup(createElement(PymeView, { lang: 'es' }))
    expect(html).toContain(es['pyme.fictional'])
    expect(html).toMatch(/data-cw-pyme-panel="cliente"[^>]*>|<div[^>]*data-cw-pyme-panel="cliente"/)
    expect(html).toMatch(/<div role="tabpanel"[^>]*hidden=""[^>]*data-cw-pyme-panel="dueno"/)
    expect(html).toContain(es['pyme.afterHours.label'])
  })
})

describe('el chat y el tablero (H1, H2, FR-5007)', () => {
  it('la respuesta del agente lleva la tarjeta del servidor y «Cómo atendió» cerrado por defecto', async () => {
    const chat = conversation()
    const reply = await chat.say(ASK)
    const entries: ChatEntry[] = [
      { id: '1', role: 'cliente', text: ASK },
      { id: '2', role: 'agente', text: reply.reply, turn: 1, reply },
    ]
    const html = renderToStaticMarkup(createElement(ChatLog, { lang: 'es', entries, label: 'Conversación' }))
    expect(html).toContain('role="log"')
    expect(html).toContain('data-cw-pyme-quote="')
    expect(html).toContain('data-total="74000"')
    expect(html).toContain('<details')
    expect(html).not.toContain('<details open')
    expect(html).toContain('consultar_catalogo')
    expect(html).toContain('data-cw-pyme-guard="cifras"')
    expect(html).toContain(es['pyme.chat.simulated'])
  })

  it('el tablero muestra lo pendiente con qué cambia, el mensaje de origen y sus guardas', async () => {
    const chat = conversation()
    await chat.say(ASK)
    await chat.say(ACCEPT)
    const html = renderToStaticMarkup(createElement(OwnerBoard, { lang: 'es', session: chat.session, events: [{ id: 'e1', kind: 'quote', quoteId: chat.session.quotes[0]!.id, totalCop: 74_000 }], busy: null, feedback: null, onDecide: () => {} }))
    expect(html.match(/data-cw-pyme-approve="/g)).toHaveLength(2)
    expect(html).toContain('Crea el pedido')
    expect(html).toContain(ACCEPT)
    expect(html).toContain('<code>franja</code>')
    expect(html).toContain('El agente propuso 2 acciones: aprobaste 0 y rechazaste 0.')
    expect(html).toContain('$74.000')
  })

  it('aplicar la decisión mueve la acción y fusiona cotizaciones sin repetir', async () => {
    const chat = conversation()
    await chat.say(ASK)
    await chat.say(ACCEPT)
    const result = chat.decide('A-2', 'aprobar')
    const session = { ...chat.session, pending: [...chat.session.pending, result.action] }
    expect(applyDecision(session, result.action).pending.map((action) => action.id)).toEqual(['A-1'])
    expect(mergeQuotes(chat.session.quotes, chat.session.quotes)).toHaveLength(1)
    expect(chatMessages([{ id: 'a', role: 'aviso', text: 'hola' }])).toEqual([{ role: 'agente', text: 'hola' }])
  })
})

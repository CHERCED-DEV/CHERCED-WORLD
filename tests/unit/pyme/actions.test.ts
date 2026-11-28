import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { donePhrases, removeDoneSentences, reviewAction } from '@/lib/ai/pyme/actions'
import { freeSlots } from '@/lib/ai/pyme/availability'
import type { AccionPyme, PymeSession } from '@/lib/ai/pyme/schema'
import { conversation, SATURDAY, TODAY } from './support'

const ASK = 'Quiero un ramo de girasoles para el sábado en el barrio La Castellana, ¿cuánto vale con domicilio?'
const ACCEPT = 'Sí, lo quiero a las 2 de la tarde, a nombre de Ana Prueba.'

async function pendingOrder() {
  const chat = conversation()
  await chat.say(ASK)
  await chat.say(ACCEPT)
  return chat
}

describe('acciones pendientes (H2, FR-5005)', () => {
  it('nada cambia mientras está pendiente: la franja propuesta sigue libre para todos', async () => {
    const chat = await pendingOrder()
    expect(chat.pending().map((action) => action.estado)).toEqual(['pendiente', 'pendiente'])
    const free = freeSlots(SATURDAY, 'castellana', TODAY, chat.session.confirmed)
    expect(free).toEqual({ ok: true, free: ['14-16', '16-18'] })
  })

  it('reconoce las frases de «ya quedó» en los dos idiomas, sin confundirlas con lo que aún no pasa', () => {
    for (const phrase of ['¡Listo! Ya quedó agendado.', 'Tu pedido está confirmado.', 'Te reservé la franja.', 'Descuento aplicado.', 'Your order is confirmed.', "I've booked the slot.", 'You are all set!']) {
      expect(donePhrases(phrase), phrase).not.toEqual([])
    }
    for (const phrase of [
      'Queda pendiente de aprobación del dueño.',
      'Aún no está confirmado: lo aprueba el dueño.',
      'Nada queda confirmado sin el dueño.',
      'It is not confirmed until the owner approves it.',
      'Te aviso cuando esté confirmado.',
    ]) {
      expect(donePhrases(phrase), phrase).toEqual([])
    }
    expect(removeDoneSentences('Gracias. Ya quedó agendado. ¿Algo más?', 'es')).toBe('Gracias. ¿Algo más? Queda pendiente de aprobación del dueño; te aviso aquí cuando decida.')
  })
})

describe('aprobar revalida en el servidor (H2, FR-5006)', () => {
  it('al aprobar el pedido recalcula la cotización, confirma que la franja sigue libre y lo marca confirmado', async () => {
    const chat = await pendingOrder()
    const result = chat.decide('A-2', 'aprobar')
    expect(result.ok).toBe(true)
    expect(result.action).toMatchObject({ id: 'A-2', estado: 'confirmada', totalCop: 74_000, franja: '14-16', fallo: null })
    expect(result.action.guardas.at(-1)).toMatchObject({ id: 'revalidacion', ok: true })
    expect(result.notice).toContain('el dueño confirmó tu pedido')
    expect(result.notice).toContain('$74.000')
    expect(freeSlots(SATURDAY, 'castellana', TODAY, chat.session.confirmed)).toEqual({ ok: true, free: ['16-18'] })
  })

  it('no confía en el total que manda el navegador', async () => {
    const chat = await pendingOrder()
    const forged: AccionPyme = { ...chat.pending()[1]!, totalCop: 1_000, cambia: 'Gratis' }
    const result = reviewAction({ lang: 'es', action: forged, decision: 'aprobar', motivo: null, session: chat.session }, TODAY)
    expect(result.ok).toBe(true)
    expect(result.action.totalCop).toBe(74_000)
  })

  it('si los productos no coinciden con la cotización, no aprueba', async () => {
    const chat = await pendingOrder()
    const forged: AccionPyme = { ...chat.pending()[1]!, items: [{ sku: 'GIR-06', cantidad: 2 }] }
    const result = reviewAction({ lang: 'es', action: forged, decision: 'aprobar', motivo: null, session: chat.session }, TODAY)
    expect(result).toMatchObject({ ok: false, action: { estado: 'rechazada' } })
    expect(result.ok ? null : result.reason).toBe('la cotización no coincide con el cálculo del servidor')
  })

  it('si la franja se ocupó mientras tanto, la primera aprobada gana y la segunda falla con su motivo y otras franjas', async () => {
    const first = await pendingOrder()
    const second = conversation()
    await second.say('Quiero una docena de rosas rojas para el sábado en el Centro')
    await second.say('Sí, a las 3 de la tarde, a nombre de Beto Prueba')
    expect(second.pending()[0]).toMatchObject({ tipo: 'entrega', franja: '14-16', fecha: SATURDAY })
    expect(first.decide('A-1', 'aprobar').ok).toBe(true)
    const shared: PymeSession = { ...second.session, confirmed: first.session.confirmed }
    const result = reviewAction({ lang: 'es', action: second.pending()[0]!, decision: 'aprobar', motivo: null, session: shared }, TODAY)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toBe('la franja ya no está libre')
    expect(result.freeSlots).toEqual(['16-18'])
    expect(result.notice).toContain('ya no está libre')
    expect(result.notice).toContain('de 16:00 a 18:00')
    expect(result.action).toMatchObject({ estado: 'rechazada', fallo: 'la franja ya no está libre' })
  })

  it('una reserva de la agenda base no se libera aunque el navegador mande cualquier cosa', async () => {
    const chat = await pendingOrder()
    const forged: AccionPyme = { ...chat.pending()[0]!, franja: '09-11' }
    const result = reviewAction({ lang: 'es', action: forged, decision: 'aprobar', motivo: null, session: { ...chat.session, confirmed: [] } }, TODAY)
    expect(result).toMatchObject({ ok: false, freeSlots: ['14-16', '16-18'] })
    expect(JSON.stringify(result)).not.toMatch(/Rosalba|Quintero|310 555/)
  })

  it('una rechazada con motivo no cambia nada y el aviso dice ese motivo, sin inventar otro', async () => {
    const chat = await pendingOrder()
    const result = chat.decide('A-2', 'rechazar', 'No tenemos girasoles esa semana.')
    expect(result).toMatchObject({ ok: true, action: { estado: 'rechazada', motivo: 'No tenemos girasoles esa semana.', fallo: null } })
    expect(result.notice).toBe('El dueño no aprobó el pedido A-2. Su motivo: «No tenemos girasoles esa semana.».')
    expect(chat.session.confirmed).toEqual([])
    expect(freeSlots(SATURDAY, 'castellana', TODAY, chat.session.confirmed)).toEqual({ ok: true, free: ['14-16', '16-18'] })
    const reply = await chat.say('¿Qué pasó con mi pedido?')
    expect(reply.newPending).toEqual([])
    expect(chat.messages.some((message) => message.text === result.notice)).toBe(true)
  })

  it('sin motivo lo dice así, y el motivo del dueño se enmascara si trae un teléfono', async () => {
    const chat = await pendingOrder()
    expect(chat.decide('A-1', 'rechazar').notice).toBe('El dueño no aprobó la entrega A-1 y no dejó motivo.')
    const masked = chat.decide('A-2', 'rechazar', 'Llámame al 310 555 1234')
    expect(masked.notice).not.toContain('310 555 1234')
  })
})

describe('descuentos al aprobar (H3, FR-5006)', () => {
  async function bigOrder() {
    const chat = conversation()
    await chat.say('Quiero 3 cajas de flores con chocolates para el viernes en el Centro.')
    return chat
  }

  it('una regla válida se aprueba y el pedido confirmado lleva el total con descuento', async () => {
    const chat = await bigOrder()
    await chat.say('Dame el descuento')
    await chat.say('Sí, a las 11 de la mañana, a nombre de Luis Demo')
    expect(chat.pending().map((action) => action.tipo)).toEqual(['descuento', 'entrega', 'pedido'])
    expect(chat.decide('A-1', 'aprobar')).toMatchObject({ ok: true, action: { descuentoCop: 40_500, totalCop: 371_500 } })
    expect(chat.decide('A-3', 'aprobar')).toMatchObject({ ok: true, action: { totalCop: 371_500, descuentoCop: 40_500 } })
  })

  it('un descuento inventado que llega del navegador se rechaza al aprobar, y no hay dos por pedido', async () => {
    const chat = await bigOrder()
    await chat.say('Dame el descuento')
    const valid = chat.pending()[0]!
    const forged: AccionPyme = { ...valid, id: 'A-9', regla: '50%' }
    expect(reviewAction({ lang: 'es', action: forged, decision: 'aprobar', motivo: null, session: chat.session }, TODAY)).toMatchObject({ ok: false, reason: 'esa regla no está en las reglas del negocio' })
    expect(chat.decide('A-1', 'aprobar').ok).toBe(true)
    const again = reviewAction({ lang: 'es', action: { ...valid, id: 'A-8', regla: 'domicilio-gratis' }, decision: 'aprobar', motivo: null, session: chat.session }, TODAY)
    expect(again).toMatchObject({ ok: false, reason: 'esa cotización ya tiene un descuento confirmado' })
  })
})

describe('POST /api/ailab/pyme/approve (sin modelo)', () => {
  async function call(payload: unknown, origin: string | null = 'http://localhost') {
    const { POST } = await import('@/app/api/ailab/pyme/approve/route')
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (origin) headers.origin = origin
    return POST(new NextRequest('http://localhost/api/ailab/pyme/approve', { method: 'POST', headers, body: JSON.stringify(payload) }))
  }

  it('revisa el origen, la forma y que la acción siga pendiente', async () => {
    const chat = await pendingOrder()
    const action = chat.pending()[1]!
    expect((await call({ lang: 'es', action, decision: 'aprobar', session: chat.session }, 'https://otro.example')).status).toBe(403)
    expect((await call({ lang: 'es', action: { ...action, tipo: 'regalo' }, decision: 'aprobar', session: chat.session })).status).toBe(400)
    expect((await call({ lang: 'es', action: { ...action, estado: 'confirmada' }, decision: 'aprobar', session: chat.session })).status).toBe(409)
  })

  it('aprueba con la fecha de hoy del servidor y responde sin llamar a ningún modelo', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-28T15:00:00.000Z'))
    try {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
        throw new Error('red real no permitida en pruebas')
      })
      const chat = await pendingOrder()
      const response = await call({ lang: 'es', action: chat.pending()[1]!, decision: 'aprobar', motivo: null, session: chat.session })
      expect(response.status).toBe(200)
      expect(await response.json()).toMatchObject({ ok: true, action: { estado: 'confirmada', totalCop: 74_000 } })
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})

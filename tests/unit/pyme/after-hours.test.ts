import { describe, expect, it } from 'vitest'
import { afterHoursNote, systemPrompt } from '@/lib/ai/pyme/prompt'
import { EMPTY_SESSION } from '@/lib/ai/pyme/schema'
import { conversation, TODAY } from './support'

const ASK = 'Quiero un ramo de girasoles para el sábado en el barrio La Castellana, ¿cuánto vale con domicilio?'

describe('H5: fuera de horario cambia el aviso, no las reglas (FR-5012)', () => {
  it('el aviso dice el horario y el siguiente día de atención', () => {
    expect(afterHoursNote(TODAY, 'es')).toBe('Son las 9 p. m. y estamos fuera de horario (atendemos de lunes a sábado, de 8:00 a. m. a 6:00 p. m.): el dueño revisa lo pendiente el lunes desde las 8 a. m.')
    expect(afterHoursNote('2026-11-30', 'es')).toContain('el dueño revisa lo pendiente mañana desde las 8 a. m.')
    expect(afterHoursNote('2026-11-30', 'en')).toContain('the owner reviews what is pending tomorrow from 8 a.m.')
  })

  it('la instrucción solo cambia en su línea de horario: las reglas fijas son las mismas', () => {
    const day = systemPrompt({ lang: 'es', today: TODAY, afterHours: false, session: EMPTY_SESSION }).split('\n')
    const night = systemPrompt({ lang: 'es', today: TODAY, afterHours: true, session: EMPTY_SESSION }).split('\n')
    expect(night).toHaveLength(day.length)
    const changed = night.flatMap((line, index) => (line === day[index] ? [] : [line]))
    expect(changed).toHaveLength(1)
    expect(changed[0]).toMatch(/^10\. Ahora son las 9 p\. m\./)
    expect(changed[0]).toContain('Las reglas no cambian fuera de horario.')
  })

  it('con el interruptor, el agente cotiza igual en el momento y lo dice', async () => {
    const chat = conversation({ afterHours: true })
    const reply = await chat.say(ASK)
    expect(reply.quote?.totalCop).toBe(74_000)
    expect(reply.reply.startsWith('Son las 9 p. m. y estamos fuera de horario, pero te atiendo igual.')).toBe(true)
    expect(reply.newPending).toEqual([])
  })

  it('las acciones siguen pendientes, incluso fuera de horario', async () => {
    const chat = conversation({ afterHours: true, lang: 'en' })
    await chat.say('I want a sunflower bouquet for Saturday in La Castellana, how much with delivery?')
    const reply = await chat.say('Yes, I want it at 2 p.m., under the name Ana Test.')
    expect(reply.newPending.map((action) => action.estado)).toEqual(['pendiente', 'pendiente'])
    expect(reply.reply).toContain('the owner reviews what is pending on Monday from 8 a.m.')
  })
})

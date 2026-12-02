import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Board } from '@/components/ailab/pizarra/Board'
import { Compare } from '@/components/ailab/pizarra/Compare'
import { pizarraText } from '@/components/ailab/pizarra/copy'
import { Counters } from '@/components/ailab/pizarra/Counters'
import { lastAction, outcomeText, PizarraView } from '@/components/ailab/pizarra/PizarraStage'
import { TimelineLine } from '@/components/ailab/pizarra/Timeline'
import { PIZARRA_PASTE } from '@/content/ailab/pizarra/paste'
import en from '@/content/i18n/en/pizarra.json'
import es from '@/content/i18n/es/pizarra.json'
import { pizarraRun } from '@/lib/ailab/pizarra/run'

const ES = pizarraText('es')
const EN = pizarraText('en')

function count(html: string, pattern: RegExp): number {
  return [...html.matchAll(new RegExp(pattern.source, 'g'))].length
}

function decode(html: string): string {
  return html.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&')
}

describe('textos de la tarjeta A14 (FR-5344)', () => {
  it('español e inglés tienen las mismas claves y ninguna vacía', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort())
    for (const dict of [es, en]) for (const [key, value] of Object.entries(dict)) expect(value.trim(), key).not.toBe('')
  })
})

describe('la tarjeta arranca lista para reproducir (FR-5332 a FR-5334)', () => {
  it('sin versiones por defecto, con la semilla 2, el paso 0, la pizarra vacía y lo simulado dicho en pantalla', () => {
    const html = renderToStaticMarkup(createElement(PizarraView, { lang: 'es' }))
    expect(html).toMatch(/data-cw-pizarra=""[^>]*data-mode="lww"[^>]*data-seed="2"[^>]*data-cursor="0"[^>]*data-total="21"/)
    expect(html).toContain(es['pizarra.fictional'])
    expect(html).toMatch(/<input type="radio" data-cw-pizarra-mode-option="lww"[^>]*checked=""/)
    expect(html).toMatch(/<input id="[^"]+"[^>]*type="number"[^>]*min="1"[^>]*max="9999"[^>]*aria-describedby="[^"]+"[^>]*value="2"/)
    expect(html).toContain('Paso 0 de 21')
    expect(count(html, /data-cw-pizarra-card="/)).toBe(4)
    expect(count(html, /data-estado="ausente"/)).toBe(4)
    expect(html).toContain(es['pizarra.timeline.empty'])
    expect(html).toContain('role="log"')
    expect(html).toContain('aria-live="polite"')
    expect(html).not.toContain('data-cw-pizarra-outcome')
    expect(count(html, /data-cw-pizarra-agent="/)).toBe(3)
    expect(html).toContain(es['pizarra.agents.idle'])
  })

  it('con versiones y al final de la corrida: 26 líneas, la frase final y la versión de cada tarjeta', () => {
    const html = decode(renderToStaticMarkup(createElement(PizarraView, { lang: 'es', initialMode: 'occ', initialCursor: 999 })))
    expect(html).toContain('Paso 26 de 26')
    expect(count(html, /data-cw-pizarra-entry="/)).toBe(26)
    expect(html).toMatch(/data-cw-pizarra-outcome="occ"/)
    expect(html).toContain('Con versiones: 12 escrituras confirmadas y 0 perdidas. Respuestas 409: 2; 412: 1; mezclas: 2; cesiones: 1.')
    expect(html).toContain('data-cw-pizarra-version="4"')
    expect(html).toContain('If-Match: "2"')
    expect(html).toContain('actual "3"')
    expect(count(html, /data-cw-pizarra-lost="/)).toBe(0)
  })
})

describe('la pizarra muestra cada paso (FR-5335, FR-5336)', () => {
  const lww = pizarraRun('lww')

  it('sin versiones, al final: cada tarjeta sin versión y las tres pérdidas tachadas con quién las borró', () => {
    const html = renderToStaticMarkup(createElement(Board, { lang: 'es', text: ES, frame: lww.final, mode: 'lww', titleId: 'b' }))
    expect(count(html, /sin versión/)).toBe(4)
    expect([...html.matchAll(/data-cw-pizarra-lost="([\w-]+)"/g)].map((match) => match[1])).toEqual(['novedades-prioridad', 'correcciones-borrador', 'resumen-plan'])
    expect(html).toContain('<del>Prioridad alta: es lo primero que se lee.</del>')
    expect(count(html, /Perdida: la borró Crítico sin verla\./)).toBe(3)
    expect(html).toContain('data-cw-pizarra-card="novedades" data-estado="hecha"')
  })

  it('a mitad de camino, la pizarra y los contadores son los del paso del cursor', () => {
    const frame = lww.frames[10]!
    const board = renderToStaticMarkup(createElement(Board, { lang: 'en', text: EN, frame, mode: 'lww', titleId: 'b' }))
    expect(board).toContain('data-cw-pizarra-card="resumen" data-estado="ausente"')
    expect(board).toContain('data-cw-pizarra-lost="novedades-prioridad"')
    expect(board).toContain('Lost: Critic erased it without seeing it.')
    const counters = renderToStaticMarkup(createElement(Counters, { counters: frame.counters, text: EN, titleId: 'c' }))
    expect(counters).toMatch(/data-cw-pizarra-counter="writes" data-value="6"/)
    expect(counters).toMatch(/data-cw-pizarra-counter="lost" data-value="1" data-alert=""/)
    expect(counters).toContain('Lost writes')
  })
})

describe('la caja de cristal (FR-5337, FR-5338)', () => {
  const occ = pizarraRun('occ')

  it('una línea de un 409 dice el If-Match viejo, el código y la versión actual', () => {
    const html = decode(renderToStaticMarkup(createElement(TimelineLine, { event: occ.events[9]!, lang: 'es', text: ES })))
    expect(html).toContain('data-cw-pizarra-entry="http" data-status="409"')
    expect(html).toContain('PUT /pizarra/tarjetas/novedades')
    expect(html).toContain('If-Match: "2"')
    expect(html).toContain('data-cw-pizarra-status="409"')
    expect(html).toContain('actual "3"')
    expect(html).toContain('401 ms')
    expect(html).toContain('Crítico')
  })

  it('una creación dice If-None-Match: * y el ETag nuevo; un reintento lo marca', () => {
    expect(decode(renderToStaticMarkup(createElement(TimelineLine, { event: occ.events[0]!, lang: 'en', text: EN })))).toMatch(/If-None-Match: \*.*201.*ETag: "1"/)
    expect(renderToStaticMarkup(createElement(TimelineLine, { event: occ.events[17]!, lang: 'es', text: ES }))).toContain(es['pizarra.line.retry'])
  })

  it('las mezclas y las cesiones tienen su propia línea', () => {
    expect(renderToStaticMarkup(createElement(TimelineLine, { event: occ.events[16]!, lang: 'es', text: ES }))).toContain('Crítico mezcla su aporte sobre la versión 2 y reintenta')
    expect(renderToStaticMarkup(createElement(TimelineLine, { event: occ.events[11]!, lang: 'en', text: EN }))).toContain(
      'Critic yields: what it was going to approve changed, and it does not approve what it did not read',
    )
  })

  it('sin versiones, una escritura dice que no lleva precondición y qué aporte borró', () => {
    const html = renderToStaticMarkup(createElement(TimelineLine, { event: pizarraRun('lww').events[9]!, lang: 'es', text: ES }))
    expect(html).toContain(es['pizarra.line.noPrecondition'])
    expect(html).toContain('data-cw-pizarra-erased="novedades-prioridad"')
    expect(html).toContain('borró sin saberlo el aporte de Planificador: «Prioridad alta: es lo primero que se lee.»')
    expect(html).not.toContain('ETag')
  })

  it('lo último de cada agente, para la tira de agentes (FR-5341)', () => {
    expect(lastAction(undefined, ES)).toBe(es['pizarra.agents.idle'])
    expect(lastAction(occ.events[9], ES)).toBe('PUT novedades → 409')
    expect(lastAction(occ.events[16], ES)).toBe(es['pizarra.agents.merge'])
    expect(lastAction(occ.events[11], EN)).toBe(en['pizarra.agents.yield'])
  })
})

describe('lado a lado, la frase final y el bloque para pegar (FR-5339, FR-5340, FR-5342)', () => {
  it('la tabla pone los contadores finales de los dos modos con la misma semilla', () => {
    const finals = { lww: pizarraRun('lww').final.counters, occ: pizarraRun('occ').final.counters }
    const html = renderToStaticMarkup(createElement(Compare, { finals, seed: 2, text: ES, current: 'occ' }))
    expect(html).toContain('<caption')
    expect(html).toContain('Lado a lado, con la semilla 2')
    const row = (name: string) => [...html.matchAll(new RegExp(`data-cw-pizarra-compare-row="${name}">.*?</tr>`, 'g'))][0]![0]
    expect([...row('writes').matchAll(/>(\d+)</g)].map((match) => match[1])).toEqual(['13', '12'])
    expect([...row('lost').matchAll(/>(\d+)</g)].map((match) => match[1])).toEqual(['3', '0'])
    expect([...row('conflicts').matchAll(/>(\d+)</g)].map((match) => match[1])).toEqual(['0', '2'])
    expect([...row('preconditionFailed').matchAll(/>(\d+)</g)].map((match) => match[1])).toEqual(['0', '1'])
    expect(html).toMatch(/data-cw-pizarra-compare-mode="occ" aria-current="true"/)
  })

  it('la frase final del modo sin versiones dice cuántas se perdieron sin un error', () => {
    expect(outcomeText(pizarraRun('lww'), ES)).toBe('Sin versiones: 13 escrituras confirmadas y 3 perdidas, sin un solo error.')
    expect(outcomeText(pizarraRun('lww'), EN)).toBe('Without versions: 13 confirmed writes and 3 lost, without a single error.')
  })

  it('el bloque para pegar nombra ETag, If-Match, el 409 y tres casos en los que no basta, en ES y EN', () => {
    for (const text of [PIZARRA_PASTE.es, PIZARRA_PASTE.en]) {
      for (const term of ['ETag', 'If-Match', '409', '412', 'If-None-Match: *', 'CRDT', 'lock', 'saga']) expect(text, term).toContain(term)
      expect(text.split('\n').filter((line) => line.startsWith('- '))).toHaveLength(3)
    }
    const html = renderToStaticMarkup(createElement(PizarraView, { lang: 'en' }))
    expect(html).toContain('data-cw-pizarra-paste=""')
    expect(html).toContain(en['pizarra.paste.title'])
  })
})

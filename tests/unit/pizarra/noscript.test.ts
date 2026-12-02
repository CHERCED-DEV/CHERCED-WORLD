import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PizarraNoscript } from '@/components/ailab/pizarra/PizarraNoscript'
import en from '@/content/i18n/en/pizarra.json'
import es from '@/content/i18n/es/pizarra.json'

function decode(html: string): string {
  return html.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&')
}

describe('sin JavaScript, la A14 trae la idea y una corrida estática (FR-5343, SC-5309)', () => {
  it.each([
    ['es', es],
    ['en', en],
  ] as const)('%s: título con la semilla, lo simulado, las dos ideas, la tabla y el bloque para pegar', (lang, copy) => {
    const html = decode(renderToStaticMarkup(createElement(PizarraNoscript, { lang })))
    expect(html).toContain(copy['pizarra.noscript.title'].replace('{seed}', '2'))
    expect(html).toContain(copy['pizarra.fictional'])
    expect(html).toContain(copy['pizarra.noscript.lww'])
    expect(html).toContain(copy['pizarra.noscript.occ'])
    expect(html).toContain('data-cw-pizarra-compare=""')
    expect(html).toMatch(/data-cw-pizarra-compare-row="lost">.*?>3<\/td>.*?>0<\/td>/)
    expect(html).toContain('data-cw-pizarra-paste-text=""')
    expect(html).not.toContain('<button')
    expect(html).not.toContain('role="log"')
  })

  it('el primer choque de cada modo, con la lectura vieja, lo que pasó en el medio y cómo terminó', () => {
    const html = decode(renderToStaticMarkup(createElement(PizarraNoscript, { lang: 'es' })))
    const part = (mode: string) => html.slice(html.indexOf(`data-cw-pizarra-excerpt="${mode}"`), html.indexOf('</ol>', html.indexOf(`data-cw-pizarra-excerpt="${mode}"`)))
    expect(part('lww')).toContain('El primer choque: Sin versiones')
    expect([...part('lww').matchAll(/data-cw-pizarra-entry="(\w+)"/g)].map((match) => match[1])).toEqual(['http', 'http', 'http'])
    expect(part('lww')).toContain('data-cw-pizarra-erased="novedades-prioridad"')
    expect(part('occ')).toContain('El primer choque: Con versiones')
    expect([...part('occ').matchAll(/data-status="(\d+)"/g)].map((match) => match[1])).toEqual(['200', '200', '409'])
    expect(part('occ')).toContain('If-Match: "2"')
    expect(part('occ')).toContain('data-cw-pizarra-yield="cambio"')
  })
})

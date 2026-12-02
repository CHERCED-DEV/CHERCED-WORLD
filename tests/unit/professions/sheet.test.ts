import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ProductSheet } from '@/components/ailab/professions/ProductSheet'
import { labNoscriptBlock } from '@/components/ailab/shell/LabPage'
import { labExperiment } from '@/content/ailab/catalog'
import { PROFESSION_SHEETS, sheetCostUsd } from '@/content/ailab/professions/sheets'
import { formatUsd } from '@/lib/ai/models'
import { PROFESSION_TRADES } from '@/lib/ai/professions/trace'

describe('la ficha de producto de cada oficio (FR-4915)', () => {
  it('es contenido versionado y se renderiza en el servidor, sin JavaScript (escenario H5.1)', () => {
    const source = readFileSync(join(process.cwd(), 'components/ailab/professions/ProductSheet.tsx'), 'utf8')
    expect(source).not.toMatch(/'use client'|useState|useEffect/)
    const html = renderToStaticMarkup(createElement(ProductSheet, { lang: 'es', trade: 'obra' }))
    expect(html).toContain(PROFESSION_SHEETS.obra.problem.es)
    expect(html).toContain('Supuesto ilustrativo: no son horas medidas con un cliente.')
    expect(html).toMatch(/Unos 0,01 USD \(unos COP 35\)/)
    expect(html).toContain('gemini-3.8-flash')
    expect(html).not.toContain('data-cw-professions-ladder')
    const en = renderToStaticMarkup(createElement(ProductSheet, { lang: 'en', trade: 'despacho' }))
    expect(en).toMatch(/About 0\.05 USD/)
    expect(en).toContain('Illustrative assumption')
    expect(en).toMatch(/data-cw-professions-ladder="">With the ladder: [^<]*a cap of 0\.06 USD per question[^<]*about 0\.12 USD per case/)
  })

  it('las horas son un supuesto marcado, sin fecha ni fuente hasta que el autor dé horas medidas (P-4902)', () => {
    for (const sheet of Object.values(PROFESSION_SHEETS)) {
      expect(sheet.hours).toMatchObject({ assumption: true, measuredOn: null, source: null })
      expect(sheet.does.length).toBeGreaterThanOrEqual(3)
      expect(sheet.doesNot.length).toBeGreaterThanOrEqual(2)
      expect(sheet.real[0]!.es).toMatch(/nada se sube a este sitio/)
    }
  })

  it('sin JavaScript, la tarjeta O1 del AI Lab trae la ficha completa de los dos oficios', () => {
    const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
    for (const lang of ['es', 'en'] as const) {
      const html = renderToStaticMarkup(createElement(Fragment, null, labNoscriptBlock('O1', lang)))
      expect([...html.matchAll(/data-cw-professions-sheet="(\w+)"/g)].map((match) => match[1])).toEqual([...PROFESSION_TRADES])
      for (const trade of PROFESSION_TRADES) {
        const sheet = PROFESSION_SHEETS[trade]
        for (const item of [sheet.problem, ...sheet.does, ...sheet.doesNot, sheet.hours.manual, sheet.hours.plugin, ...sheet.real]) expect(html).toContain(escape(item[lang]))
      }
      expect(html.match(/data-cw-professions-assumption=""/g)).toHaveLength(2)
      expect(html.match(/data-cw-professions-cost=""/g)).toHaveLength(2)
    }
    expect(labNoscriptBlock('A4', 'es')).toBeNull()
  })

  it('el costo por caso sale del uso típico del puerto y coincide con la spec y con la tarjeta O1', () => {
    expect(formatUsd(sheetCostUsd(PROFESSION_SHEETS.despacho), 'es')).toBe('0,05')
    expect(formatUsd(sheetCostUsd(PROFESSION_SHEETS.obra), 'es')).toBe('0,01')
    const card = labExperiment('O1').adrCards.at(-1)!
    for (const value of ['3 h', '40 min', '1,5 h', '15 min', '0,05 USD', '0,01 USD']) expect(card.why.es).toContain(value)
    expect(card.why.en).toContain('0.05 USD')
    expect(PROFESSION_SHEETS.despacho.hours.manual.es).toContain('3 h')
    expect(PROFESSION_SHEETS.obra.hours.plugin.es).toContain('15 min')
  })
})

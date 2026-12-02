import { describe, expect, it } from 'vitest'
import { visorDraftLabels } from '@/components/ailab/visor/copy'
import { draftFromShot, preorder } from '@/lib/ailab/visor/draft'
import { sanitizeHtml } from '@/lib/ailab/visor/sanitize'
import { shotSchema, shotTree, simulatedShot } from '@/lib/ai/shot/model'

const labels = visorDraftLabels('es')

const node = (id: string, padre = '', extra: Record<string, unknown> = {}) => ({
  id,
  nombre: id,
  pieza: 'button',
  padre,
  props: '',
  caja: { x: 1, y: 2, an: 4, al: 3 },
  ...extra,
})

describe('del árbol al borrador HTML (054, FR-5401 y FR-5402)', () => {
  it('una caja por nodo, en su lugar de la cuadrícula y en el orden del árbol', () => {
    const sample = simulatedShot('es')
    const html = draftFromShot(sample, { labels, width: 1280, height: 800 })
    const boxes = [...html.matchAll(/<div class="caja[^"]*" style="([^"]*)"[^>]*data-nodo="([^"]+)"><b>(\d+)<\/b>/g)]
    expect(boxes.map((match) => match[2])).toEqual(preorder(shotTree(sample)).map((item) => item.id))
    expect(boxes.map((match) => match[3])).toEqual(sample.nodos.map((_, index) => String(index + 1)))
    expect(boxes[0]![1]).toBe('grid-column:1 / span 32;grid-row:1 / span 5')
    expect(html).toContain('aspect-ratio:1280 / 800')
    expect(html).toContain('grid-template-columns:repeat(32,minmax(0,1fr))')
  })

  it('cada caja dice su nombre y su pieza, y la pieza nueva va marcada', () => {
    const html = draftFromShot(simulatedShot('es'), { labels })
    expect(html).toContain('<b>1</b>Encabezado <small>PanelHeader · módulo</small></div>')
    expect(html).toMatch(/<div class="caja nueva"[^>]*data-nodo="tabla"><b>8<\/b>Tabla de usuarios <small>pieza nueva<\/small><\/div>/)
    expect(html).toContain('aspect-ratio:16 / 10')
  })

  it('trae la leyenda con las props, el resumen y los huecos', () => {
    const sample = simulatedShot('es')
    const html = draftFromShot(sample, { labels })
    expect(html).toContain(`<h1>${labels.title}</h1>`)
    expect(html).toContain('columnas ordenables')
    expect([...html.matchAll(/<li[^>]*data-nodo=/g)]).toHaveLength(sample.nodos.length)
    expect(html).toContain('<strong>Tabla de datos.</strong>')
    expect(html).toContain('variant=&quot;ghost&quot; size=&quot;sm&quot;')
    const none = draftFromShot({ ...sample, huecos: [] }, { labels })
    expect(none).toContain(`<p>${labels.noGaps}</p>`)
  })

  it('escapa lo que escribió el modelo: nombres, props, ids, resumen y huecos', () => {
    const evil = shotSchema.parse({
      resumen: '<script>alert(1)</script>',
      nodos: [node('a', '', { nombre: '<img src=x onerror=alert(1)>', props: '"><script>alert(2)</script>' })],
      huecos: [{ que: '<b onclick="x()">', por_que: "'><iframe src=javascript:alert(3)>" }],
    })
    const html = draftFromShot(evil, { labels })
    expect(html).not.toContain('<script')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('<iframe')
    expect(html).not.toContain('<b onclick')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).toContain('title="&quot;&gt;&lt;script&gt;alert(2)&lt;/script&gt;"')
    expect(sanitizeHtml(html).removed).toEqual([])
  })

  it('el borrador de ejemplo pasa por el saneador sin perder nada (SC-5406)', () => {
    for (const lang of ['es', 'en'] as const) {
      const html = draftFromShot(simulatedShot(lang), { labels: visorDraftLabels(lang), width: 1024, height: 640 })
      const out = sanitizeHtml(html)
      expect(out.removed, lang).toEqual([])
      expect(out.html.replace(/\s+/g, ''), lang).toBe(html.replace(/\s+/g, ''))
    }
  })

  it('acota las cajas a la cuadrícula aunque lleguen fuera de rango', () => {
    const wild = { resumen: 'x', huecos: [], nodos: [{ ...node('a'), caja: { x: 40, y: -2, an: 99, al: Number.NaN } }] }
    expect(draftFromShot(wild as never, { labels })).toContain('grid-column:32 / span 1;grid-row:1 / span 1')
  })
})

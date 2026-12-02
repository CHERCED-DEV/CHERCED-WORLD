import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DraftPanel } from '@/components/ailab/visor/DraftPanel'
import { VisorFrame } from '@/components/ailab/visor/VisorFrame'
import { VisorGlass } from '@/components/ailab/visor/VisorGlass'
import { VisorLab } from '@/components/ailab/visor/VisorLab'
import { VisorNoscript } from '@/components/ailab/visor/VisorNoscript'
import { visorAttack, visorAttacks } from '@/content/ailab/visor/attacks'
import en from '@/content/i18n/en/visor.json'
import es from '@/content/i18n/es/visor.json'
import { VISOR_CSP, VISOR_CSP_META, VISOR_DENIED } from '@/lib/ailab/visor/document'
import { visorView } from '@/lib/ailab/visor/view'
import { simulatedShot } from '@/lib/ai/shot/model'

const render = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element)

const srcdoc = (html: string) => {
  const match = /srcDoc="([^"]*)"|srcdoc="([^"]*)"/i.exec(html)
  return (match?.[1] ?? match?.[2] ?? '').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
}

describe('el visor (054, FR-5407)', () => {
  it('es un iframe con sandbox vacío, el documento por srcdoc, su título y fuera del orden de Tab', () => {
    const html = render(createElement(VisorFrame, { doc: '<p>x</p>', title: 'Visor', kind: 'gallery' }))
    expect(html).toMatch(/^<iframe [^>]*sandbox=""/)
    expect(html).toContain('title="Visor"')
    expect(html).toContain('tabindex="-1"')
    expect(html).toMatch(/referrerpolicy="no-referrer"/i)
    expect(html).toContain('data-cw-visor-frame="gallery"')
    expect(srcdoc(html)).toBe('<p>x</p>')
    expect(html).not.toMatch(/allow-/)
  })
})

describe('la caja de cristal (054, FR-5410)', () => {
  it('agrupa lo quitado con su motivo y su extracto, y dice que el saneador y el sandbox se suman', () => {
    const view = visorView(visorAttack('css').html, { lang: 'es', title: 'css' })
    const html = render(createElement(VisorGlass, { lang: 'es', view }))
    expect([...html.matchAll(/data-cw-visor-removed-kind="([^"]+)" data-count="(\d+)"/g)].map((match) => [match[1], match[2]])).toEqual([
      ['css-url', '2'],
      ['css-import', '1'],
    ])
    expect(html).toContain(es['visor.reason.css-import'])
    expect(html).toContain('@import url(&quot;https://atacante.example/tema.css&quot;)')
    expect(html).toContain(es['visor.glass.sum'])
  })

  it('cuenta qué no permite el visor, la CSP directiva por directiva y el peso', () => {
    const view = visorView(visorAttack('script').html, { lang: 'en', title: 'script' })
    const html = render(createElement(VisorGlass, { lang: 'en', view }))
    expect([...html.matchAll(/data-cw-visor-deny="([^"]+)"/g)].map((match) => match[1])).toEqual([...VISOR_DENIED])
    expect(html).toContain(`data-cw-visor-csp="">${VISOR_CSP.replace(/'/g, '&#x27;')}</code>`)
    expect(html).toContain(en['visor.csp.form-action'])
    expect(html).toMatch(/data-cw-visor-weight="">What came in: [\d.,]+ kB · The viewer document: [\d.,]+ kB/)
    expect(html).toContain('&lt;p&gt;Tu pedido llega el sábado.&lt;/p&gt;')
  })

  it('sin nada que quitar, lo dice', () => {
    const html = render(createElement(VisorGlass, { lang: 'es', view: visorView('<p>hola</p>', { lang: 'es', title: 'x' }) }))
    expect(html).toContain('data-cw-visor-removed="none"')
    expect(html).toContain(es['visor.glass.none'])
  })
})

describe('la sección del visor en la A8 (054, FR-5411 y FR-5412)', () => {
  it('abre en la galería con el primer ataque ya saneado y deja el pegado listo', () => {
    const html = render(createElement(VisorLab, { lang: 'es' }))
    expect(html).toContain('data-cw-visor-lab="gallery"')
    expect([...html.matchAll(/data-cw-choice-value="([^"]+)"/g)].map((match) => match[1])).toEqual(['gallery', 'paste', ...visorAttacks.map((attack) => attack.id)])
    expect(html).toContain('data-cw-visor-attack="script"')
    const doc = srcdoc(html)
    expect(doc).toContain(VISOR_CSP_META)
    expect(doc).toContain('<p>Tu pedido llega el sábado.</p>')
    expect(doc).not.toContain('<script')
    expect(html).toContain('data-cw-visor-input=""')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-cw-visor-show=""/)
    expect(html).toContain('data-cw-visor-checks="pending"')
  })

  it('el borrador de la A8 se ve en el visor y se descarga', () => {
    const html = render(createElement(DraftPanel, { lang: 'en', result: simulatedShot('en'), width: 1024, height: 640 }))
    expect(html).toContain(en['visor.draft.title'])
    expect(html).toContain('data-cw-visor-frame="draft"')
    expect(html).toContain('data-cw-visor-download="draft"')
    expect(html).toContain('data-cw-visor-removed="none"')
    const doc = srcdoc(html)
    expect(doc).toContain(VISOR_CSP_META)
    expect(doc).toContain('aspect-ratio:1024 / 640')
    expect(doc).toContain('Users table')
  })
})

describe('sin JavaScript (054, FR-5415)', () => {
  it.each(['es', 'en'] as const)('%s: el borrador de ejemplo, saneado en el servidor, en el visor sin permisos, con los siete ataques', (lang) => {
    const html = render(createElement(VisorNoscript, { lang }))
    const dict = lang === 'es' ? es : en
    expect(html).toContain(dict['visor.noscript.body'])
    expect(html).toMatch(/<iframe [^>]*sandbox=""[^>]*data-cw-visor-frame="noscript"/)
    const doc = srcdoc(html)
    expect(doc).toContain(VISOR_CSP_META)
    expect(doc).toContain(simulatedShot(lang).nodos[0]!.nombre)
    expect([...html.matchAll(/data-cw-visor-noscript-attack="([^"]+)"/g)].map((match) => match[1])).toEqual(visorAttacks.map((attack) => attack.id))
    expect(html).toContain('data-cw-visor-removed-kind="script"')
    expect(html).toContain('data-cw-visor-removed-kind="css-import"')
  })
})

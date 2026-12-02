import { describe, expect, it } from 'vitest'
import { cssDanger, decodeCssEscapes, sanitizeCss } from '@/lib/ailab/visor/css'

const kinds = (css: string, mode: 'sheet' | 'inline' = 'sheet') => sanitizeCss(css, mode).removed.map((item) => item.kind)

describe('saneador de CSS (054, FR-5405 y FR-5406)', () => {
  it('quita el @import, aunque venga escapado o con comentarios', () => {
    expect(sanitizeCss('@import url("https://atacante.example/a.css"); p{color:red}', 'sheet')).toEqual({
      css: 'p{color:red}',
      removed: [{ kind: 'css-import', detail: '@import url("https://atacante.example/a.css")' }],
    })
    expect(kinds('@\\69mport "https://atacante.example/a.css";')).toEqual(['css-import'])
    expect(kinds('@im/**/port "x.css";')).toEqual(['css-import'])
  })

  it('quita la declaración con una url() externa y deja las demás de la regla', () => {
    expect(sanitizeCss('.a{color:red;background:url(https://atacante.example/p.png);padding:2px}', 'sheet').css).toBe('.a{color:red;padding:2px}')
    expect(kinds('.a{background:URL( "//atacante.example/p.png" )}')).toEqual(['css-url'])
    expect(kinds('.a{background:\\75 rl(https://atacante.example/p.png)}')).toEqual(['css-url'])
  })

  it('deja una url() con una imagen o una fuente en data:', () => {
    const css = '.a{background:url("data:image/png;base64,iVBOR")}@font-face{font-family:x;src:url(data:font/woff2;base64,AAAA)}'
    expect(sanitizeCss(css, 'sheet')).toEqual({ css, removed: [] })
  })

  it('quita el image-set() con una URL en texto', () => {
    expect(kinds('.a{background-image:image-set("https://atacante.example/p.png" 1x)}')).toEqual(['css-url'])
    expect(kinds('.a{background-image:image-set("data:image/png;base64,AA" 1x)}')).toEqual([])
  })

  it('quita lo que corría código en navegadores viejos', () => {
    expect(kinds('.a{width:expression(alert(1))}')).toEqual(['css-other'])
    expect(kinds('.a{behavior:url(x.htc)}')).toEqual(['css-other'])
    expect(kinds('.a{-moz-binding:url(x.xml#y)}')).toEqual(['css-other'])
  })

  it('revisa por dentro @media, @supports y @keyframes, y quita las reglas @ desconocidas', () => {
    const out = sanitizeCss('@media (min-width:600px){.a{color:red;background:url(https://atacante.example/x)}}@keyframes k{from{opacity:0}to{opacity:1}}@raro x{a:b}', 'sheet')
    expect(out.css).toBe('@media (min-width:600px){.a{color:red}}@keyframes k{from{opacity:0}to{opacity:1}}')
    expect(out.removed.map((item) => item.kind)).toEqual(['css-url', 'css-other'])
  })

  it('respeta comillas y paréntesis al partir las declaraciones', () => {
    expect(sanitizeCss('.a{content:"a;b}";color:red}', 'sheet').css).toBe('.a{content:"a;b}";color:red}')
    expect(sanitizeCss('.a{background:url(data:image/png;base64,AA);color:red}', 'sheet').css).toBe('.a{background:url(data:image/png;base64,AA);color:red}')
  })

  it('en un atributo style trabaja declaración por declaración y descarta los bloques', () => {
    expect(sanitizeCss("color:#050807; background-image:url('https://atacante.example/e.gif')", 'inline')).toEqual({
      css: 'color:#050807',
      removed: [{ kind: 'css-url', detail: "background-image:url('https://atacante.example/e.gif')" }],
    })
    expect(sanitizeCss('grid-column:2 / span 3;grid-row:1 / span 2', 'inline').css).toBe('grid-column:2 / span 3;grid-row:1 / span 2')
    expect(sanitizeCss('color:red; a{b:c}', 'inline').css).toBe('color:red')
  })

  it('decodifica los escapes de CSS para decidir', () => {
    expect(decodeCssEscapes('\\75 rl(')).toBe('url(')
    expect(decodeCssEscapes('\\@import')).toBe('@import')
    expect(cssDanger('background:\\000075rl(x)')).toBe('css-url')
    expect(cssDanger('color:red')).toBeNull()
  })
})

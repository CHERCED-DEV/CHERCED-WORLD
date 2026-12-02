import { describe, expect, it } from 'vitest'
import { decodeEntities, REPLACEMENT } from '@/lib/ailab/visor/entities'
import { escapeHtml } from '@/lib/ailab/visor/escape'
import { groupRemovals } from '@/lib/ailab/visor/types'
import { imageVerdict, isDangerousUrl, linkVerdict, urlScheme } from '@/lib/ailab/visor/url'

describe('escape de HTML (054, FR-5402)', () => {
  it('escapa los cinco caracteres que abren una etiqueta o cierran un atributo', () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')"> & más`)).toBe('&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt; &amp; más')
  })

  it('no toca el texto sin caracteres especiales', () => {
    expect(escapeHtml('Navegación lateral')).toBe('Navegación lateral')
  })
})

describe('referencias de caracteres (054, FR-5406)', () => {
  it('decodifica números decimales y hexadecimales, con o sin punto y coma', () => {
    expect(decodeEntities('jav&#x61;script&#58;')).toBe('javascript:')
    expect(decodeEntities('&#106&#97;')).toBe('ja')
  })

  it('decodifica las entidades con nombre que conoce y deja escritas las demás', () => {
    expect(decodeEntities('java&Tab;script&colon; &aacute; &noexiste;')).toBe('java\tscript: á &noexiste;')
  })

  it('cambia el código cero, los sustitutos y lo que pasa del rango por el carácter de reemplazo', () => {
    expect(decodeEntities('&#0;&#xD800;&#x110000;')).toBe(REPLACEMENT.repeat(3))
  })
})

describe('esquemas de URL (054, FR-5405 y FR-5406)', () => {
  it('lee el esquema sin importar mayúsculas, espacios, tabuladores ni controles', () => {
    expect(urlScheme('  JaVaScRiPt:alert(1)')).toBe('javascript')
    expect(urlScheme('jav\tascript:alert(1)')).toBe('javascript')
    expect(urlScheme('\u0001java\nscript:alert(1)')).toBe('javascript')
    expect(urlScheme('/ruta/relativa')).toBeNull()
    expect(urlScheme('#seccion')).toBeNull()
  })

  it('un enlace admite relativo, http, https, mailto y tel, y nada más', () => {
    for (const href of ['#arriba', '/es/ai-lab', 'https://example.com', 'http://example.com', 'mailto:hola@example.com', 'tel:+570000']) expect(linkVerdict(href), href).toBe('ok')
    for (const href of ['javascript:alert(1)', 'vbscript:msgbox(1)', 'data:text/html,<script>alert(1)</script>', 'file:///etc/passwd', 'blob:x']) expect(linkVerdict(href), href).toBe('blocked')
  })

  it('una imagen solo se ve si viene en data: de un tipo de imagen', () => {
    expect(imageVerdict('data:image/png;base64,iVBORw0KGgo=')).toBe('ok')
    expect(imageVerdict('data:image/svg+xml,%3Csvg%3E')).toBe('ok')
    expect(imageVerdict('https://atacante.example/pixel.png')).toBe('external')
    expect(imageVerdict('foto.png')).toBe('external')
    expect(imageVerdict('data:text/html,<p>')).toBe('blocked')
    expect(imageVerdict('javascript:alert(1)')).toBe('blocked')
  })

  it('una data: de imagen no es peligrosa; una data: de otro tipo sí', () => {
    expect(isDangerousUrl('data:image/gif;base64,R0lGOD')).toBe(false)
    expect(isDangerousUrl('data:application/javascript,alert(1)')).toBe(true)
  })
})

describe('agrupar lo quitado', () => {
  it('cuenta por motivo, en el orden de la lista, sin repetir extractos', () => {
    const groups = groupRemovals([
      { kind: 'handler', detail: 'onclick="x"' },
      { kind: 'script', detail: '<script>' },
      { kind: 'handler', detail: 'onclick="x"' },
    ])
    expect(groups).toEqual([
      { kind: 'script', count: 1, details: ['<script>'] },
      { kind: 'handler', count: 2, details: ['onclick="x"'] },
    ])
  })
})

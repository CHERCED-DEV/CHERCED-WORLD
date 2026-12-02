import { describe, expect, it } from 'vitest'
import { byteLength, VISOR_CSP, VISOR_CSP_META, VISOR_DENIED, VISOR_MAX_BYTES, VISOR_SANDBOX, visorDocument } from '@/lib/ailab/visor/document'
import { visorView } from '@/lib/ailab/visor/view'

describe('documento del visor (054, FR-5407 y FR-5408)', () => {
  it('la CSP no deja cargar nada de afuera, ni enviar formularios, ni cambiar la base', () => {
    expect(VISOR_CSP).toBe("default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'")
  })

  it('el sandbox va vacío: ningún permiso, tampoco scripts ni el mismo origen', () => {
    expect(VISOR_SANDBOX).toBe('')
    expect(VISOR_DENIED).toContain('allow-scripts')
    expect(VISOR_DENIED).toContain('allow-same-origin')
  })

  it('la CSP va en la primera meta del documento, antes de cualquier contenido', () => {
    const doc = visorDocument('<p>hola</p>', { lang: 'es', title: 'Borrador <x>' })
    expect(doc.startsWith('<!doctype html>')).toBe(true)
    expect(doc.indexOf(VISOR_CSP_META)).toBeGreaterThan(0)
    expect(doc.indexOf(VISOR_CSP_META)).toBeLessThan(doc.indexOf('<meta charset'))
    expect(doc.indexOf(VISOR_CSP_META)).toBeLessThan(doc.indexOf('<p>hola</p>'))
    expect(VISOR_CSP_META).toBe(`<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; img-src data:; font-src data:; form-action &#39;none&#39;; base-uri &#39;none&#39;">`)
    expect(doc).toContain('<title>Borrador &lt;x&gt;</title>')
    expect(doc).toContain('<html lang="es">')
    expect(doc).toContain('<meta name="referrer" content="no-referrer">')
  })

  it('la vista sanea, envuelve y pesa lo que entra y lo que sale', () => {
    const view = visorView('<p onclick="x()">ñ</p>', { lang: 'en', title: 'Vista' })
    expect(view.sanitized.html).toBe('<p>ñ</p>')
    expect(view.doc).toContain('<body><p>ñ</p></body>')
    expect(view.inputBytes).toBe(byteLength('<p onclick="x()">ñ</p>'))
    expect(view.docBytes).toBe(byteLength(view.doc))
  })

  it('mide en bytes UTF-8, con un tope de 50 KB', () => {
    expect(byteLength('ñ')).toBe(2)
    expect(byteLength('abc')).toBe(3)
    expect(VISOR_MAX_BYTES).toBe(50_000)
  })
})

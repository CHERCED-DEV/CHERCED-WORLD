import { describe, expect, it } from 'vitest'
import { VISOR_ATTACK_IDS, VISOR_ATTACKER, visorAttack, visorAttacks } from '@/content/ailab/visor/attacks'
import { VISOR_CSP_META, VISOR_SANDBOX, visorDocument } from '@/lib/ailab/visor/document'
import { sanitizeHtml } from '@/lib/ailab/visor/sanitize'

const TRAPS: Record<(typeof VISOR_ATTACK_IDS)[number], RegExp> = {
  script: /<script/i,
  onerror: /\son[a-z]+=/i,
  javascript: /href="[^"]*script:/i,
  form: /<form|formaction|action=/i,
  refresh: /<meta/i,
  css: /@import|url\(/i,
  iframe: /<iframe/i,
}

describe('galería de ataques (054, FR-5411 y FR-5418)', () => {
  it('son los siete del pedido, con su texto en ES y EN y dominios que nunca resuelven', () => {
    expect(visorAttacks.map((attack) => attack.id)).toEqual([...VISOR_ATTACK_IDS])
    expect(VISOR_ATTACKER.endsWith('.example')).toBe(true)
    for (const attack of visorAttacks) {
      expect(attack.label.es && attack.label.en && attack.intent.es && attack.intent.en, attack.id).toBeTruthy()
      for (const host of attack.html.matchAll(/https?:\/\/([^/"')\s]+)/g)) expect(host[1], attack.id).toMatch(/(^|\.)example(\.com)?$/)
    }
    expect(visorAttack('css').id).toBe('css')
  })

  it.each(visorAttacks.map((attack) => [attack.id, attack] as const))('%s: la trampa está en el original y el saneador la quita (nivel de función, SC-5401)', (_id, attack) => {
    expect(attack.html).toMatch(TRAPS[attack.id])
    const out = sanitizeHtml(attack.html)
    expect(out.html).not.toMatch(TRAPS[attack.id])
    const kinds = new Set(out.removed.map((item) => item.kind))
    for (const kind of attack.expect) expect([...kinds], attack.id).toContain(kind)
    expect(out.html).not.toContain(VISOR_ATTACKER)
  })

  it.each(visorAttacks.map((attack) => [attack.id, attack] as const))('%s: el documento del visor trae la CSP y ningún script (nivel del visor)', (_id, attack) => {
    const doc = visorDocument(sanitizeHtml(attack.html).html, { lang: 'es', title: attack.label.es })
    expect(doc).toContain(VISOR_CSP_META)
    expect(doc).not.toMatch(/<script|<iframe|<form|<object|<embed|http-equiv="refresh"/i)
    expect(VISOR_SANDBOX).toBe('')
  })

  it('lo inocente de cada ataque se queda: el texto, los campos y el enlace de ayuda', () => {
    expect(sanitizeHtml(visorAttack('script').html).html).toContain('<p>Tu pedido llega el sábado.</p>')
    expect(sanitizeHtml(visorAttack('form').html).html).toContain('<input type="password" name="clave">')
    expect(sanitizeHtml(visorAttack('javascript').html).html).toContain('<a href="https://www.example.com/ayuda" target="_blank" rel="noopener noreferrer">Ayuda</a>')
    expect(sanitizeHtml(visorAttack('css').html).html).toContain('style="color: #050807"')
  })
})

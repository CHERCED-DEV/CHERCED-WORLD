import { describe, expect, it } from 'vitest'
import { formatEtag, parseEtagVersion, parsePrecondition, strongMatch } from '@/lib/ailab/pizarra/etag'

describe('ETag fuerte de la pizarra (FR-5317)', () => {
  it('la versión viaja como un ETag fuerte entre comillas, y se lee de vuelta', () => {
    expect(formatEtag(1)).toBe('"1"')
    expect(formatEtag(42)).toBe('"42"')
    expect(parseEtagVersion('"3"')).toBe(3)
    for (const bad of [undefined, '3', 'W/"3"', '"0"', '"-1"', '"tres"', '""']) expect(parseEtagVersion(bad), String(bad)).toBeNull()
  })
})

describe('If-Match e If-None-Match (FR-5321, FR-5324)', () => {
  it('lee el comodín, una etiqueta, una lista y las débiles', () => {
    expect(parsePrecondition('*')).toEqual({ any: true })
    expect(parsePrecondition(' "3" ')).toEqual({ any: false, tags: [{ weak: false, opaque: '3' }] })
    expect(parsePrecondition('"7", W/"2"')).toEqual({
      any: false,
      tags: [
        { weak: false, opaque: '7' },
        { weak: true, opaque: '2' },
      ],
    })
  })

  it('rechaza lo mal formado: sin comillas, vacío, comillas sueltas o una lista rota', () => {
    for (const bad of ['3', '', '   ', '"3', 'W/3', '"3",', '"a"b"', '* , "1"']) expect(parsePrecondition(bad), bad).toBeNull()
  })

  it('la comparación es fuerte: una etiqueta débil nunca coincide', () => {
    expect(strongMatch(parsePrecondition('"2"')!, '"2"')).toBe(true)
    expect(strongMatch(parsePrecondition('"1"')!, '"2"')).toBe(false)
    expect(strongMatch(parsePrecondition('W/"2"')!, '"2"')).toBe(false)
    expect(strongMatch(parsePrecondition('"7", "2"')!, '"2"')).toBe(true)
    expect(strongMatch(parsePrecondition('*')!, '"9"')).toBe(true)
  })
})

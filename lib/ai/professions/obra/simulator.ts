import type { ObraDimension, ObraKind } from '@/content/ailab/showcases/obra'
import type { Locale } from '@/lib/i18n/config'
import type { ObraExtraction, ObraInputUnit, ObraRawDimension, ObraRawEntry } from './schema'

const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`

const UNIT = String.raw`(milimetros?|millimeters?|millimetres?|centimetros?|centimeters?|centimetres?|metros?|meters?|metres?|mm|cm|m)(?![a-z])`

const KIND_WORDS: ReadonlyArray<{ kind: ObraKind; pattern: string }> = [
  { kind: 'footing', pattern: 'zapatas?|footings?' },
  { kind: 'column', pattern: 'columnas?|columns?' },
  { kind: 'beam', pattern: 'vigas?|beams?' },
  { kind: 'slab', pattern: 'placas?|losas?|slabs?' },
]

const COUNT_WORDS: Readonly<Record<string, number>> = {
  un: 1,
  una: 1,
  a: 1,
  an: 1,
  one: 1,
  dos: 2,
  two: 2,
  tres: 3,
  three: 3,
  cuatro: 4,
  four: 4,
  cinco: 5,
  five: 5,
  seis: 6,
  six: 6,
  siete: 7,
  seven: 7,
  ocho: 8,
  eight: 8,
  nueve: 9,
  nine: 9,
  diez: 10,
  ten: 10,
}

const COUNT = String.raw`(\d+|${Object.keys(COUNT_WORDS).join('|')})`

const KIND = KIND_WORDS.map((item) => item.pattern).join('|')

const SPLIT = new RegExp(String.raw`\s*;\s*|\s+(?:y|and)\s+(?=(?:tambien\s+|also\s+)?(?:${COUNT})\s+(?:${KIND})\b)`, 'gu')

const KIND_PATTERN = new RegExp(String.raw`(?:${COUNT}\s+)?(${KIND})\b`, 'u')

const PAIR = new RegExp(String.raw`${NUMBER}\s*(?:${UNIT})?\s*(?:por|x|×|by)\s*${NUMBER}\s*(?:${UNIT})?`, 'gu')

const SINGLE_ES = new RegExp(String.raw`${NUMBER}\s*(?:${UNIT})?\s+de\s+(alto|altura|largo|espesor|ancho|base|fondo)\b`, 'gu')

const SINGLE_EN = new RegExp(String.raw`${NUMBER}\s*(?:${UNIT})?\s+(high|tall|long|thick|wide|deep)\b`, 'gu')

const PRICE = /(?:cuanto (?:vale|cuesta|valen|cuestan)|precio (?:de|del)|how much (?:is|does|are|do)|price of|cost of)\s+(.+?)(?:\s+cost)?\s*[?.!]*$/u

const LABEL_FIELD: Readonly<Record<ObraKind, Readonly<Record<string, ObraDimension>>>> = {
  footing: { largo: 'a', long: 'a', ancho: 'b', wide: 'b', alto: 'c', altura: 'c', high: 'c', tall: 'c', deep: 'c', thick: 'c', espesor: 'c' },
  column: { ancho: 'a', wide: 'a', fondo: 'b', deep: 'b', alto: 'c', altura: 'c', high: 'c', tall: 'c', largo: 'c', long: 'c' },
  beam: { base: 'a', ancho: 'a', wide: 'a', altura: 'b', alto: 'b', deep: 'b', high: 'b', fondo: 'b', largo: 'c', long: 'c' },
  slab: { largo: 'a', long: 'a', ancho: 'b', wide: 'b', espesor: 'c', thick: 'c', alto: 'c', high: 'c' },
}

function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

function number(text: string): number {
  return Number(text.replace(',', '.'))
}

function unitOf(text: string | undefined): ObraInputUnit | null {
  if (!text) return null
  if (text === 'mm' || text.startsWith('mili') || text.startsWith('milli')) return 'mm'
  if (text === 'cm' || text.startsWith('cent')) return 'cm'
  return 'm'
}

function kindOf(word: string): ObraKind | null {
  return KIND_WORDS.find((item) => new RegExp(`^(?:${item.pattern})$`, 'u').test(word))?.kind ?? null
}

function countOf(word: string | undefined): number | null {
  if (!word) return null
  if (/^\d+$/.test(word)) return Number(word)
  return COUNT_WORDS[word] ?? null
}

function pieces(folded: string): Array<[number, number]> {
  const out: Array<[number, number]> = []
  let start = 0
  for (const match of folded.matchAll(SPLIT)) {
    out.push([start, match.index])
    start = match.index + match[0].length
  }
  out.push([start, folded.length])
  return out.filter(([from, to]) => folded.slice(from, to).trim().length > 0)
}

function parseSegment(text: string, original: string): ObraRawEntry | null {
  const found = KIND_PATTERN.exec(text)
  if (!found) return null
  const kind = kindOf(found[2]!)
  const count = countOf(found[1])
  let rest = text.slice(0, found.index) + ' '.repeat(found[0].length) + text.slice(found.index + found[0].length)
  const dimensions: ObraRawDimension[] = []
  const said = (index: number, length: number) => original.slice(index, index + length).trim()
  const add = (field: ObraDimension, value: string, unit: ObraInputUnit | null, pair: boolean, quote: string) => {
    if (!dimensions.some((item) => item.field === field)) dimensions.push({ field, value: number(value), unit, pair, said: quote })
  }
  for (const match of rest.matchAll(PAIR)) {
    const [whole, first, firstUnit, second, secondUnit] = match
    const shared = unitOf(secondUnit) ?? unitOf(firstUnit)
    const quote = said(match.index, whole.length)
    add('a', first!, unitOf(firstUnit) ?? shared, true, quote)
    add('b', second!, unitOf(secondUnit) ?? shared, true, quote)
    rest = rest.slice(0, match.index) + ' '.repeat(whole.length) + rest.slice(match.index + whole.length)
  }
  for (const pattern of [SINGLE_ES, SINGLE_EN]) {
    for (const match of rest.matchAll(pattern)) {
      const [whole, value, unit, label] = match
      const field = kind ? LABEL_FIELD[kind][label!] : undefined
      if (field) add(field, value!, unitOf(unit), false, said(match.index, whole.length))
    }
  }
  return { kind, count, dimensions: dimensions.sort((x, y) => x.field.localeCompare(y.field)), said: original.trim() }
}

export function simulateObra(text: string, lang: Locale): ObraExtraction {
  void lang
  const original = text.trim()
  const folded = fold(original)
  const source = folded.length === original.length ? original : folded
  const price = PRICE.exec(folded.replace(/^¿/u, ''))
  const entries = pieces(folded)
    .map(([from, to]) => parseSegment(folded.slice(from, to), source.slice(from, to)))
    .filter((entry): entry is ObraRawEntry => entry !== null)
  return {
    entries,
    priceQuestion: price ? price[1]!.replace(/^(el|la|los|las|un|una|the|a|an)\s+/u, '').trim() : null,
  }
}

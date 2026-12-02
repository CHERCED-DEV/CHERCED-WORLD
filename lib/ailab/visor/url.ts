export const LINK_SCHEMES: readonly string[] = ['http', 'https', 'mailto', 'tel']

const IGNORED: readonly (readonly [number, number])[] = [
  [0x00, 0x20],
  [0x7f, 0xa0],
  [0x1680, 0x1680],
  [0x180e, 0x180e],
  [0x2000, 0x200f],
  [0x2028, 0x2029],
  [0x202f, 0x202f],
  [0x205f, 0x205f],
  [0x3000, 0x3000],
  [0xfeff, 0xfeff],
]

const IMAGE_DATA = /^data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i

function ignored(code: number): boolean {
  return IGNORED.some(([from, to]) => code >= from && code <= to)
}

export function compactUrl(value: string): string {
  let out = ''
  for (const char of value) if (!ignored(char.codePointAt(0)!)) out += char
  return out
}

export function urlScheme(value: string): string | null {
  const match = /^([a-z][a-z0-9+.-]*):/i.exec(compactUrl(value))
  return match ? match[1]!.toLowerCase() : null
}

export function isImageData(value: string): boolean {
  return IMAGE_DATA.test(compactUrl(value))
}

export function isDangerousUrl(value: string): boolean {
  const scheme = urlScheme(value)
  if (scheme === null || LINK_SCHEMES.includes(scheme)) return false
  return !(scheme === 'data' && isImageData(value))
}

export type LinkVerdict = 'ok' | 'blocked'

export function linkVerdict(href: string): LinkVerdict {
  const scheme = urlScheme(href)
  return scheme === null || LINK_SCHEMES.includes(scheme) ? 'ok' : 'blocked'
}

export type ImageVerdict = 'ok' | 'blocked' | 'external'

export function imageVerdict(src: string): ImageVerdict {
  if (isImageData(src)) return 'ok'
  return isDangerousUrl(src) ? 'blocked' : 'external'
}

export function isFragment(href: string): boolean {
  return compactUrl(href).startsWith('#')
}

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

export function words(text: string): string[] {
  return normalize(text)
    .split(/[^a-z0-9ñ]+/)
    .filter(Boolean)
}

export function hasWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`).test(text)
}

export function sameWord(token: string, tag: string): boolean {
  if (token === tag) return true
  if (token.length < 4 || tag.length < 4) return false
  const [short, long] = token.length <= tag.length ? [token, tag] : [tag, token]
  return long.startsWith(short) && long.length - short.length <= 2
}

export function fnv36(text: string, length = 6): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return (hash % 36 ** length).toString(36).padStart(length, '0')
}

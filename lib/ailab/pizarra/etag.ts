export type EntityTag = { weak: boolean; opaque: string }

export type Precondition = { any: true } | { any: false; tags: readonly EntityTag[] }

const TAG = /^(W\/)?"([\x21\x23-\x7e]*)"$/

export function formatEtag(version: number): string {
  return `"${version}"`
}

export function parseEtagVersion(etag: string | undefined): number | null {
  const match = etag === undefined ? null : /^"([1-9]\d{0,8})"$/.exec(etag)
  return match ? Number(match[1]) : null
}

export function parsePrecondition(value: string): Precondition | null {
  const text = value.trim()
  if (text === '*') return { any: true }
  if (text === '') return null
  const tags: EntityTag[] = []
  for (const part of text.split(',')) {
    const match = TAG.exec(part.trim())
    if (!match) return null
    tags.push({ weak: match[1] !== undefined, opaque: match[2] })
  }
  return { any: false, tags }
}

export function strongMatch(condition: Precondition, current: string): boolean {
  if (condition.any) return true
  return condition.tags.some((tag) => !tag.weak && `"${tag.opaque}"` === current)
}

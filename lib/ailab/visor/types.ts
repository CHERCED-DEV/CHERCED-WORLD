export const VISOR_REMOVAL_KINDS = [
  'script',
  'frame',
  'object',
  'handler',
  'url',
  'external',
  'form',
  'meta',
  'base',
  'link',
  'css-url',
  'css-import',
  'css-other',
  'foreign',
  'document',
  'element',
  'attribute',
  'comment',
] as const

export type VisorRemovalKind = (typeof VISOR_REMOVAL_KINDS)[number]

export type VisorRemoval = { kind: VisorRemovalKind; detail: string }

export type Sanitized = { html: string; removed: VisorRemoval[] }

export type VisorRemovalGroup = { kind: VisorRemovalKind; count: number; details: string[] }

const DETAIL_MAX = 100

export function excerpt(text: string, max = DETAIL_MAX): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

export function groupRemovals(removed: readonly VisorRemoval[]): VisorRemovalGroup[] {
  const groups = new Map<VisorRemovalKind, VisorRemovalGroup>()
  for (const item of removed) {
    const group = groups.get(item.kind) ?? { kind: item.kind, count: 0, details: [] }
    group.count += 1
    if (!group.details.includes(item.detail)) group.details.push(item.detail)
    groups.set(item.kind, group)
  }
  return VISOR_REMOVAL_KINDS.flatMap((kind) => {
    const group = groups.get(kind)
    return group ? [group] : []
  })
}

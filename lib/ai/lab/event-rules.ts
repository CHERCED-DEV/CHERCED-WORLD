export const LAB_EVENTS_ENDPOINT = '/api/ailab/events'

export const LAB_EVENT_DAYS = 90

export const LAB_EVENTS_BATCH = 20

export const LAB_EVENT_DETAIL = /^[a-z0-9_.:-]{1,60}$/

export function downloadDetail(element: Element | null): string | null {
  const control = element?.closest('a[download], button, a') ?? null
  if (!control) return null
  if (control.matches('a[download]')) return 'file'
  const name = [...control.getAttributeNames()].find((attribute) => /^data-cw-[\w-]*(download|export|srt|json|png|svg|bilingual)/.test(attribute))
  return name ? name.slice('data-cw-'.length).slice(0, 60) : null
}

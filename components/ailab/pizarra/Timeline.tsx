import type { Ref } from 'react'
import type { PizarraEvent, PizarraHttpEvent } from '@/lib/ailab/pizarra/engine'
import { formatEtag } from '@/lib/ailab/pizarra/etag'
import type { Locale } from '@/lib/i18n/config'
import { aporteText } from './Board'
import { agentName, type PizarraCopyKey, type PizarraText } from './copy'
import styles from './Pizarra.module.scss'

export type TimelineLineProps = { event: PizarraEvent; lang: Locale; text: PizarraText }

function sentText(event: PizarraHttpEvent, text: PizarraText): string | null {
  if (event.ifMatch !== undefined) return `If-Match: ${event.ifMatch}`
  if (event.ifNoneMatch !== undefined) return `If-None-Match: ${event.ifNoneMatch}`
  return event.method === 'PUT' ? text('pizarra.line.noPrecondition') : null
}

function versionText(event: PizarraHttpEvent, text: PizarraText): string | null {
  if (event.etag !== undefined) return `ETag: ${event.etag}`
  if (event.current !== undefined) return text('pizarra.line.current', { etag: formatEtag(event.current) })
  return null
}

function HttpLine({ event, lang, text }: { event: PizarraHttpEvent; lang: Locale; text: PizarraText }) {
  const sent = sentText(event, text)
  const version = versionText(event, text)
  return (
    <>
      <span className={styles.exchange}>
        <code className={styles.request}>
          {event.method} {event.path}
        </code>
        {sent ? (
          <code className={styles.sent} data-cw-pizarra-sent="">
            {sent}
          </code>
        ) : null}
        {event.retry ? <span className={styles.retry}>{text('pizarra.line.retry')}</span> : null}
        <span className={styles.status} data-cw-pizarra-status={event.status}>
          <span aria-hidden="true">→ </span>
          {event.status}
        </span>
        {version ? (
          <code className={styles.etag} data-cw-pizarra-etag="">
            {version}
          </code>
        ) : null}
      </span>
      {event.erased.map((loss) => (
        <span key={loss.aporte} className={styles.erased} data-cw-pizarra-erased={loss.aporte}>
          <span aria-hidden="true">✕ </span>
          {text('pizarra.line.erased', { autor: agentName(text, loss.autor), aporte: aporteText(loss.aporte, lang) })}
        </span>
      ))}
      {event.restored.map((aporte) => (
        <span key={aporte.id} className={styles.restored} data-cw-pizarra-restored={aporte.id}>
          <span aria-hidden="true">↺ </span>
          {text('pizarra.line.restored', { autor: agentName(text, aporte.autor), aporte: aporteText(aporte.id, lang) })}
        </span>
      ))}
    </>
  )
}

export function TimelineLine({ event, lang, text }: TimelineLineProps) {
  const agent = agentName(text, event.agent)
  return (
    <li className={styles.entry} data-cw-pizarra-entry={event.kind} data-status={event.kind === 'http' ? event.status : undefined} data-agent={event.agent}>
      <span className={styles.time}>{event.t} ms</span>
      <span className={styles.who} data-autor={event.agent}>
        {agent}
      </span>
      <span className={styles.what}>
        {event.kind === 'http' ? <HttpLine event={event} lang={lang} text={text} /> : null}
        {event.kind === 'merge' ? (
          <span data-cw-pizarra-merge={event.card}>{text('pizarra.line.merge', { agent, version: event.onto ?? '—' })}</span>
        ) : null}
        {event.kind === 'yield' ? (
          <span data-cw-pizarra-yield={event.reason}>{text(`pizarra.line.yield.${event.reason}` as PizarraCopyKey, { agent })}</span>
        ) : null}
      </span>
    </li>
  )
}

export type TimelineProps = {
  events: readonly PizarraEvent[]
  lang: Locale
  text: PizarraText
  titleId: string
  logRef?: Ref<HTMLDivElement>
  live?: boolean
}

export function Timeline({ events, lang, text, titleId, logRef, live = true }: TimelineProps) {
  return (
    <section className={styles.timeline} aria-labelledby={titleId} data-cw-pizarra-timeline="">
      <h5 id={titleId} className={styles.blockTitle}>
        {text('pizarra.timeline.title')}
      </h5>
      <div
        ref={logRef}
        className={styles.log}
        role={live ? 'log' : undefined}
        aria-live={live ? 'polite' : undefined}
        aria-labelledby={titleId}
        tabIndex={live ? 0 : undefined}
        data-cw-pizarra-log=""
      >
        {events.length === 0 ? (
          <p className={styles.logEmpty}>{text('pizarra.timeline.empty')}</p>
        ) : (
          <ol className={styles.entries}>
            {events.map((event) => (
              <TimelineLine key={event.index} event={event} lang={lang} text={text} />
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}

'use client'

import { useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { formatCop } from '@/lib/ai/pyme/format'
import { PYME_REASON_MAX, type AccionPyme, type Decision, type PymeSession } from '@/lib/ai/pyme/schema'
import type { Locale } from '@/lib/i18n/config'
import { pymeText, type PymeCopyKey } from './copy'
import styles from './PymeStage.module.scss'

export type BoardEvent =
  | { id: string; kind: 'reply'; message: string }
  | { id: string; kind: 'quote'; quoteId: string; totalCop: number }
  | { id: string; kind: 'escalated'; reason: string }

export type BoardFeedback = { tone: 'ok' | 'error'; text: string }

function kindLabel(lang: Locale, action: AccionPyme): string {
  return pymeText(lang)(`pyme.board.kind.${action.tipo}` as PymeCopyKey)
}

type PendingProps = { lang: Locale; action: AccionPyme; busy: boolean; onDecide: (action: AccionPyme, decision: Decision, motivo: string | null) => void }

function PendingAction({ lang, action, busy, onDecide }: PendingProps) {
  const text = pymeText(lang)
  const id = useId()
  const [reason, setReason] = useState('')
  return (
    <li className={styles.action} data-state="pendiente" data-cw-pyme-action={action.id} data-kind={action.tipo}>
      <p className={styles.actionHead}>
        <span>
          {kindLabel(lang, action)} {action.id}
        </span>
        <span className={styles.state}>{text('pyme.board.state.pendiente')}</span>
      </p>
      <p className={styles.label}>{text('pyme.board.changes')}</p>
      <p className={styles.body}>{action.cambia}</p>
      <p className={styles.label}>{text('pyme.board.origin')}</p>
      <blockquote className={styles.quoteText}>{action.origen}</blockquote>
      <p className={styles.label}>{text('pyme.board.guards')}</p>
      <ul className={styles.checks}>
        {action.guardas.map((guard, index) => (
          <li key={index}>
            <code>{guard.id}</code> · {guard.detail}
          </li>
        ))}
      </ul>
      <label htmlFor={`${id}-reason`} className={styles.label}>
        {text('pyme.board.reason.label', { max: PYME_REASON_MAX })}
      </label>
      <input id={`${id}-reason`} className={styles.input} value={reason} maxLength={PYME_REASON_MAX} onChange={(event) => setReason(event.target.value)} disabled={busy} data-cw-pyme-reason={action.id} />
      <div className={styles.row} role="group" aria-label={`${kindLabel(lang, action)} ${action.id}`}>
        <Button variant="solid" size="sm" disabled={busy} onClick={() => onDecide(action, 'aprobar', null)} data-cw-pyme-approve={action.id}>
          {text('pyme.board.approve')}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => onDecide(action, 'rechazar', reason.trim() || null)} data-cw-pyme-reject={action.id}>
          {text('pyme.board.reject')}
        </Button>
      </div>
    </li>
  )
}

function DecidedAction({ lang, action }: { lang: Locale; action: AccionPyme }) {
  const text = pymeText(lang)
  const status = action.estado === 'confirmada' ? text('pyme.board.state.confirmada') : action.fallo ? text('pyme.board.state.fallida') : text('pyme.board.state.rechazada')
  return (
    <li className={styles.action} data-state={action.estado} data-cw-pyme-action={action.id} data-kind={action.tipo}>
      <p className={styles.actionHead}>
        <span>
          {kindLabel(lang, action)} {action.id}
        </span>
        <span className={styles.state}>{status}</span>
      </p>
      <p className={styles.body}>{action.cambia}</p>
      {action.estado === 'confirmada' && action.totalCop !== null ? <p className={styles.muted}>{text('pyme.quote.total')}: {formatCop(action.totalCop, lang)}</p> : null}
      {action.fallo ? <p className={styles.error}>{text('pyme.board.failed', { reason: action.fallo })}</p> : null}
      {action.estado === 'rechazada' && !action.fallo ? (
        <p className={styles.muted}>{action.motivo ? text('pyme.board.rejectedWith', { reason: action.motivo }) : text('pyme.board.rejectedNoReason')}</p>
      ) : null}
    </li>
  )
}

export type OwnerBoardProps = {
  lang: Locale
  session: PymeSession
  events: readonly BoardEvent[]
  busy: string | null
  feedback: BoardFeedback | null
  onDecide: (action: AccionPyme, decision: Decision, motivo: string | null) => void
}

export function OwnerBoard({ lang, session, events, busy, feedback, onDecide }: OwnerBoardProps) {
  const text = pymeText(lang)
  const id = useId()
  const proposed = session.pending.length + session.confirmed.length + session.rejected.length
  return (
    <section className={styles.board} aria-labelledby={`${id}-title`} data-cw-pyme-board="">
      <h5 id={`${id}-title`} className={styles.subtitle}>
        {text('pyme.board.title')}
      </h5>
      <p className={styles.note}>{text('pyme.board.intro')}</p>
      <p className={styles.muted} data-cw-pyme-stats="">
        {text('pyme.board.stats', { proposed, approved: session.confirmed.length, rejected: session.rejected.length })}
      </p>
      <p className={styles.status} role="status" aria-live="polite">
        {busy ? text('pyme.board.working') : ''}
      </p>
      {feedback ? (
        <p className={feedback.tone === 'error' ? styles.error : styles.note} role={feedback.tone === 'error' ? 'alert' : undefined} data-cw-pyme-feedback={feedback.tone}>
          {feedback.text}
        </p>
      ) : null}
      <section className={styles.section} aria-labelledby={`${id}-pending`}>
        <h6 id={`${id}-pending`} className={styles.label}>
          {text('pyme.board.pending')} ({session.pending.length})
        </h6>
        {session.pending.length ? (
          <ul className={styles.actions} data-cw-pyme-pending="">
            {session.pending.map((action) => (
              <PendingAction key={action.id} lang={lang} action={action} busy={busy !== null} onDecide={onDecide} />
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>{text('pyme.board.pendingEmpty')}</p>
        )}
      </section>
      {session.confirmed.length ? (
        <section className={styles.section} aria-labelledby={`${id}-confirmed`}>
          <h6 id={`${id}-confirmed`} className={styles.label}>
            {text('pyme.board.confirmed')} ({session.confirmed.length})
          </h6>
          <ul className={styles.actions} data-cw-pyme-confirmed="">
            {session.confirmed.map((action) => (
              <DecidedAction key={action.id} lang={lang} action={action} />
            ))}
          </ul>
        </section>
      ) : null}
      {session.rejected.length ? (
        <section className={styles.section} aria-labelledby={`${id}-rejected`}>
          <h6 id={`${id}-rejected`} className={styles.label}>
            {text('pyme.board.rejected')} ({session.rejected.length})
          </h6>
          <ul className={styles.actions} data-cw-pyme-rejected="">
            {session.rejected.map((action) => (
              <DecidedAction key={action.id} lang={lang} action={action} />
            ))}
          </ul>
        </section>
      ) : null}
      <section className={styles.section} aria-labelledby={`${id}-done`}>
        <h6 id={`${id}-done`} className={styles.label}>
          {text('pyme.board.done')}
        </h6>
        {events.length ? (
          <ul className={styles.checks} data-cw-pyme-done="">
            {events.map((event) => (
              <li key={event.id} data-kind={event.kind}>
                {event.kind === 'reply'
                  ? text('pyme.board.done.reply', { message: event.message })
                  : event.kind === 'quote'
                    ? text('pyme.board.done.quote', { id: event.quoteId, total: formatCop(event.totalCop, lang) })
                    : text('pyme.board.escalated', { reason: event.reason })}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>{text('pyme.board.doneEmpty')}</p>
        )}
      </section>
    </section>
  )
}

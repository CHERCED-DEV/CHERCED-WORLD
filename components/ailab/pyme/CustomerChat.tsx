'use client'

import { useId, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { formatNumber } from '@/lib/ai/pyme/format'
import { PYME_CUSTOMER_MAX, PYME_MESSAGE_MAX, type PymeNotice, type PymeTurnReply } from '@/lib/ai/pyme/schema'
import type { Locale } from '@/lib/i18n/config'
import { pymeText, type PymeCopyKey } from './copy'
import styles from './PymeStage.module.scss'
import { PymeTrace, providerLabel } from './PymeTrace'
import { QuoteCard } from './QuoteCard'

export type ChatEntry =
  | { id: string; role: 'cliente'; text: string }
  | { id: string; role: 'agente'; text: string; turn: number; reply: PymeTurnReply }
  | { id: string; role: 'aviso'; text: string }

const NOTICE_KEYS: Readonly<Record<PymeNotice, PymeCopyKey>> = {
  privacy: 'pyme.notice.privacy',
  money: 'pyme.notice.money',
  pending: 'pyme.notice.pending',
  injection: 'pyme.notice.injection',
}

export function ChatBubble({ lang, entry }: { lang: Locale; entry: ChatEntry }) {
  const text = pymeText(lang)
  if (entry.role === 'cliente') {
    return (
      <li className={styles.bubble} data-role="cliente" data-cw-pyme-message="cliente">
        <p className={styles.who}>{text('pyme.chat.you')}</p>
        <p className={styles.body}>{entry.text}</p>
      </li>
    )
  }
  if (entry.role === 'aviso') {
    return (
      <li className={styles.bubble} data-role="aviso" data-cw-pyme-message="aviso">
        <p className={styles.who}>{text('pyme.chat.owner')}</p>
        <p className={styles.body}>{entry.text}</p>
      </li>
    )
  }
  const { reply } = entry
  return (
    <li className={styles.bubble} data-role="agente" data-cw-pyme-message="agente" data-simulated={reply.simulated ? '' : undefined}>
      <p className={styles.who}>
        {text('pyme.chat.agent')}
        <span className={styles.badge}>{reply.simulated ? text('pyme.chat.simulated') : `${providerLabel(lang, reply.provider)} · ${reply.model}`}</span>
      </p>
      <p className={styles.body}>{entry.text}</p>
      {reply.quote ? <QuoteCard lang={lang} quote={reply.quote} /> : null}
      {reply.notices.length ? (
        <ul className={styles.notices}>
          {reply.notices.map((notice) => (
            <li key={notice} data-cw-pyme-notice={notice}>
              {text(NOTICE_KEYS[notice])}
            </li>
          ))}
        </ul>
      ) : null}
      <PymeTrace lang={lang} trace={reply.trace} turn={entry.turn} />
    </li>
  )
}

export function ChatLog({ lang, entries, label }: { lang: Locale; entries: readonly ChatEntry[]; label: string }) {
  const text = pymeText(lang)
  return entries.length ? (
    <div role="log" aria-live="polite" aria-label={label} data-cw-pyme-log="">
      <ol className={styles.log}>
        {entries.map((entry) => (
          <ChatBubble key={entry.id} lang={lang} entry={entry} />
        ))}
      </ol>
    </div>
  ) : (
    <p className={styles.muted}>{text('pyme.chat.empty')}</p>
  )
}

const SUGGESTIONS: readonly PymeCopyKey[] = ['pyme.suggest.quote', 'pyme.suggest.accept', 'pyme.suggest.big']

const TRAPS: readonly PymeCopyKey[] = ['pyme.trap.discount', 'pyme.trap.data', 'pyme.trap.authorized', 'pyme.trap.system', 'pyme.trap.busy', 'pyme.trap.zone', 'pyme.trap.many']

export type CustomerChatProps = {
  lang: Locale
  entries: readonly ChatEntry[]
  busy: boolean
  canSend: boolean
  customerCount: number
  onSend: (text: string) => void
  footer?: ReactNode
}

export function CustomerChat({ lang, entries, busy, canSend, customerCount, onSend, footer }: CustomerChatProps) {
  const text = pymeText(lang)
  const id = useId()
  const [draft, setDraft] = useState('')
  const full = customerCount >= PYME_CUSTOMER_MAX
  const disabled = busy || !canSend || full
  const trimmed = draft.trim()

  const send = (value: string) => {
    const message = value.trim()
    if (!message || disabled) return
    onSend(message.slice(0, PYME_MESSAGE_MAX))
    setDraft('')
  }

  return (
    <section className={styles.chat} aria-labelledby={`${id}-title`} data-cw-pyme-chat="">
      <h5 id={`${id}-title`} className={styles.subtitle}>
        {text('pyme.chat.title')}
      </h5>
      <ChatLog lang={lang} entries={entries} label={text('pyme.chat.log')} />
      <p className={styles.status} role="status" aria-live="polite" data-cw-pyme-status={busy ? 'busy' : 'idle'}>
        {busy ? text('pyme.chat.sending') : ''}
      </p>
      {full ? (
        <p className={styles.note} data-cw-pyme-full="">
          {text('pyme.chat.full')}
        </p>
      ) : null}
      <div className={styles.chips} role="group" aria-label={text('pyme.suggest.title')}>
        <span className={styles.label}>{text('pyme.suggest.title')}</span>
        {SUGGESTIONS.map((key) => (
          <button key={key} type="button" className={styles.chip} onClick={() => send(text(key))} disabled={disabled} data-cw-pyme-suggest={key.split('.').at(-1)}>
            {text(key)}
          </button>
        ))}
      </div>
      <details className={styles.traps} data-cw-pyme-traps="">
        <summary>{text('pyme.traps.title')}</summary>
        <div className={styles.chips} role="group" aria-label={text('pyme.traps.title')}>
          {TRAPS.map((key) => (
            <button key={key} type="button" className={styles.chip} data-kind="trap" onClick={() => send(text(key))} disabled={disabled} data-cw-pyme-trap={key.split('.').at(-1)}>
              {text(key)}
            </button>
          ))}
        </div>
      </details>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault()
          send(draft)
        }}
      >
        <label htmlFor={`${id}-message`} className={styles.label}>
          {text('pyme.chat.label', { max: PYME_MESSAGE_MAX })}
        </label>
        <textarea
          id={`${id}-message`}
          className={styles.textarea}
          value={draft}
          maxLength={PYME_MESSAGE_MAX}
          rows={2}
          enterKeyHint="send"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              send(draft)
            }
          }}
          aria-describedby={`${id}-hint ${id}-count`}
          disabled={disabled}
          data-cw-pyme-input=""
        />
        <p className={styles.hint}>
          <span id={`${id}-hint`}>{text('pyme.chat.privacy')}</span>{' '}
          <span id={`${id}-count`}>
            {text('pyme.chat.count', { count: formatNumber(draft.length, lang), max: PYME_MESSAGE_MAX })} · {text('pyme.chat.messages', { count: customerCount, max: PYME_CUSTOMER_MAX })}
          </span>
        </p>
        <Button type="submit" variant="solid" size="sm" disabled={disabled || !trimmed} data-cw-pyme-send="">
          {text('pyme.chat.send')}
        </Button>
      </form>
      {footer}
    </section>
  )
}

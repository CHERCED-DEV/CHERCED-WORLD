'use client'

import { useEffect, useId, useState } from 'react'
import { ProvidersConsent, useProvidersConsent } from '@/components/ai/providers/ProvidersConsent'
import { Button, buttonClassName } from '@/components/ui/Button'
import { KB_QUESTION_MAX, KB_QUESTION_MIN, type KbAnswer } from '@/lib/ai/kb/types'
import type { Locale } from '@/lib/i18n/config'
import { kbNumber, kbText, type KbCopyKey } from './copy'
import styles from './KbStage.module.scss'

export const KB_ENDPOINT = '/api/ailab/kb'

export const KB_LIVE_ERRORS = ['account', 'consent', 'rate_limited', 'daily_cap', 'budget', 'off', 'too_long', 'too_short', 'invalid', 'forbidden', 'failed'] as const

export type KbLiveError = (typeof KB_LIVE_ERRORS)[number]

export type KbStatus = { mode: 'live' | 'local' | 'off'; signedIn: boolean }

export function kbLiveError(value: unknown): KbLiveError {
  return typeof value === 'string' && (KB_LIVE_ERRORS as readonly string[]).includes(value) ? (value as KbLiveError) : 'failed'
}

type Phase = 'idle' | 'consent' | 'running'

export type KbLiveProps = { lang: Locale; onAnswer: (answer: KbAnswer, question: string) => void }

export function KbLive({ lang, onAnswer }: KbLiveProps) {
  const text = kbText(lang)
  const id = useId()
  const consented = useProvidersConsent()
  const [status, setStatus] = useState<KbStatus | null>(null)
  const [question, setQuestion] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<KbLiveError | null>(null)

  useEffect(() => {
    let alive = true
    fetch(KB_ENDPOINT, { cache: 'no-store' })
      .then((response) => (response.ok ? (response.json() as Promise<KbStatus>) : null))
      .then((value) => {
        if (alive && value) setStatus(value)
      })
      .catch(() => {
        if (alive) setStatus({ mode: 'off', signedIn: false })
      })
    return () => {
      alive = false
    }
  }, [])

  const trimmed = question.replace(/\s+/g, ' ').trim()
  const next = `/${lang}/ai-lab#lab-k1`
  const signInHref = `/${lang}/account?${new URLSearchParams({ next }).toString()}`

  const submit = async () => {
    setPhase('running')
    setError(null)
    try {
      const response = await fetch(KB_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lang, question: trimmed, consent: true }),
      })
      const body = (await response.json().catch(() => null)) as { answer?: KbAnswer; error?: unknown } | null
      if (!response.ok || !body?.answer) {
        setError(kbLiveError(body?.error))
        return
      }
      onAnswer(body.answer, trimmed)
    } catch {
      setError('failed')
    } finally {
      setPhase('idle')
    }
  }

  const start = () => {
    if (trimmed.length < KB_QUESTION_MIN) {
      setError('too_short')
      return
    }
    if (!consented) {
      setPhase('consent')
      return
    }
    void submit()
  }

  const errorKey: KbCopyKey | null = error ? (`kb.live.error.${error}` as KbCopyKey) : null

  return (
    <section className={styles.live} aria-labelledby={`${id}-title`} data-cw-kb-live={status?.mode ?? 'loading'}>
      <h5 id={`${id}-title`} className={styles.subtitle}>
        {text('kb.live.title')}
      </h5>
      <p className={styles.muted}>{text('kb.live.intro')}</p>
      {status?.mode === 'off' ? <p className={styles.note}>{text('kb.live.off')}</p> : null}
      {status && status.mode !== 'off' && !status.signedIn ? (
        <div className={styles.row}>
          <a href={signInHref} className={buttonClassName({ variant: 'solid', className: styles.wrap })} data-cw-kb-signin="">
            {text('kb.live.signin')}
          </a>
          <p className={styles.muted}>{text('kb.live.signinHint')}</p>
        </div>
      ) : null}
      {status && status.mode !== 'off' && status.signedIn ? (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault()
            start()
          }}
        >
          <label htmlFor={`${id}-question`} className={styles.label}>
            {text('kb.live.label')}
          </label>
          <textarea
            id={`${id}-question`}
            className={styles.textarea}
            value={question}
            maxLength={KB_QUESTION_MAX}
            rows={3}
            aria-describedby={`${id}-count`}
            onChange={(event) => setQuestion(event.target.value)}
            disabled={phase === 'running'}
            data-cw-kb-question=""
          />
          <p id={`${id}-count`} className={styles.hint}>
            {text('kb.live.count', { count: kbNumber(question.length, lang) })}
          </p>
          {phase === 'consent' ? (
            <ProvidersConsent
              id={`${id}-consent`}
              labels={{ title: text('kb.consent.title'), body: text('kb.consent.body'), more: text('kb.consent.more'), accept: text('kb.consent.accept'), cancel: text('kb.consent.cancel') }}
              privacyHref={`/${lang}/privacy`}
              onAccept={() => void submit()}
              onCancel={() => setPhase('idle')}
            />
          ) : (
            <Button type="submit" variant="solid" disabled={phase === 'running'} data-cw-kb-ask="">
              {text('kb.live.run')}
            </Button>
          )}
        </form>
      ) : null}
      <p className={styles.status} role="status" aria-live="polite">
        {phase === 'running' ? text('kb.live.running') : ''}
      </p>
      {errorKey ? (
        <p className={styles.error} role="alert" data-cw-kb-error={error ?? ''}>
          {text(errorKey)}
        </p>
      ) : null}
    </section>
  )
}

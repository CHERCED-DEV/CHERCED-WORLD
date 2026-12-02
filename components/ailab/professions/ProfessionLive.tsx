'use client'

import { useId, useState } from 'react'
import { ProvidersConsent, useProvidersConsent } from '@/components/ai/providers/ProvidersConsent'
import { Button, buttonClassName } from '@/components/ui/Button'
import { PROFESSION_ENDPOINTS } from '@/lib/ai/professions/connect'
import { PROFESSION_TEXT_MAX, PROFESSION_TEXT_MIN, PROFESSION_USES_PER_DAY, PROFESSIONS_CARD_ANCHOR } from '@/lib/ai/professions/limits'
import type { ProfessionTrade } from '@/lib/ai/professions/trace'
import { typicalCostUsd } from '@/lib/ai/models'
import type { Locale } from '@/lib/i18n/config'
import { professionsNumber, professionsText, professionsUsd, type ProfessionsCopyKey } from './copy'
import styles from './Professions.module.scss'

export type ProfessionStatusView = { mode: 'live' | 'local' | 'off'; signedIn: boolean; mcpUrl: string }

export const PROFESSION_ERRORS = ['forbidden', 'off', 'invalid', 'too_short', 'too_long', 'consent', 'account', 'budget', 'rate_limited', 'daily_cap', 'failed'] as const

export type ProfessionError = (typeof PROFESSION_ERRORS)[number]

type Phase = 'idle' | 'consent' | 'running'

export type ProfessionLiveProps<T> = {
  lang: Locale
  trade: ProfessionTrade
  status: ProfessionStatusView | null
  read: (body: unknown) => T | null
  onStart: () => void
  onDone: (value: T) => void
  intro?: string
}

function asError(value: unknown): ProfessionError {
  return typeof value === 'string' && (PROFESSION_ERRORS as readonly string[]).includes(value) ? (value as ProfessionError) : 'failed'
}

export async function postProfession<T>(trade: ProfessionTrade, payload: unknown, read: (body: unknown) => T | null): Promise<{ value: T } | { error: ProfessionError }> {
  try {
    const response = await fetch(PROFESSION_ENDPOINTS[trade], {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store',
    })
    const body = (await response.json().catch(() => null)) as { error?: unknown } | null
    if (!response.ok) return { error: asError(body?.error) }
    const value = read(body)
    return value ? { value } : { error: 'failed' }
  } catch {
    return { error: 'failed' }
  }
}

export function ProfessionLive<T>({ lang, trade, status, read, onStart, onDone, intro }: ProfessionLiveProps<T>) {
  const text = professionsText(lang)
  const id = useId()
  const consented = useProvidersConsent()
  const [value, setValue] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<ProfessionError | null>(null)
  const trimmed = value.trim()
  const next = `/${lang}/ai-lab#${PROFESSIONS_CARD_ANCHOR}`
  const signInHref = `/${lang}/account?${new URLSearchParams({ next }).toString()}`
  const usd = typicalCostUsd(trade) ?? 0

  const submit = async () => {
    if (trimmed.length < PROFESSION_TEXT_MIN) {
      setError('too_short')
      setPhase('idle')
      return
    }
    setPhase('running')
    setError(null)
    onStart()
    const result = await postProfession(trade, { lang, text: trimmed, consent: true }, read)
    setPhase('idle')
    if ('value' in result) onDone(result.value)
    else setError(result.error)
  }

  const start = () => {
    if (!consented) {
      setPhase('consent')
      return
    }
    void submit()
  }

  return (
    <section className={styles.live} aria-labelledby={`${id}-title`} data-cw-professions-live={status?.mode ?? 'loading'}>
      <h6 id={`${id}-title`} className={styles.blockTitle}>
        {text(trade === 'obra' ? 'professions.live.title.obra' : 'professions.live.title')}
      </h6>
      <p className={styles.muted} data-cw-professions-intro="">
        {intro ?? text('professions.live.intro', { usd: professionsUsd(usd, lang), uses: PROFESSION_USES_PER_DAY })}
      </p>
      {status?.mode === 'off' ? <p className={styles.note}>{text('professions.live.error.off')}</p> : null}
      {status?.mode === 'local' ? <p className={styles.note}>{text('professions.live.local')}</p> : null}
      {status && status.mode !== 'off' && !status.signedIn ? (
        <div className={styles.row}>
          <a href={signInHref} className={buttonClassName({ variant: 'solid' })} data-cw-professions-signin="">
            {text('professions.live.signin')}
          </a>
          <p className={styles.muted}>{text('professions.live.signinHint')}</p>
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
          <label htmlFor={`${id}-text`} className={styles.label}>
            {text(`professions.live.label.${trade}` as ProfessionsCopyKey, { min: PROFESSION_TEXT_MIN, max: PROFESSION_TEXT_MAX })}
          </label>
          <textarea
            id={`${id}-text`}
            className={styles.textarea}
            value={value}
            maxLength={PROFESSION_TEXT_MAX}
            rows={3}
            aria-describedby={`${id}-count`}
            onChange={(event) => setValue(event.target.value)}
            disabled={phase === 'running'}
            data-cw-professions-text=""
          />
          <p id={`${id}-count`} className={styles.hint}>
            {text('professions.live.count', { count: professionsNumber(value.length, lang), max: PROFESSION_TEXT_MAX })}
          </p>
          {phase === 'consent' ? (
            <ProvidersConsent
              id={`${id}-consent`}
              labels={{
                title: text('professions.live.consent.title'),
                body: text('professions.live.consent.body'),
                more: text('professions.live.consent.more'),
                accept: text('professions.live.consent.accept'),
                cancel: text('professions.live.consent.cancel'),
              }}
              privacyHref={`/${lang}/privacy`}
              onAccept={() => void submit()}
              onCancel={() => setPhase('idle')}
            />
          ) : (
            <Button type="submit" variant="solid" disabled={phase === 'running' || !trimmed} data-cw-professions-run="">
              {text(`professions.live.run.${trade}` as ProfessionsCopyKey)}
            </Button>
          )}
        </form>
      ) : null}
      <p className={styles.liveStatus} role="status" aria-live="polite">
        {phase === 'running' ? text('professions.live.running') : ''}
      </p>
      {error ? (
        <p className={styles.error} role="alert" data-cw-professions-error={error}>
          {text(`professions.live.error.${error}` as ProfessionsCopyKey, { min: PROFESSION_TEXT_MIN, max: PROFESSION_TEXT_MAX })}
        </p>
      ) : null}
    </section>
  )
}

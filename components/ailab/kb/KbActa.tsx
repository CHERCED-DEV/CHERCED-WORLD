'use client'

import { useState } from 'react'
import { updateRouteProgress, useHydrated, useRouteProgress } from '@/components/ailab/route/use-route-progress'
import { Button } from '@/components/ui/Button'
import { KB_STATION_ID } from '@/content/ailab/kb/station'
import { appendKbNote, kbActaSummary } from '@/lib/ai/kb/acta'
import type { KbAnswer } from '@/lib/ai/kb/types'
import { isRouteStarted, setNote } from '@/lib/ailab/route/progress'
import type { Locale } from '@/lib/i18n/config'
import { kbText, kbUsd } from './copy'
import styles from './KbStage.module.scss'

export function KbActa({ lang, question, answer }: { lang: Locale; question: string; answer: KbAnswer }) {
  const text = kbText(lang)
  const hydrated = useHydrated()
  const progress = useRouteProgress()
  const [status, setStatus] = useState<'idle' | 'added' | 'failed'>('idle')
  const started = hydrated && isRouteStarted(progress)

  const add = () => {
    try {
      const summary = kbActaSummary({
        question,
        answer,
        template: text('kb.acta.summary'),
        confidence: text(`kb.confidence.${answer.confidence}`),
        cause: text(`kb.cause.${answer.cause}`),
        usd: kbUsd(answer.costUsd, lang),
      })
      updateRouteProgress((current) => setNote(current, KB_STATION_ID, appendKbNote(current.notes[KB_STATION_ID], summary)))
      setStatus('added')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <div className={styles.acta} data-cw-kb-acta={started ? 'ruta' : 'sin-ruta'}>
      {started ? (
        <Button variant="ghost" size="sm" onClick={add} data-cw-kb-acta-add="">
          {text('kb.acta.add')}
        </Button>
      ) : (
        <p className={styles.muted}>{text('kb.acta.none')}</p>
      )}
      <p className={styles.status} role="status" aria-live="polite">
        {status === 'added' ? text('kb.acta.added') : status === 'failed' ? text('kb.acta.failed') : ''}
      </p>
    </div>
  )
}

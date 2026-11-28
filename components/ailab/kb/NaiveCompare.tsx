'use client'

import { useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import type { KbNaive } from '@/content/ailab/kb/naive'
import type { KbAnswer } from '@/lib/ai/kb/types'
import type { Locale } from '@/lib/i18n/config'
import { ConfidenceBadge } from './ConfidenceBadge'
import { kbText } from './copy'
import styles from './KbStage.module.scss'

export type NaiveCompareProps = { lang: Locale; naive: KbNaive | null; answer: KbAnswer; defaultOn?: boolean }

export function NaiveCompare({ lang, naive, answer, defaultOn = false }: NaiveCompareProps) {
  const text = kbText(lang)
  const id = useId()
  const [on, setOn] = useState(defaultOn)
  return (
    <section className={styles.naive} aria-labelledby={`${id}-toggle`} data-cw-kb-naive={on ? 'on' : 'off'}>
      <Button id={`${id}-toggle`} variant="ghost" size="sm" aria-pressed={on} aria-controls={`${id}-panel`} onClick={() => setOn((value) => !value)} data-cw-kb-naive-toggle="">
        {text('kb.naive.toggle')}
      </Button>
      <div id={`${id}-panel`} hidden={!on} className={styles.naivePanel}>
        {naive ? (
          <div className={styles.naiveGrid}>
            <article className={styles.naiveCard} data-cw-kb-naive-side="ingenuo" aria-labelledby={`${id}-naive`}>
              <h6 id={`${id}-naive`} className={styles.sourceTitle}>
                {text('kb.naive.title')}
              </h6>
              <p className={styles.chip} data-cw-kb-naive-label="">
                {text('kb.naive.label')}
              </p>
              <p className={styles.text}>{naive.answer[lang]}</p>
              <p className={styles.error}>
                <span aria-hidden="true">✗ </span>
                {text('kb.naive.why', { why: naive.why[lang] })}
              </p>
              <p className={styles.muted}>{text('kb.naive.note')}</p>
            </article>
            <article className={styles.naiveCard} data-cw-kb-naive-side="honesto" aria-labelledby={`${id}-honest`}>
              <h6 id={`${id}-honest`} className={styles.sourceTitle}>
                {text('kb.naive.honest')}
              </h6>
              <ConfidenceBadge level={answer.confidence} cause={answer.cause} text={text} />
              <p className={styles.text}>{answer.text}</p>
            </article>
          </div>
        ) : (
          <p className={styles.muted}>{text('kb.naive.none')}</p>
        )}
      </div>
    </section>
  )
}

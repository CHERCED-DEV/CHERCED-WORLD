'use client'

import { useId, useState } from 'react'
import type { LabDemoProps } from '@/components/ailab/shell/types'
import { Button } from '@/components/ui/Button'
import { KB_PREGENERATED, type KbPregenerated } from '@/content/ailab/kb/pregenerated'
import { kbNaive } from '@/content/ailab/kb/naive'
import { KB_SUGGESTED } from '@/content/ailab/kb/suggested'
import type { KbAnswer } from '@/lib/ai/kb/types'
import type { Locale } from '@/lib/i18n/config'
import { kbDate, kbText, type KbText } from './copy'
import { KbActa } from './KbActa'
import { KbAnswerView } from './KbAnswerView'
import { KbEvals } from './KbEvals'
import { KbLive } from './KbLive'
import { McpConnect } from './McpConnect'
import { NaiveCompare } from './NaiveCompare'
import styles from './KbStage.module.scss'

function runNote(file: KbPregenerated, answer: KbAnswer, lang: Locale, text: KbText): string {
  const source = file.mode === 'simulado' || answer.provider === 'simulator' || answer.provider === null ? text('kb.run.simulated') : text('kb.run.live', { provider: text(`kb.provider.${answer.provider}`), model: answer.model ?? '' })
  return text('kb.run.pregenerated', { date: kbDate(file.generatedAt, lang), source })
}

export type KbViewProps = { lang: Locale; pregenerated?: Readonly<Record<Locale, KbPregenerated>> }

export function KbView({ lang, pregenerated = KB_PREGENERATED }: KbViewProps) {
  const text = kbText(lang)
  const groupId = useId()
  const [selected, setSelected] = useState(KB_SUGGESTED[0]!.id)
  const [live, setLive] = useState<{ answer: KbAnswer; question: string } | null>(null)
  const file = pregenerated[lang]
  const entry = file.entries.find((item) => item.id === selected) ?? null

  return (
    <div className={styles.stage} data-cw-kb="">
      <p className={styles.note} data-cw-kb-fictional="">
        {text('kb.fictional')}
      </p>
      <p className={styles.muted}>{text('kb.intro')}</p>
      {live ? (
        <div className={styles.row}>
          <p className={styles.label}>{text('kb.live.result')}</p>
          <Button variant="ghost" size="sm" onClick={() => setLive(null)} data-cw-kb-back="">
            {text('kb.live.back')}
          </Button>
        </div>
      ) : (
        <fieldset className={styles.suggested}>
          <legend className={styles.label}>{text('kb.suggested.label')}</legend>
          {KB_SUGGESTED.map((item) => (
            <label key={item.id} className={styles.option} data-kind={item.kind}>
              <input type="radio" name={`${groupId}-question`} value={item.id} checked={item.id === selected} onChange={() => setSelected(item.id)} data-cw-kb-suggested={item.id} />
              <span className={styles.optionText}>
                <span className={styles.kind}>{text(`kb.kind.${item.kind}`)}</span>
                <span>{item.question[lang]}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {live ? (
        <KbAnswerView lang={lang} question={live.question} answer={live.answer}>
          <KbActa lang={lang} question={live.question} answer={live.answer} />
        </KbAnswerView>
      ) : entry ? (
        <KbAnswerView
          lang={lang}
          question={entry.question}
          answer={entry.answer}
          meta={
            <p className={styles.muted} data-cw-kb-run={file.mode}>
              {runNote(file, entry.answer, lang, text)}
            </p>
          }
        >
          <NaiveCompare lang={lang} naive={kbNaive(entry.id) ?? null} answer={entry.answer} />
          <KbActa lang={lang} question={entry.question} answer={entry.answer} />
        </KbAnswerView>
      ) : null}
      <KbLive lang={lang} onAnswer={(answer, question) => setLive({ answer, question })} />
      <McpConnect lang={lang} />
      <KbEvals lang={lang} />
    </div>
  )
}

export default function KbStage({ lang }: LabDemoProps) {
  return <KbView lang={lang} />
}

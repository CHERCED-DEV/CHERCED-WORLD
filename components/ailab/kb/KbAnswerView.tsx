import type { ReactNode } from 'react'
import type { KbAnswer } from '@/lib/ai/kb/types'
import type { Locale } from '@/lib/i18n/config'
import { ConfidenceBadge } from './ConfidenceBadge'
import { kbText } from './copy'
import { KbTrace } from './KbTrace'
import styles from './KbStage.module.scss'
import { SourceCard, warningsFor, warningText } from './SourceCard'

export const MINI_CHERCED_ANCHOR = '#lab-v5'

export type KbAnswerViewProps = { lang: Locale; question: string; answer: KbAnswer; meta?: ReactNode; children?: ReactNode }

export function KbAnswerView({ lang, question, answer, meta, children }: KbAnswerViewProps) {
  const text = kbText(lang)
  const sourcesId = `kb-sources-${answer.citations.length}`
  return (
    <div className={styles.answer} data-cw-kb-answer={answer.confidence} data-scope={answer.scope}>
      <div className={styles.answerMain}>
        <p className={styles.label}>{text('kb.answer.question')}</p>
        <p className={styles.question} data-cw-kb-asked="">
          {question}
        </p>
        {meta}
        <ConfidenceBadge level={answer.confidence} cause={answer.cause} text={text} />
        <p className={styles.label}>{text('kb.answer.title')}</p>
        <p className={styles.text} data-cw-kb-text="">
          {answer.text}
        </p>
        {answer.provider === 'simulator' ? (
          <p className={styles.muted} data-cw-kb-simulator="">
            {text('kb.answer.simulator')}
          </p>
        ) : null}
        {answer.scope === 'fuera_de_tema' ? (
          <a className={styles.link} href={`/${lang}/ai-lab${MINI_CHERCED_ANCHOR}`} data-cw-kb-mini="">
            {text('kb.answer.mini')}
          </a>
        ) : null}
        {answer.warnings.length > 0 ? (
          <section className={styles.block} aria-label={text('kb.warning.title')}>
            <p className={styles.label}>{text('kb.warning.title')}</p>
            <ul className={styles.notices}>
              {answer.warnings.map((warning, index) => (
                <li key={`${warning.kind}-${index}`} data-cw-kb-warning={warning.kind}>
                  <span aria-hidden="true">⚠ </span>
                  {warningText(warning, text)}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {answer.notFound.length > 0 ? (
          <section className={styles.block} aria-label={text('kb.notFound.title')} data-cw-kb-notfound="">
            <p className={styles.label}>{text('kb.notFound.title')}</p>
            <ul className={styles.list}>
              {answer.notFound.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <section className={styles.sources} aria-labelledby={sourcesId} data-cw-kb-sources={answer.citations.length}>
        <p id={sourcesId} className={styles.label}>
          {text('kb.sources.title', { count: answer.citations.length })}
        </p>
        {answer.citations.length > 0 ? (
          <ol className={styles.sourceList}>
            {answer.citations.map((citation, index) => (
              <SourceCard key={`${citation.fragmentId}-${index}`} citation={citation} warnings={warningsFor(citation, answer.warnings)} lang={lang} text={text} index={index} />
            ))}
          </ol>
        ) : (
          <p className={styles.muted}>{text('kb.sources.none')}</p>
        )}
      </section>
      <div className={styles.answerExtra}>
        <KbTrace lang={lang} answer={answer} />
        {children}
      </div>
    </div>
  )
}

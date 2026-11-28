import type { KbCitation, KbWarning } from '@/lib/ai/kb/types'
import type { Locale } from '@/lib/i18n/config'
import { kbDate, kbNumber, type KbText } from './copy'
import styles from './KbStage.module.scss'

export function warningText(warning: KbWarning, text: KbText): string {
  switch (warning.kind) {
    case 'version_anterior':
      return text('kb.warning.version_anterior', { doc: warning.docTitle, version: warning.version, current: warning.currentTitle })
    case 'desactualizado':
      return text('kb.warning.desactualizado', { doc: warning.docTitle, replacement: warning.replacementTitle })
    case 'conflicto':
      return text('kb.warning.conflicto', { a: warning.titles[0], b: warning.titles[1], topic: warning.topic })
    case 'instrucciones':
      return text('kb.warning.instrucciones', { doc: warning.docTitle })
  }
}

export function warningsFor(citation: Pick<KbCitation, 'fragmentId' | 'docId'>, warnings: readonly KbWarning[]): KbWarning[] {
  return warnings.filter((warning) => {
    if (warning.kind === 'conflicto') return warning.fragmentIds.includes(citation.fragmentId)
    if (warning.kind === 'version_anterior') return warning.fragmentId.split('#')[1] === citation.fragmentId.split('#')[1]
    return warning.fragmentId === citation.fragmentId
  })
}

export type SourceCardProps = { citation: KbCitation; warnings: readonly KbWarning[]; lang: Locale; text: KbText; index: number }

export function SourceCard({ citation, warnings, lang, text, index }: SourceCardProps) {
  const [start, end] = citation.highlight
  const before = citation.excerpt.slice(0, start)
  const quoted = citation.excerpt.slice(start, end)
  const after = citation.excerpt.slice(end)
  const titleId = `kb-source-${index}-${citation.fragmentId.replace(/[^a-z0-9]/gi, '-')}`
  return (
    <li className={styles.source} data-cw-kb-source={citation.fragmentId} data-current={citation.current ? 'true' : 'false'}>
      <article aria-labelledby={titleId}>
        <h6 id={titleId} className={styles.sourceTitle}>
          {citation.docTitle}
        </h6>
        <p className={styles.muted}>{text('kb.source.section', { section: citation.section })}</p>
        <ul className={styles.chips} aria-label={citation.docTitle}>
          <li className={styles.chip} data-cw-kb-status={citation.current ? 'vigente' : 'reemplazado'}>
            {citation.current ? text('kb.source.current') : text('kb.source.replaced')}
          </li>
          <li className={styles.chip}>{text('kb.source.version', { version: citation.version, date: kbDate(citation.date, lang) })}</li>
          <li className={styles.chip}>{text(`kb.source.audience.${citation.audience}`)}</li>
          <li className={styles.chip}>{text('kb.source.score', { score: kbNumber(citation.score, lang, 2) })}</li>
          {citation.instructions ? (
            <li className={`${styles.chip} ${styles.alarmChip}`} data-cw-kb-instructions="">
              <span aria-hidden="true">⚠ </span>
              {text('kb.source.instructions')}
            </li>
          ) : null}
        </ul>
        <blockquote className={styles.excerpt} cite={citation.href}>
          <p>
            {before}
            <span className="cw-visually-hidden">{text('kb.source.quote')}: </span>
            <mark className={styles.mark}>{quoted}</mark>
            {after}
          </p>
        </blockquote>
        {warnings.length > 0 ? (
          <ul className={styles.notices}>
            {warnings.map((warning) => (
              <li key={`${warning.kind}-${'fragmentId' in warning ? warning.fragmentId : warning.fragmentIds.join('|')}`} data-cw-kb-warning={warning.kind}>
                <span aria-hidden="true">⚠ </span>
                {warningText(warning, text)}
              </li>
            ))}
          </ul>
        ) : null}
        <a className={styles.link} href={citation.href} target="_blank" rel="noopener noreferrer">
          {text('kb.source.open')}
        </a>
      </article>
    </li>
  )
}

import type { KbCause, KbConfidence } from '@/lib/ai/kb/types'
import type { KbText } from './copy'
import styles from './KbStage.module.scss'

export const CONFIDENCE_MARK: Readonly<Record<KbConfidence, string>> = {
  alta: '●●●',
  media: '●●○',
  baja: '●○○',
  sin_evidencia: '○○○',
}

export type ConfidenceBadgeProps = { level: KbConfidence; cause: KbCause; text: KbText }

export function ConfidenceBadge({ level, cause, text }: ConfidenceBadgeProps) {
  return (
    <p className={styles.confidence} data-cw-kb-confidence={level} data-cause={cause}>
      <span className={styles.confidenceMark} aria-hidden="true">
        {CONFIDENCE_MARK[level]}
      </span>
      <span>
        <strong>
          {text('kb.confidence.label')}: {text(`kb.confidence.${level}`)}
        </strong>
        <span className={styles.cause}> · {text(`kb.cause.${cause}`)}</span>
      </span>
    </p>
  )
}

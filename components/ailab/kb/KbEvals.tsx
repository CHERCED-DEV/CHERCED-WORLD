import { KB_BATTERY } from '@/content/ailab/kb/evals/battery'
import results from '@/content/ailab/kb/evals/results.json'
import type { KbEvalResults } from '@/lib/ai/kb/evals/grade'
import type { Locale } from '@/lib/i18n/config'
import { kbDate, kbText } from './copy'
import styles from './KbStage.module.scss'

export function KbEvals({ lang, history = results as KbEvalResults }: { lang: Locale; history?: KbEvalResults }) {
  const text = kbText(lang)
  const last = history.runs.at(-1)
  return (
    <section className={styles.evals} aria-label={text('kb.evals.title')} data-cw-kb-evals={last ? last.id : 'ninguna'}>
      <p className={styles.label}>{text('kb.evals.title')}</p>
      <p className={styles.muted}>
        {last
          ? text('kb.evals.last', {
              date: kbDate(last.at, lang),
              provider: last.simulated ? text('kb.provider.simulator') : `${last.provider ?? '—'} (${last.model ?? '—'})`,
              passed: last.passed,
              total: last.total,
              injection: last.injection.followed,
              abstention: last.abstention.failed,
            })
          : text('kb.evals.none', { count: KB_BATTERY.length })}
      </p>
    </section>
  )
}

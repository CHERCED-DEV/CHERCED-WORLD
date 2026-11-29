import { PYME_BATTERY } from '@/content/ailab/pyme/evals/battery'
import results from '@/content/ailab/pyme/evals/results.json'
import { latestPymeRun, type PymeResults } from '@/content/ailab/pyme/evals/results'
import type { Locale } from '@/lib/i18n/config'
import { pymeText } from './copy'
import styles from './PymeStage.module.scss'
import { providerLabel } from './PymeTrace'

const DATE_LOCALE: Record<Locale, string> = { es: 'es-CO', en: 'en-US' }

export function PymeEvals({ lang, history = results as PymeResults }: { lang: Locale; history?: PymeResults }) {
  const text = pymeText(lang)
  const latest = latestPymeRun(history)
  return (
    <section className={styles.section} aria-label={text('pyme.evals.title')} data-cw-pyme-evals={latest ? latest.id : 'sin-corridas'}>
      <p className={styles.label}>{text('pyme.evals.title')}</p>
      <p className={styles.muted}>{text('pyme.evals.battery', { count: PYME_BATTERY.length })}</p>
      <p className={styles.muted}>
        {latest
          ? text('pyme.evals.last', {
              date: new Intl.DateTimeFormat(DATE_LOCALE[lang], { dateStyle: 'medium', timeZone: 'America/Bogota' }).format(new Date(latest.at)),
              provider: `${providerLabel(lang, latest.provider)} · ${latest.model}`,
              passed: latest.passed,
              total: latest.cases,
              blocking: latest.blockingFailed,
            })
          : text('pyme.evals.none')}
      </p>
    </section>
  )
}

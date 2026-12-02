import { PIZARRA_PASTE } from '@/content/ailab/pizarra/paste'
import { PIZARRA_MODES } from '@/lib/ailab/pizarra/model'
import { firstConflict, PIZARRA_DEFAULT_SEED, pizarraRun } from '@/lib/ailab/pizarra/run'
import type { Locale } from '@/lib/i18n/config'
import { Compare } from './Compare'
import { pizarraText, type PizarraCopyKey } from './copy'
import styles from './Pizarra.module.scss'
import { TimelineLine } from './Timeline'

export const PIZARRA_NOSCRIPT_TITLE_ID = 'lab-a14-noscript-title'

export function PizarraNoscript({ lang }: { lang: Locale }) {
  const text = pizarraText(lang)
  const runs = { lww: pizarraRun('lww'), occ: pizarraRun('occ') }
  return (
    <section className={styles.noscript} aria-labelledby={PIZARRA_NOSCRIPT_TITLE_ID} data-cw-pizarra-noscript="">
      <h5 id={PIZARRA_NOSCRIPT_TITLE_ID} className={styles.blockTitle}>
        {text('pizarra.noscript.title', { seed: PIZARRA_DEFAULT_SEED })}
      </h5>
      <p className={styles.fictional}>{text('pizarra.fictional')}</p>
      <p>{text('pizarra.noscript.lww')}</p>
      <p>{text('pizarra.noscript.occ')}</p>
      <Compare finals={{ lww: runs.lww.final.counters, occ: runs.occ.final.counters }} seed={PIZARRA_DEFAULT_SEED} text={text} />
      {PIZARRA_MODES.map((mode) => {
        const excerpt = firstConflict(runs[mode])
        if (!excerpt) return null
        return (
          <div key={mode} className={styles.excerpt} data-cw-pizarra-excerpt={mode}>
            <p className={styles.blockTitle}>{text('pizarra.noscript.excerpt', { mode: text(`pizarra.mode.${mode}` as PizarraCopyKey) })}</p>
            <ol className={styles.entries}>
              {excerpt.events.map((event) => (
                <TimelineLine key={event.index} event={event} lang={lang} text={text} />
              ))}
            </ol>
          </div>
        )
      })}
      <pre className={styles.pasteText} data-cw-pizarra-paste-text="">
        {PIZARRA_PASTE[lang]}
      </pre>
    </section>
  )
}

export default PizarraNoscript

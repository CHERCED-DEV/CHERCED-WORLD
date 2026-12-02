import type { PizarraCounters } from '@/lib/ailab/pizarra/engine'
import type { PizarraCopyKey, PizarraText } from './copy'
import styles from './Pizarra.module.scss'

export const PIZARRA_COUNTERS = ['writes', 'conflicts', 'retries', 'lost'] as const

export type PizarraCounterKey = (typeof PIZARRA_COUNTERS)[number]

export type CountersProps = { counters: PizarraCounters; text: PizarraText; titleId: string }

export function Counters({ counters, text, titleId }: CountersProps) {
  return (
    <section className={styles.counters} aria-labelledby={titleId} data-cw-pizarra-counters="">
      <h5 id={titleId} className="cw-visually-hidden">
        {text('pizarra.counters.title')}
      </h5>
      <dl className={styles.counterList}>
        {PIZARRA_COUNTERS.map((key) => (
          <div key={key} className={styles.counter} data-cw-pizarra-counter={key} data-value={counters[key]} data-alert={key === 'lost' && counters.lost > 0 ? '' : undefined}>
            <dt>{text(`pizarra.counter.${key}` as PizarraCopyKey)}</dt>
            <dd>{counters[key]}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

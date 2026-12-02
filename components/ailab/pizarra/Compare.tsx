import type { PizarraCounters } from '@/lib/ailab/pizarra/engine'
import { PIZARRA_MODES, type PizarraMode } from '@/lib/ailab/pizarra/model'
import type { PizarraCopyKey, PizarraText } from './copy'
import styles from './Pizarra.module.scss'

export const PIZARRA_COMPARE_ROWS = ['writes', 'conflicts', 'preconditionFailed', 'retries', 'lost'] as const

const ROW_LABEL: Record<(typeof PIZARRA_COMPARE_ROWS)[number], PizarraCopyKey> = {
  writes: 'pizarra.counter.writes',
  conflicts: 'pizarra.counter.conflicts',
  preconditionFailed: 'pizarra.compare.preconditionFailed',
  retries: 'pizarra.counter.retries',
  lost: 'pizarra.counter.lost',
}

export type CompareProps = { finals: Readonly<Record<PizarraMode, PizarraCounters>>; seed: number; text: PizarraText; current?: PizarraMode }

export function Compare({ finals, seed, text, current }: CompareProps) {
  return (
    <table className={styles.compare} data-cw-pizarra-compare="">
      <caption className={styles.blockTitle}>{text('pizarra.compare.title', { seed })}</caption>
      <thead>
        <tr>
          <th scope="col">{text('pizarra.compare.metric')}</th>
          {PIZARRA_MODES.map((mode) => (
            <th key={mode} scope="col" data-cw-pizarra-compare-mode={mode} aria-current={current === mode ? 'true' : undefined}>
              {text(`pizarra.mode.${mode}` as PizarraCopyKey)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {PIZARRA_COMPARE_ROWS.map((row) => (
          <tr key={row} data-cw-pizarra-compare-row={row}>
            <th scope="row">{text(ROW_LABEL[row])}</th>
            {PIZARRA_MODES.map((mode) => (
              <td key={mode} data-mode={mode} data-alert={row === 'lost' && finals[mode].lost > 0 ? '' : undefined}>
                {finals[mode][row]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

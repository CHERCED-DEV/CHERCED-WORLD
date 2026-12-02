import { PIZARRA_APORTES, PIZARRA_CARD_TITLES, PIZARRA_CARDS } from '@/content/ailab/pizarra/scenario'
import { pizarraEntry } from '@/lib/ailab/pizarra/api'
import type { PizarraFrame } from '@/lib/ailab/pizarra/engine'
import type { PizarraMode } from '@/lib/ailab/pizarra/model'
import type { Locale } from '@/lib/i18n/config'
import { agentName, type PizarraCopyKey, type PizarraText } from './copy'
import styles from './Pizarra.module.scss'

export type BoardProps = { lang: Locale; text: PizarraText; frame: PizarraFrame; mode: PizarraMode; titleId: string }

export function aporteText(id: string, lang: Locale): string {
  return PIZARRA_APORTES[id]?.[lang] ?? id
}

export function Board({ lang, text, frame, mode, titleId }: BoardProps) {
  return (
    <section className={styles.board} aria-labelledby={titleId} data-cw-pizarra-board="">
      <h5 id={titleId} className={styles.blockTitle}>
        {text('pizarra.board.title')}
      </h5>
      <ul className={styles.cards}>
        {PIZARRA_CARDS.map((id) => {
          const entry = pizarraEntry(frame.store, id)
          const lost = frame.lost.filter((loss) => loss.card === id)
          return (
            <li key={id} className={styles.card} data-cw-pizarra-card={id} data-estado={entry?.card.estado ?? 'ausente'}>
              <div className={styles.cardHead}>
                <h6 className={styles.cardTitle}>{PIZARRA_CARD_TITLES[id][lang]}</h6>
                {entry ? (
                  <span className={styles.cardMeta}>
                    <span className={styles.estado} data-cw-pizarra-estado={entry.card.estado}>
                      {text(`pizarra.state.${entry.card.estado}` as PizarraCopyKey)}
                    </span>
                    <span className={styles.version} data-cw-pizarra-version={mode === 'occ' ? entry.version : ''}>
                      {mode === 'occ' ? text('pizarra.card.version', { version: entry.version }) : text('pizarra.card.noVersion')}
                    </span>
                  </span>
                ) : (
                  <span className={styles.cardMeta}>{text('pizarra.card.missing')}</span>
                )}
              </div>
              {entry || lost.length ? (
                <ul className={styles.aportes}>
                  {entry?.card.aportes.map((aporte) => (
                    <li key={aporte.id} className={styles.aporte} data-cw-pizarra-aporte={aporte.id} data-autor={aporte.autor}>
                      <span className={styles.autor} data-autor={aporte.autor}>
                        {agentName(text, aporte.autor)}
                      </span>
                      <span>{aporteText(aporte.id, lang)}</span>
                    </li>
                  ))}
                  {lost.map((loss) => (
                    <li key={loss.aporte} className={styles.aporte} data-cw-pizarra-lost={loss.aporte} data-autor={loss.autor}>
                      <span className={styles.autor} data-autor={loss.autor}>
                        {agentName(text, loss.autor)}
                      </span>
                      <span className={styles.lostText}>
                        <del>{aporteText(loss.aporte, lang)}</del>
                        <span className={styles.lostNote}>{text('pizarra.lost', { by: agentName(text, loss.by) })}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

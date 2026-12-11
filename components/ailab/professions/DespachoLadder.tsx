import { useId } from 'react'
import { ladderBasisUsd, rungNumber, type DespachoLadder as Ladder, type LadderStep } from '@/lib/ai/professions/despacho/ladder-schema'
import type { Locale } from '@/lib/i18n/config'
import { professionsCop, professionsList, professionsNumber, professionsText, professionsUsd, type ProfessionsCopyKey, type ProfessionsText } from './copy'
import { savedPct, sessionTotals, type LadderSession } from './ladder-session'
import styles from './Professions.module.scss'

const FREE_RUNGS = new Set(['rules', 'search', 'closed'])

function rungName(text: ProfessionsText, rung: string): string {
  return text(`professions.ladder.rung.${rung}` as ProfessionsCopyKey)
}

function stepCost(text: ProfessionsText, step: LadderStep, simulated: boolean, lang: Locale): string {
  if (FREE_RUNGS.has(step.rung) || step.calls === 0) return text('professions.ladder.cost', { usd: '0' })
  if (simulated) return text('professions.ladder.cost.estimate', { usd: professionsUsd(step.estimateUsd, lang) })
  return text('professions.ladder.cost', { usd: professionsUsd(step.costUsd, lang) })
}

function detailOf(step: LadderStep, lang: Locale, none: string): string {
  return step.detail.length > 0 ? professionsList(step.detail, lang) : none
}

export function LadderSummary({ lang, ladder }: { lang: Locale; ladder: Ladder }) {
  const text = professionsText(lang)
  const basis = professionsUsd(ladderBasisUsd(ladder), lang)
  const direct = professionsUsd(ladder.direct.usd, lang)
  return (
    <p className={styles.rungLine} data-cw-despacho-rung={ladder.resolvedAt}>
      <span className={styles.rungBadge}>{text('professions.ladder.resolved', { n: rungNumber(ladder.resolvedAt), rung: rungName(text, ladder.resolvedAt) })}</span>{' '}
      {text(ladder.simulated ? 'professions.ladder.summary.simulated' : 'professions.ladder.summary', { usd: basis, direct })}
    </p>
  )
}

export function DespachoLadder({ lang, ladder }: { lang: Locale; ladder: Ladder }) {
  const text = professionsText(lang)
  const uid = useId()
  const none = text('professions.ladder.none')
  const basis = ladderBasisUsd(ladder)
  const negative = ladder.negative
  return (
    <section className={styles.ladder} aria-labelledby={`${uid}-ladder`} data-cw-despacho-ladder={ladder.resolvedAt} data-simulated={ladder.simulated ? 'true' : 'false'}>
      <p className={styles.label} id={`${uid}-ladder`}>
        {text('professions.ladder.title')}
      </p>
      <ol className={styles.ladderSteps}>
        {ladder.steps.map((step) => (
          <li
            key={step.rung}
            className={styles.ladderStep}
            data-cw-ladder-step={step.rung}
            data-state={step.state}
            data-reason={step.reason}
            aria-current={step.rung === ladder.resolvedAt ? 'step' : undefined}
          >
            <span className={styles.ladderHead}>
              <span className={styles.rungName}>
                {rungNumber(step.rung)}. {rungName(text, step.rung)}
              </span>
              <span className={styles.status}>{text(`professions.ladder.state.${step.state}` as ProfessionsCopyKey)}</span>
              <span className={styles.rungCost} data-cw-ladder-cost={step.rung}>
                {stepCost(text, step, ladder.simulated, lang)}
              </span>
            </span>
            <span className={styles.note}>{text(`professions.ladder.reason.${step.reason}` as ProfessionsCopyKey, { detail: detailOf(step, lang, none) })}</span>
          </li>
        ))}
      </ol>
      <p className={styles.muted} data-cw-ladder-direct="">
        {text('professions.ladder.direct', {
          model: ladder.direct.model,
          input: professionsNumber(ladder.direct.inputTokens, lang),
          output: professionsNumber(ladder.direct.outputTokens, lang),
          usd: professionsUsd(ladder.direct.usd, lang),
          cop: professionsCop(ladder.direct.usd, lang),
        })}
      </p>
      <p className={styles.saved} data-cw-ladder-saved={ladder.savedUsd >= 0 ? 'saved' : 'more'}>
        {ladder.savedUsd >= 0
          ? text('professions.ladder.saved', { usd: professionsUsd(ladder.savedUsd, lang), pct: savedPct(ladder.savedUsd, ladder.direct.usd) })
          : text('professions.ladder.more', { usd: professionsUsd(basis - ladder.direct.usd, lang) })}{' '}
        {text('professions.ladder.cap', { usd: professionsUsd(ladder.capUsd, lang) })}
      </p>
      {ladder.conflicts.length > 0 ? (
        <p className={styles.muted} data-cw-ladder-conflicts="">
          {text('professions.ladder.conflicts', { items: professionsList(ladder.conflicts.map((conflict) => `${conflict.id} (${professionsList(conflict.pieces, lang)})`), lang) })}
        </p>
      ) : null}
      {ladder.completed.length > 0 ? (
        <p className={styles.muted} data-cw-ladder-completed="">
          {text('professions.ladder.completed', { items: professionsList(ladder.completed, lang) })}
        </p>
      ) : null}
      {ladder.search.terms.length > 0 && !negative ? (
        <p className={styles.muted} data-cw-ladder-search="">
          {text('professions.ladder.search', {
            terms: professionsList(ladder.search.terms, lang),
            missing: ladder.search.missing.length > 0 ? professionsList(ladder.search.missing, lang) : none,
          })}
        </p>
      ) : null}
      {negative ? (
        <div className={styles.negative} data-cw-ladder-negative={negative.why}>
          <p className={styles.label}>{text('professions.ladder.negative')}</p>
          <dl className={styles.facts}>
            <div>
              <dt>{text('professions.ladder.negative.terms')}</dt>
              <dd>{negative.terms.length > 0 ? professionsList(negative.terms, lang) : none}</dd>
            </div>
            <div>
              <dt>{text('professions.ladder.negative.pieces')}</dt>
              <dd>{negative.pieces.length > 0 ? professionsList(negative.pieces, lang) : none}</dd>
            </div>
            <div>
              <dt>{text('professions.ladder.negative.notFound')}</dt>
              <dd>{negative.notFound.length > 0 ? professionsList(negative.notFound, lang) : text('professions.ladder.negative.notFound.none')}</dd>
            </div>
            <div>
              <dt>{text('professions.ladder.negative.why')}</dt>
              <dd>{text(`professions.ladder.negative.why.${negative.why}` as ProfessionsCopyKey)}</dd>
            </div>
          </dl>
        </div>
      ) : null}
    </section>
  )
}

export function LadderSessionView({ lang, session }: { lang: Locale; session: LadderSession }) {
  const text = professionsText(lang)
  const totals = sessionTotals(session)
  return (
    <section className={styles.session} aria-label={text('professions.ladder.session')} data-cw-despacho-session={totals.count}>
      <p className={styles.label}>{text('professions.ladder.session')}</p>
      <p className={styles.muted} role="status" aria-live="polite" aria-atomic="true">
        {totals.count === 0
          ? text('professions.ladder.session.empty')
          : text('professions.ladder.session.value', {
              count: totals.count,
              ladder: professionsUsd(totals.ladder, lang),
              direct: professionsUsd(totals.direct, lang),
              saved: professionsUsd(totals.saved, lang),
              pct: totals.pct,
            })}
      </p>
      {totals.simulated > 0 ? <p className={styles.muted}>{text('professions.ladder.session.simulated', { count: totals.simulated })}</p> : null}
    </section>
  )
}

export default DespachoLadder

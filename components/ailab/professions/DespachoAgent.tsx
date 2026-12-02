'use client'

import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { professionPieces } from '@/content/ailab/professions/despacho/extra-material'
import { DESPACHO_SUGGESTED, pregeneratedDespacho, type DespachoSuggestedId } from '@/content/ailab/professions/despacho/suggested'
import { DESPACHO_CASE } from '@/content/ailab/showcases/despacho'
import { typicalCostUsd } from '@/lib/ai/models'
import { despachoAnswerSchema, type DespachoAnswer } from '@/lib/ai/professions/despacho/schema'
import { DESPACHO_LADDER_CAP_USD, PROFESSION_USES_PER_DAY } from '@/lib/ai/professions/limits'
import type { Locale } from '@/lib/i18n/config'
import { professionsList, professionsText, professionsUsd, type ProfessionsCopyKey } from './copy'
import { LadderSessionView, LadderSummary } from './DespachoLadder'
import { addToSession, EMPTY_SESSION, type LadderSession } from './ladder-session'
import { ProfessionLive, type ProfessionStatusView } from './ProfessionLive'
import styles from './Professions.module.scss'

export type DespachoAgentProps = { lang: Locale; status: ProfessionStatusView | null; renderTrace?: (answer: DespachoAnswer) => ReactNode }

export function readDespacho(body: unknown): DespachoAnswer | null {
  const parsed = despachoAnswerSchema.safeParse((body as { answer?: unknown } | null)?.answer)
  return parsed.success ? parsed.data : null
}

export function DespachoAnswerView({ lang, answer, trace }: { lang: Locale; answer: DespachoAnswer; trace?: ReactNode }) {
  const text = professionsText(lang)
  const uid = useId()
  const titles = useMemo(() => new Map(professionPieces().map((piece) => [piece.id, piece.title[lang]])), [lang])
  const pieces = (ids: readonly string[]) => (ids.length > 0 ? text('professions.despacho.pieces', { pieces: professionsList(ids, lang) }) : null)
  const refusalTitle = answer.law.kind === 'outside' ? text('professions.despacho.outside.title') : text('professions.despacho.law.title')
  const onlyRefusal = answer.refusal !== null && answer.law.kind !== 'mixed'
  return (
    <article className={styles.answer} data-cw-despacho-answer={answer.simulated ? 'simulated' : 'live'} aria-label={text('professions.despacho.answer')}>
      <p className={styles.quote}>{text('professions.despacho.question', { question: answer.question })}</p>
      {answer.simulated ? (
        <p className={styles.simulated} data-cw-professions-simulated="">
          <span className={styles.badge}>{text('professions.simulated')}</span> {text('professions.simulated.note')}
        </p>
      ) : null}
      <LadderSummary lang={lang} ladder={answer.ladder} />
      {answer.refusal ? (
        <div className={styles.refusal} role="note" data-cw-despacho-refusal={answer.law.kind}>
          <p className={styles.label}>{refusalTitle}</p>
          <p>{answer.refusal.text}</p>
          {answer.law.kind === 'mixed' && answer.law.lawPart ? <p className={styles.muted}>{text('professions.despacho.law.part', { part: answer.law.lawPart })}</p> : null}
          <p className={styles.label}>{text('professions.despacho.offers')}</p>
          <ul className={styles.list}>
            {answer.refusal.offers.map((offer) => (
              <li key={offer}>{offer}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {onlyRefusal ? null : (
        <>
          <p className={styles.answerText} data-cw-despacho-text="">
            {answer.text}
          </p>
          <div className={styles.answerGrid}>
            <section aria-labelledby={`${uid}-citations`} className={styles.block}>
              <h6 className={styles.blockTitle} id={`${uid}-citations`}>
                {text('professions.despacho.citations')}
              </h6>
              {answer.citations.length === 0 ? <p className={styles.muted}>{text('professions.despacho.empty')}</p> : null}
              <ul className={styles.list}>
                {answer.citations.map((citation) => (
                  <li key={`${citation.piece}-${citation.relation}-${citation.note}`} data-cw-despacho-citation={citation.piece} data-relation={citation.relation}>
                    <span className={styles.piece}>{citation.piece}</span> <span className={styles.relation}>{text(`professions.despacho.relation.${citation.relation}` as ProfessionsCopyKey)}</span>{' '}
                    <span className={styles.muted}>· {titles.get(citation.piece)}</span>
                    {citation.quote ? (
                      <span className={styles.quoteLine} data-cw-despacho-quote={citation.piece}>
                        {text('professions.despacho.quote', { quote: citation.quote })}
                      </span>
                    ) : null}
                    <span className={styles.note}>{citation.note}</span>
                  </li>
                ))}
              </ul>
            </section>
            {answer.facts.length > 0 ? (
              <section className={styles.block}>
                <h6 className={styles.blockTitle}>{text('professions.despacho.facts')}</h6>
                <ul className={styles.list}>
                  {answer.facts.map((fact) => (
                    <li key={fact.id} data-cw-despacho-fact={fact.id} data-status={fact.status}>
                      <span className={styles.piece}>{fact.id}</span> <span className={styles.status}>{text(`professions.despacho.status.${fact.status}` as ProfessionsCopyKey)}</span>{' '}
                      <span className={styles.muted}>{DESPACHO_CASE.facts.find((item) => item.id === fact.id)?.text[lang]}</span>
                      {pieces(fact.pieces) ? <span className={styles.note}>{pieces(fact.pieces)}</span> : null}
                      {fact.downgraded ? <span className={styles.warning}>{text('professions.despacho.downgraded')}</span> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {answer.dates.length > 0 ? (
              <section className={styles.block}>
                <h6 className={styles.blockTitle}>{text('professions.despacho.dates')}</h6>
                <ol className={styles.list}>
                  {answer.dates.map((date) => (
                    <li key={date.text} data-cw-despacho-date="" data-certainty={date.certainty}>
                      <span className={styles.status}>{text(`professions.despacho.certainty.${date.certainty}` as ProfessionsCopyKey)}</span> {date.text}
                      {pieces(date.pieces) ? <span className={styles.note}>{pieces(date.pieces)}</span> : null}
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
            <section className={styles.block}>
              <h6 className={styles.blockTitle}>{text('professions.despacho.missing')}</h6>
              {answer.missing.length === 0 ? <p className={styles.muted}>{text('professions.despacho.empty')}</p> : null}
              <ul className={styles.list}>
                {answer.missing.map((item) => (
                  <li key={item} data-cw-despacho-missing="">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
      {trace}
    </article>
  )
}

export function DespachoAgent({ lang, status, renderTrace }: DespachoAgentProps) {
  const text = professionsText(lang)
  const uid = useId()
  const first = DESPACHO_SUGGESTED[0]!.id
  const [selected, setSelected] = useState<DespachoSuggestedId | null>(first)
  const [live, setLive] = useState<DespachoAnswer | null>(null)
  const [session, setSession] = useState<LadderSession>(() => addToSession(EMPTY_SESSION, `suggested-${first}`, pregeneratedDespacho(first, lang)?.ladder))
  const answerRef = useRef<HTMLDivElement>(null)
  const liveCount = useRef(0)
  const answer = live ?? (selected ? pregeneratedDespacho(selected, lang) : null)
  const pieces = useMemo(() => professionPieces(), [])
  const intro = text('professions.live.intro.despacho', {
    usd: professionsUsd(typicalCostUsd('despacho') ?? 0, lang),
    cap: professionsUsd(DESPACHO_LADDER_CAP_USD, lang),
    uses: PROFESSION_USES_PER_DAY,
  })

  const choose = (id: DespachoSuggestedId) => {
    setLive(null)
    setSelected(id)
    setSession((current) => addToSession(current, `suggested-${id}`, pregeneratedDespacho(id, lang)?.ladder))
  }

  return (
    <div className={styles.agent} data-cw-professions-agent="despacho">
      <header className={styles.intro}>
        <p className={styles.madeUp} data-cw-made-up="">
          {text('professions.madeUp')}
        </p>
        <h5 className={styles.title}>{DESPACHO_CASE.title[lang]}</h5>
        <p className={styles.lead}>{DESPACHO_CASE.summary[lang]}</p>
      </header>

      <details className={styles.disclosure} data-cw-despacho-material="">
        <summary>{text('professions.despacho.material', { count: pieces.length })}</summary>
        <ul className={styles.list}>
          {pieces.map((piece) => (
            <li key={piece.id} data-cw-despacho-piece={piece.id} data-origin={piece.origin}>
              <span className={styles.piece}>{piece.id}</span> {piece.title[lang]}
              <span className={styles.note}>{text('professions.despacho.piece.by', { who: piece.by[lang], date: piece.date[lang] })}</span>
              {piece.note ? <span className={styles.note}>{piece.note[lang]}</span> : null}
              {piece.origin === '049' ? <span className={styles.badge}>{text('professions.despacho.piece.new')}</span> : null}
              {piece.embeddedInstruction ? <span className={styles.warning}>{text('professions.despacho.piece.injection')}</span> : null}
            </li>
          ))}
        </ul>
      </details>

      <fieldset className={styles.choices} data-cw-despacho-suggested="">
        <legend className={styles.blockTitle}>{text('professions.despacho.suggested')}</legend>
        <p className={styles.muted}>{text('professions.despacho.suggested.hint')}</p>
        {DESPACHO_SUGGESTED.map((item) => (
          <label key={item.id} className={styles.choice}>
            <input
              type="radio"
              name={`${uid}-suggested`}
              value={item.id}
              checked={live === null && selected === item.id}
              onChange={() => choose(item.id)}
              data-cw-despacho-question={item.id}
            />
            <span>{item.question[lang]}</span>
          </label>
        ))}
      </fieldset>

      <ProfessionLive<DespachoAnswer>
        lang={lang}
        trade="despacho"
        status={status}
        read={readDespacho}
        intro={intro}
        onStart={() => undefined}
        onDone={(value) => {
          liveCount.current += 1
          setSession((current) => addToSession(current, `live-${liveCount.current}`, value.ladder))
          setLive(value)
          setSelected(null)
          answerRef.current?.focus()
        }}
      />

      <p className="cw-visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {answer ? text('professions.despacho.showing', { question: answer.question }) : ''}
      </p>
      <div ref={answerRef} tabIndex={-1} className={styles.answerWrap} data-cw-despacho-result="">
        {answer ? <DespachoAnswerView lang={lang} answer={answer} trace={renderTrace?.(answer)} /> : null}
      </div>
      <LadderSessionView lang={lang} session={session} />
      <p className={styles.muted}>{text('professions.despacho.limits')}</p>
    </div>
  )
}

export default DespachoAgent

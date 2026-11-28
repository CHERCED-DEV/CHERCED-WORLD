'use client'

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { useObraPython } from '@/components/ailab/showcases/use-obra-python'
import { Button } from '@/components/ui/Button'
import { OBRA_SUGGESTED, obraPregeneratedKey, pregeneratedObra, type ObraSuggestedId } from '@/content/ailab/professions/obra/suggested'
import { OBRA_CONTINGENCY, OBRA_LOG, OBRA_PRICES, OBRA_SAMPLE, OBRA_UNIT_SYMBOL, type ObraDimension, type ObraEntry, type ObraKind } from '@/content/ailab/showcases/obra'
import type { LabDownload, LabExperimentId } from '@/content/types'
import { formatBytes } from '@/lib/ailab/core/format'
import { ESTIMATE_PY } from '@/lib/ailab/pyodide/estimate-source'
import { entryText, formatDecimal, formatMoney, formatPercent, formatQuantity, inputKey, obraInput } from '@/lib/ailab/pyodide/input'
import { ESTIMATE_ENTRY, type ObraEstimated } from '@/lib/ailab/pyodide/protocol'
import { NEW_ENTRY_FIRST_DAY } from '@/lib/ai/professions/obra/extract'
import { obraProposalSchema, type ObraFieldError, type ObraItem, type ObraProposal } from '@/lib/ai/professions/obra/schema'
import type { Locale } from '@/lib/i18n/config'
import { professionsList, professionsText, type ProfessionsCopyKey, type ProfessionsText } from './copy'
import { ProfessionLive, type ProfessionStatusView } from './ProfessionLive'
import styles from './Professions.module.scss'

export const OBRA_RECALC_DELAY_MS = 250

export type ObraAgentProps = {
  lang: Locale
  status: ProfessionStatusView | null
  experiment: LabExperimentId
  downloads: LabDownload[]
  renderTrace?: (proposal: ObraProposal) => ReactNode
}

type Decision = 'confirmed' | 'discarded'

type Computed = { key: string; estimated: ObraEstimated }

export function readObra(body: unknown): ObraProposal | null {
  const parsed = obraProposalSchema.safeParse((body as { proposal?: unknown } | null)?.proposal)
  return parsed.success ? parsed.data : null
}

export function fieldLabel(field: ObraFieldError['field'], kind: ObraKind | null, lang: Locale, text: ProfessionsText): string {
  if (field === 'count') return text('professions.obra.field.count')
  if (field === 'kind') return text('professions.obra.kind.unknown')
  const entry = OBRA_LOG.find((item) => item.kind === kind)
  return entry ? entry.labels[field][lang] : field
}

export function errorText(error: ObraFieldError, kind: ObraKind | null, lang: Locale, text: ProfessionsText): string {
  const label = fieldLabel(error.field, kind, lang, text)
  const meters = (value: number) => text('professions.obra.value.m', { value: formatDecimal(value, lang, 3) })
  if (error.reason === 'kind') return text('professions.obra.error.kind')
  if (error.reason === 'missing') return text('professions.obra.error.missing', { label })
  if (error.reason === 'integer') return text('professions.obra.error.integer', { label })
  if (error.reason === 'ambiguous') return text('professions.obra.error.ambiguous', { label, said: error.said ?? '' })
  const count = error.field === 'count'
  const show = (value: number | null) => (value === null ? '—' : count ? formatDecimal(value, lang, 0) : meters(value))
  return text('professions.obra.error.range', { label, value: show(error.value), min: show(error.min), max: show(error.max) })
}

export function questionText(error: ObraFieldError, lang: Locale, text: ProfessionsText): string | null {
  if (error.suggestions.length === 0) return null
  const options = error.suggestions.map((option) =>
    text('professions.obra.option', { value: formatDecimal(option.value, lang, 3), unit: option.unit, meters: formatDecimal(option.meters, lang, 3) }),
  )
  return text('professions.obra.question', { options: professionsList(options, lang, 'disjunction') })
}

function ObraItemView({ lang, item, decision, onConfirm, onDiscard }: { lang: Locale; item: ObraItem; decision: Decision | null; onConfirm: () => void; onDiscard: () => void }) {
  const text = professionsText(lang)
  const labels = useMemo(() => {
    const entry = OBRA_LOG.find((log) => log.kind === item.kind)
    return entry ? ({ a: entry.labels.a[lang], b: entry.labels.b[lang], c: entry.labels.c[lang] } satisfies Record<ObraDimension, string>) : null
  }, [item.kind, lang])
  const status = decision === 'confirmed' ? 'confirmed' : item.status
  const show = (value: number | null, digits = 3) => (value === null ? '—' : formatDecimal(value, lang, digits))
  return (
    <li className={styles.entry} data-status={status} data-cw-obra-item={item.kind ?? 'unknown'}>
      <p className={styles.label}>
        {item.kind ? text(`professions.obra.kind.${item.kind}` as ProfessionsCopyKey) : text('professions.obra.kind.unknown')} ·{' '}
        <span data-cw-obra-status={status}>{text(`professions.obra.status.${status}` as ProfessionsCopyKey)}</span>
      </p>
      <p className={styles.quote}>{text('professions.obra.said', { said: item.said })}</p>
      <dl className={styles.values}>
        <div>
          <dt>{text('professions.obra.field.count')}</dt>
          <dd data-cw-obra-value="count">{show(item.values.count, 0)}</dd>
        </div>
        {(['a', 'b', 'c'] as const).map((field) => (
          <div key={field}>
            <dt>{labels ? labels[field] : field}</dt>
            <dd data-cw-obra-value={field}>{item.values[field] === null ? '—' : text('professions.obra.value.m', { value: show(item.values[field]) })}</dd>
          </div>
        ))}
      </dl>
      {item.conversions.length > 0 ? (
        <div className={styles.block}>
          <p className={styles.label}>{text('professions.obra.conversions')}</p>
          <ul className={styles.list}>
            {item.conversions.map((conversion) => (
              <li key={`${conversion.field}-${conversion.said}`} data-cw-obra-conversion={conversion.rule}>
                {text(`professions.obra.conversion.${conversion.rule}` as ProfessionsCopyKey, {
                  said: conversion.said,
                  value: formatDecimal(conversion.value, lang, 3),
                  meters: formatDecimal(conversion.meters, lang, 3),
                })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {item.errors.length > 0 ? (
        <ul className={styles.list} data-cw-obra-errors="">
          {item.errors.map((error, index) => {
            const question = questionText(error, lang, text)
            return (
              <li key={`${error.field}-${index}`} data-cw-obra-error={error.reason} data-field={error.field}>
                <span className={styles.error}>{errorText(error, item.kind, lang, text)}</span>
                {question ? <span className={styles.note}>{question}</span> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      {item.entry && decision === null ? (
        <div className={styles.actions}>
          <Button variant="solid" onClick={onConfirm} data-cw-obra-confirm="">
            {text('professions.obra.confirm')}
          </Button>
          <Button variant="ghost" onClick={onDiscard} data-cw-obra-discard="">
            {text('professions.obra.discard')}
          </Button>
        </div>
      ) : null}
    </li>
  )
}

export function ObraProposalView({
  lang,
  proposal,
  decisions,
  onConfirm,
  onDiscard,
  trace,
}: {
  lang: Locale
  proposal: ObraProposal
  decisions: ReadonlyMap<number, Decision>
  onConfirm: (index: number) => void
  onDiscard: (index: number) => void
  trace?: ReactNode
}) {
  const text = professionsText(lang)
  const price = proposal.price
  const priceLine = price?.id ? OBRA_PRICES.find((item) => item.id === price.id) : null
  return (
    <article className={styles.answer} data-cw-obra-proposal={proposal.status} aria-label={text('professions.obra.proposal')}>
      {proposal.simulated ? (
        <p className={styles.simulated} data-cw-professions-simulated="">
          <span className={styles.badge}>{text('professions.simulated')}</span> {text('professions.simulated.note')}
        </p>
      ) : null}
      {proposal.items.length > 1 ? <p className={styles.note}>{text('professions.obra.multiple', { count: proposal.items.length })}</p> : null}
      {proposal.items.length > 0 ? (
        <ul className={styles.list}>
          {proposal.items.map((item, index) => (
            <ObraItemView key={index} lang={lang} item={item} decision={decisions.get(index) ?? null} onConfirm={() => onConfirm(index)} onDiscard={() => onDiscard(index)} />
          ))}
        </ul>
      ) : null}
      {price ? (
        <p className={styles.refusal} role="note" data-cw-obra-price={price.inList ? 'in-list' : 'not-in-list'}>
          {price.inList && priceLine
            ? text('professions.obra.price.inList', { asked: price.asked, price: formatMoney(priceLine.value, lang), unit: OBRA_UNIT_SYMBOL[priceLine.unit] })
            : text('professions.obra.price.notInList', { asked: price.asked, list: professionsList(OBRA_PRICES.map((item) => item.label[lang]), lang) })}
        </p>
      ) : null}
      {proposal.items.length === 0 && !price ? <p className={styles.note}>{text('professions.obra.nothing')}</p> : null}
      {trace}
    </article>
  )
}

function renumber(entries: readonly ObraEntry[]): ObraEntry[] {
  return entries.map((entry, index) => ({ ...entry, id: `N-${index + 1}`, day: NEW_ENTRY_FIRST_DAY + index }))
}

function ObraEstimate({ lang, experiment, downloads, log, mine }: { lang: Locale; experiment: LabExperimentId; downloads: LabDownload[]; log: ObraEntry[]; mine: number }) {
  const text = professionsText(lang)
  const python = useObraPython({ experiment, downloads, source: ESTIMATE_PY })
  const { phase, runtime } = python.state
  const { estimate } = python
  const [computed, setComputed] = useState<Computed | null>(null)
  const [failed, setFailed] = useState(false)
  const input = useMemo(() => obraInput({}, log), [log])
  const key = inputKey(input)
  const computedKey = computed?.key ?? null
  const hasComputed = computed !== null
  const size = formatBytes(
    downloads.reduce((sum, download) => sum + download.bytes, 0),
    lang,
  )
  const host = downloads[0]?.host ?? 'cdn.jsdelivr.net'

  useEffect(() => {
    if (phase !== 'ready' || computedKey === key) return
    const controller = new AbortController()
    const timer = window.setTimeout(
      () => {
        estimate(input, controller.signal).then(
          (estimated) => {
            if (controller.signal.aborted) return
            setComputed({ key, estimated })
            setFailed(false)
          },
          (error: unknown) => {
            if (controller.signal.aborted || (error as { name?: string } | null)?.name === 'AbortError') return
            setFailed(true)
          },
        )
      },
      hasComputed ? OBRA_RECALC_DELAY_MS : 0,
    )
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [phase, input, key, computedKey, hasComputed, estimate])

  const result = computed?.estimated.estimate ?? null
  const stale = computed !== null && computed.key !== key
  const canRun = phase === 'idle' || phase === 'declined' || phase === 'failed' || (failed && phase === 'ready')
  const notice =
    phase === 'idle' ? text('professions.obra.estimate.idle', { size, host })
    : phase === 'asking' ? text('professions.obra.estimate.asking')
    : phase === 'loading' ? text('professions.obra.estimate.loading')
    : phase === 'declined' ? text('professions.obra.estimate.declined')
    : phase === 'failed' ? text('professions.obra.estimate.failed')
    : failed ? text('professions.obra.estimate.calcFailed')
    : runtime ? text('professions.obra.estimate.ready', { pyodide: runtime.pyodide, python: runtime.python, numpy: runtime.numpy })
    : ''

  return (
    <section className={styles.block} data-cw-obra-estimate={result ? 'ready' : 'pending'} aria-label={text('professions.obra.estimate')}>
      <h6 className={styles.blockTitle}>{text('professions.obra.estimate')}</h6>
      <p className={styles.muted} role="status" aria-live="polite" data-cw-obra-python={phase}>
        {notice}
      </p>
      {mine > 0 && !result ? (
        <p className={styles.note} data-cw-obra-pending="">
          {text('professions.obra.estimate.pending')}
        </p>
      ) : null}
      {canRun ? (
        <div className={styles.actions}>
          <Button variant="solid" onClick={() => void python.activate()} data-cw-obra-run="">
            {phase === 'failed' || failed ? text('professions.obra.estimate.retry') : text('professions.obra.estimate.run')}
          </Button>
        </div>
      ) : null}
      {result ? (
        <div className={styles.tableWrap}>
          <table className={styles.table} data-cw-obra-lines="" aria-busy={stale}>
            <thead>
              <tr>
                <th scope="col">{text('professions.obra.estimate.concept')}</th>
                <th scope="col">{text('professions.obra.estimate.value')}</th>
              </tr>
            </thead>
            <tbody>
              {result.lines.map((line) => {
                const price = OBRA_PRICES.find((item) => item.id === line.id)!
                return (
                  <tr key={line.id}>
                    <th scope="row">
                      {price.label[lang]}
                      <span className={styles.note}>
                        {text('professions.obra.estimate.line', { quantity: formatQuantity(line.quantity, lang), unit: OBRA_UNIT_SYMBOL[line.unit], price: formatMoney(line.price, lang) })}
                      </span>
                    </th>
                    <td>{formatMoney(line.cost, lang)}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{text('professions.obra.estimate.subtotal')}</th>
                <td>{formatMoney(result.subtotal, lang)}</td>
              </tr>
              <tr>
                <th scope="row">{text('professions.obra.estimate.contingency', { rate: formatPercent(OBRA_CONTINGENCY.value, lang) })}</th>
                <td>{formatMoney(result.contingency, lang)}</td>
              </tr>
              <tr>
                <th scope="row">{text('professions.obra.estimate.total')}</th>
                <td data-cw-obra-total="">{formatMoney(result.total, lang)}</td>
              </tr>
            </tfoot>
          </table>
          <p className={styles.note}>{stale ? text('professions.obra.estimate.recalculating') : text('professions.obra.estimate.ms', { ms: formatDecimal(computed!.estimated.ms, lang, 1) })}</p>
          <p className="cw-visually-hidden" role="status" aria-live="polite">
            {stale ? '' : text('professions.obra.estimate.announce', { total: formatMoney(result.total, lang) })}
          </p>
        </div>
      ) : null}
      <p className={styles.note}>
        {text('professions.obra.estimate.example')} {OBRA_SAMPLE.examplePrices[lang]} <code>{ESTIMATE_ENTRY}()</code>
      </p>
    </section>
  )
}

export function ObraAgent({ lang, status, experiment, downloads, renderTrace }: ObraAgentProps) {
  const text = professionsText(lang)
  const uid = useId()
  const [selected, setSelected] = useState<ObraSuggestedId | null>(OBRA_SUGGESTED[0]!.id)
  const [live, setLive] = useState<{ n: number; proposal: ObraProposal } | null>(null)
  const [decisions, setDecisions] = useState<ReadonlyMap<string, ReadonlyMap<number, Decision>>>(new Map())
  const [mine, setMine] = useState<ObraEntry[]>([])
  const resultRef = useRef<HTMLDivElement>(null)
  const proposal = live?.proposal ?? (selected ? pregeneratedObra(selected, lang) : null)
  const proposalKey = live ? `live-${live.n}` : selected ? obraPregeneratedKey(selected, lang) : 'none'
  const current = decisions.get(proposalKey) ?? new Map<number, Decision>()
  const log = useMemo(() => [...OBRA_LOG, ...mine], [mine])

  const decide = (index: number, decision: Decision) => {
    setDecisions((all) => {
      const next = new Map(all)
      next.set(proposalKey, new Map(all.get(proposalKey) ?? []).set(index, decision))
      return next
    })
  }

  const confirm = (index: number) => {
    const entry = proposal?.items[index]?.entry
    if (!entry) return
    setMine((list) => renumber([...list, entry]))
    decide(index, 'confirmed')
  }

  const remove = (id: string) => setMine((list) => renumber(list.filter((entry) => entry.id !== id)))

  return (
    <div className={styles.agent} data-cw-professions-agent="obra">
      <header className={styles.intro}>
        <p className={styles.madeUp} data-cw-made-up="">
          {text('professions.madeUp')}
        </p>
        <h5 className={styles.title}>{OBRA_SAMPLE.title[lang]}</h5>
        <p className={styles.lead}>{OBRA_SAMPLE.summary[lang]}</p>
      </header>

      <fieldset className={styles.choices} data-cw-obra-suggested="">
        <legend className={styles.blockTitle}>{text('professions.obra.suggested')}</legend>
        <p className={styles.muted}>{text('professions.obra.suggested.hint')}</p>
        {OBRA_SUGGESTED.map((item) => (
          <label key={item.id} className={styles.choice}>
            <input
              type="radio"
              name={`${uid}-suggested`}
              value={item.id}
              checked={live === null && selected === item.id}
              onChange={() => {
                setLive(null)
                setSelected(item.id)
              }}
              data-cw-obra-phrase={item.id}
            />
            <span>{item.text[lang]}</span>
          </label>
        ))}
      </fieldset>

      <ProfessionLive<ObraProposal>
        lang={lang}
        trade="obra"
        status={status}
        read={readObra}
        onStart={() => undefined}
        onDone={(value) => {
          setLive((previous) => ({ n: (previous?.n ?? 0) + 1, proposal: value }))
          setSelected(null)
          resultRef.current?.focus()
        }}
      />

      <div ref={resultRef} tabIndex={-1} className={styles.answerWrap} data-cw-obra-result="">
        {proposal ? (
          <ObraProposalView
            lang={lang}
            proposal={proposal}
            decisions={current}
            onConfirm={confirm}
            onDiscard={(index) => decide(index, 'discarded')}
            trace={renderTrace?.(proposal)}
          />
        ) : null}
      </div>

      <section className={styles.block} data-cw-obra-log="">
        <h6 className={styles.blockTitle}>{text('professions.obra.log')}</h6>
        <ol className={styles.list}>
          {log.map((entry) => {
            const own = mine.includes(entry)
            const row = Object.fromEntries((['count', 'a', 'b', 'c'] as const).map((field) => [field, formatDecimal(entry.values[field], lang)])) as Record<'count' | 'a' | 'b' | 'c', string>
            return (
              <li key={entry.id} data-cw-obra-log-entry={entry.id} data-own={own ? '' : undefined}>
                <span className={styles.piece}>{entry.id}</span> <span className={styles.status}>{own ? text('professions.obra.log.mine') : text('professions.obra.log.sample')}</span>{' '}
                <span className={styles.muted}>{text('professions.obra.day', { day: entry.day })}</span>
                <span className={styles.note}>{entryText(entry, row, lang)}</span>
                {own ? (
                  <Button variant="ghost" size="sm" onClick={() => remove(entry.id)} data-cw-obra-remove={entry.id}>
                    {text('professions.obra.log.remove', { id: entry.id })}
                  </Button>
                ) : null}
              </li>
            )
          })}
        </ol>
        {mine.length === 0 ? <p className={styles.muted}>{text('professions.obra.log.empty')}</p> : null}
      </section>

      <ObraEstimate lang={lang} experiment={experiment} downloads={downloads} log={log} mine={mine.length} />
      <p className={styles.muted}>{text('professions.obra.limits')}</p>
    </div>
  )
}

export default ObraAgent

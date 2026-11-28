'use client'

import { useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import type { KbAnswer, KbGuard, KbTraceStep } from '@/lib/ai/kb/types'
import type { Locale } from '@/lib/i18n/config'
import { kbCop, kbNumber, kbText, kbUsd, type KbText } from './copy'
import styles from './KbStage.module.scss'

export function guardText(guard: KbGuard, text: KbText): string {
  switch (guard.id) {
    case 'citas':
      return text('kb.guard.citas', { valid: guard.valid, dropped: guard.dropped })
    case 'confianza':
      return guard.model
        ? text('kb.guard.confianza', { rule: text(`kb.confidence.${guard.rule}`), model: text(`kb.confidence.${guard.model}`), final: text(`kb.confidence.${guard.final}`) })
        : text('kb.guard.confianzaSinModelo', { rule: text(`kb.confidence.${guard.rule}`), final: text(`kb.confidence.${guard.final}`) })
    case 'instrucciones':
      return text('kb.guard.instrucciones', { count: guard.fragments.length })
    case 'ids':
      return text('kb.guard.ids', { count: guard.count })
    case 'alcance':
      return text('kb.guard.alcance', { scope: text(`kb.scope.${guard.scope}`) })
    default:
      return text(`kb.guard.${guard.id}`)
  }
}

function stepText(step: KbTraceStep, lang: Locale, text: KbText): string {
  const ms = kbNumber(step.ms, lang)
  if (step.kind === 'buscar') return text(step.otherLanguage ? 'kb.trace.step.buscarOtro' : 'kb.trace.step.buscar', { query: step.query, count: step.hits.length, ms })
  if (step.kind === 'leer') return text('kb.trace.step.leer', { count: step.ids.length, ms })
  return text('kb.trace.step.modelo', {
    provider: text(`kb.provider.${step.provider}`),
    model: step.model,
    action: text(`kb.trace.action.${step.action}`),
    input: kbNumber(step.inputTokens, lang),
    output: kbNumber(step.outputTokens, lang),
    ms,
    usd: kbUsd(step.costUsd, lang),
  })
}

export type KbTraceProps = { lang: Locale; answer: KbAnswer; defaultOpen?: boolean }

export function KbTrace({ lang, answer, defaultOpen = false }: KbTraceProps) {
  const text = kbText(lang)
  const id = useId()
  const [open, setOpen] = useState(defaultOpen)
  const { trace } = answer
  const flagged = new Set(trace.steps.flatMap((step) => (step.kind === 'leer' ? step.instructions : step.kind === 'buscar' ? step.hits.filter((hit) => hit.instructions).map((hit) => hit.id) : [])))
  return (
    <section className={styles.trace} data-cw-kb-trace={open ? 'open' : 'closed'}>
      <Button variant="ghost" size="sm" aria-expanded={open} aria-controls={`${id}-panel`} onClick={() => setOpen((value) => !value)} data-cw-kb-trace-toggle="">
        {text('kb.trace.toggle')}
      </Button>
      <div id={`${id}-panel`} className={styles.tracePanel} hidden={!open} data-cw-kb-trace-panel="">
        <p className={styles.label}>{text('kb.trace.steps')}</p>
        {trace.steps.length > 0 ? (
          <ol className={styles.steps}>
            {trace.steps.map((step, index) => (
              <li key={`${step.kind}-${index}`} data-cw-kb-step={step.kind}>
                <span>
                  {step.kind === 'modelo' && step.retry ? `${text('kb.trace.step.reintento')}: ` : ''}
                  {stepText(step, lang, text)}
                </span>
                {step.kind === 'buscar' && step.hits.length > 0 ? (
                  <ul className={styles.hits}>
                    {step.hits.map((hit) => (
                      <li key={hit.id} data-cw-kb-hit={hit.id}>
                        <code>{text('kb.trace.hit', { id: hit.id, score: kbNumber(hit.score, lang, 2) })}</code>
                        {!hit.current ? <span className={styles.flag}>{text('kb.trace.hitOld')}</span> : null}
                        {hit.instructions ? (
                          <span className={`${styles.flag} ${styles.alarmFlag}`} data-cw-kb-flag="instrucciones">
                            {text('kb.source.instructions')}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {step.kind === 'leer' && step.ids.length > 0 ? (
                  <ul className={styles.hits}>
                    {step.ids.map((fragmentId) => (
                      <li key={fragmentId}>
                        <code>{fragmentId}</code>
                        {flagged.has(fragmentId) ? <span className={`${styles.flag} ${styles.alarmFlag}`}>{text('kb.source.instructions')}</span> : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className={styles.muted}>{text('kb.trace.noModel')}</p>
        )}
        <p className={styles.label}>{text('kb.trace.guards')}</p>
        <ul className={styles.list}>
          {trace.guards.map((guard, index) => (
            <li key={`${guard.id}-${index}`} data-cw-kb-guard={guard.id}>
              {guardText(guard, text)}
            </li>
          ))}
        </ul>
        <p className={styles.label}>{text('kb.trace.dropped')}</p>
        {answer.dropped.length > 0 ? (
          <ul className={styles.list}>
            {answer.dropped.map((item, index) => (
              <li key={`${item.fragmentId}-${index}`} data-cw-kb-dropped={item.reason}>
                <s>{text('kb.trace.dropped.item', { id: item.fragmentId, quote: item.quote, reason: text(`kb.reason.${item.reason}`) })}</s>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>{text('kb.trace.droppedNone')}</p>
        )}
        <p className={styles.muted} data-cw-kb-provider={answer.provider ?? 'ninguno'}>
          {answer.provider && answer.model ? text('kb.trace.provider', { provider: text(`kb.provider.${answer.provider}`), model: answer.model }) : text('kb.trace.noModel')}
        </p>
        <p className={styles.total} data-cw-kb-total="">
          {text('kb.trace.total', {
            ms: kbNumber(trace.totals.ms, lang),
            input: kbNumber(trace.totals.inputTokens, lang),
            output: kbNumber(trace.totals.outputTokens, lang),
            usd: kbUsd(trace.totals.costUsd, lang),
            cop: kbCop(trace.totals.costUsd, lang),
          })}
        </p>
        <p className={styles.muted}>{text('kb.trace.note')}</p>
      </div>
    </section>
  )
}

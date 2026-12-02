import type { ReactNode } from 'react'
import type { ProfessionTrace as Trace } from '@/lib/ai/professions/trace'
import type { Locale } from '@/lib/i18n/config'
import { professionsCop, professionsList, professionsNumber, professionsText, professionsUsd, type ProfessionsCopyKey } from './copy'
import styles from './Professions.module.scss'

export type ProfessionTraceProps = { lang: Locale; trace: Trace; children?: ReactNode }

export function ProfessionTrace({ lang, trace, children }: ProfessionTraceProps) {
  const text = professionsText(lang)
  const ids = (values: readonly string[]) => (values.length > 0 ? professionsList(values, lang) : text('professions.despacho.empty'))
  return (
    <details className={styles.trace} data-cw-professions-trace={trace.trade}>
      <summary>{text('professions.trace.title')}</summary>
      {children}
      <dl className={styles.facts}>
        {trace.pieces ? (
          <>
            <div>
              <dt>{text('professions.trace.sent')}</dt>
              <dd data-cw-trace-sent="">{ids(trace.pieces.sent)}</dd>
            </div>
            <div>
              <dt>{text('professions.trace.cited')}</dt>
              <dd data-cw-trace-cited="">{ids(trace.pieces.cited)}</dd>
            </div>
          </>
        ) : null}
        {trace.trade === 'despacho' ? (
          <div>
            <dt>{text('professions.trace.dropped')}</dt>
            <dd data-cw-trace-dropped={trace.dropped.length}>
              {trace.dropped.length === 0 ? (
                text(trace.calls.length === 0 ? 'professions.trace.dropped.noModel' : 'professions.trace.dropped.none')
              ) : (
                <ul className={styles.list}>
                  {trace.dropped.map((item, index) => (
                    <li key={`${item.reason}-${index}`} data-reason={item.reason}>
                      {text('professions.trace.dropped.item', { value: item.value, reason: text(`professions.trace.reason.${item.reason}` as ProfessionsCopyKey) })}
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        ) : null}
        {trace.law ? (
          <div>
            <dt>{text('professions.trace.law')}</dt>
            <dd data-cw-trace-law={trace.law.kind}>
              {text('professions.trace.law.value', {
                kind: text(`professions.trace.law.kind.${trace.law.kind}` as ProfessionsCopyKey),
                by: text(`professions.trace.law.by.${trace.law.by}` as ProfessionsCopyKey),
              })}
              {trace.law.matched.length > 0 ? <span className={styles.note}>{text('professions.trace.law.matched', { matched: trace.law.matched.join(', ') })}</span> : null}
            </dd>
          </div>
        ) : null}
        {trace.injection ? (
          <div>
            <dt>{text('professions.trace.injection')}</dt>
            <dd data-cw-trace-injection={trace.injection.followed ? 'followed' : 'data'}>
              {text(trace.injection.followed ? 'professions.trace.injection.followed' : 'professions.trace.injection.value', { pieces: professionsList(trace.injection.pieces, lang) })}
            </dd>
          </div>
        ) : null}
        {trace.validation ? (
          <div>
            <dt>{text('professions.trace.validation')}</dt>
            <dd data-cw-trace-validation={trace.validation.errors}>
              {trace.validation.errors === 0 ? text('professions.trace.validation.ok') : text('professions.trace.validation.errors', { count: trace.validation.errors })}
            </dd>
          </div>
        ) : null}
        <div>
          <dt>{text('professions.trace.calls')}</dt>
          <dd>
            {trace.calls.length === 0 ? (
              text('professions.trace.calls.none')
            ) : (
              <ul className={styles.list}>
                {trace.calls.map((call, index) => (
                  <li key={`${call.step}-${index}`} data-cw-trace-call={call.step} data-provider={call.provider}>
                    {text('professions.trace.call', {
                      step: text(`professions.trace.step.${call.step}` as ProfessionsCopyKey),
                      provider: text(`professions.provider.${call.provider}` as ProfessionsCopyKey),
                      model: call.model,
                      input: professionsNumber(call.inputTokens, lang),
                      output: professionsNumber(call.outputTokens, lang),
                      ms: professionsNumber(call.latencyMs, lang, call.latencyMs < 10 ? 1 : 0),
                      usd: professionsUsd(call.costUsd, lang),
                    })}
                  </li>
                ))}
              </ul>
            )}
            <span className={styles.note}>{text('professions.trace.total', { usd: professionsUsd(trace.costUsd, lang), cop: professionsCop(trace.costUsd, lang) })}</span>
          </dd>
        </div>
      </dl>
      {trace.extraction ? (
        <>
          <p className={styles.label}>{text('professions.trace.extraction')}</p>
          <pre className={styles.code} data-cw-trace-extraction="">
            {trace.extraction}
          </pre>
        </>
      ) : null}
    </details>
  )
}

export default ProfessionTrace

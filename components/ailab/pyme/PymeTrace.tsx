'use client'

import { USD_TO_COP } from '@/lib/ai/pricing'
import { formatNumber } from '@/lib/ai/pyme/format'
import type { TurnTrace } from '@/lib/ai/pyme/schema'
import type { Locale } from '@/lib/i18n/config'
import { pymeText, pymeUsd, type PymeCopyKey } from './copy'
import styles from './PymeStage.module.scss'

function json(value: unknown): string {
  return JSON.stringify(value, null, 1)
}

export function providerLabel(lang: Locale, provider: string): string {
  const text = pymeText(lang)
  return ['simulator', 'gemini', 'claude', 'openai'].includes(provider) ? text(`pyme.provider.${provider}` as PymeCopyKey) : provider
}

export function PymeTrace({ lang, trace, turn }: { lang: Locale; trace: TurnTrace; turn: number }) {
  const text = pymeText(lang)
  const cost = (usd: number) => text('pyme.trace.costValue', { usd: pymeUsd(usd, lang), cop: formatNumber(Math.round(usd * USD_TO_COP), lang) })
  return (
    <details className={styles.trace} data-cw-pyme-trace={turn}>
      <summary>{text('pyme.trace.open')}</summary>
      <p className={styles.label}>{text('pyme.trace.turn', { n: turn })}</p>
      <ol className={styles.traceSteps}>
        {trace.steps.map((step) => (
          <li key={step.n} data-cw-pyme-step={step.n}>
            <p className={styles.traceStepHead}>
              <span>{text('pyme.trace.step', { n: step.n })}</span>
              <span className={styles.muted}>
                {providerLabel(lang, step.provider)} · {step.model} · {text('pyme.trace.tokensValue', { input: formatNumber(step.inputTokens, lang), output: formatNumber(step.outputTokens, lang) })} ·{' '}
                {text('pyme.trace.ms', { ms: formatNumber(step.latencyMs, lang) })} · {cost(step.costUsd)}
              </span>
            </p>
            {step.calls.length ? (
              <ul className={styles.traceCalls}>
                {step.calls.map((call, index) => (
                  <li key={index} data-cw-pyme-call={call.tool} data-ok={call.ok ? '' : undefined}>
                    <p className={styles.traceCall}>
                      <code>{call.tool}</code>
                      <span className={call.ok ? styles.ok : styles.rejected}>{call.ok ? text('pyme.trace.accepted') : `${text('pyme.trace.rejected')}${call.code ? ` · ${call.code}` : ''}`}</span>
                    </p>
                    <p className={styles.hint}>{text('pyme.trace.args')}</p>
                    <pre className={styles.pre} tabIndex={0}>
                      {json(call.args)}
                    </pre>
                    <p className={styles.hint}>{text('pyme.trace.result')}</p>
                    <pre className={styles.pre} tabIndex={0}>
                      {json(call.result)}
                    </pre>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>{text('pyme.trace.noTools')}</p>
            )}
          </li>
        ))}
      </ol>
      <p className={styles.label}>{text('pyme.trace.guards')}</p>
      <ul className={styles.guards} data-cw-pyme-guards="">
        {trace.guards.map((guard) => (
          <li key={guard.id} data-cw-pyme-guard={guard.id} data-outcome={guard.outcome}>
            <code>{guard.id}</code> · <strong>{text(`pyme.guard.outcome.${guard.outcome}` as PymeCopyKey)}</strong> · {guard.detail}
          </li>
        ))}
      </ul>
      <dl className={styles.facts}>
        <div>
          <dt>{text('pyme.trace.tokens')}</dt>
          <dd>{text('pyme.trace.tokensValue', { input: formatNumber(trace.inputTokens, lang), output: formatNumber(trace.outputTokens, lang) })}</dd>
        </div>
        <div>
          <dt>{text('pyme.trace.latency')}</dt>
          <dd>{text('pyme.trace.ms', { ms: formatNumber(trace.latencyMs, lang) })}</dd>
        </div>
        <div>
          <dt>{text('pyme.trace.cost')}</dt>
          <dd data-cw-pyme-cost={trace.costUsd}>{cost(trace.costUsd)}</dd>
        </div>
      </dl>
      <p className={styles.hint}>{text('pyme.trace.masked')}</p>
    </details>
  )
}

import Link from 'next/link'
import { GlassSurface } from '@/components/ui/GlassSurface'
import type { EvalKind } from '@/content/ailab/evals/battery'
import { evalsCopy } from '@/content/ailab/evals/copy'
import { toCop } from '@/lib/ai/pricing'
import type { Dashboard, EvalsRow } from '@/lib/engineering/dashboard'
import { EVAL_FORMAT_SCHEMA, type EvalFormat } from '@/lib/engineering/eval-readers'
import type { Locale } from '@/lib/i18n/config'
import { t, type Dictionary } from '@/lib/i18n/translate'
import { dateTime, integer, usd } from './format'
import styles from './Engineering.module.scss'

type Props = { lang: Locale; dict: Dictionary; dashboard: Dashboard }

export const EVALS_SECTION_ID = 'eng-evals'

function percent(passed: number, total: number, lang: Locale): string {
  return total ? `${integer(Math.round((passed / total) * 100), lang)} %` : '—'
}

export function evalGroupLabel(format: EvalFormat, key: string, lang: Locale, dict: Dictionary): string {
  return format === 'agent' ? evalsCopy[lang].kinds[key as EvalKind] : t(dict, `engineering.evals.group.${format}.${key}`)
}

function Battery({ lang, dict, row }: { lang: Locale; dict: Dictionary; row: EvalsRow }) {
  const { entry, latest, problem } = row
  return (
    <article className={styles.battery} data-cw-eng-evals={entry.id} data-cw-eng-evals-state={problem ? 'invalid' : latest ? 'run' : 'empty'}>
      <h3 className={styles.h3}>{entry.title[lang]}</h3>
      {problem ? (
        <p className={styles.warn}>{t(dict, 'engineering.evals.invalid', { reason: problem, spec: entry.spec })}</p>
      ) : latest ? (
        <>
          <dl className={styles.stats}>
            <div>
              <dt>{t(dict, 'engineering.evals.latest')}</dt>
              <dd>
                <time dateTime={latest.at}>{dateTime(latest.at, lang)}</time>
              </dd>
            </div>
            {latest.cases ? (
              <div>
                <dt>{t(dict, 'engineering.evals.passed')}</dt>
                <dd>
                  {integer(latest.cases.passed, lang)}/{integer(latest.cases.total, lang)} · {percent(latest.cases.passed, latest.cases.total, lang)}
                </dd>
              </div>
            ) : null}
            {latest.verdict === null ? null : (
              <div>
                <dt>{t(dict, 'engineering.evals.verdict')}</dt>
                <dd data-cw-eng-evals-verdict={latest.verdict ? 'pass' : 'fail'}>{t(dict, latest.verdict ? 'engineering.evals.verdict.pass' : 'engineering.evals.verdict.fail')}</dd>
              </div>
            )}
            {latest.latency ? (
              <div>
                <dt>{t(dict, 'engineering.evals.latency')}</dt>
                <dd>
                  {latest.latency.p50 === null ? null : <>p50 {integer(latest.latency.p50, lang)} ms · </>}p95 {integer(latest.latency.p95, lang)} ms
                </dd>
              </div>
            ) : null}
            <div>
              <dt>{t(dict, 'engineering.evals.cost')}</dt>
              <dd>
                {usd(latest.costUsd, lang)} USD · {integer(toCop(latest.costUsd), lang)} COP
              </dd>
            </div>
            {latest.model ? (
              <div>
                <dt>{t(dict, latest.model.label === 'model' ? 'engineering.evals.model' : 'engineering.evals.providers')}</dt>
                <dd>{latest.model.value}</dd>
              </div>
            ) : null}
            <div>
              <dt>{t(dict, 'engineering.evals.runs')}</dt>
              <dd>{integer(row.runs, lang)}</dd>
            </div>
          </dl>
          <ul className={styles.kinds}>
            {latest.groups.map((group) => (
              <li key={group.key}>
                <span>{evalGroupLabel(entry.format, group.key, lang, dict)}</span>
                <strong>
                  {integer(group.passed, lang)}/{integer(group.total, lang)}
                </strong>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className={styles.headline}>{t(dict, 'engineering.evals.empty')}</p>
          <p>{t(dict, 'engineering.evals.how', { command: entry.command, cost: entry.costPerRun[lang] })}</p>
        </>
      )}
      {!problem && row.unpublished > 0 ? (
        <p className={styles.muted} data-cw-eng-evals-unpublished={row.unpublished}>
          {t(dict, row.unpublished === 1 ? 'engineering.evals.unpublished.one' : 'engineering.evals.unpublished.other', { count: integer(row.unpublished, lang) })}
        </p>
      ) : null}
      <p>
        <Link className={styles.link} href={`/${lang}${entry.href}`}>
          {t(dict, entry.link === 'board' ? 'engineering.evals.board' : 'engineering.evals.card')}
        </Link>
      </p>
      <p className={styles.source}>
        <strong>{t(dict, 'engineering.source')}:</strong> {t(dict, 'engineering.evals.source', { file: entry.resultsFile, schema: EVAL_FORMAT_SCHEMA[entry.format], spec: entry.spec })}
      </p>
    </article>
  )
}

export function EvalsPanel({ lang, dict, dashboard }: Props) {
  return (
    <GlassSurface as="section" id={EVALS_SECTION_ID} className={styles.panel} aria-labelledby="eng-evals-title">
      <h2 id="eng-evals-title" className={styles.h2}>
        {t(dict, 'engineering.evals.title')}
      </h2>
      {dashboard.evals.map((row) => (
        <Battery key={row.entry.id} lang={lang} dict={dict} row={row} />
      ))}
    </GlassSurface>
  )
}

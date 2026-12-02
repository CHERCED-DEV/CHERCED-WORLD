import type { ReactNode } from 'react'
import { formatBytes } from '@/lib/ailab/core/format'
import { VISOR_CSP, VISOR_CSP_DIRECTIVES, VISOR_DENIED } from '@/lib/ailab/visor/document'
import { groupRemovals } from '@/lib/ailab/visor/types'
import type { VisorView } from '@/lib/ailab/visor/view'
import type { Locale } from '@/lib/i18n/config'
import { visorDenied, visorDirective, visorKind, visorText } from './copy'
import styles from './Visor.module.scss'

const EXCERPTS = 3

export function VisorRemoved({ lang, view }: { lang: Locale; view: VisorView }) {
  const text = visorText(lang)
  const groups = groupRemovals(view.sanitized.removed)
  if (groups.length === 0) {
    return (
      <p className={styles.hint} data-cw-visor-removed="none">
        {text('visor.glass.none')}
      </p>
    )
  }
  return (
    <ul className={styles.removed} data-cw-visor-removed="">
      {groups.map((group) => {
        const kind = visorKind(lang, group.kind)
        const hidden = group.details.length - EXCERPTS
        return (
          <li key={group.kind} data-cw-visor-removed-kind={group.kind} data-count={group.count}>
            <p>
              <code className={styles.kind}>{kind.label}</code> × {group.count}. {kind.reason}
            </p>
            <ul className={styles.excerpts}>
              {group.details.slice(0, EXCERPTS).map((detail) => (
                <li key={detail}>
                  <code>{detail}</code>
                </li>
              ))}
              {hidden > 0 ? <li>{text('visor.glass.more', { count: hidden })}</li> : null}
            </ul>
          </li>
        )
      })}
    </ul>
  )
}

export function VisorGlass({ lang, view, children }: { lang: Locale; view: VisorView; children?: ReactNode }) {
  const text = visorText(lang)
  return (
    <div className={styles.glass} data-cw-visor-glass="">
      <h5 className={styles.subtitle}>{text('visor.glass.removed')}</h5>
      <VisorRemoved lang={lang} view={view} />
      <p className={styles.sum} data-cw-visor-sum="">
        {text('visor.glass.sum')}
      </p>
      {children}
      <details className={styles.box} data-cw-visor-box="">
        <summary>{text('visor.glass.title')}</summary>
        <div className={styles.boxBody}>
          <h6 className={styles.subtitle}>{text('visor.glass.sandbox')}</h6>
          <p className={styles.p}>{text('visor.glass.sandboxNone')}</p>
          <ul className={styles.list} data-cw-visor-denied="">
            {VISOR_DENIED.map((permission) => (
              <li key={permission} data-cw-visor-deny={permission}>
                {visorDenied(lang, permission)}
              </li>
            ))}
          </ul>
          <h6 className={styles.subtitle}>{text('visor.glass.csp')}</h6>
          <p className={styles.p}>
            <code className={styles.csp} data-cw-visor-csp="">
              {VISOR_CSP}
            </code>
          </p>
          <dl className={styles.directives}>
            {VISOR_CSP_DIRECTIVES.map((directive) => (
              <div key={directive.name}>
                <dt>
                  <code>
                    {directive.name} {directive.value}
                  </code>
                </dt>
                <dd>{visorDirective(lang, directive.name)}</dd>
              </div>
            ))}
          </dl>
          <h6 className={styles.subtitle}>{text('visor.glass.weight')}</h6>
          <p className={styles.p} data-cw-visor-weight="">
            {text('visor.glass.input', { size: formatBytes(view.inputBytes, lang) })} · {text('visor.glass.output', { size: formatBytes(view.docBytes, lang) })}
          </p>
          <h6 className={styles.subtitle}>{text('visor.glass.source')}</h6>
          <pre className={styles.code} data-cw-visor-clean="">
            <code>{view.sanitized.html}</code>
          </pre>
          <p className={styles.hint}>{text('visor.glass.tests')}</p>
        </div>
      </details>
    </div>
  )
}

'use client'

import { useRef, useState } from 'react'
import { VISOR_CSP_META } from '@/lib/ailab/visor/document'
import type { Locale } from '@/lib/i18n/config'
import { visorText } from './copy'
import { VisorFrame, type VisorFrameKind } from './VisorFrame'
import styles from './Visor.module.scss'

const CHECKS = ['sandbox', 'csp', 'scripts', 'pageTitle'] as const

type CheckKey = (typeof CHECKS)[number]

type Checked = { doc: string; values: Record<CheckKey, boolean> }

export function LiveVisor({ lang, doc, title, kind }: { lang: Locale; doc: string; title: string; kind: VisorFrameKind }) {
  const text = visorText(lang)
  const holder = useRef<HTMLDivElement>(null)
  const [pageTitle] = useState(() => (typeof document === 'undefined' ? '' : document.title))
  const [checked, setChecked] = useState<Checked | null>(null)

  const onLoad = () => {
    const frame = holder.current?.querySelector('iframe')
    setChecked({
      doc,
      values: {
        sandbox: frame?.getAttribute('sandbox') === '' && frame.sandbox.length === 0,
        csp: doc.includes(VISOR_CSP_META),
        scripts: !/<script/i.test(doc),
        pageTitle: document.title === pageTitle,
      },
    })
  }

  const values = checked?.doc === doc ? checked.values : null

  return (
    <div ref={holder} className={styles.live}>
      <VisorFrame doc={doc} title={title} kind={kind} onLoad={onLoad} />
      <div className={styles.checks} data-cw-visor-checks={values ? 'done' : 'pending'}>
        <p className={styles.label}>{text('visor.checks.title')}</p>
        {values ? (
          <ul>
            {CHECKS.map((key) => (
              <li key={key} data-cw-visor-check={key} data-ok={values[key] ? 'true' : 'false'}>
                <span className={styles.mark} aria-hidden="true">
                  {values[key] ? '✓' : '✗'}
                </span>
                <span className="cw-visually-hidden">{values[key] ? text('visor.checks.ok') : text('visor.checks.bad')}: </span>
                {text(`visor.checks.${key}`)}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.hint}>{text('visor.checks.pending')}</p>
        )}
      </div>
    </div>
  )
}

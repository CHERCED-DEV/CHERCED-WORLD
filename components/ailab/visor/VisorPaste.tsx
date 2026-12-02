'use client'

import { useId, useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { formatBytes } from '@/lib/ailab/core/format'
import { downloadText } from '@/lib/ailab/skill/download'
import { byteLength, VISOR_MAX_BYTES } from '@/lib/ailab/visor/document'
import { visorView } from '@/lib/ailab/visor/view'
import type { Locale } from '@/lib/i18n/config'
import { visorText } from './copy'
import { LiveVisor } from './LiveVisor'
import { VisorGlass } from './VisorGlass'
import styles from './Visor.module.scss'

export function VisorPaste({ lang }: { lang: Locale }) {
  const text = visorText(lang)
  const inputId = useId()
  const [value, setValue] = useState('')
  const [shown, setShown] = useState<string | null>(null)
  const bytes = useMemo(() => byteLength(value), [value])
  const max = formatBytes(VISOR_MAX_BYTES, lang)
  const size = formatBytes(bytes, lang)
  const tooBig = bytes > VISOR_MAX_BYTES
  const empty = value.trim() === ''
  const view = useMemo(() => (shown === null ? null : visorView(shown, { lang, title: visorText(lang)('visor.paste.frame') })), [shown, lang])
  const removed = view?.sanitized.removed.length ?? 0

  return (
    <div className={styles.panel} data-cw-visor-paste="">
      <label htmlFor={inputId} className={styles.label}>
        {text('visor.paste.label')}
      </label>
      <p id={`${inputId}-hint`} className={styles.hint}>
        {text('visor.paste.hint', { max })}
      </p>
      <textarea
        id={inputId}
        className={styles.textarea}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rows={8}
        spellCheck={false}
        autoComplete="off"
        aria-describedby={`${inputId}-hint ${inputId}-count`}
        aria-invalid={tooBig || undefined}
        data-cw-visor-input=""
      />
      <p id={`${inputId}-count`} className={styles.count} data-over={tooBig ? 'true' : 'false'} aria-live="polite" data-cw-visor-count="">
        {tooBig ? text('visor.paste.tooBig', { size, max }) : empty ? text('visor.paste.empty') : text('visor.paste.count', { size, max })}
      </p>
      <div className={styles.row}>
        <Button variant="solid" size="sm" onClick={() => setShown(value)} disabled={tooBig || empty} data-cw-visor-show="">
          {text('visor.paste.show')}
        </Button>
      </div>
      {view ? (
        <div className={styles.panel} data-cw-visor-pasted="">
          <VisorGlass lang={lang} view={view}>
            <LiveVisor lang={lang} doc={view.doc} title={text('visor.paste.frame')} kind="paste" />
          </VisorGlass>
          <div className={styles.row}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => downloadText(`${text('visor.paste.file')}.html`, view.doc, 'text/html;charset=utf-8')}
              data-cw-visor-download="paste"
            >
              {text('visor.paste.download')}
            </Button>
          </div>
        </div>
      ) : null}
      <p className="cw-visually-hidden" role="status" aria-live="polite">
        {view ? (removed ? text('visor.status.removed', { count: removed }) : text('visor.status.clean')) : ''}
      </p>
    </div>
  )
}

'use client'

import { useId, useMemo } from 'react'
import { Button } from '@/components/ui/Button'
import { draftFromShot } from '@/lib/ailab/visor/draft'
import { visorView } from '@/lib/ailab/visor/view'
import { downloadText } from '@/lib/ailab/skill/download'
import type { ShotResult } from '@/lib/ai/shot/model'
import type { Locale } from '@/lib/i18n/config'
import { visorDraftLabels, visorText } from './copy'
import { LiveVisor } from './LiveVisor'
import { VisorGlass } from './VisorGlass'
import styles from './Visor.module.scss'

export function DraftPanel({ lang, result, width, height }: { lang: Locale; result: ShotResult; width?: number; height?: number }) {
  const text = visorText(lang)
  const titleId = useId()
  const view = useMemo(
    () => visorView(draftFromShot(result, { labels: visorDraftLabels(lang), width, height }), { lang, title: visorText(lang)('visor.draft.doc.title') }),
    [result, lang, width, height],
  )

  return (
    <section className={styles.draft} aria-labelledby={titleId} data-cw-visor-draft="">
      <h4 id={titleId} className={styles.title}>
        {text('visor.draft.title')}
      </h4>
      <p className={styles.hint}>{text('visor.draft.intro')}</p>
      <VisorGlass lang={lang} view={view}>
        <LiveVisor lang={lang} doc={view.doc} title={text('visor.draft.frame')} kind="draft" />
      </VisorGlass>
      <div className={styles.row}>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => downloadText(`${text('visor.draft.file')}.html`, view.doc, 'text/html;charset=utf-8')}
          data-cw-visor-download="draft"
        >
          {text('visor.draft.download')}
        </Button>
      </div>
    </section>
  )
}

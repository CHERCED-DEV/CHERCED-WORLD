'use client'

import { useMemo, useState } from 'react'
import { ChoiceChips } from '@/components/ui/ChoiceChips'
import { visorAttack, visorAttacks, type VisorAttackId } from '@/content/ailab/visor/attacks'
import { visorView } from '@/lib/ailab/visor/view'
import type { Locale } from '@/lib/i18n/config'
import { visorText } from './copy'
import { LiveVisor } from './LiveVisor'
import { VisorGlass } from './VisorGlass'
import styles from './Visor.module.scss'

export function VisorGallery({ lang }: { lang: Locale }) {
  const text = visorText(lang)
  const [id, setId] = useState<VisorAttackId>(visorAttacks[0]!.id)
  const attack = visorAttack(id)
  const label = attack.label[lang]
  const view = useMemo(() => visorView(attack.html, { lang, title: label }), [attack, lang, label])
  const removed = view.sanitized.removed.length

  return (
    <div className={styles.panel} data-cw-visor-gallery="">
      <ChoiceChips
        legend={text('visor.gallery.pick')}
        options={visorAttacks.map((item) => ({ value: item.id, label: item.label[lang] }))}
        value={id}
        onChange={setId}
        kind="visor-attack"
      />
      <div className={styles.panel} data-cw-visor-attack={id}>
        <p className={styles.p}>
          <strong>{text('visor.gallery.intent')}:</strong> {attack.intent[lang]}
        </p>
        <p className={styles.label}>{text('visor.gallery.code')}</p>
        <pre className={styles.code} data-cw-visor-source="">
          <code>{attack.html}</code>
        </pre>
        <VisorGlass lang={lang} view={view}>
          <LiveVisor lang={lang} doc={view.doc} title={text('visor.gallery.frame', { label })} kind="gallery" />
        </VisorGlass>
      </div>
      <p className="cw-visually-hidden" role="status" aria-live="polite">
        {removed ? text('visor.status.removed', { count: removed }) : text('visor.status.clean')}
      </p>
    </div>
  )
}

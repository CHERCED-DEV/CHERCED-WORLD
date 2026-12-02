'use client'

import { useId, useState } from 'react'
import { ChoiceChips } from '@/components/ui/ChoiceChips'
import type { Locale } from '@/lib/i18n/config'
import { visorText } from './copy'
import { VisorGallery } from './VisorGallery'
import { VisorPaste } from './VisorPaste'
import styles from './Visor.module.scss'

type Mode = 'gallery' | 'paste'

export function VisorLab({ lang }: { lang: Locale }) {
  const text = visorText(lang)
  const titleId = useId()
  const [mode, setMode] = useState<Mode>('gallery')

  return (
    <section className={styles.lab} aria-labelledby={titleId} data-cw-visor-lab={mode}>
      <h4 id={titleId} className={styles.title}>
        {text('visor.lab.title')}
      </h4>
      <p className={styles.hint}>{text('visor.lab.intro')}</p>
      <ChoiceChips
        legend={text('visor.lab.mode')}
        options={[
          { value: 'gallery', label: text('visor.lab.gallery') },
          { value: 'paste', label: text('visor.lab.paste') },
        ]}
        value={mode}
        onChange={setMode}
        kind="visor-mode"
      />
      <div hidden={mode !== 'gallery'}>
        <VisorGallery lang={lang} />
      </div>
      <div hidden={mode !== 'paste'}>
        <VisorPaste lang={lang} />
      </div>
    </section>
  )
}

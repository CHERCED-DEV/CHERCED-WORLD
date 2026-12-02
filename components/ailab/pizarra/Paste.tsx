import { CopyButton } from '@/components/blog/CopyButton'
import { PIZARRA_PASTE } from '@/content/ailab/pizarra/paste'
import type { Locale } from '@/lib/i18n/config'
import type { PizarraText } from './copy'
import styles from './Pizarra.module.scss'

export function Paste({ lang, text }: { lang: Locale; text: PizarraText }) {
  const content = PIZARRA_PASTE[lang]
  return (
    <details className={styles.paste} data-cw-pizarra-paste="">
      <summary className={styles.pasteSummary}>{text('pizarra.paste.title')}</summary>
      <div className={styles.pasteBody}>
        <pre className={styles.pasteText} tabIndex={0} data-cw-pizarra-paste-text="">
          {content}
        </pre>
        <CopyButton text={content} labels={{ copy: text('pizarra.copy'), copied: text('pizarra.copied'), copyError: text('pizarra.copyError') }} />
      </div>
    </details>
  )
}

import { visorAttacks } from '@/content/ailab/visor/attacks'
import { draftFromShot } from '@/lib/ailab/visor/draft'
import { sanitizeHtml } from '@/lib/ailab/visor/sanitize'
import { groupRemovals } from '@/lib/ailab/visor/types'
import { visorView } from '@/lib/ailab/visor/view'
import { simulatedShot } from '@/lib/ai/shot/model'
import type { Locale } from '@/lib/i18n/config'
import { visorDraftLabels, visorKind, visorText } from './copy'
import { VisorFrame } from './VisorFrame'
import styles from './Visor.module.scss'

export function VisorNoscript({ lang }: { lang: Locale }) {
  const text = visorText(lang)
  const view = visorView(draftFromShot(simulatedShot(lang), { labels: visorDraftLabels(lang) }), { lang, title: text('visor.draft.doc.title') })

  return (
    <section className={styles.noscript} data-cw-visor-noscript="">
      <h5 className={styles.subtitle}>{text('visor.noscript.title')}</h5>
      <p className={styles.p}>{text('visor.noscript.body')}</p>
      <VisorFrame doc={view.doc} title={text('visor.draft.frame')} kind="noscript" />
      <p className={styles.sum}>{text('visor.glass.sum')}</p>
      <details className={styles.box}>
        <summary>{text('visor.noscript.attacks')}</summary>
        <ul className={styles.attacks}>
          {visorAttacks.map((attack) => (
            <li key={attack.id} data-cw-visor-noscript-attack={attack.id}>
              <p className={styles.p}>
                <strong>{attack.label[lang]}.</strong> {attack.intent[lang]}
              </p>
              <p className={styles.hint}>
                {text('visor.glass.removed')}:{' '}
                {groupRemovals(sanitizeHtml(attack.html).removed).map((group, index) => (
                  <span key={group.kind} data-cw-visor-removed-kind={group.kind}>
                    {index ? ', ' : ''}
                    <code>{visorKind(lang, group.kind).label}</code>
                  </span>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}

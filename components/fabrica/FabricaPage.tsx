import { longDate } from '@/components/engineering/format'
import { GlassSurface } from '@/components/ui/GlassSurface'
import type { FabricaData } from '@/lib/fabrica/data'
import { FLOW_HUMAN_STEPS, FLOW_STEPS } from '@/lib/fabrica/flow'
import { eventCommitUrl } from '@/lib/fabrica/links'
import { FABRICA_TITLE_KEY } from '@/lib/fabrica/paths'
import type { Locale } from '@/lib/i18n/config'
import { t, type Dictionary } from '@/lib/i18n/translate'
import { COTEJO_SECTION_ID, CotejoSection } from './CotejoSection'
import { FlowDiagram } from './FlowDiagram'
import { SPECS_SECTION_ID, InventorySection } from './InventorySection'
import { METHOD_SECTION_ID, MethodSection } from './MethodSection'
import { NEXT_SECTION_ID, NextSection } from './NextSection'
import { TESTS_SECTION_ID, TestsSection } from './TestsSection'
import { WAVES_SECTION_ID, WavesSection } from './WavesSection'
import styles from './Fabrica.module.scss'

export const FLOW_SECTION_ID = 'fab-flujo'

type Props = { lang: Locale; dict: Dictionary; data: FabricaData | null; gitRef: string | null }

export function fabricaSections(dict: Dictionary): Array<{ id: string; label: string }> {
  return [
    { id: FLOW_SECTION_ID, label: t(dict, 'fabrica.nav.flow') },
    { id: METHOD_SECTION_ID, label: t(dict, 'fabrica.nav.method') },
    { id: WAVES_SECTION_ID, label: t(dict, 'fabrica.nav.waves') },
    { id: TESTS_SECTION_ID, label: t(dict, 'fabrica.nav.tests') },
    { id: COTEJO_SECTION_ID, label: t(dict, 'fabrica.nav.cotejo') },
    { id: SPECS_SECTION_ID, label: t(dict, 'fabrica.nav.specs') },
    { id: NEXT_SECTION_ID, label: t(dict, 'fabrica.nav.next') },
  ]
}

function FlowSection({ dict }: { dict: Dictionary }) {
  return (
    <GlassSurface as="section" id={FLOW_SECTION_ID} className={styles.panel} aria-labelledby="fab-flujo-title" data-cw-fab-section="flujo">
      <h2 id="fab-flujo-title" className={styles.h2}>
        {t(dict, 'fabrica.flow.title')}
      </h2>
      <p>{t(dict, 'fabrica.flow.intro')}</p>
      <div className={styles.split}>
        <FlowDiagram dict={dict} />
        <ol className={styles.steps} data-cw-fab-steps={FLOW_STEPS.length}>
          {FLOW_STEPS.map((step) => (
            <li key={step} data-cw-fab-step={step} data-human={FLOW_HUMAN_STEPS.has(step) ? '' : undefined}>
              <span className={styles.stepText}>
                <strong>{t(dict, `fabrica.flow.${step}.label`)}</strong>
                <span>{t(dict, `fabrica.flow.${step}.detail`)}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </GlassSurface>
  )
}

export function FabricaPage({ lang, dict, data, gitRef }: Props) {
  return (
    <div className={styles.page} data-cw-fabrica={data ? data.head : 'sin-datos'}>
      <header className={styles.header}>
        <h1 className={styles.h1}>{t(dict, FABRICA_TITLE_KEY)}</h1>
        <p className={styles.lead}>{t(dict, 'fabrica.lead')}</p>
        {data ? (
          <p className={styles.muted} data-cw-fab-stamp="">
            {t(dict, 'fabrica.stamp', { date: longDate(data.takenAt, lang) })}{' '}
            <a className={styles.link} href={eventCommitUrl(data.head)}>
              {data.head}
            </a>
          </p>
        ) : (
          <p className={styles.warn} data-cw-fab-stamp="none">
            {t(dict, 'fabrica.noData')}
          </p>
        )}
        <p className={styles.muted}>{t(dict, 'fabrica.languageNote')}</p>
      </header>
      <FlowSection dict={dict} />
      <MethodSection dict={dict} data={data} gitRef={gitRef} />
      <WavesSection lang={lang} dict={dict} data={data} />
      <TestsSection lang={lang} dict={dict} data={data} />
      <CotejoSection lang={lang} dict={dict} data={data} gitRef={gitRef} />
      <InventorySection lang={lang} dict={dict} data={data} gitRef={gitRef} />
      <NextSection lang={lang} dict={dict} />
    </div>
  )
}

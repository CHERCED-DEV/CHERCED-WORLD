import Link from 'next/link'
import { integer } from '@/components/engineering/format'
import { ENGINEERING_PATH, localized } from '@/components/engineering/links'
import { GlassSurface } from '@/components/ui/GlassSurface'
import type { FabricaData } from '@/lib/fabrica/data'
import type { Locale } from '@/lib/i18n/config'
import { t, type Dictionary } from '@/lib/i18n/translate'
import styles from './Fabrica.module.scss'

export const TESTS_SECTION_ID = 'fab-pruebas'

type Props = { lang: Locale; dict: Dictionary; data: FabricaData | null }

export function TestsSection({ lang, dict, data }: Props) {
  const tests = data?.tests ?? null
  const tiers = (tests?.tiers ?? []).filter((tier) => `fabrica.tests.tier.${tier}` in dict)
  return (
    <GlassSurface as="section" id={TESTS_SECTION_ID} className={styles.panel} aria-labelledby="fab-pruebas-title" data-cw-fab-section="pruebas">
      <h2 id="fab-pruebas-title" className={styles.h2}>
        {t(dict, 'fabrica.tests.title')}
      </h2>
      <p>{t(dict, 'fabrica.tests.intro')}</p>
      {!tests ? (
        <p className={styles.warn}>{t(dict, 'fabrica.noData')}</p>
      ) : (
        <>
          <dl className={styles.stats} data-cw-fab-tests="">
            <div>
              <dt>{t(dict, 'fabrica.tests.unit')}</dt>
              <dd>{integer(tests.unit, lang)}</dd>
            </div>
            <div>
              <dt>{t(dict, 'fabrica.tests.contract')}</dt>
              <dd>{integer(tests.contract, lang)}</dd>
            </div>
            <div>
              <dt>{t(dict, 'fabrica.tests.e2e')}</dt>
              <dd>{integer(tests.e2e, lang)}</dd>
            </div>
          </dl>
          <p className={styles.muted}>{t(dict, 'fabrica.tests.files')}</p>
          <div className={styles.split}>
            <div>
              <h3 className={styles.h3}>{t(dict, 'fabrica.tests.tiers')}</h3>
              <ul className={styles.list} data-cw-fab-tiers={tiers.join(' ')}>
                {tiers.map((tier) => (
                  <li key={tier}>
                    <code>{tier}</code>: {t(dict, `fabrica.tests.tier.${tier}`)}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className={styles.h3}>{t(dict, 'fabrica.tests.verify')}</h3>
              <p>{t(dict, 'fabrica.tests.verifyIntro')}</p>
              <code className={styles.code} data-cw-fab-verify="">
                {tests.verify}
              </code>
              <p>{t(dict, 'fabrica.tests.prebuild')}</p>
              <code className={styles.code}>{tests.prebuild}</code>
            </div>
          </div>
        </>
      )}
      <p className={styles.source}>
        {t(dict, 'fabrica.tests.source')}{' '}
        <Link className={styles.link} href={localized(lang, ENGINEERING_PATH)} prefetch={false}>
          {t(dict, 'fabrica.tests.board')}
        </Link>
      </p>
    </GlassSurface>
  )
}

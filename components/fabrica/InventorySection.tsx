import { integer } from '@/components/engineering/format'
import { GlassSurface } from '@/components/ui/GlassSurface'
import type { FabricaData } from '@/lib/fabrica/data'
import { specFileUrl } from '@/lib/fabrica/links'
import { inventoryGroups, stateCounts, type FabricaState, type InventoryGroup } from '@/lib/fabrica/state'
import type { Locale } from '@/lib/i18n/config'
import { t, type Dictionary } from '@/lib/i18n/translate'
import styles from './Fabrica.module.scss'

export const SPECS_SECTION_ID = 'fab-specs'

type Props = { lang: Locale; dict: Dictionary; data: FabricaData | null; gitRef: string | null }

function StateBadge({ dict, state }: { dict: Dictionary; state: FabricaState }) {
  return (
    <span className={styles.badge} data-state={state}>
      {t(dict, `fabrica.state.${state}`)}
    </span>
  )
}

function groupLabel(dict: Dictionary, group: InventoryGroup, lang: Locale): string {
  const count = integer(group.rows.length, lang)
  return group.wave === null ? t(dict, 'fabrica.specs.group.before', { count }) : t(dict, 'fabrica.specs.group.wave', { number: group.wave, count })
}

function Group({ lang, dict, group, gitRef, open }: { lang: Locale; dict: Dictionary; group: InventoryGroup; gitRef: string | null; open: boolean }) {
  const label = groupLabel(dict, group, lang)
  return (
    <details className={styles.group} open={open} data-cw-fab-group={group.wave ?? 'sin-ola'}>
      <summary>{label}</summary>
      <div className={styles.tableWrap} role="region" aria-label={label} tabIndex={0}>
        <table className={styles.table}>
          <caption className="cw-visually-hidden">{label}</caption>
          <thead>
            <tr>
              <th scope="col">{t(dict, 'fabrica.specs.col.spec')}</th>
              <th scope="col">{t(dict, 'fabrica.specs.col.state')}</th>
              <th scope="col">{t(dict, 'fabrica.specs.col.lane')}</th>
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row) => (
              <tr key={row.number} data-cw-fab-spec={row.number} data-state={row.state}>
                <th scope="row">
                  <a className={styles.link} href={specFileUrl(row.file, gitRef)}>
                    <span className={styles.specNumber}>{row.number}</span>
                    <span lang="es">{row.title}</span>
                  </a>
                </th>
                <td>
                  <StateBadge dict={dict} state={row.state} />
                </td>
                <td>
                  {row.lane ?? (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="cw-visually-hidden">{t(dict, 'fabrica.specs.noLane')}</span>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

export function InventorySection({ lang, dict, data, gitRef }: Props) {
  const groups = data ? inventoryGroups(data) : []
  const rows = groups.flatMap((group) => group.rows)
  return (
    <GlassSurface as="section" id={SPECS_SECTION_ID} className={styles.panel} aria-labelledby="fab-specs-title" data-cw-fab-section="specs">
      <h2 id="fab-specs-title" className={styles.h2}>
        {t(dict, 'fabrica.specs.title')}
      </h2>
      {!data ? (
        <p className={styles.warn}>{t(dict, 'fabrica.noData')}</p>
      ) : (
        <>
          <p data-cw-fab-specs={rows.length}>{t(dict, 'fabrica.specs.intro', { count: integer(rows.length, lang) })}</p>
          <ul className={styles.legend} data-cw-fab-states="">
            {stateCounts(rows).map((item) => (
              <li key={item.state}>
                <StateBadge dict={dict} state={item.state} /> {integer(item.count, lang)}
              </li>
            ))}
          </ul>
          <p>{t(dict, 'fabrica.specs.rule')}</p>
          <p className={styles.muted}>{t(dict, 'fabrica.specs.draftNote')}</p>
          <div className={styles.groups}>
            {groups.map((group, index) => (
              <Group key={group.wave ?? 'sin-ola'} lang={lang} dict={dict} group={group} gitRef={gitRef} open={index < 2 && group.wave !== null} />
            ))}
          </div>
          <p className={styles.source}>{t(dict, 'fabrica.specs.source')}</p>
        </>
      )}
    </GlassSurface>
  )
}

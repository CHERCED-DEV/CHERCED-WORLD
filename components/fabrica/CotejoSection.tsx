import { integer } from '@/components/engineering/format'
import { GlassSurface } from '@/components/ui/GlassSurface'
import { cotejoSummary, fragmentParts, type CotejoRow } from '@/lib/fabrica/cotejo'
import { COTEJO_SEVERITIES, type FabricaData } from '@/lib/fabrica/data'
import { specFileUrl, specLineUrl } from '@/lib/fabrica/links'
import type { Locale } from '@/lib/i18n/config'
import { t, type Dictionary } from '@/lib/i18n/translate'
import styles from './Fabrica.module.scss'

export const COTEJO_SECTION_ID = 'fab-cotejo'

export const COTEJO_GROUP_SIZE = 10

type Props = { lang: Locale; dict: Dictionary; data: FabricaData | null; gitRef: string | null }

export function cotejoGroups(rows: readonly CotejoRow[], size = COTEJO_GROUP_SIZE): Array<{ from: string; to: string; rows: CotejoRow[] }> {
  const groups = new Map<number, CotejoRow[]>()
  for (const row of rows) {
    const key = Math.floor((Number(row.number) - 1) / size)
    groups.set(key, [...(groups.get(key) ?? []), row])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => b - a)
    .map(([key, list]) => ({ from: String(key * size + 1).padStart(3, '0'), to: String((key + 1) * size).padStart(3, '0'), rows: list }))
}

function Severity({ dict, severity }: { dict: Dictionary; severity: (typeof COTEJO_SEVERITIES)[number] }) {
  return (
    <span className={styles.badge} data-severity={severity}>
      {t(dict, `fabrica.cotejo.level.${severity}`)}
    </span>
  )
}

function Examples({ dict, data, gitRef, lang }: Props) {
  const examples = data?.examples ?? []
  if (examples.length === 0) return null
  return (
    <>
      <h3 className={styles.h3}>{t(dict, 'fabrica.cotejo.examples.title')}</h3>
      <ul className={styles.examples} data-cw-fab-examples={examples.length}>
        {examples.map((example) => (
          <li key={`${example.spec}-${example.line}-${example.rule}`} data-cw-fab-example={example.family}>
            <div className={styles.exampleHead}>
              <Severity dict={dict} severity={example.severity} />
              <span className={styles.kind}>{t(dict, `fabrica.cotejo.family.${example.family}`)}</span>
              <span className={styles.muted}>{t(dict, 'fabrica.cotejo.examples.where', { spec: example.spec, line: integer(example.line, lang) })}</span>
            </div>
            <p className={styles.quote} lang="es">
              {fragmentParts(example.fragment, example.term).map((part, index) => (part.mark ? <mark key={index}>{part.text}</mark> : <span key={index}>{part.text}</span>))}
            </p>
            <p>{example.why[lang]}</p>
            <a className={styles.link} href={specLineUrl(example.file, example.line, gitRef)}>
              {t(dict, 'fabrica.cotejo.examples.link', { file: example.file, line: example.line })}
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

function SpecTable({ lang, dict, rows, label, gitRef }: { lang: Locale; dict: Dictionary; rows: CotejoRow[]; label: string; gitRef: string | null }) {
  return (
    <div className={styles.tableWrap} role="region" aria-label={label} tabIndex={0}>
      <table className={`${styles.table} ${styles.compact}`}>
        <caption className="cw-visually-hidden">{label}</caption>
        <thead>
          <tr>
            <th scope="col">{t(dict, 'fabrica.cotejo.col.spec')}</th>
            {COTEJO_SEVERITIES.map((severity) => (
              <th key={severity} scope="col" className={styles.num}>
                {t(dict, `fabrica.cotejo.severity.${severity}`)}
              </th>
            ))}
            <th scope="col">{t(dict, 'fabrica.cotejo.col.families')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.number} data-cw-fab-cotejo-row={row.number} data-total={row.total}>
              <th scope="row">
                <a className={styles.link} href={specFileUrl(row.file, gitRef)}>
                  <span className={styles.specNumber}>{row.number}</span>
                  <span className={styles.wideOnly} lang="es">
                    {row.title}
                  </span>
                </a>
              </th>
              {COTEJO_SEVERITIES.map((severity) => (
                <td key={severity} className={styles.num}>
                  {integer(row.counts[severity], lang)}
                </td>
              ))}
              <td>
                {row.families.length === 0
                  ? t(dict, 'fabrica.cotejo.none')
                  : row.families.map((family) => `${t(dict, `fabrica.cotejo.family.${family.family}`)} ${integer(family.total, lang)}`).join(' · ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function CotejoSection(props: Props) {
  const { lang, dict, data, gitRef } = props
  const summary = data ? cotejoSummary(data) : null
  return (
    <GlassSurface as="section" id={COTEJO_SECTION_ID} className={styles.panel} aria-labelledby="fab-cotejo-title" data-cw-fab-section="cotejo">
      <h2 id="fab-cotejo-title" className={styles.h2}>
        {t(dict, 'fabrica.cotejo.title')}
      </h2>
      <p>{t(dict, 'fabrica.cotejo.intro')}</p>
      <p>{t(dict, 'fabrica.cotejo.gates')}</p>
      {!summary || !data ? (
        <p className={styles.warn}>{t(dict, 'fabrica.noData')}</p>
      ) : (
        <>
          <p className={styles.muted} data-cw-fab-cotejo-version={data.cotejo.version}>
            {t(dict, 'fabrica.cotejo.stamp', { version: data.cotejo.version, count: integer(summary.reviewed + summary.failed.length, lang) })}
          </p>
          <dl className={styles.stats} data-cw-fab-cotejo-total={summary.totals.total}>
            <div>
              <dt>{t(dict, 'fabrica.cotejo.col.total')}</dt>
              <dd>{integer(summary.totals.total, lang)}</dd>
            </div>
            {COTEJO_SEVERITIES.map((severity) => (
              <div key={severity}>
                <dt>{t(dict, `fabrica.cotejo.severity.${severity}`)}</dt>
                <dd>{integer(summary.totals[severity], lang)}</dd>
              </div>
            ))}
          </dl>
          <p>{t(dict, 'fabrica.cotejo.totals', { reviewed: integer(summary.reviewed, lang), clean: integer(summary.clean, lang) })}</p>
          <p>{t(dict, 'fabrica.cotejo.honest')}</p>
          <h3 className={styles.h3}>{t(dict, 'fabrica.cotejo.families.title')}</h3>
          <div className={styles.tableWrap} role="region" aria-label={t(dict, 'fabrica.cotejo.families.title')} tabIndex={0}>
            <table className={styles.table} data-cw-fab-families={summary.families.length}>
              <caption className="cw-visually-hidden">{t(dict, 'fabrica.cotejo.families.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t(dict, 'fabrica.cotejo.col.family')}</th>
                  {COTEJO_SEVERITIES.map((severity) => (
                    <th key={severity} scope="col" className={styles.num}>
                      {t(dict, `fabrica.cotejo.severity.${severity}`)}
                    </th>
                  ))}
                  <th scope="col" className={styles.num}>
                    {t(dict, 'fabrica.cotejo.col.total')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {summary.families.map((family) => (
                  <tr key={family.family} data-cw-fab-family={family.family}>
                    <th scope="row">{t(dict, `fabrica.cotejo.family.${family.family}`)}</th>
                    {COTEJO_SEVERITIES.map((severity) => (
                      <td key={severity} className={styles.num}>
                        {integer(family[severity], lang)}
                      </td>
                    ))}
                    <td className={styles.num}>{integer(family.total, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Examples {...props} />
          {summary.failed.length > 0 ? (
            <div className={styles.warn} data-cw-fab-cotejo-failed={summary.failed.length}>
              <h3 className={styles.h3}>{t(dict, 'fabrica.cotejo.failed.title')}</h3>
              <p>{t(dict, 'fabrica.cotejo.failed.note', { version: data.cotejo.version })}</p>
              <ul className={styles.list}>
                {summary.failed.map((item) => (
                  <li key={item.number} data-cw-fab-failed={item.number}>
                    <a className={styles.link} href={specFileUrl(item.file, gitRef)}>
                      {item.number} <span lang="es">{item.title}</span>
                    </a>
                    : <code>{item.reason}</code>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <h3 className={styles.h3}>{t(dict, 'fabrica.cotejo.bySpec')}</h3>
          <div className={styles.groups}>
            {cotejoGroups(summary.rows).map((group, index) => {
              const label = t(dict, 'fabrica.cotejo.group', { from: group.from, to: group.to, count: integer(group.rows.length, lang) })
              return (
                <details key={group.from} className={styles.group} open={index < 2} data-cw-fab-cotejo-group={group.from}>
                  <summary>{label}</summary>
                  <SpecTable lang={lang} dict={dict} rows={group.rows} label={label} gitRef={gitRef} />
                </details>
              )
            })}
          </div>
        </>
      )}
    </GlassSurface>
  )
}

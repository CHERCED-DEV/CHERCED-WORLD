import { PROFESSION_SHEETS, sheetCostUsd, sheetDirectUsd } from '@/content/ailab/professions/sheets'
import type { ProfessionTrade } from '@/lib/ai/professions/trace'
import type { Locale } from '@/lib/i18n/config'
import { professionsCop, professionsText, professionsUsd, type ProfessionsCopyKey } from './copy'
import styles from './ProductSheet.module.scss'

export type ProductSheetProps = { lang: Locale; trade: ProfessionTrade }

export function ProductSheet({ lang, trade }: ProductSheetProps) {
  const text = professionsText(lang)
  const sheet = PROFESSION_SHEETS[trade]
  const usd = sheetCostUsd(sheet)
  const direct = sheetDirectUsd(sheet)
  const id = `professions-sheet-${trade}`
  return (
    <section className={styles.sheet} aria-labelledby={id} data-cw-professions-sheet={trade}>
      <h6 id={id} className={styles.title}>
        {text('professions.sheet.title')} · {text(`professions.trade.${trade}` as ProfessionsCopyKey)}
      </h6>
      <dl className={styles.sheetGrid}>
        <div>
          <dt>{text('professions.sheet.problem')}</dt>
          <dd>{sheet.problem[lang]}</dd>
        </div>
        <div>
          <dt>{text('professions.sheet.does')}</dt>
          <dd>
            <ul>
              {sheet.does.map((item) => (
                <li key={item.es}>{item[lang]}</li>
              ))}
            </ul>
          </dd>
        </div>
        <div>
          <dt>{text('professions.sheet.doesNot')}</dt>
          <dd>
            <ul>
              {sheet.doesNot.map((item) => (
                <li key={item.es}>{item[lang]}</li>
              ))}
            </ul>
          </dd>
        </div>
        <div data-cw-professions-hours="">
          <dt>{text('professions.sheet.hours')}</dt>
          <dd>
            {text('professions.sheet.hours.value', { manual: sheet.hours.manual[lang], plugin: sheet.hours.plugin[lang] })}{' '}
            <span className={styles.assumption} data-cw-professions-assumption="">
              {text('professions.sheet.assumption')}
            </span>
          </dd>
        </div>
        <div data-cw-professions-cost="">
          <dt>{text('professions.sheet.cost')}</dt>
          <dd>
            {text('professions.sheet.cost.value', { usd: professionsUsd(usd, lang), cop: professionsCop(usd, lang), model: sheet.cost.model })}
            {sheet.ladder && direct !== null ? (
              <span className={styles.ladder} data-cw-professions-ladder="">
                {text('professions.sheet.ladder', { cap: professionsUsd(sheet.ladder.capUsd, lang), direct: professionsUsd(direct, lang) })}
              </span>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>{text('professions.sheet.real')}</dt>
          <dd>
            <ul>
              {sheet.real.map((item) => (
                <li key={item.es}>{item[lang]}</li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
    </section>
  )
}

export default ProductSheet

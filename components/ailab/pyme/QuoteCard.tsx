'use client'

import { useId } from 'react'
import { pymeRule } from '@/content/ailab/pyme/business'
import { formatDate } from '@/lib/ai/pyme/dates'
import { formatCop } from '@/lib/ai/pyme/format'
import type { Cotizacion } from '@/lib/ai/pyme/schema'
import type { Locale } from '@/lib/i18n/config'
import { pymeText } from './copy'
import styles from './PymeStage.module.scss'

export function QuoteCard({ lang, quote }: { lang: Locale; quote: Cotizacion }) {
  const text = pymeText(lang)
  const id = useId()
  const pickup = quote.zona === 'tienda'
  const rule = quote.eligibleRules[0] ? pymeRule(quote.eligibleRules[0]) : undefined
  return (
    <figure className={styles.quote} aria-labelledby={`${id}-title`} data-cw-pyme-quote={quote.id} data-total={quote.totalCop}>
      <figcaption className={styles.quoteHead}>
        <span id={`${id}-title`} className={styles.quoteTitle}>
          {text('pyme.quote.title', { id: quote.id })}
        </span>
        <span className={styles.muted}>{text('pyme.quote.server')}</span>
      </figcaption>
      <p className={styles.muted}>{text('pyme.quote.date', { date: formatDate(quote.fecha, lang) })}</p>
      <table className={styles.quoteTable}>
        <tbody>
          {quote.lines.map((line) => (
            <tr key={line.sku}>
              <th scope="row">{text('pyme.quote.line', { qty: line.qty, name: line.name })}</th>
              <td>{formatCop(line.lineCop, lang)}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">{text('pyme.quote.subtotal')}</th>
            <td>{formatCop(quote.subtotalCop, lang)}</td>
          </tr>
          <tr>
            <th scope="row">{pickup ? text('pyme.quote.pickup') : text('pyme.quote.delivery', { zone: quote.zonaName })}</th>
            <td>{formatCop(quote.deliveryCop, lang)}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{text('pyme.quote.total')}</th>
            <td data-cw-pyme-total="">{formatCop(quote.totalCop, lang)}</td>
          </tr>
        </tfoot>
      </table>
      {rule ? <p className={styles.hint}>{text('pyme.quote.eligible', { rule: rule.title[lang] })}</p> : null}
      <p className={styles.hint}>{text('pyme.quote.fictional')}</p>
    </figure>
  )
}

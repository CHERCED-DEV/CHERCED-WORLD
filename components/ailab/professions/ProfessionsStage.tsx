'use client'

import { useEffect, useId, useState } from 'react'
import type { LabDemoProps } from '@/components/ailab/shell/types'
import { PROFESSION_ENDPOINTS } from '@/lib/ai/professions/connect'
import { A4_CARD_ANCHOR } from '@/lib/ai/professions/limits'
import { PROFESSION_TRADES, type ProfessionTrade } from '@/lib/ai/professions/trace'
import { professionsText, type ProfessionsCopyKey } from './copy'
import { DespachoAgent } from './DespachoAgent'
import { DespachoLadder } from './DespachoLadder'
import { ObraAgent } from './ObraAgent'
import { PluginTree } from './PluginTree'
import { ProductSheet } from './ProductSheet'
import { ProfessionTrace } from './ProfessionTrace'
import type { ProfessionStatusView } from './ProfessionLive'
import styles from './Professions.module.scss'

type Statuses = Record<ProfessionTrade, ProfessionStatusView | null>

const OFF: ProfessionStatusView = { mode: 'off', signedIn: false, mcpUrl: '' }

function readStatus(value: unknown): ProfessionStatusView | null {
  const status = value as Partial<ProfessionStatusView> | null
  if (!status || (status.mode !== 'live' && status.mode !== 'local' && status.mode !== 'off')) return null
  return { mode: status.mode, signedIn: status.signedIn === true, mcpUrl: typeof status.mcpUrl === 'string' ? status.mcpUrl : '' }
}

export function ProfessionsStage({ lang, experiment, downloads }: LabDemoProps) {
  const text = professionsText(lang)
  const uid = useId()
  const [trade, setTrade] = useState<ProfessionTrade>('despacho')
  const [statuses, setStatuses] = useState<Statuses>({ despacho: null, obra: null })

  useEffect(() => {
    let alive = true
    for (const item of PROFESSION_TRADES) {
      fetch(PROFESSION_ENDPOINTS[item], { cache: 'no-store' })
        .then((response) => (response.ok ? response.json() : null))
        .then((value: unknown) => {
          if (alive) setStatuses((current) => ({ ...current, [item]: readStatus(value) ?? OFF }))
        })
        .catch(() => {
          if (alive) setStatuses((current) => ({ ...current, [item]: OFF }))
        })
    }
    return () => {
      alive = false
    }
  }, [])

  return (
    <div className={styles.stage} data-cw-professions={trade}>
      <p className={styles.lead}>{text('professions.stage.intro')}</p>
      <fieldset className={styles.trades} data-cw-professions-trades="">
        <legend className={styles.blockTitle}>{text('professions.stage.choose')}</legend>
        {PROFESSION_TRADES.map((item) => (
          <label key={item} className={styles.trade}>
            <input type="radio" name={`${uid}-trade`} value={item} checked={trade === item} onChange={() => setTrade(item)} data-cw-professions-trade={item} />
            <span className={styles.tradeText}>
              <span className={styles.tradeName}>{text(`professions.trade.${item}` as ProfessionsCopyKey)}</span>
              <span className={styles.tradeHint}>{text(`professions.trade.${item}.hint` as ProfessionsCopyKey)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className={styles.muted}>
        {text('professions.stage.a4')}{' '}
        <a href={`#${A4_CARD_ANCHOR}`} className={styles.inlineLink} data-cw-professions-a4="">
          {text('professions.stage.a4.link')}
        </a>
      </p>
      {PROFESSION_TRADES.map((item) => (
        <section key={item} hidden={trade !== item} aria-label={text(`professions.trade.${item}` as ProfessionsCopyKey)} data-cw-professions-panel={item} className={styles.stage}>
          {item === 'despacho' ? (
            <DespachoAgent
              lang={lang}
              status={statuses.despacho}
              renderTrace={(answer) => (
                <ProfessionTrace lang={lang} trace={answer.trace}>
                  <DespachoLadder lang={lang} ladder={answer.ladder} />
                </ProfessionTrace>
              )}
            />
          ) : (
            <ObraAgent lang={lang} status={statuses.obra} experiment={experiment} downloads={downloads} renderTrace={(proposal) => <ProfessionTrace lang={lang} trace={proposal.trace} />} />
          )}
          <ProductSheet lang={lang} trade={item} />
          <PluginTree lang={lang} trade={item} mcpUrl={statuses[item]?.mcpUrl || null} />
        </section>
      ))}
    </div>
  )
}

export default ProfessionsStage

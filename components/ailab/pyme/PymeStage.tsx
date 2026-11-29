'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { ProvidersConsent } from '@/components/ai/providers/ProvidersConsent'
import type { LabDemoProps } from '@/components/ailab/shell/types'
import { Button, buttonClassName } from '@/components/ui/Button'
import { USD_TO_COP } from '@/lib/ai/pricing'
import { formatNumber } from '@/lib/ai/pyme/format'
import { EMPTY_SESSION, type AccionPyme, type ChatMessage, type Cotizacion, type Decision, type PymeSession } from '@/lib/ai/pyme/schema'
import type { Locale } from '@/lib/i18n/config'
import { getStatus, postApprove, postTurn, type PymeError, type PymeStatus } from './api'
import { pymeText, pymeUsd, type PymeCopyKey } from './copy'
import { CustomerChat, type ChatEntry } from './CustomerChat'
import { OwnerBoard, type BoardEvent, type BoardFeedback } from './OwnerBoard'
import styles from './PymeStage.module.scss'
import { PymeEvals } from './PymeEvals'
import { RoleSwitch, type PymeRole } from './RoleSwitch'
import { ScriptPlayer } from './ScriptPlayer'

const SCRIPT_ERRORS: readonly PymeError[] = ['budget', 'unavailable', 'off', 'rate_limited', 'daily_cap', 'failed']

export function chatMessages(entries: readonly ChatEntry[]): ChatMessage[] {
  return entries.map((entry) => ({ role: entry.role === 'cliente' ? 'cliente' : 'agente', text: entry.text }))
}

export function mergeQuotes(current: readonly Cotizacion[], incoming: readonly Cotizacion[]): Cotizacion[] {
  const merged = [...current]
  for (const quote of incoming) if (!merged.some((item) => item.id === quote.id)) merged.push(quote)
  return merged.slice(-12)
}

export function applyDecision(session: PymeSession, decided: AccionPyme): PymeSession {
  return {
    ...session,
    pending: session.pending.filter((item) => item.id !== decided.id),
    confirmed: decided.estado === 'confirmada' ? [...session.confirmed, decided] : session.confirmed,
    rejected: decided.estado === 'rechazada' ? [...session.rejected, decided] : session.rejected,
  }
}

function ModeNote({ lang, status }: { lang: Locale; status: PymeStatus | null }) {
  const text = pymeText(lang)
  const key: PymeCopyKey = !status ? 'pyme.mode.loading' : status.mode === 'live' ? 'pyme.mode.live' : status.mode === 'local' ? 'pyme.mode.local' : 'pyme.mode.off'
  return (
    <p className={styles.muted} data-cw-pyme-mode-note={status?.mode ?? 'loading'}>
      {text(key)}
    </p>
  )
}

export function PymeView({ lang }: { lang: Locale }) {
  const text = pymeText(lang)
  const base = useId()
  const ids = { cliente: { tab: `${base}-tab-cliente`, panel: `${base}-panel-cliente` }, dueno: { tab: `${base}-tab-dueno`, panel: `${base}-panel-dueno` } }
  const [status, setStatus] = useState<PymeStatus | null>(null)
  const [role, setRole] = useState<PymeRole>('cliente')
  const [afterHours, setAfterHours] = useState(false)
  const [entries, setEntries] = useState<ChatEntry[]>([])
  const [session, setSession] = useState<PymeSession>(EMPTY_SESSION)
  const [events, setEvents] = useState<BoardEvent[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<PymeError | null>(null)
  const [deciding, setDeciding] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null)
  const [scriptOpen, setScriptOpen] = useState<boolean | null>(null)
  const seq = useRef(0)
  const nextId = () => `p${(seq.current += 1)}`

  useEffect(() => {
    let alive = true
    void getStatus().then((value) => {
      if (alive) setStatus(value)
    })
    return () => {
      alive = false
    }
  }, [])

  const customerCount = entries.filter((entry) => entry.role === 'cliente').length
  const turns = entries.flatMap((entry) => (entry.role === 'agente' ? [entry] : []))
  const canSend = status?.mode === 'local' || (status?.mode === 'live' && status.signedIn)
  const costUsd = turns.reduce((sum, entry) => sum + entry.reply.costUsd, 0)
  const tokens = turns.reduce((sum, entry) => sum + entry.reply.usage.inputTokens + entry.reply.usage.outputTokens, 0)
  const fallback = status?.mode === 'off' || (error !== null && SCRIPT_ERRORS.includes(error))
  const showScript = scriptOpen ?? fallback

  const send = async (message: string) => {
    const withMessage: ChatEntry[] = [...entries, { id: nextId(), role: 'cliente', text: message }]
    setEntries(withMessage)
    setBusy(true)
    setError(null)
    const result = await postTurn({ lang, afterHours, consent: true, messages: chatMessages(withMessage), session })
    setBusy(false)
    if ('error' in result) {
      setError(result.error)
      return
    }
    const turn = turns.length + 1
    setEntries((current) => [...current, { id: nextId(), role: 'agente', text: result.reply, turn, reply: result }])
    setSession((current) => ({ ...current, quotes: mergeQuotes(current.quotes, result.quotes), pending: [...current.pending, ...result.newPending] }))
    setEvents((current) => [
      ...current,
      { id: nextId(), kind: 'reply', message: message.length > 90 ? `${message.slice(0, 89)}…` : message },
      ...result.quotes.map((quote): BoardEvent => ({ id: nextId(), kind: 'quote', quoteId: quote.id, totalCop: quote.totalCop })),
      ...result.escalations.map((reason): BoardEvent => ({ id: nextId(), kind: 'escalated', reason })),
    ])
  }

  const decide = async (action: AccionPyme, decision: Decision, motivo: string | null) => {
    setDeciding(action.id)
    setFeedback(null)
    const result = await postApprove({ lang, action, decision, motivo, session })
    setDeciding(null)
    if ('error' in result) {
      setFeedback({ tone: 'error', text: result.error === 'failed' ? text('pyme.board.error') : text(`pyme.error.${result.error}` as PymeCopyKey) })
      return
    }
    setSession((current) => applyDecision(current, result.action))
    setEntries((current) => [...current, { id: nextId(), role: 'aviso', text: result.notice }])
    if (!result.ok) setFeedback({ tone: 'error', text: text('pyme.board.failed', { reason: result.reason }) })
    else if (result.action.estado === 'confirmada') setFeedback({ tone: 'ok', text: text('pyme.board.ok', { what: result.action.cambia }) })
    else setFeedback({ tone: 'ok', text: result.action.motivo ? text('pyme.board.rejectedWith', { reason: result.action.motivo }) : text('pyme.board.rejectedNoReason') })
  }

  const restart = () => {
    setEntries([])
    setSession(EMPTY_SESSION)
    setEvents([])
    setError(null)
    setFeedback(null)
    setRole('cliente')
  }

  const chat = (
    <CustomerChat
      lang={lang}
      entries={entries}
      busy={busy}
      canSend={Boolean(canSend)}
      customerCount={customerCount}
      onSend={(message) => void send(message)}
      footer={
        <>
          {error ? (
            <p className={styles.error} role="alert" data-cw-pyme-error={error}>
              {text(`pyme.error.${error}` as PymeCopyKey)}
            </p>
          ) : null}
          {turns.length ? (
            <p className={styles.cost} data-cw-pyme-conversation-cost={costUsd}>
              {text('pyme.cost.total', { turns: turns.length, tokens: formatNumber(tokens, lang), usd: pymeUsd(costUsd, lang), cop: formatNumber(Math.round(costUsd * USD_TO_COP), lang) })}
            </p>
          ) : null}
          {entries.length ? (
            <div className={styles.row}>
              <Button variant="ghost" size="sm" onClick={restart} disabled={busy} data-cw-pyme-restart="">
                {text('pyme.restart')}
              </Button>
            </div>
          ) : null}
        </>
      }
    />
  )

  const signInHref = `/${lang}/account?${new URLSearchParams({ next: `/${lang}/ai-lab#lab-b1` }).toString()}`

  return (
    <div className={styles.stage} data-cw-pyme="" data-cw-pyme-mode={status?.mode ?? 'loading'} data-cw-pyme-ready={status ? '' : undefined}>
      <p className={styles.fictional}>
        {text('pyme.title')}. {text('pyme.fictional')}
      </p>
      <p className={styles.note}>{text('pyme.intro')}</p>
      <ModeNote lang={lang} status={status} />
      <div>
        <label className={styles.switch}>
          <input type="checkbox" checked={afterHours} onChange={(event) => setAfterHours(event.target.checked)} aria-describedby={`${base}-after-hint`} data-cw-pyme-after-hours="" />
          {text('pyme.afterHours.label')}
        </label>
        <p id={`${base}-after-hint`} className={styles.hint}>
          {text('pyme.afterHours.hint')}
        </p>
      </div>
      <RoleSwitch lang={lang} role={role} pending={session.pending.length} ids={ids} onChange={setRole} />
      <div role="tabpanel" id={ids.cliente.panel} aria-labelledby={ids.cliente.tab} hidden={role !== 'cliente'} className={styles.panel} data-cw-pyme-panel="cliente">
        {status?.mode === 'live' && !status.signedIn ? (
          <div className={styles.row}>
            <a href={signInHref} className={buttonClassName({ variant: 'solid' })} data-cw-pyme-signin="">
              {text('pyme.live.signin')}
            </a>
            <p className={styles.muted}>{text('pyme.live.signinHint')}</p>
          </div>
        ) : null}
        {status?.mode === 'live' && status.signedIn ? (
          <ProvidersConsent
            id={`${base}-consent`}
            labels={{ title: text('pyme.consent.title'), body: text('pyme.consent.body'), more: text('pyme.consent.more'), accept: text('pyme.consent.accept'), cancel: text('pyme.consent.cancel') }}
            privacyHref={`/${lang}/privacy`}
          >
            {chat}
          </ProvidersConsent>
        ) : (
          chat
        )}
      </div>
      <div role="tabpanel" id={ids.dueno.panel} aria-labelledby={ids.dueno.tab} hidden={role !== 'dueno'} className={styles.panel} data-cw-pyme-panel="dueno">
        <OwnerBoard lang={lang} session={session} events={events} busy={deciding} feedback={feedback} onDecide={(action, decision, motivo) => void decide(action, decision, motivo)} />
      </div>
      <section className={styles.section} aria-label={text('pyme.script.title')}>
        <div className={styles.row}>
          <Button
            variant={showScript ? 'ghost' : 'glass'}
            size="sm"
            onClick={() => setScriptOpen(!showScript)}
            aria-expanded={showScript}
            aria-controls={`${base}-script`}
            data-cw-pyme-script-toggle=""
          >
            {showScript ? text('pyme.script.close') : text('pyme.script.open')}
          </Button>
        </div>
        <div id={`${base}-script`} hidden={!showScript}>
          {showScript ? <ScriptPlayer lang={lang} /> : null}
        </div>
      </section>
      <PymeEvals lang={lang} />
      <details className={styles.trace} data-cw-pyme-vision="">
        <summary>{text('pyme.vision.title')}</summary>
        <p className={styles.muted}>{text('pyme.vision.body')}</p>
      </details>
    </div>
  )
}

export default function PymeStage({ lang }: LabDemoProps) {
  return <PymeView lang={lang} />
}

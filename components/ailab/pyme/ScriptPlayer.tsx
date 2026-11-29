'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { loadScript, type PymeScript, type PymeScriptStep } from '@/content/ailab/pyme/script'
import type { Locale } from '@/lib/i18n/config'
import { pymeText, type PymeCopyKey } from './copy'
import { ChatBubble } from './CustomerChat'
import styles from './PymeStage.module.scss'
import { providerLabel } from './PymeTrace'

const DATE_LOCALE: Record<Locale, string> = { es: 'es-CO', en: 'en-US' }

function recordedDate(value: string, lang: Locale): string {
  return new Intl.DateTimeFormat(DATE_LOCALE[lang], { dateStyle: 'long', timeZone: 'America/Bogota' }).format(new Date(value))
}

function StepView({ lang, step, index }: { lang: Locale; step: PymeScriptStep; index: number }) {
  const text = pymeText(lang)
  if (step.kind === 'cliente') return <ChatBubble lang={lang} entry={{ id: `s${index}`, role: 'cliente', text: step.text }} />
  if (step.kind === 'agente') return <ChatBubble lang={lang} entry={{ id: `s${index}`, role: 'agente', text: step.reply.reply, turn: step.turn, reply: step.reply }} />
  const kind = text(`pyme.board.kind.${step.action.tipo}` as PymeCopyKey).toLowerCase()
  return (
    <li className={styles.bubble} data-role="aviso" data-cw-pyme-script-owner={step.decision}>
      <p className={styles.who}>{text('pyme.role.dueno')}</p>
      <p className={styles.body}>
        <strong>{text(`pyme.script.decision.${step.decision}` as PymeCopyKey, { kind, id: step.action.id })}</strong>
      </p>
      <p className={styles.muted}>{step.action.cambia}</p>
      <ul className={styles.checks}>
        {step.result.action.guardas.map((guard, position) => (
          <li key={position}>
            <code>{guard.id}</code> · {guard.detail}
          </li>
        ))}
      </ul>
      <p className={styles.who}>{text('pyme.chat.owner')}</p>
      <p className={styles.body}>{step.result.notice}</p>
    </li>
  )
}

export function ScriptPlayer({ lang }: { lang: Locale }) {
  const text = pymeText(lang)
  const id = useId()
  const [loaded, setLoaded] = useState<{ lang: Locale; script: PymeScript } | null>(null)
  const [failed, setFailed] = useState(false)
  const [shown, setShown] = useState(1)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const script = loaded?.lang === lang ? loaded.script : null

  useEffect(() => {
    let alive = true
    loadScript(lang)
      .then((value) => {
        if (alive) {
          setLoaded({ lang, script: value })
          setShown(1)
        }
      })
      .catch(() => {
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [lang])

  const total = script?.steps.length ?? 0
  const done = shown >= total

  return (
    <section className={styles.script} aria-labelledby={`${id}-title`} data-cw-pyme-script={script ? (done ? 'fin' : 'reproduciendo') : 'cargando'}>
      <h5 id={`${id}-title`} className={styles.subtitle}>
        {text('pyme.script.title')}
      </h5>
      <p className={styles.muted}>{text('pyme.script.intro')}</p>
      {failed ? <p className={styles.error}>{text('pyme.error.failed')}</p> : null}
      {script ? (
        <>
          <p className={styles.note} data-cw-pyme-script-recorded={script.simulated ? 'simulada' : 'real'}>
            {script.simulated ? text('pyme.script.simulated', { date: recordedDate(script.recordedAt, lang) }) : text('pyme.script.real', { provider: `${providerLabel(lang, script.provider)} · ${script.model}`, date: recordedDate(script.recordedAt, lang) })}
          </p>
          <ol className={styles.scriptSteps} aria-label={text('pyme.script.title')}>
            {script.steps.slice(0, shown).map((step, index) => (
              <StepView key={index} lang={lang} step={step} index={index} />
            ))}
          </ol>
          <p ref={statusRef} className={styles.status} role="status" aria-live="polite" tabIndex={-1} data-cw-pyme-script-progress={shown}>
            {text('pyme.script.progress', { n: shown, total })}
          </p>
          <div className={styles.row}>
            <Button variant="solid" size="sm" onClick={() => setShown((value) => Math.min(value + 1, total))} disabled={done} data-cw-pyme-script-next="">
              {text('pyme.script.next')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShown(total)
                statusRef.current?.focus()
              }}
              disabled={done}
              data-cw-pyme-script-all=""
            >
              {text('pyme.script.all')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShown(1)} disabled={shown <= 1} data-cw-pyme-script-reset="">
              {text('pyme.script.reset')}
            </Button>
          </div>
        </>
      ) : failed ? null : (
        <p className={styles.muted} role="status">
          {text('pyme.script.loading')}
        </p>
      )}
    </section>
  )
}

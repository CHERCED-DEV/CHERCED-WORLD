'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { LabDemoProps } from '@/components/ailab/shell/types'
import { Button } from '@/components/ui/Button'
import type { PizarraEvent, PizarraRun } from '@/lib/ailab/pizarra/engine'
import { PIZARRA_AGENTS, PIZARRA_MODES, type PizarraMode } from '@/lib/ailab/pizarra/model'
import { normalizeSeed, PIZARRA_DEFAULT_SEED, PIZARRA_SEED_MAX, PIZARRA_SEED_MIN, pizarraRun } from '@/lib/ailab/pizarra/run'
import type { Locale } from '@/lib/i18n/config'
import { Board } from './Board'
import { Compare } from './Compare'
import { agentName, pizarraText, type PizarraCopyKey, type PizarraText } from './copy'
import { Counters } from './Counters'
import { Paste } from './Paste'
import styles from './Pizarra.module.scss'
import { Timeline } from './Timeline'

export const PIZARRA_TICK_MS = 250

export function outcomeText(run: PizarraRun, text: PizarraText): string {
  return text(`pizarra.outcome.${run.mode}` as PizarraCopyKey, { ...run.final.counters })
}

export function lastAction(event: PizarraEvent | undefined, text: PizarraText): string {
  if (!event) return text('pizarra.agents.idle')
  if (event.kind === 'merge') return text('pizarra.agents.merge')
  if (event.kind === 'yield') return text('pizarra.agents.yield')
  return `${event.method} ${event.card} → ${event.status}`
}

function otherSeed(current: number): number {
  let next = current
  while (next === current) next = PIZARRA_SEED_MIN + Math.floor(Math.random() * (PIZARRA_SEED_MAX - PIZARRA_SEED_MIN + 1))
  return next
}

export type PizarraViewProps = { lang: Locale; initialMode?: PizarraMode; initialSeed?: number; initialCursor?: number }

export function PizarraView({ lang, initialMode = 'lww', initialSeed = PIZARRA_DEFAULT_SEED, initialCursor = 0 }: PizarraViewProps) {
  const text = pizarraText(lang)
  const uid = useId()
  const [mode, setMode] = useState<PizarraMode>(initialMode)
  const [seedText, setSeedText] = useState(String(initialSeed))
  const [cursor, setCursor] = useState(initialCursor)
  const [playing, setPlaying] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)
  const seed = normalizeSeed(seedText)
  const runs = useMemo(() => ({ lww: pizarraRun('lww', seed), occ: pizarraRun('occ', seed) }), [seed])
  const run = runs[mode]
  const total = run.events.length
  const position = Math.min(cursor, total)
  const finished = position >= total
  const running = position > 0 && !finished
  const auto = playing && !finished
  const frame = run.frames[position]!

  useEffect(() => {
    if (!auto) return
    const timer = window.setTimeout(() => setCursor((value) => Math.min(value + 1, total)), PIZARRA_TICK_MS)
    return () => window.clearTimeout(timer)
  }, [auto, position, total])

  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [position])

  const restart = () => {
    setPlaying(false)
    setCursor(0)
  }

  const primary = () => {
    if (auto) {
      setPlaying(false)
      return
    }
    if (position === 0 || finished) setCursor(1)
    setPlaying(true)
  }

  const step = () => {
    if (finished) return
    setPlaying(false)
    setCursor(Math.min(position + 1, total))
  }

  const chooseMode = (next: PizarraMode) => {
    setMode(next)
    restart()
  }

  const chooseSeed = (value: string) => {
    setSeedText(value)
    restart()
  }

  const primaryLabel = auto ? text('pizarra.pause') : running ? text('pizarra.resume') : finished ? text('pizarra.again') : text('pizarra.run')
  const ids = { seed: `${uid}-seed`, seedHint: `${uid}-seed-hint`, counters: `${uid}-counters`, agents: `${uid}-agents`, board: `${uid}-board`, log: `${uid}-log` }

  return (
    <div className={styles.pizarra} data-cw-pizarra="" data-mode={mode} data-seed={seed} data-cursor={position} data-total={total} data-finished={finished ? '' : undefined}>
      <p className={styles.intro}>{text('pizarra.intro')}</p>
      <p className={styles.fictional} data-cw-pizarra-fictional="">
        {text('pizarra.fictional')}
      </p>

      <div className={styles.controls}>
        <fieldset className={styles.modes}>
          <legend className={styles.legend}>{text('pizarra.mode.legend')}</legend>
          <div className={styles.options}>
            {PIZARRA_MODES.map((option) => (
              <label key={option} className={styles.option}>
                <input type="radio" name={`${uid}-mode`} value={option} checked={mode === option} onChange={() => chooseMode(option)} data-cw-pizarra-mode-option={option} />
                <span className={styles.optionText}>
                  <span className={styles.optionName}>{text(`pizarra.mode.${option}` as PizarraCopyKey)}</span>
                  <span className={styles.optionHint}>{text(`pizarra.mode.${option}.hint` as PizarraCopyKey)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.seed}>
          <label htmlFor={ids.seed} className={styles.legend}>
            {text('pizarra.seed.label')}
          </label>
          <div className={styles.seedRow}>
            <input
              id={ids.seed}
              className={styles.seedInput}
              type="number"
              inputMode="numeric"
              min={PIZARRA_SEED_MIN}
              max={PIZARRA_SEED_MAX}
              step={1}
              value={seedText}
              onChange={(event) => chooseSeed(event.target.value)}
              aria-describedby={ids.seedHint}
              data-cw-pizarra-seed=""
            />
            <Button variant="ghost" size="sm" onClick={() => chooseSeed(String(otherSeed(seed)))} data-cw-pizarra-other="">
              {text('pizarra.seed.other')}
            </Button>
          </div>
          <p id={ids.seedHint} className={styles.hint}>
            {text('pizarra.seed.hint')}
          </p>
        </div>
      </div>

      <div className={styles.actions}>
        <Button variant="solid" onClick={primary} data-cw-pizarra-run="">
          {primaryLabel}
        </Button>
        <Button variant="glass" onClick={step} aria-disabled={finished || undefined} data-cw-pizarra-next="">
          {text('pizarra.next')}
        </Button>
        <Button variant="ghost" onClick={restart} aria-disabled={position === 0 || undefined} data-cw-pizarra-reset="">
          {text('pizarra.reset')}
        </Button>
        <span className={styles.progress} data-cw-pizarra-progress="">
          {text('pizarra.progress', { current: position, total })}
        </span>
      </div>

      <Counters counters={frame.counters} text={text} titleId={ids.counters} />

      <section className={styles.agents} aria-labelledby={ids.agents} data-cw-pizarra-agents="">
        <h5 id={ids.agents} className={styles.blockTitle}>
          {text('pizarra.agents.title')}
        </h5>
        <ul className={styles.agentList}>
          {PIZARRA_AGENTS.map((agent) => (
            <li key={agent} className={styles.agent} data-cw-pizarra-agent={agent}>
              <span className={styles.autor} data-autor={agent}>
                {agentName(text, agent)}
              </span>
              <span className={styles.agentRole}>{text(`pizarra.role.${agent}` as PizarraCopyKey)}</span>
              <span className={styles.agentLast} data-cw-pizarra-last={frame.last[agent]?.kind ?? 'idle'}>
                {lastAction(frame.last[agent], text)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className={styles.stage}>
        <Board lang={lang} text={text} frame={frame} mode={mode} titleId={ids.board} />
        <Timeline events={run.events.slice(0, position)} lang={lang} text={text} titleId={ids.log} logRef={logRef} />
      </div>

      {finished ? (
        <p className={styles.outcome} data-cw-pizarra-outcome={mode}>
          {outcomeText(run, text)}
        </p>
      ) : null}

      <Compare finals={{ lww: runs.lww.final.counters, occ: runs.occ.final.counters }} seed={seed} text={text} current={mode} />

      <Paste lang={lang} text={text} />
    </div>
  )
}

export function PizarraStage({ lang }: LabDemoProps) {
  return <PizarraView lang={lang} />
}

export default PizarraStage

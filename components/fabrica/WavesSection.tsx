import { integer, longDate } from '@/components/engineering/format'
import { GlassSurface } from '@/components/ui/GlassSurface'
import type { FabricaData, FabricaEvent } from '@/lib/fabrica/data'
import { eventCommitUrl } from '@/lib/fabrica/links'
import { buildWaves, splitMinutes, type Wave } from '@/lib/fabrica/waves'
import type { Locale } from '@/lib/i18n/config'
import { t, type Dictionary } from '@/lib/i18n/translate'
import { shortDateTime } from './format'
import styles from './Fabrica.module.scss'

export const WAVES_SECTION_ID = 'fab-olas'

const RULES = ['lanes', 'frozen', 'integrator', 'push'] as const

export const WAVES_OPEN = 2

type Props = { lang: Locale; dict: Dictionary; data: FabricaData | null }

function EventItem({ lang, dict, event }: { lang: Locale; dict: Dictionary; event: FabricaEvent }) {
  return (
    <li data-kind={event.kind} data-cw-fab-event={event.kind}>
      <span className={styles.kind}>{t(dict, `fabrica.waves.kind.${event.kind}`)}</span>
      {event.kind === 'merge' && event.lane && event.spec ? (
        <span>
          {t(dict, 'fabrica.waves.merge', { lane: event.lane, spec: event.spec })} <span lang="es">{event.title}</span>
        </span>
      ) : (
        <code>{event.name}</code>
      )}
      <span>
        <time dateTime={event.date}>{shortDateTime(event.date, lang)}</time> ·{' '}
        <a className={styles.link} href={eventCommitUrl(event.sha)}>
          {event.sha}
        </a>
      </span>
    </li>
  )
}

function WaveItem({ lang, dict, wave, open }: { lang: Locale; dict: Dictionary; wave: Wave; open: boolean }) {
  const duration = wave.minutes === null ? null : splitMinutes(wave.minutes)
  return (
    <li data-cw-fab-wave={wave.number} data-cw-fab-merges={wave.merges}>
      <details className={styles.wave} open={open}>
        <summary className={styles.waveHead}>
          <h4 className={styles.h3}>{t(dict, 'fabrica.waves.wave', { number: wave.number })}</h4>
          <span className={styles.muted}>{longDate(wave.start, lang)}</span>
          <span className={styles.muted} data-cw-fab-duration={wave.minutes ?? ''}>
            {duration
              ? t(dict, 'fabrica.waves.duration', { hours: integer(duration.hours, lang), minutes: integer(duration.minutes, lang), merges: integer(wave.merges, lang) })
              : t(dict, 'fabrica.waves.inProgress')}
          </span>
        </summary>
        <ol className={styles.events}>
          {wave.events.map((event) => (
            <EventItem key={`${event.kind}-${event.name}-${event.sha}`} lang={lang} dict={dict} event={event} />
          ))}
        </ol>
      </details>
    </li>
  )
}

export function WavesSection({ lang, dict, data }: Props) {
  const timeline = data ? buildWaves(data.events) : null
  const merges = timeline ? timeline.waves.reduce((sum, wave) => sum + wave.merges, 0) : 0
  const frozen = timeline ? timeline.waves.reduce((sum, wave) => sum + wave.frozen, 0) : 0
  return (
    <GlassSurface as="section" id={WAVES_SECTION_ID} className={styles.panel} aria-labelledby="fab-olas-title" data-cw-fab-section="olas">
      <h2 id="fab-olas-title" className={styles.h2}>
        {t(dict, 'fabrica.waves.title')}
      </h2>
      <p>{t(dict, 'fabrica.waves.intro')}</p>
      <ul className={styles.list}>
        {RULES.map((rule) => (
          <li key={rule}>{t(dict, `fabrica.waves.rule.${rule}`)}</li>
        ))}
      </ul>
      <h3 className={styles.h3}>{t(dict, 'fabrica.waves.timeline')}</h3>
      {!timeline || timeline.waves.length === 0 ? (
        <p className={styles.warn}>{t(dict, 'fabrica.noData')}</p>
      ) : (
        <>
          <p data-cw-fab-waves={timeline.waves.length}>
            {t(dict, 'fabrica.waves.summary', { waves: integer(timeline.waves.length, lang), merges: integer(merges, lang), frozen: integer(frozen, lang) })}
          </p>
          <ol className={styles.timeline}>
            {[...timeline.waves].reverse().map((wave, index) => (
              <WaveItem key={wave.number} lang={lang} dict={dict} wave={wave} open={index < WAVES_OPEN} />
            ))}
          </ol>
          {timeline.outside > 0 ? <p className={styles.muted}>{t(dict, 'fabrica.waves.outside', { count: integer(timeline.outside, lang) })}</p> : null}
        </>
      )}
      <p className={styles.source}>{t(dict, 'fabrica.waves.source')}</p>
    </GlassSurface>
  )
}

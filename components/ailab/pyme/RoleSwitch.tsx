'use client'

import { useRef, type KeyboardEvent } from 'react'
import type { Locale } from '@/lib/i18n/config'
import { pymeText } from './copy'
import styles from './PymeStage.module.scss'

export const PYME_ROLES = ['cliente', 'dueno'] as const

export type PymeRole = (typeof PYME_ROLES)[number]

export type RoleSwitchProps = {
  lang: Locale
  role: PymeRole
  pending: number
  ids: Readonly<Record<PymeRole, { tab: string; panel: string }>>
  onChange: (role: PymeRole) => void
}

export function RoleSwitch({ lang, role, pending, ids, onChange }: RoleSwitchProps) {
  const text = pymeText(lang)
  const refs = useRef<Partial<Record<PymeRole, HTMLButtonElement | null>>>({})

  const move = (next: PymeRole) => {
    onChange(next)
    refs.current[next]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = PYME_ROLES.indexOf(role)
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      move(PYME_ROLES[(index + (event.key === 'ArrowRight' ? 1 : PYME_ROLES.length - 1)) % PYME_ROLES.length]!)
    } else if (event.key === 'Home') {
      event.preventDefault()
      move(PYME_ROLES[0])
    } else if (event.key === 'End') {
      event.preventDefault()
      move(PYME_ROLES[PYME_ROLES.length - 1]!)
    }
  }

  return (
    <div className={styles.row}>
      <span className={styles.label} id={`${ids.cliente.tab}-label`}>
        {text('pyme.role.label')}
      </span>
      <div className={styles.tabs} role="tablist" aria-labelledby={`${ids.cliente.tab}-label`} data-cw-pyme-roles="">
        {PYME_ROLES.map((item) => (
          <button
            key={item}
            ref={(node) => {
              refs.current[item] = node
            }}
            type="button"
            role="tab"
            id={ids[item].tab}
            className={styles.tab}
            aria-selected={role === item}
            aria-controls={ids[item].panel}
            tabIndex={role === item ? 0 : -1}
            onClick={() => onChange(item)}
            onKeyDown={onKeyDown}
            data-cw-pyme-role={item}
          >
            {text(item === 'cliente' ? 'pyme.role.cliente' : 'pyme.role.dueno')}
            {item === 'dueno' && pending > 0 ? (
              <span className={styles.tabBadge} data-cw-pyme-pending-count={pending}>
                {text('pyme.role.pending', { count: pending })}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <p className={styles.status} role="status" aria-live="polite" data-cw-pyme-role-status={role}>
        {text(role === 'cliente' ? 'pyme.role.announce.cliente' : 'pyme.role.announce.dueno')}
      </p>
    </div>
  )
}

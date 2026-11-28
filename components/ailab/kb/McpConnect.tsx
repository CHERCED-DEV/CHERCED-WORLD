'use client'

import { useId, useSyncExternalStore } from 'react'
import { CopyButton } from '@/components/blog/CopyButton'
import { EMPRESA_MCP_KEY, EMPRESA_MCP_PATH } from '@/lib/mcp/servers/empresa/constants'
import { SITE_ORIGIN } from '@/lib/site-url'
import type { Locale } from '@/lib/i18n/config'
import { kbText } from './copy'
import styles from './KbStage.module.scss'

function subscribe(): () => void {
  return () => {}
}

export function claudeCommand(url: string): string {
  return `claude mcp add --transport http ${EMPRESA_MCP_KEY} ${url}`
}

export function jsonConfig(url: string): string {
  return JSON.stringify({ mcpServers: { [EMPRESA_MCP_KEY]: { type: 'http', url } } }, null, 2)
}

export function McpConnect({ lang }: { lang: Locale }) {
  const text = kbText(lang)
  const id = useId()
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => SITE_ORIGIN,
  )
  const url = `${origin}${EMPRESA_MCP_PATH}`
  const labels = { copy: text('kb.mcp.copy'), copied: text('kb.mcp.copied'), copyError: text('kb.mcp.copyFailed') }
  return (
    <section className={styles.mcp} aria-labelledby={`${id}-title`} data-cw-kb-mcp="">
      <h5 id={`${id}-title`} className={styles.subtitle}>
        {text('kb.mcp.title')}
      </h5>
      <p className={styles.muted}>{text('kb.mcp.intro')}</p>
      <div className={styles.mcpRow}>
        <span id={`${id}-url`} className={styles.label}>
          {text('kb.mcp.url')}
        </span>
        <code className={styles.code} aria-labelledby={`${id}-url`} data-cw-kb-mcp-url="">
          {url}
        </code>
        <CopyButton text={url} labels={labels} />
      </div>
      <p className={styles.label}>{text('kb.mcp.claude')}</p>
      <pre className={styles.snippet} tabIndex={0} data-lang="bash">
        <code>{claudeCommand(url)}</code>
      </pre>
      <CopyButton text={claudeCommand(url)} labels={labels} />
      <p className={styles.label}>{text('kb.mcp.json')}</p>
      <pre className={styles.snippet} tabIndex={0} data-lang="json">
        <code>{jsonConfig(url)}</code>
      </pre>
      <p className={styles.muted}>{text('kb.mcp.tools')}</p>
      <p className={styles.muted}>{text('kb.mcp.limit')}</p>
    </section>
  )
}

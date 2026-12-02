import Link from 'next/link'
import { COTEJO_REPO_URL } from '@/components/ailab/cotejo/copy'
import { ENGINEERING_PATH } from '@/components/engineering/links'
import { GlassSurface } from '@/components/ui/GlassSurface'
import { FABRICA_ROUTE_PATH } from '@/lib/fabrica/paths'
import type { Locale } from '@/lib/i18n/config'
import { localizedPath } from '@/lib/i18n/paths'
import { t, type Dictionary } from '@/lib/i18n/translate'
import { PORTFOLIO_MCP_PATH } from '@/lib/mcp/servers/portafolio'
import { SITE_ORIGIN } from '@/lib/site-url'
import styles from './Fabrica.module.scss'

export const NEXT_SECTION_ID = 'fab-seguir'

export const MCP_PAGE_PATH = '/mcp'

export function publicMcpUrl(): string {
  return new URL(PORTFOLIO_MCP_PATH, SITE_ORIGIN).toString()
}

export function NextSection({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const items = [
    { id: 'engineering', href: localizedPath(lang, ENGINEERING_PATH), internal: true, text: t(dict, 'fabrica.next.engineering.text') },
    { id: 'route', href: localizedPath(lang, FABRICA_ROUTE_PATH), internal: true, text: t(dict, 'fabrica.next.route.text') },
    { id: 'cotejo', href: COTEJO_REPO_URL, internal: false, text: t(dict, 'fabrica.next.cotejo.text') },
    { id: 'mcp', href: localizedPath(lang, MCP_PAGE_PATH), internal: true, text: t(dict, 'fabrica.next.mcp.text', { url: publicMcpUrl() }) },
  ] as const
  return (
    <GlassSurface as="section" id={NEXT_SECTION_ID} className={styles.panel} aria-labelledby="fab-seguir-title" data-cw-fab-section="seguir">
      <h2 id="fab-seguir-title" className={styles.h2}>
        {t(dict, 'fabrica.next.title')}
      </h2>
      <ul className={styles.next}>
        {items.map((item) => (
          <li key={item.id} data-cw-fab-next={item.id}>
            {item.internal ? (
              <Link className={styles.link} href={item.href} prefetch={false}>
                {t(dict, `fabrica.next.${item.id}.title`)}
              </Link>
            ) : (
              <a className={styles.link} href={item.href} rel="noopener noreferrer">
                {t(dict, `fabrica.next.${item.id}.title`)}
              </a>
            )}
            <p>{item.text}</p>
          </li>
        ))}
      </ul>
    </GlassSurface>
  )
}

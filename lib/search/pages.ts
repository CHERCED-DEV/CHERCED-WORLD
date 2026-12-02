import type { Locale } from '@/lib/i18n/config'
import { localizedPath } from '@/lib/i18n/paths'
import { t, type Dictionary } from '@/lib/i18n/translate'
import type { PageId, SearchDoc } from './types'

export const PAGE_PATHS: Record<PageId, string> = {
  home: '/',
  about: '/aboutMe',
  services: '/services',
  portfolio: '/portfolio',
  blog: '/blog',
  contact: '/contactMe',
  now: '/now',
  privacy: '/privacy',
}

export const PAGE_TITLE_KEYS: Record<PageId, string> = {
  home: 'nav.home',
  about: 'nav.about',
  services: 'nav.services',
  portfolio: 'nav.portfolio',
  blog: 'nav.blog',
  contact: 'nav.contact',
  now: 'nav.now',
  privacy: 'nav.privacy',
}

export const PAGE_KEYWORDS: Record<PageId, string> = {
  home: 'inicio home cherced world',
  about: 'sobre mi about me perfil profile skills habilidades educacion education cursos courses idiomas languages',
  services: 'servicios services asistentes assistants fabrica factory arquitectura architecture desarrollo development talleres workshops',
  portfolio: 'portafolio portfolio proyectos projects trabajos work casos cases',
  blog: 'blog posts articulos articles',
  contact: 'contacto contactame contact correo email mensaje message',
  now: 'ahora now hoy today este mes this month construyendo building entrenando training lemas mottos',
  privacy: 'privacidad privacy datos data politica policy',
}

export const PAGE_ORDER: PageId[] = ['home', 'about', 'services', 'portfolio', 'blog', 'contact', 'now', 'privacy']

export const SITE_PAGE_IDS = ['engineering', 'how-its-built', 'mcp', 'route', 'code-tour', 'evals'] as const

export type SitePageId = (typeof SITE_PAGE_IDS)[number]

export const SITE_PAGE_PATHS: Record<SitePageId, string> = {
  engineering: '/ingenieria',
  'how-its-built': '/asi-se-construye',
  mcp: '/mcp',
  route: '/ai-lab/ruta',
  'code-tour': '/ai-lab/codigo',
  evals: '/ai-lab/evals',
}

export const SITE_PAGE_KEYWORDS: Record<SitePageId, string> = {
  engineering: 'ingenieria engineering tablero dashboard metricas metrics pruebas tests build despliegues deploys commits specs evals gasto spend presupuestos budgets',
  'how-its-built': 'asi se construye how it is built fabrica factory metodo method specs olas waves agentes agents paralelo parallel cotejo',
  mcp: 'mcp model context protocol servidor server cliente client claude chatgpt cursor herramientas tools conectar connect',
  route: 'ruta route 10 minutos minutes pruebame try me entrevista interview estaciones stations acta',
  'code-tour': 'codigo code recorrido tour walk github lineas lines decisiones decisions',
  evals: 'evals evaluaciones evaluations bateria battery mini cherced agente agent mido measure',
}

const PAGE_DOC_PREFIX = 'page:'

export function sitePageDocId(id: SitePageId): string {
  return `${PAGE_DOC_PREFIX}${id}`
}

export function isSitePageDoc(doc: Pick<SearchDoc, 'id'>): boolean {
  return doc.id.startsWith(PAGE_DOC_PREFIX) && (SITE_PAGE_IDS as readonly string[]).includes(doc.id.slice(PAGE_DOC_PREFIX.length))
}

export const LAB_PATH = '/ai-lab'

export const LAB_DOC_PREFIX = 'lab:'

export const LAB_ANCHOR_PREFIX = 'lab-'

export function labDocId(id: string): string {
  return `${LAB_DOC_PREFIX}${id}`
}

export function isLabDoc(doc: Pick<SearchDoc, 'id'>): boolean {
  return doc.id.startsWith(LAB_DOC_PREFIX)
}

export function labCardUrl(lang: Locale, id: string): string {
  return `${localizedPath(lang, LAB_PATH)}#${LAB_ANCHOR_PREFIX}${id.toLowerCase()}`
}

export function pageDocs(lang: Locale, common: Dictionary): SearchDoc[] {
  return PAGE_ORDER.map((id) => ({
    id: `page:${id}`,
    kind: 'page',
    title: t(common, PAGE_TITLE_KEYS[id]),
    text: '',
    keywords: PAGE_KEYWORDS[id],
    url: localizedPath(lang, PAGE_PATHS[id]),
  }))
}

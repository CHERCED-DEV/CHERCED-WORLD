import type { Locale } from '@/lib/i18n/config'
import { escapeHtml } from './escape'

export const VISOR_SANDBOX = ''

export const VISOR_CSP_DIRECTIVES = [
  { name: 'default-src', value: "'none'" },
  { name: 'style-src', value: "'unsafe-inline'" },
  { name: 'img-src', value: 'data:' },
  { name: 'font-src', value: 'data:' },
  { name: 'form-action', value: "'none'" },
  { name: 'base-uri', value: "'none'" },
] as const

export type VisorCspDirective = (typeof VISOR_CSP_DIRECTIVES)[number]['name']

export const VISOR_CSP = VISOR_CSP_DIRECTIVES.map((directive) => `${directive.name} ${directive.value}`).join('; ')

export const VISOR_DENIED = ['allow-scripts', 'allow-same-origin', 'allow-forms', 'allow-popups', 'allow-top-navigation', 'allow-modals', 'allow-downloads'] as const

export type VisorDenied = (typeof VISOR_DENIED)[number]

export const VISOR_MAX_BYTES = 50_000

export const VISOR_CSP_META = `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(VISOR_CSP)}">`

const BASE_STYLE =
  'html{color-scheme:light}body{margin:0;padding:12px;background:#fff;color:#111;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}'

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length
}

export function visorDocument(fragment: string, options: { lang: Locale; title: string }): string {
  return [
    '<!doctype html>',
    `<html lang="${options.lang}">`,
    '<head>',
    VISOR_CSP_META,
    '<meta charset="utf-8">',
    '<meta name="referrer" content="no-referrer">',
    `<title>${escapeHtml(options.title)}</title>`,
    `<style>${BASE_STYLE}</style>`,
    '</head>',
    `<body>${fragment}</body>`,
    '</html>',
  ].join('\n')
}

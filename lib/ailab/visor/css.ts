import { REPLACEMENT } from './entities'
import { excerpt, type VisorRemoval, type VisorRemovalKind } from './types'

export type CssMode = 'sheet' | 'inline'

export type SanitizedCss = { css: string; removed: VisorRemoval[] }

const SAFE_DATA = /^data:(?:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml)|font\/[a-z0-9.+-]+)[;,]/i

const RULE_LISTS = new Set(['media', 'supports', 'container', 'layer', 'scope', 'starting-style', 'keyframes', '-webkit-keyframes'])

const DECLARATION_LISTS = new Set(['font-face', 'page', 'property', 'counter-style', 'font-feature-values', 'font-palette-values'])

const STATEMENTS = new Set(['layer', 'charset'])

type CssItem = { kind: 'statement'; text: string } | { kind: 'block'; prelude: string; body: string }

export function decodeCssEscapes(text: string): string {
  if (!text.includes('\\')) return text
  return text.replace(/\\(?:([0-9a-fA-F]{1,6})(?:\r\n|[ \t\n\r\f])?|(\r\n|[\n\r\f])|([\s\S]))/g, (_match, hex?: string, newline?: string, char?: string) => {
    if (hex) {
      const code = Number.parseInt(hex, 16)
      return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? REPLACEMENT : String.fromCodePoint(code)
    }
    if (newline) return ''
    return char ?? ''
  })
}

function stringLiterals(text: string): string[] {
  return [...text.matchAll(/(["'])((?:\\[\s\S]|(?!\1)[^\\])*)\1/g)].map((match) => match[2] ?? '')
}

export function cssDanger(text: string): VisorRemovalKind | null {
  const plain = decodeCssEscapes(text).toLowerCase()
  if (plain.includes('@import')) return 'css-import'
  if (/expression\s*\(|javascript:|vbscript:|-moz-binding|(?:^|[\s;{])behavior\s*:/.test(plain)) return 'css-other'
  for (const match of plain.matchAll(/(?<![\w-])(?:url|src)\(\s*["']?/g)) {
    if (!SAFE_DATA.test(plain.slice((match.index ?? 0) + match[0].length).trimStart())) return 'css-url'
  }
  if (/(?:image-set|image|cross-fade)\(/.test(plain) && stringLiterals(plain).some((value) => !SAFE_DATA.test(value.trim()))) return 'css-url'
  return null
}

function skipString(text: string, start: number): number {
  const quote = text[start]
  let at = start + 1
  while (at < text.length) {
    const char = text[at]
    if (char === '\\') at += 2
    else if (char === quote || char === '\n') return at + 1
    else at += 1
  }
  return text.length
}

function closingBrace(text: string, open: number): number {
  let depth = 1
  let at = open + 1
  while (at < text.length) {
    const char = text[at]
    if (char === '\\') at += 2
    else if (char === '"' || char === "'") at = skipString(text, at)
    else {
      if (char === '{') depth += 1
      else if (char === '}') {
        depth -= 1
        if (depth === 0) return at
      }
      at += 1
    }
  }
  return text.length
}

function readItems(text: string): CssItem[] {
  const items: CssItem[] = []
  let start = 0
  let parens = 0
  let at = 0
  const push = (end: number) => {
    const piece = text.slice(start, end).trim()
    if (piece) items.push({ kind: 'statement', text: piece })
  }
  while (at < text.length) {
    const char = text[at]
    if (char === '\\') {
      at += 2
      continue
    }
    if (char === '"' || char === "'") {
      at = skipString(text, at)
      continue
    }
    if (char === '(') parens += 1
    else if (char === ')') parens = Math.max(0, parens - 1)
    else if (parens === 0 && char === ';') {
      push(at)
      start = at + 1
    } else if (parens === 0 && char === '{') {
      const close = closingBrace(text, at)
      items.push({ kind: 'block', prelude: text.slice(start, at).trim(), body: text.slice(at + 1, close) })
      at = close + 1
      start = at
      continue
    } else if (parens === 0 && char === '}') {
      start = at + 1
    }
    at += 1
  }
  push(text.length)
  return items
}

function atName(prelude: string): string | null {
  const match = /^@([\w-]+)/.exec(decodeCssEscapes(prelude))
  return match ? match[1]!.toLowerCase() : null
}

class CssWriter {
  readonly removed: VisorRemoval[] = []

  private drop(kind: VisorRemovalKind, text: string): null {
    this.removed.push({ kind, detail: excerpt(text) })
    return null
  }

  private atBlock(name: string, prelude: string, body: string): string | null {
    const danger = cssDanger(prelude)
    if (danger) return this.drop(danger, `${prelude} { … }`)
    if (RULE_LISTS.has(name)) return `${prelude}{${this.rules(body)}}`
    if (DECLARATION_LISTS.has(name)) return `${prelude}{${this.declarations(body)}}`
    return this.drop('css-other', `${prelude} { … }`)
  }

  private statement(text: string): string | null {
    const name = atName(text)
    const danger = cssDanger(text)
    if (danger) return this.drop(danger, text)
    if (name && STATEMENTS.has(name)) return text
    return name ? this.drop('css-other', text) : null
  }

  rules(text: string): string {
    const out: string[] = []
    for (const item of readItems(text)) {
      if (item.kind === 'statement') {
        const kept = item.text.startsWith('@') ? this.statement(item.text) : null
        if (kept) out.push(`${kept};`)
        continue
      }
      const name = atName(item.prelude)
      const kept = name ? this.atBlock(name, item.prelude, item.body) : this.styleRule(item.prelude, item.body)
      if (kept) out.push(kept)
    }
    return out.join('')
  }

  private styleRule(prelude: string, body: string): string | null {
    if (!prelude) return null
    const danger = cssDanger(prelude)
    if (danger) return this.drop(danger, `${prelude} { … }`)
    return `${prelude}{${this.declarations(body)}}`
  }

  declarations(text: string, nested = true): string {
    const out: string[] = []
    for (const item of readItems(text)) {
      if (item.kind === 'statement') {
        if (item.text.startsWith('@')) {
          const kept = this.statement(item.text)
          if (kept) out.push(kept)
          continue
        }
        const danger = cssDanger(item.text)
        if (danger) this.drop(danger, item.text)
        else out.push(item.text)
        continue
      }
      if (!nested) continue
      const name = atName(item.prelude)
      const kept = name ? this.atBlock(name, item.prelude, item.body) : this.styleRule(item.prelude, item.body)
      if (kept) out.push(kept)
    }
    return out.join(';')
  }
}

export function sanitizeCss(input: string, mode: CssMode): SanitizedCss {
  const text = input.replace(/\u0000/g, REPLACEMENT).replace(/\/\*[\s\S]*?(?:\*\/|$)/g, '')
  const writer = new CssWriter()
  const css = mode === 'sheet' ? writer.rules(text) : writer.declarations(text, false)
  const danger = cssDanger(css)
  if (danger) return { css: '', removed: [...writer.removed, { kind: danger, detail: excerpt(css) }] }
  return { css, removed: writer.removed }
}

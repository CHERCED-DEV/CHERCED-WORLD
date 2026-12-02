import { sanitizeCss } from './css'
import { decodeEntities, REPLACEMENT } from './entities'
import { escapeHtml } from './escape'
import { excerpt, type Sanitized, type VisorRemoval, type VisorRemovalKind } from './types'
import { imageVerdict, isDangerousUrl, isFragment, linkVerdict } from './url'

type Attr = { name: string; value: string }

type Token =
  | { type: 'text'; value: string }
  | { type: 'start'; name: string; attrs: Attr[]; raw: string; selfClosing: boolean; content?: string }
  | { type: 'end'; name: string }
  | { type: 'comment'; raw: string }
  | { type: 'doctype'; raw: string }

const RAW_TEXT = new Set(['script', 'style', 'xmp', 'iframe', 'noembed', 'noframes'])

const RCDATA = new Set(['title', 'textarea'])

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'image', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'param', 'keygen', 'frame'])

const DROP_WITH_CONTENT: Readonly<Record<string, VisorRemovalKind>> = {
  script: 'script',
  iframe: 'frame',
  frameset: 'frame',
  noframes: 'frame',
  portal: 'frame',
  fencedframe: 'frame',
  object: 'object',
  applet: 'object',
  noembed: 'object',
  svg: 'foreign',
  math: 'foreign',
  title: 'document',
  template: 'element',
  audio: 'element',
  video: 'element',
  canvas: 'element',
  map: 'element',
  datalist: 'element',
  xmp: 'element',
  plaintext: 'element',
}

const DROP_VOID: Readonly<Record<string, VisorRemovalKind>> = {
  meta: 'meta',
  base: 'base',
  link: 'link',
  embed: 'object',
  param: 'object',
  frame: 'frame',
  keygen: 'form',
}

const UNWRAP: Readonly<Record<string, VisorRemovalKind>> = { form: 'form', html: 'document', head: 'document', body: 'document' }

const NONE: readonly string[] = []

const CELL = ['colspan', 'rowspan', 'headers', 'align', 'valign', 'width', 'abbr']

const ALLOWED: Readonly<Record<string, readonly string[]>> = {
  a: ['href', 'name', 'hreflang'],
  abbr: NONE,
  address: NONE,
  article: NONE,
  aside: NONE,
  b: NONE,
  bdi: NONE,
  bdo: NONE,
  blockquote: NONE,
  br: NONE,
  button: ['type', 'name', 'value', 'disabled'],
  caption: NONE,
  cite: NONE,
  code: NONE,
  col: ['span', 'width'],
  colgroup: ['span', 'width'],
  data: ['value'],
  dd: NONE,
  del: ['datetime'],
  details: ['open'],
  dfn: NONE,
  div: NONE,
  dl: NONE,
  dt: NONE,
  em: NONE,
  fieldset: ['disabled', 'name'],
  figcaption: NONE,
  figure: NONE,
  footer: NONE,
  h1: NONE,
  h2: NONE,
  h3: NONE,
  h4: NONE,
  h5: NONE,
  h6: NONE,
  header: NONE,
  hgroup: NONE,
  hr: NONE,
  i: NONE,
  img: ['src', 'alt', 'width', 'height', 'loading', 'decoding'],
  input: ['type', 'name', 'value', 'placeholder', 'checked', 'disabled', 'readonly', 'required', 'min', 'max', 'step', 'size', 'maxlength', 'minlength', 'multiple', 'pattern', 'autocomplete'],
  ins: ['datetime'],
  kbd: NONE,
  label: ['for'],
  legend: NONE,
  li: ['value'],
  main: NONE,
  mark: NONE,
  menu: NONE,
  meter: ['value', 'min', 'max', 'low', 'high', 'optimum'],
  nav: NONE,
  ol: ['start', 'reversed', 'type'],
  optgroup: ['label', 'disabled'],
  option: ['value', 'selected', 'disabled', 'label'],
  output: ['for', 'name'],
  p: NONE,
  pre: NONE,
  progress: ['value', 'max'],
  q: NONE,
  rp: NONE,
  rt: NONE,
  ruby: NONE,
  s: NONE,
  samp: NONE,
  search: NONE,
  section: NONE,
  select: ['name', 'disabled', 'multiple', 'size', 'required'],
  small: NONE,
  span: NONE,
  strong: NONE,
  style: NONE,
  sub: NONE,
  summary: NONE,
  sup: NONE,
  table: ['border', 'cellpadding', 'cellspacing', 'width', 'align', 'summary'],
  tbody: ['align', 'valign'],
  td: CELL,
  textarea: ['name', 'rows', 'cols', 'placeholder', 'disabled', 'readonly', 'required', 'maxlength', 'minlength', 'wrap'],
  tfoot: ['align', 'valign'],
  th: [...CELL, 'scope'],
  thead: ['align', 'valign'],
  time: ['datetime'],
  tr: ['align', 'valign'],
  u: NONE,
  ul: NONE,
  var: NONE,
  wbr: NONE,
}

export const VISOR_ALLOWED_TAGS: readonly string[] = Object.keys(ALLOWED)

const GLOBAL = new Set(['class', 'id', 'title', 'lang', 'dir', 'role', 'hidden', 'tabindex', 'style', 'translate'])

const DATA_ARIA = /^(?:data-[a-z0-9_.-]+|aria-[a-z]+)$/

const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'background', 'poster', 'srcset', 'imagesrcset', 'cite', 'longdesc', 'ping', 'data', 'codebase', 'dynsrc', 'lowsrc', 'xlink:href', 'manifest', 'icon', 'profile', 'usemap', 'archive', 'classid'])

const FETCH_ATTRS = new Set(['src', 'srcset', 'imagesrcset', 'background', 'poster', 'data', 'codebase', 'dynsrc', 'lowsrc', 'xlink:href', 'manifest', 'icon', 'archive', 'classid', 'ping'])

const FORM_ATTRS = new Set(['action', 'formaction', 'method', 'formmethod', 'enctype', 'formenctype', 'formtarget', 'form', 'novalidate', 'formnovalidate', 'accept-charset'])

const INPUT_TYPES = new Set(['text', 'search', 'email', 'tel', 'url', 'number', 'password', 'checkbox', 'radio', 'date', 'time', 'datetime-local', 'month', 'week', 'color', 'range', 'button', 'submit', 'reset', 'file', 'hidden'])

const SPACE = /[\t\n\f\r ]/

const TAG_END = /[\t\n\f\r />]/

function closingTag(input: string, from: number, name: string): { start: number; end: number } {
  const pattern = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, 'ig')
  pattern.lastIndex = from
  const match = pattern.exec(input)
  if (!match) return { start: input.length, end: input.length }
  const close = input.indexOf('>', match.index)
  return { start: match.index, end: close === -1 ? input.length : close + 1 }
}

function readStartTag(input: string, at: number): { token: Token | null; next: number } {
  let cursor = at + 1
  while (cursor < input.length && !TAG_END.test(input[cursor]!)) cursor += 1
  const name = input.slice(at + 1, cursor).toLowerCase()
  const attrs: Attr[] = []
  const seen = new Set<string>()
  let selfClosing = false
  for (;;) {
    while (cursor < input.length && (SPACE.test(input[cursor]!) || input[cursor] === '/')) {
      selfClosing = input[cursor] === '/' && input[cursor + 1] === '>'
      cursor += 1
    }
    if (cursor >= input.length) return { token: null, next: input.length }
    if (input[cursor] === '>') {
      cursor += 1
      break
    }
    selfClosing = false
    const nameStart = cursor
    cursor += 1
    while (cursor < input.length && !/[\t\n\f\r />=]/.test(input[cursor]!)) cursor += 1
    const attrName = input.slice(nameStart, cursor).toLowerCase()
    while (cursor < input.length && SPACE.test(input[cursor]!)) cursor += 1
    let value = ''
    if (input[cursor] === '=') {
      cursor += 1
      while (cursor < input.length && SPACE.test(input[cursor]!)) cursor += 1
      const quote = input[cursor]
      if (quote === '"' || quote === "'") {
        const close = input.indexOf(quote, cursor + 1)
        if (close === -1) return { token: null, next: input.length }
        value = input.slice(cursor + 1, close)
        cursor = close + 1
      } else {
        const start = cursor
        while (cursor < input.length && !/[\t\n\f\r >]/.test(input[cursor]!)) cursor += 1
        value = input.slice(start, cursor)
      }
    }
    if (!seen.has(attrName)) {
      seen.add(attrName)
      attrs.push({ name: attrName, value: decodeEntities(value) })
    }
  }
  const raw = input.slice(at, cursor)
  if (name === 'plaintext') return { token: { type: 'start', name, attrs, raw, selfClosing, content: input.slice(cursor) }, next: input.length }
  if (RAW_TEXT.has(name) || RCDATA.has(name)) {
    const close = closingTag(input, cursor, name)
    const content = input.slice(cursor, close.start)
    return { token: { type: 'start', name, attrs, raw, selfClosing, content: RCDATA.has(name) ? decodeEntities(content) : content }, next: close.end }
  }
  return { token: { type: 'start', name, attrs, raw, selfClosing }, next: cursor }
}

function bogusEnd(input: string, at: number): number {
  const close = input.indexOf('>', at)
  return close === -1 ? input.length : close + 1
}

export function tokenize(input: string): Token[] {
  const tokens: Token[] = []
  let text = ''
  const flush = () => {
    if (text) tokens.push({ type: 'text', value: decodeEntities(text) })
    text = ''
  }
  let at = 0
  while (at < input.length) {
    const open = input.indexOf('<', at)
    if (open === -1) {
      text += input.slice(at)
      break
    }
    text += input.slice(at, open)
    at = open
    const next = input[at + 1] ?? ''
    if (input.startsWith('<!--', at)) {
      flush()
      let end: number
      if (input.startsWith('<!-->', at)) end = at + 5
      else if (input.startsWith('<!--->', at)) end = at + 6
      else {
        const candidates = [input.indexOf('-->', at + 4), input.indexOf('--!>', at + 4)].filter((index) => index !== -1)
        const first = candidates.length ? Math.min(...candidates) : -1
        end = first === -1 ? input.length : first + (input.startsWith('--!>', first) ? 4 : 3)
      }
      tokens.push({ type: 'comment', raw: input.slice(at, end) })
      at = end
    } else if (next === '!' || next === '?') {
      flush()
      const end = bogusEnd(input, at)
      const raw = input.slice(at, end)
      tokens.push(/^<!doctype/i.test(raw) ? { type: 'doctype', raw } : { type: 'comment', raw })
      at = end
    } else if (next === '/') {
      flush()
      const close = input.indexOf('>', at)
      const match = /^<\/([a-zA-Z][^\t\n\f\r />]*)/.exec(input.slice(at, at + 64))
      if (match && close !== -1) tokens.push({ type: 'end', name: match[1]!.toLowerCase() })
      at = close === -1 ? input.length : close + 1
    } else if (/[a-zA-Z]/.test(next)) {
      flush()
      const { token, next: after } = readStartTag(input, at)
      if (token) tokens.push(token)
      at = after
    } else {
      text += '<'
      at += 1
    }
  }
  flush()
  return tokens
}

function refusedKind(name: string, value: string): VisorRemovalKind {
  if (URL_ATTRS.has(name) && isDangerousUrl(value)) return 'url'
  if (FORM_ATTRS.has(name)) return 'form'
  return FETCH_ATTRS.has(name) && value.trim() ? 'external' : 'attribute'
}

class Writer {
  readonly removed: VisorRemoval[] = []
  private readonly out: string[] = []

  remove(kind: VisorRemovalKind, detail: string): void {
    this.removed.push({ kind, detail: excerpt(detail) })
  }

  write(text: string): void {
    this.out.push(text)
  }

  html(): string {
    return this.out.join('')
  }

  attributes(tag: string, attrs: readonly Attr[]): string {
    const allowed = ALLOWED[tag] ?? NONE
    const kept: Attr[] = []
    let external = false
    for (const attr of attrs) {
      const { name, value } = attr
      const shown = value ? `${name}="${value}"` : name
      if (name.startsWith('on')) {
        this.remove('handler', shown)
        continue
      }
      const permitted = GLOBAL.has(name) || DATA_ARIA.test(name) || allowed.includes(name)
      if (!permitted) {
        this.remove(refusedKind(name, value), shown)
        continue
      }
      if (tag === 'a' && name === 'href') {
        if (linkVerdict(value) === 'blocked') {
          this.remove('url', shown)
          continue
        }
        external = !isFragment(value)
      }
      if (tag === 'img' && name === 'src') {
        const verdict = imageVerdict(value)
        if (verdict !== 'ok') {
          this.remove(verdict === 'blocked' ? 'url' : 'external', shown)
          continue
        }
      }
      if (tag === 'input' && name === 'type' && !INPUT_TYPES.has(value.trim().toLowerCase())) {
        this.remove('attribute', shown)
        continue
      }
      if (name === 'style') {
        const css = sanitizeCss(value, 'inline')
        this.removed.push(...css.removed)
        if (css.css.trim()) kept.push({ name, value: css.css })
        continue
      }
      kept.push({ name, value })
    }
    if (external) kept.push({ name: 'target', value: '_blank' }, { name: 'rel', value: 'noopener noreferrer' })
    return kept.map((attr) => ` ${attr.name}="${escapeHtml(attr.value)}"`).join('')
  }
}

function rawDetail(token: Extract<Token, { type: 'start' }>): string {
  return token.content === undefined ? token.raw : `${token.raw}${token.content}`
}

export function sanitizeHtml(input: string): Sanitized {
  const writer = new Writer()
  const tokens = tokenize(input.replace(/\u0000/g, REPLACEMENT))
  let dropping: { name: string; depth: number } | null = null
  for (const token of tokens) {
    if (dropping) {
      if (token.type === 'start' && token.name === dropping.name && !token.selfClosing && token.content === undefined) dropping.depth += 1
      if (token.type === 'end' && token.name === dropping.name) dropping.depth -= 1
      if (dropping.depth === 0) dropping = null
      continue
    }
    switch (token.type) {
      case 'text':
        writer.write(escapeHtml(token.value))
        break
      case 'comment':
        writer.remove('comment', token.raw)
        break
      case 'doctype':
        writer.remove('document', token.raw)
        break
      case 'end':
        if (Object.hasOwn(ALLOWED, token.name) && !VOID.has(token.name) && !RAW_TEXT.has(token.name) && !RCDATA.has(token.name)) writer.write(`</${token.name}>`)
        break
      case 'start': {
        const { name } = token
        const drop = DROP_WITH_CONTENT[name]
        if (drop) {
          writer.remove(drop, rawDetail(token))
          const foreignSelfClosing = (name === 'svg' || name === 'math') && token.selfClosing
          if (token.content === undefined && !foreignSelfClosing) dropping = { name, depth: 1 }
          break
        }
        const dropVoid = DROP_VOID[name]
        if (dropVoid) {
          writer.remove(dropVoid, token.raw)
          break
        }
        if (!Object.hasOwn(ALLOWED, name)) {
          writer.remove(UNWRAP[name] ?? 'element', token.raw)
          break
        }
        if (name === 'style') {
          const css = sanitizeCss(token.content ?? '', 'sheet')
          writer.removed.push(...css.removed)
          if (css.css.trim()) writer.write(`<style>${css.css.replace(/</g, '\\3c ')}</style>`)
          break
        }
        const attrs = writer.attributes(name, token.attrs)
        if (name === 'textarea') {
          writer.write(`<textarea${attrs}>${escapeHtml(token.content ?? '')}</textarea>`)
          break
        }
        writer.write(`<${name}${attrs}>`)
        break
      }
    }
  }
  return { html: writer.html(), removed: writer.removed }
}

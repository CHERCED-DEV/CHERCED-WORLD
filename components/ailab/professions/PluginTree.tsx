'use client'

import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { buildTree, fileIds, folderIds, treeKey, visibleIds, type FileTree, type TreeNode } from '@/components/ailab/plugins/tree'
import { CodeBlock } from '@/components/blog/mdx/CodeBlock'
import type { ProfessionPluginKind, ProfessionPluginLanguage } from '@/content/ailab/professions/plugins'
import { connectLine, publicMcpUrl } from '@/lib/ai/professions/connect'
import { PROFESSION_MCP_PER_HOUR } from '@/lib/ai/professions/limits'
import { pluginFileHref, professionPlugin } from '@/lib/ai/professions/plugin-copy'
import type { ProfessionTrade } from '@/lib/ai/professions/trace'
import type { Locale } from '@/lib/i18n/config'
import { professionsText, type ProfessionsCopyKey } from './copy'
import styles from './Professions.module.scss'

const KIND_KEYS: Record<ProfessionPluginKind, ProfessionsCopyKey> = {
  manifest: 'professions.plugin.kind.manifest',
  skill: 'professions.plugin.kind.skill',
  mcp: 'professions.plugin.kind.mcp',
  hooks: 'professions.plugin.kind.hooks',
  'hook-script': 'professions.plugin.kind.hookScript',
}

const FENCES: Record<ProfessionPluginLanguage, string> = { json: 'json', markdown: 'md', javascript: 'js' }

export type PluginTreeProps = { lang: Locale; trade: ProfessionTrade; mcpUrl?: string | null }

type RowProps = {
  id: string
  tree: FileTree
  expanded: ReadonlySet<string>
  focused: string
  selected: string
  domId: (id: string) => string
  register: (id: string, element: HTMLLIElement | null) => void
  onRow: (node: TreeNode) => void
}

function Row({ id, tree, expanded, focused, selected, domId, register, onRow }: RowProps) {
  const node = tree.nodes.get(id)!
  const folder = node.kind === 'folder'
  const siblings = node.parent ? tree.nodes.get(node.parent)!.children : tree.roots
  return (
    <li
      ref={(element) => register(id, element)}
      id={domId(id)}
      role="treeitem"
      aria-level={node.level}
      aria-setsize={siblings.length}
      aria-posinset={siblings.indexOf(id) + 1}
      aria-expanded={folder ? expanded.has(id) : undefined}
      aria-selected={folder ? undefined : selected === id}
      tabIndex={focused === id ? 0 : -1}
      className={styles.treeItem}
      data-cw-professions-node={node.kind}
      data-cw-professions-path={id}
    >
      <span className={styles.treeRow} style={{ paddingInlineStart: `calc(${node.level - 1} * 1rem + 0.5rem)` }} onClick={() => onRow(node)} data-selected={!folder && selected === id ? '' : undefined}>
        <span aria-hidden="true">{folder ? (expanded.has(id) ? '▾' : '▸') : '·'}</span>
        {folder ? `${node.name}/` : node.name}
      </span>
    </li>
  )
}

export function PluginTree({ lang, trade, mcpUrl }: PluginTreeProps) {
  const text = professionsText(lang)
  const plugin = useMemo(() => professionPlugin(trade, lang), [trade, lang])
  const tree = useMemo(() => buildTree(plugin.root, plugin.files.map((file) => file.path)), [plugin])
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(folderIds(tree)))
  const [focused, setFocused] = useState(tree.roots[0]!)
  const [selected, setSelected] = useState(() => fileIds(tree)[0]!)
  const [announce, setAnnounce] = useState(false)
  const items = useRef(new Map<string, HTMLLIElement>())
  const moveFocus = useRef(false)
  const base = useId().replace(/:/g, '')
  const domId = (id: string) => `${base}-${id.replace(/[^\w-]/g, '_')}`
  const file = plugin.files.find((item) => `${plugin.root}/${item.path}` === selected) ?? plugin.files[0]!
  const panelId = `${base}-panel`
  const tradeName = text(`professions.trade.${trade}` as ProfessionsCopyKey)
  const line = connectLine(trade, mcpUrl ?? publicMcpUrl(trade))
  const copy = { copy: text('professions.plugin.copy'), copied: text('professions.plugin.copied'), copyError: text('professions.plugin.copyError') }

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    items.current.get(focused)?.focus()
  }, [focused, expanded])

  const register = (id: string, element: HTMLLIElement | null) => {
    if (element) items.current.set(id, element)
    else items.current.delete(id)
  }

  const toggle = (id: string, open?: boolean) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (open ?? !next.has(id)) next.add(id)
      else next.delete(id)
      return next
    })

  const focusNode = (id: string) => {
    moveFocus.current = true
    setFocused(id)
  }

  const select = (id: string) => {
    setSelected(id)
    setAnnounce(true)
  }

  const onRow = (node: TreeNode) => {
    focusNode(node.id)
    if (node.kind === 'folder') toggle(node.id)
    else select(node.id)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const move = treeKey(tree, expanded, focused, event.key)
    if (!move) return
    event.preventDefault()
    if (move.expand) toggle(move.expand, true)
    if (move.collapse) toggle(move.collapse, false)
    if (move.toggle) toggle(move.toggle)
    if (move.select) select(move.select)
    if (move.focus) focusNode(move.focus)
  }

  const onFocus = (event: FocusEvent<HTMLUListElement>) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>('[data-cw-professions-path]')?.dataset.cwProfessionsPath
    if (id && id !== focused) setFocused(id)
  }

  return (
    <section className={styles.block} aria-labelledby={`${base}-title`} data-cw-professions-plugin={trade}>
      <h6 id={`${base}-title`} className={styles.blockTitle}>
        {text('professions.plugin.title', { trade: tradeName })}
      </h6>
      <p className={styles.muted}>{text('professions.plugin.intro')}</p>
      <p className={styles.hint}>{text('professions.plugin.keys')}</p>
      <div className={styles.explorer}>
        <ul
          role="tree"
          aria-label={text('professions.plugin.tree', { trade: tradeName })}
          aria-controls={panelId}
          className={styles.tree}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          data-cw-professions-tree=""
        >
          {visibleIds(tree, expanded).map((id) => (
            <Row key={id} id={id} tree={tree} expanded={expanded} focused={focused} selected={selected} domId={domId} register={register} onRow={onRow} />
          ))}
        </ul>
        <section id={panelId} className={styles.panel} aria-labelledby={`${panelId}-title`} data-cw-professions-file={file.path}>
          <p className={styles.label}>{text(KIND_KEYS[file.kind])}</p>
          <p id={`${panelId}-title`} className={styles.piece}>
            {plugin.root}/{file.path}
          </p>
          <p className={styles.note}>
            <span className={styles.label}>{text('professions.plugin.what')}: </span>
            {file.what}
          </p>
          <p className={styles.note}>
            <span className={styles.label}>{text('professions.plugin.trade')}: </span>
            {file.trade}
          </p>
          {file.kind === 'hook-script' ? <p className={styles.note}>{text('professions.plugin.hook')}</p> : null}
          <CodeBlock labels={copy}>
            <code className={`language-${FENCES[file.language]}`}>{file.content}</code>
          </CodeBlock>
          <a href={pluginFileHref(plugin, file.path)} target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>
            {text('professions.plugin.repo')}
          </a>
        </section>
      </div>
      <p className="cw-visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announce ? text('professions.plugin.opened', { file: file.path.split('/').at(-1) ?? file.path }) : ''}
      </p>
      <div className={styles.connect} data-cw-professions-connect={trade}>
        <p className={styles.label}>{text('professions.plugin.connect')}</p>
        <p className={styles.muted}>{text('professions.plugin.connect.hint', { limit: PROFESSION_MCP_PER_HOUR })}</p>
        <div aria-label={text('professions.plugin.connect.label', { trade: tradeName })} role="group">
          <CodeBlock labels={copy}>
            <code className="language-bash">{line}</code>
          </CodeBlock>
        </div>
      </div>
    </section>
  )
}

export default PluginTree

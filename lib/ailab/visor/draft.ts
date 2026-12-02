import { NEW_PIECE, uiPiece, type UiPieceLevel } from '@/content/ailab/ui-pieces'
import { SHOT_GRID, shotTree, type ShotResult, type ShotTreeNode } from '@/lib/ai/shot/model'
import { escapeHtml } from './escape'

export type DraftLabels = {
  title: string
  pieces: string
  gaps: string
  noGaps: string
  newPiece: string
  levels: Readonly<Record<UiPieceLevel, string>>
}

export type DraftOptions = { labels: DraftLabels; width?: number; height?: number }

const DEFAULT_RATIO = '16 / 10'

const STYLE = [
  'body{margin:0;padding:12px;background:#050807;color:#e8f5ef;font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
  'h1{margin:0 0 4px;font-size:16px}',
  'h2{margin:16px 0 6px;font-size:14px}',
  'p{margin:0 0 10px;color:#b7cdc3}',
  '.marco{overflow-x:auto;padding-bottom:4px}',
  '.lienzo{display:grid;grid-template-columns:repeat(GRID,minmax(0,1fr));grid-template-rows:repeat(GRID,minmax(0,1fr));aspect-ratio:RATIO;min-width:640px;border:2px solid #25ed9e;border-radius:4px;background:#0b120f}',
  '.caja{min-width:0;min-height:0;overflow:hidden;margin:1px;padding:1px 4px;border:2px solid #25ed9e;border-radius:3px;background:rgba(37,237,158,.08);font-size:11px;line-height:1.25}',
  '.caja.nueva{border-color:#ffc400;border-style:dashed;background:rgba(255,196,0,.1)}',
  '.caja b,.leyenda b{display:inline-block;min-width:1.5em;margin-right:4px;border-radius:3px;background:#25ed9e;color:#050807;text-align:center;font:700 10px/1.5 ui-monospace,monospace}',
  '.caja.nueva b,.leyenda .nueva b{background:#ffc400}',
  '.caja small,.leyenda small{color:#9fb8ad}',
  '.leyenda{margin:0;padding:0;list-style:none}',
  '.huecos{margin:0;padding-left:18px}',
  '.leyenda li,.huecos li{margin:4px 0}',
  '.leyenda code{display:block;color:#9fb8ad;font:12px ui-monospace,monospace;white-space:pre-wrap}',
].join('')

function cell(value: unknown, min: number, max: number): number {
  const number = Math.round(Number(value))
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : min
}

function ratio(width?: number, height?: number): string {
  const w = Math.round(Number(width))
  const h = Math.round(Number(height))
  return w > 0 && h > 0 && Number.isFinite(w) && Number.isFinite(h) ? `${w} / ${h}` : DEFAULT_RATIO
}

export function preorder(roots: readonly ShotTreeNode[]): ShotTreeNode[] {
  return roots.flatMap((node) => [node, ...preorder(node.hijos)])
}

function pieceLabel(pieza: string, labels: DraftLabels): { text: string; fresh: boolean } {
  const piece = pieza === NEW_PIECE ? null : uiPiece(pieza)
  return piece ? { text: `${piece.name} · ${labels.levels[piece.level]}`, fresh: false } : { text: labels.newPiece, fresh: true }
}

export function draftFromShot(result: ShotResult, options: DraftOptions): string {
  const { labels } = options
  const nodes = preorder(shotTree(result))
  const boxes = nodes.map((node, index) => {
    const x = cell(node.caja.x, 0, SHOT_GRID - 1)
    const y = cell(node.caja.y, 0, SHOT_GRID - 1)
    const an = cell(node.caja.an, 1, SHOT_GRID - x)
    const al = cell(node.caja.al, 1, SHOT_GRID - y)
    const piece = pieceLabel(node.pieza, labels)
    return [
      `<div class="caja${piece.fresh ? ' nueva' : ''}" style="grid-column:${x + 1} / span ${an};grid-row:${y + 1} / span ${al}"`,
      ` title="${escapeHtml(node.props)}" data-nodo="${escapeHtml(node.id)}">`,
      `<b>${index + 1}</b>${escapeHtml(node.nombre)} <small>${escapeHtml(piece.text)}</small></div>`,
    ].join('')
  })
  const legend = nodes.map((node, index) => {
    const piece = pieceLabel(node.pieza, labels)
    const props = node.props ? `<code>${escapeHtml(node.props)}</code>` : ''
    return `<li${piece.fresh ? ' class="nueva"' : ''} data-nodo="${escapeHtml(node.id)}"><b>${index + 1}</b><strong>${escapeHtml(node.nombre)}</strong> <small>${escapeHtml(piece.text)}</small>${props}</li>`
  })
  const gaps = result.huecos.length
    ? `<ul class="huecos">${result.huecos.map((gap) => `<li><strong>${escapeHtml(gap.que)}.</strong> ${escapeHtml(gap.por_que)}</li>`).join('')}</ul>`
    : `<p>${escapeHtml(labels.noGaps)}</p>`
  return [
    `<style>${STYLE.replace(/GRID/g, String(SHOT_GRID)).replace('RATIO', ratio(options.width, options.height))}</style>`,
    `<h1>${escapeHtml(labels.title)}</h1>`,
    `<p>${escapeHtml(result.resumen)}</p>`,
    `<div class="marco"><div class="lienzo">${boxes.join('')}</div></div>`,
    `<h2>${escapeHtml(labels.pieces)}</h2>`,
    `<ol class="leyenda">${legend.join('')}</ol>`,
    `<h2>${escapeHtml(labels.gaps)}</h2>`,
    gaps,
  ].join('\n')
}

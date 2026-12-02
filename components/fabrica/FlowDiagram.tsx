import { FLOW_HUMAN_STEPS, FLOW_PARALLEL_STEP, flowCells, type FlowCell } from '@/lib/fabrica/flow'
import { t, type Dictionary } from '@/lib/i18n/translate'
import styles from './Fabrica.module.scss'

const WIDTH = 400
const HEIGHT = 256
const PAD = 4
const NODE_W = 112
const NODE_H = 60
const GAP_X = 28
const GAP_Y = 34
const HEAD = 5
const LINE_MAX = 13

function x(column: number): number {
  return PAD + column * (NODE_W + GAP_X)
}

function y(row: number): number {
  return PAD + row * (NODE_H + GAP_Y)
}

export function labelLines(label: string, max = LINE_MAX): string[] {
  if (label.length <= max || !label.includes(' ')) return [label]
  const words = label.split(' ')
  let first = words[0]!
  let index = 1
  while (index < words.length && `${first} ${words[index]}`.length <= max) {
    first = `${first} ${words[index]}`
    index += 1
  }
  return index < words.length ? [first, words.slice(index).join(' ')] : [first]
}

function arrowPath(from: FlowCell, to: FlowCell): { line: string; head: string } {
  if (from.row === to.row) {
    const right = to.column > from.column
    const cy = y(from.row) + NODE_H / 2
    const start = right ? x(from.column) + NODE_W + 3 : x(from.column) - 3
    const tip = right ? x(to.column) - 3 : x(to.column) + NODE_W + 3
    const back = right ? tip - HEAD * 1.4 : tip + HEAD * 1.4
    return { line: `M${start} ${cy}H${back}`, head: `M${tip} ${cy}L${back} ${cy - HEAD}L${back} ${cy + HEAD}Z` }
  }
  const cx = x(from.column) + NODE_W / 2
  const start = y(from.row) + NODE_H + 3
  const tip = y(to.row) - 3
  const back = tip - HEAD * 1.4
  return { line: `M${cx} ${start}V${back}`, head: `M${cx} ${tip}L${cx - HEAD} ${back}L${cx + HEAD} ${back}Z` }
}

function HumanMark({ cell }: { cell: FlowCell }) {
  const cx = x(cell.column) + NODE_W - 12
  const cy = y(cell.row) + 12
  return (
    <g className={styles.human} aria-hidden="true">
      <circle cx={cx} cy={cy - 2.5} r={2.6} />
      <path d={`M${cx - 4.5} ${cy + 6}a4.5 4.2 0 0 1 9 0Z`} />
    </g>
  )
}

export function FlowDiagram({ dict }: { dict: Dictionary }) {
  const cells = flowCells()
  const ghost = cells.find((cell) => cell.step === FLOW_PARALLEL_STEP) ?? null
  const title = t(dict, 'fabrica.flow.svgTitle')
  const description = t(dict, 'fabrica.flow.svgDesc')
  return (
    <figure className={styles.figure} data-cw-fab-flow={cells.length}>
      <svg className={styles.flow} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-labelledby="fab-flow-title fab-flow-desc" focusable="false">
        <title id="fab-flow-title">{title}</title>
        <desc id="fab-flow-desc">{description}</desc>
        {ghost ? (
          <defs>
            <clipPath id="fab-flow-ghost">
              <path clipRule="evenodd" d={`M0 0H${WIDTH}V${HEIGHT}H0Z M${x(ghost.column)} ${y(ghost.row)}h${NODE_W}v${NODE_H}h${-NODE_W}Z`} />
            </clipPath>
          </defs>
        ) : null}
        {cells.slice(1).map((cell, index) => {
          const path = arrowPath(cells[index]!, cell)
          return (
            <g key={`arrow-${cell.step}`}>
              <path className={styles.arrow} d={path.line} />
              <path className={styles.arrowHead} d={path.head} />
            </g>
          )
        })}
        {cells.map((cell) => {
          const left = x(cell.column)
          const top = y(cell.row)
          const human = FLOW_HUMAN_STEPS.has(cell.step)
          const parallel = cell.step === FLOW_PARALLEL_STEP
          const lines = labelLines(t(dict, `fabrica.flow.${cell.step}.label`))
          const middle = top + NODE_H / 2 + (parallel ? -3 : 4)
          return (
            <g key={cell.step} data-cw-fab-node={cell.step} data-human={human ? '' : undefined}>
              {parallel ? (
                <g clipPath="url(#fab-flow-ghost)">
                  <rect className={styles.ghost} x={left + 6} y={top - 12} width={NODE_W - 12} height={NODE_H} rx={12} />
                  <rect className={styles.ghost} x={left + 3} y={top - 6} width={NODE_W - 6} height={NODE_H} rx={12} />
                </g>
              ) : null}
              <rect className={`${styles.node} ${human ? styles.nodeHuman : ''}`} x={left} y={top} width={NODE_W} height={NODE_H} rx={12} />
              <text className={styles.nodeNumber} x={left + 9} y={top + 15}>
                {cell.index + 1}
              </text>
              {lines.map((line, index) => (
                <text
                  key={line}
                  className={styles.nodeLabel}
                  x={left + NODE_W / 2}
                  y={middle + (index - (lines.length - 1) / 2) * 14}
                  textAnchor="middle"
                >
                  {line}
                </text>
              ))}
              {parallel ? (
                <text className={styles.nodeNote} x={left + NODE_W / 2} y={top + NODE_H - 9} textAnchor="middle">
                  {t(dict, 'fabrica.flow.parallel')}
                </text>
              ) : null}
              {human ? <HumanMark cell={cell} /> : null}
            </g>
          )
        })}
      </svg>
      <figcaption>
        <ul className={styles.legend}>
          <li>
            <span className={`${styles.swatch} ${styles.swatchHuman}`} aria-hidden="true" />
            {t(dict, 'fabrica.flow.human')}
          </li>
          <li>
            <span className={`${styles.swatch} ${styles.swatchGhost}`} aria-hidden="true" />
            {t(dict, 'fabrica.flow.lanes')}
          </li>
        </ul>
      </figcaption>
    </figure>
  )
}

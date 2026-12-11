import { join } from 'node:path'
import { compile } from 'sass'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const loadPaths = [join(root, 'styles')]
const TOUCH = '@media (pointer: coarse), (max-width: 767.98px)'

function css(file: string): string {
  return compile(join(root, file), { loadPaths, style: 'expanded' }).css
}

function blocks(source: string, media: string): string {
  const parts: string[] = []
  let from = source.indexOf(media)
  while (from >= 0) {
    let depth = 0
    let end = from
    for (let index = source.indexOf('{', from); index < source.length; index++) {
      if (source[index] === '{') depth++
      if (source[index] === '}' && --depth === 0) {
        end = index
        break
      }
    }
    parts.push(source.slice(from, end + 1))
    from = source.indexOf(media, end)
  }
  return parts.join('\n')
}

function rule(source: string, selector: string): string {
  const start = source.indexOf(`${selector} {`)
  if (start < 0) return ''
  return source.slice(start, source.indexOf('}', start) + 1)
}

const FIELDS: Array<[string, string[]]> = [
  ['components/ailab/match/Match.module.scss', ['.input']],
  ['components/ailab/voice/Voice.module.scss', ['.input', '.textarea']],
  ['components/ailab/pyme/PymeStage.module.scss', ['.textarea,\n  .input']],
  ['components/ailab/arena/ArenaStage.module.scss', ['.textarea']],
  ['components/ailab/cotejo/CotejoStage.module.scss', ['.textarea,\n  .select']],
  ['components/ailab/gates/GatesStage.module.scss', ['.textarea']],
  ['components/ailab/kb/KbStage.module.scss', ['.textarea']],
  ['components/ailab/visor/Visor.module.scss', ['.textarea']],
  ['components/mcp/Mcp.module.scss', ['.field textarea']],
  ['components/admin/editorial/Editorial.module.scss', ['.field .body']],
]

describe('060: los campos suben a 16 px solo en pantalla táctil o angosta', () => {
  it('la consulta táctil es la misma del botón pequeño', () => {
    expect(css('components/ui/Button.module.scss')).toContain('@media (pointer: coarse), (max-width: 767.98px)')
    expect(css('components/ailab/match/Match.module.scss')).toContain(TOUCH)
  })

  for (const [file, selectors] of FIELDS) {
    it(`${file}: fuente de 1rem dentro de la consulta táctil`, () => {
      const touch = blocks(css(file), TOUCH)
      for (const selector of selectors) expect(rule(touch, selector), selector).toContain('font-size: var(--cw-text-md)')
    })
  }
})

describe('060: los botones de texto largo parten su texto en el celular', () => {
  for (const [file, selector] of [
    ['components/ailab/match/Match.module.scss', '.row > :is(button, a)'],
    ['components/ailab/voice/Voice.module.scss', '.actions > :is(button, a)'],
    ['components/ailab/shot/Shot.module.scss', '.row > :is(button, a)'],
    ['components/ailab/pixel/Pixel.module.scss', '.row > :is(button, a)'],
  ] as const) {
    it(`${file}: ${selector}`, () => {
      const touch = rule(blocks(css(file), TOUCH), selector)
      expect(touch).toContain('white-space: normal')
      expect(touch).toContain('max-width: 100%')
    })
  }
})

describe('060: áreas táctiles de 44 px', () => {
  it('A7: las pestañas miden 44 px en táctil', () => {
    expect(rule(blocks(css('components/ailab/write/Write.module.scss'), TOUCH), '.tab')).toContain('min-height: 44px')
  })

  it('V5 y Mini Cherced flotante: el área del toque crece sin mover nada', () => {
    const agent = blocks(css('components/ailab/agent/Agent.module.scss'), TOUCH)
    expect(rule(agent, '.inlineLink::after')).toContain('inset: -12px 0')
    const floating = blocks(css('components/ailab/agent/GlobalAgent.module.scss'), TOUCH)
    expect(rule(floating, '.icon::after')).toContain('inset: -6px')
    expect(rule(floating, '.actions')).toContain('gap: 12px')
  })

  it('MCP, Mi cuenta y la terminal: radios, fotos y campo llegan a 44 px en táctil', () => {
    expect(rule(blocks(css('components/mcp/Mcp.module.scss'), TOUCH), '.radio')).toContain('min-height: 44px')
    expect(rule(blocks(css('components/account/Dashboard.module.scss'), TOUCH), '.chip')).toContain('min-height: 44px')
    const terminal = rule(blocks(css('components/site/about/Brain.module.scss'), TOUCH), '.shellInput')
    expect(terminal).toContain('align-self: stretch')
    expect(terminal).toContain('margin-block: -1px')
  })

  it('el consentimiento de contacto y comentarios crece también con el celular de lado', () => {
    const touch = blocks(css('components/contact/ConsentField.module.scss'), TOUCH)
    expect(rule(touch, '.consent > .field label')).toContain('padding-block: 10px')
    expect(rule(touch, '.consent > .field label')).toContain('min-height: 44px')
    expect(rule(touch, '.policy a')).toContain('min-height: 44px')
  })
})

describe('060: la tabla de gasto del panel se desplaza dentro de su tarjeta', () => {
  it('solo en táctil o angosta, así el escritorio no cambia', () => {
    const source = css('components/admin/admin.module.scss')
    expect(source.match(/\.item > table \{/g)).toHaveLength(1)
    const touch = rule(blocks(source, TOUCH), '.item > table')
    expect(touch).toContain('display: block')
    expect(touch).toContain('overflow-x: auto')
  })
})

describe('060: el ingreso local de Mi cuenta no ensancha la página', () => {
  it('la rejilla no pasa del ancho y el botón parte su texto', () => {
    const source = css('components/account/Account.module.scss')
    expect(rule(source, '.local')).toContain('grid-template-columns: minmax(0, 1fr)')
    expect(rule(source, '.local .google')).toContain('white-space: normal')
  })
})

describe('060: Mini Cherced flotante sube con el teclado', () => {
  it('usa dvh y resta el teclado cuando está abierto', () => {
    const source = css('components/ailab/agent/GlobalAgent.module.scss')
    expect(source).not.toMatch(/\d+vh\b/)
    const open = rule(source, '.panel[data-cw-keyboard]')
    expect(open).toContain('bottom: calc(8px + var(--cw-keyboard-inset, 0px))')
    expect(open).toContain('max-height: calc(100dvh - 16px - var(--cw-keyboard-inset, 0px))')
  })
})

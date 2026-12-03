import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LAB_LAZY_ATTRIBUTE, startLabLazy, type LabLazyEnv } from '@/components/ailab/shell/lazy'

type Fake = LabLazyEnv & {
  frame(): void
  resize(width: number): void
  listeners: Set<() => void>
  pending: Map<number, () => void>
}

function fakeEnv(width: number, fontsReady?: Promise<unknown>): Fake {
  const pending = new Map<number, () => void>()
  const listeners = new Set<() => void>()
  let next = 1
  const env: Fake = {
    innerWidth: width,
    fontsReady,
    pending,
    listeners,
    requestAnimationFrame(callback) {
      const id = next++
      pending.set(id, callback)
      return id
    },
    cancelAnimationFrame(id) {
      pending.delete(id)
    },
    addEventListener(_type, listener) {
      listeners.add(listener)
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener)
    },
    frame() {
      const callbacks = [...pending.values()]
      pending.clear()
      for (const callback of callbacks) callback()
    },
    resize(nextWidth) {
      env.innerWidth = nextWidth
      for (const listener of listeners) listener()
    },
  }
  return env
}

function fakeRoot() {
  const attributes = new Map<string, string>()
  return {
    attributes,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('el activador de content-visibility del AI Lab (FR-5904, FR-5905)', () => {
  it('pone el atributo después de las fuentes y de dos cuadros, para que cada tarjeta guarde su alto exacto', async () => {
    let fontsLoaded = () => {}
    const env = fakeEnv(390, new Promise<void>((resolve) => (fontsLoaded = resolve)))
    const root = fakeRoot()
    startLabLazy(root, env)
    env.frame()
    await flush()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(false)
    fontsLoaded()
    await flush()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(false)
    env.frame()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(false)
    env.frame()
    expect(root.attributes.get(LAB_LAZY_ATTRIBUTE)).toBe('')
  })

  it('sin document.fonts también arranca, después de dos cuadros', async () => {
    const env = fakeEnv(390)
    const root = fakeRoot()
    startLabLazy(root, env)
    await flush()
    env.frame()
    env.frame()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(true)
  })

  it('si cambia el ancho, lo quita, deja pintar dos cuadros y lo vuelve a poner', async () => {
    const env = fakeEnv(390, Promise.resolve())
    const root = fakeRoot()
    startLabLazy(root, env)
    await flush()
    env.frame()
    env.frame()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(true)
    env.resize(844)
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(false)
    env.frame()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(false)
    env.frame()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(true)
  })

  it('un cambio solo de alto, como la barra del navegador del celular, no lo toca', async () => {
    const env = fakeEnv(390, Promise.resolve())
    const root = fakeRoot()
    startLabLazy(root, env)
    await flush()
    env.frame()
    env.frame()
    env.resize(390)
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(true)
    expect(env.pending.size).toBe(0)
  })

  it('un cambio de ancho antes de las fuentes no lo adelanta', async () => {
    let fontsLoaded = () => {}
    const env = fakeEnv(390, new Promise<void>((resolve) => (fontsLoaded = resolve)))
    const root = fakeRoot()
    startLabLazy(root, env)
    env.resize(400)
    env.frame()
    env.frame()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(false)
    fontsLoaded()
    await flush()
    env.frame()
    env.frame()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(true)
  })

  it('al desmontar quita el atributo, el listener y los cuadros pendientes', async () => {
    const env = fakeEnv(390, Promise.resolve())
    const root = fakeRoot()
    const stop = startLabLazy(root, env)
    await flush()
    env.frame()
    stop()
    env.frame()
    expect(root.attributes.has(LAB_LAZY_ATTRIBUTE)).toBe(false)
    expect(env.listeners.size).toBe(0)
    expect(env.pending.size).toBe(0)
  })

  it('sin la raíz de la página no hace nada', () => {
    const env = fakeEnv(390, Promise.resolve())
    startLabLazy(null, env)()
    expect(env.listeners.size).toBe(0)
  })
})

describe('la regla de CSS de las tarjetas (FR-5903, FR-5906 a FR-5908)', () => {
  const scss = readFileSync(join(process.cwd(), 'components/ailab/shell/LabCard.module.scss'), 'utf8').replace(/\r\n/g, '\n')
  const card = scss.slice(scss.indexOf('.card {'), scss.indexOf('\n}\n', scss.indexOf('.card {')) + 2)

  it('content-visibility solo vive en .card, en pantalla y por debajo de lg, con el atributo y sin la demo abierta', () => {
    expect(scss.match(/content-visibility/g)).toHaveLength(1)
    const block = card.slice(card.indexOf('@include bp.down(lg)'))
    expect(block).toMatch(/contain-intrinsic-size: auto \d+px;/)
    expect(block).toMatch(
      new RegExp(`@media screen \\{\\s*:global\\(\\[${LAB_LAZY_ATTRIBUTE}\\]\\) &:not\\(:has\\(\\[data-cw-lab-try\\]\\[data-phase='open'\\]\\)\\) \\{\\s*content-visibility: auto;`),
    )
  })

  it('desde lg la tarjeta sigue siendo un subgrid de su fila, sin contención', () => {
    expect(card).toMatch(/grid-template-rows: subgrid;/)
    expect(scss).not.toMatch(/bp\.up\(lg\)[\s\S]*content-visibility/)
    expect(scss).not.toMatch(/\bcontain:/)
  })
})

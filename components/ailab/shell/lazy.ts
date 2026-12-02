export const LAB_LAZY_ATTRIBUTE = 'data-cw-ailab-lazy'

type LazyRoot = Pick<Element, 'setAttribute' | 'removeAttribute'>

export type LabLazyEnv = {
  innerWidth: number
  requestAnimationFrame(callback: () => void): number
  cancelAnimationFrame(handle: number): void
  addEventListener(type: 'resize', listener: () => void, options?: AddEventListenerOptions): void
  removeEventListener(type: 'resize', listener: () => void): void
  fontsReady?: Promise<unknown>
}

export function startLabLazy(root: LazyRoot | null, env: LabLazyEnv): () => void {
  if (!root) return () => {}
  let width = env.innerWidth
  let frame = 0
  let fonts = false
  let stopped = false

  const enableAfterTwoFrames = () => {
    if (frame) env.cancelAnimationFrame(frame)
    frame = env.requestAnimationFrame(() => {
      frame = env.requestAnimationFrame(() => {
        frame = 0
        if (!stopped) root.setAttribute(LAB_LAZY_ATTRIBUTE, '')
      })
    })
  }

  const onResize = () => {
    if (env.innerWidth === width) return
    width = env.innerWidth
    root.removeAttribute(LAB_LAZY_ATTRIBUTE)
    if (fonts) enableAfterTwoFrames()
  }

  void Promise.resolve(env.fontsReady).then(() => {
    if (stopped) return
    fonts = true
    enableAfterTwoFrames()
  })
  env.addEventListener('resize', onResize, { passive: true })

  return () => {
    stopped = true
    if (frame) env.cancelAnimationFrame(frame)
    frame = 0
    env.removeEventListener('resize', onResize)
    root.removeAttribute(LAB_LAZY_ATTRIBUTE)
  }
}

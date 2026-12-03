'use client'

import { useEffect } from 'react'
import { startLabLazy } from './lazy'

export function LabLazy({ root }: { root: string }) {
  useEffect(
    () =>
      startLabLazy(document.querySelector(root), {
        get innerWidth() {
          return window.innerWidth
        },
        requestAnimationFrame: (callback) => window.requestAnimationFrame(callback),
        cancelAnimationFrame: (handle) => window.cancelAnimationFrame(handle),
        addEventListener: (type, listener, options) => window.addEventListener(type, listener, options),
        removeEventListener: (type, listener) => window.removeEventListener(type, listener),
        fontsReady: document.fonts?.ready,
      }),
    [root],
  )
  return null
}

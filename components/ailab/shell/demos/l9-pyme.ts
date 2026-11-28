import { labDemo } from '../demo-loader'
import type { LabDemoRegistry } from '../types'

export const l9Demos: LabDemoRegistry = {
  B1: labDemo(() => import('@/components/ailab/pyme/PymeStage')),
}

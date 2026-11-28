import { labDemo } from '../demo-loader'
import type { LabDemoRegistry } from '../types'

export const l7Demos: LabDemoRegistry = {
  K1: labDemo(() => import('@/components/ailab/kb/KbStage')),
}

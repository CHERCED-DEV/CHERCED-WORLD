import { labDemo } from '../demo-loader'
import type { LabDemoRegistry } from '../types'

export const l12Demos: LabDemoRegistry = {
  A14: labDemo(() => import('@/components/ailab/pizarra/PizarraStage')),
}

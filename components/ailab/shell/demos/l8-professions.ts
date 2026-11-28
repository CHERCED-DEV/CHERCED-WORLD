import { labDemo } from '../demo-loader'
import type { LabDemoRegistry } from '../types'

export const l8Demos: LabDemoRegistry = {
  O1: labDemo(() => import('@/components/ailab/professions/ProfessionsStage')),
}

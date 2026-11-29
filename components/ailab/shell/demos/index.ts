import type { LabDemoRegistry } from '../types'
import { x1Demos } from './x1-voice'
import { x2Demos } from './x2-plugins'
import { x3Demos } from './x3-saga'
import { x4Demos } from './x4-games'
import { x6Demos } from './x6-agent'
import { x7Demos } from './x7-match'
import { x8Demos } from './x8-arena'
import { x10Demos } from './x10-gates'
import { x9Demos } from './x9-cotejo'
import { l7Demos } from './l7-kb'
import { l9Demos } from './l9-pyme'

export const labDemos: LabDemoRegistry = { ...x6Demos, ...x7Demos, ...x1Demos, ...x2Demos, ...x3Demos, ...x4Demos, ...x8Demos, ...x9Demos, ...x10Demos, ...l7Demos, ...l9Demos }

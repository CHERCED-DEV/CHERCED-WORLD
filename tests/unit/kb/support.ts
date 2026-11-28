import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { KbStep } from '@/lib/ai/kb/prompt'
import { fakeAdapter, testPort, type FakeAdapter, type Step, type TestPort } from '../providers/support'

export const ROOT = process.cwd()

export const KB_DIR = join(ROOT, 'content', 'ailab', 'kb')

export function localPort(): TestPort {
  return testPort({ adapters: {}, keys: {}, mode: 'local' })
}

export function reply(step: Partial<KbStep> & Pick<KbStep, 'action'>, usage = { inputTokens: 1200, outputTokens: 150 }): Step {
  const full: KbStep = { query: null, read: null, text: null, citations: null, confidence: null, notFound: null, scope: null, ...step }
  return { text: JSON.stringify(full), usage }
}

export function livePort(steps: Step[], provider: 'gemini' | 'claude' | 'openai' = 'claude'): { port: TestPort; adapter: FakeAdapter } {
  const adapter = fakeAdapter(provider, steps)
  return { port: testPort({ adapters: { [provider]: adapter } }), adapter }
}

export const fixedClock = () => 0

export function corpusFromDisk(): Record<'es' | 'en', Record<string, string>> {
  const out: Record<'es' | 'en', Record<string, string>> = { es: {}, en: {} }
  for (const lang of ['es', 'en'] as const) {
    const dir = join(KB_DIR, 'corpus', lang)
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.md')).sort()) {
      out[lang][file.replace(/\.md$/, '')] = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n')
    }
  }
  return out
}

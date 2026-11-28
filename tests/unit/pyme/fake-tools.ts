import type { ProviderAdapter, ToolsReply, ToolsRequest } from '@/lib/ai/providers/adapter'
import { costUsd } from '@/lib/ai/providers/cost'
import { ProviderCallError } from '@/lib/ai/providers/errors'
import type { PaidProviderId, ToolCall } from '@/lib/ai/providers/types'

let callSeq = 0

export type ScriptedStep = { calls?: Array<{ name: string; args: unknown }>; reply?: string; model?: string; usage?: { inputTokens: number; outputTokens: number } }

export function toolsReply(step: ScriptedStep, provider: PaidProviderId = 'gemini'): ToolsReply {
  const model = step.model ?? (provider === 'gemini' ? 'gemini-3.8-flash' : provider === 'claude' ? 'claude-haiku-5-5' : 'gpt-6-luna')
  const usage = step.usage ?? { inputTokens: 2500, outputTokens: 200 }
  const toolCalls: ToolCall[] = (step.calls ?? []).map((call) => ({ id: `call-${(callSeq += 1)}`, name: call.name, args: call.args }))
  return {
    text: step.reply === undefined ? '' : JSON.stringify({ reply: step.reply }),
    model,
    usage,
    costUsd: costUsd(model, usage) ?? 0,
    truncated: false,
    toolCalls,
    native: { provider, model, content: null },
  }
}

export type ScriptedAdapter = ProviderAdapter & { requests: ToolsRequest[] }

export function scriptedAdapter(provider: PaidProviderId, next: (request: ToolsRequest, index: number) => ToolsReply | null): ScriptedAdapter {
  const requests: ToolsRequest[] = []
  return {
    id: provider,
    requests,
    async json() {
      throw new ProviderCallError('request', 'la 050 solo usa callTools')
    },
    async tools(request) {
      requests.push(request)
      const reply = next(request, requests.length - 1)
      if (!reply) throw new ProviderCallError('server', `${provider} sin respuesta grabada`)
      return reply
    },
  }
}

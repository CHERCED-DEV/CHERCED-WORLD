import { z } from 'zod'
import type { PymeRuleId, PymeSlotId, PymeZoneId } from '@/content/ailab/pyme/business'
import type { ProviderId } from '@/lib/ai/providers/types'
import type { Locale } from '@/lib/i18n/config'

export const PYME_MESSAGE_MAX = 500

export const PYME_CUSTOMER_MAX = 10

export const PYME_MAX_STEPS = 3

export const PYME_MAX_CALLS_PER_STEP = 4

export const PYME_REASON_MAX = 200

export const PYME_REPLY_MAX = 1200

export const ZONE_IDS = ['centro', 'norte', 'castellana', 'sur', 'tienda'] as const satisfies readonly PymeZoneId[]

export const SLOT_IDS = ['09-11', '11-13', '14-16', '16-18'] as const satisfies readonly PymeSlotId[]

export const RULE_IDS = ['pedido-grande', 'domicilio-gratis'] as const satisfies readonly PymeRuleId[]

export const ACTION_KINDS = ['entrega', 'pedido', 'descuento'] as const

export type ActionKind = (typeof ACTION_KINDS)[number]

export const ACTION_STATES = ['pendiente', 'confirmada', 'rechazada'] as const

export type ActionState = (typeof ACTION_STATES)[number]

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const cop = z.number().int().min(0).max(1_000_000_000)

export const quoteItemSchema = z.object({ sku: z.string().min(1).max(20), cantidad: z.number().int().min(1).max(100_000) })

export type QuoteItem = z.infer<typeof quoteItemSchema>

export const quoteLineSchema = z.object({ sku: z.string().max(20), name: z.string().max(120), unitCop: cop, qty: z.number().int().min(1), lineCop: cop })

export const quoteSchema = z.object({
  id: z.string().regex(/^C-[0-9a-z]{6}$/),
  items: z.array(quoteItemSchema).min(1).max(6),
  lines: z.array(quoteLineSchema).min(1).max(6),
  zona: z.enum(ZONE_IDS),
  zonaName: z.string().max(60),
  fecha: isoDate,
  subtotalCop: cop,
  deliveryCop: cop,
  totalCop: cop,
  eligibleRules: z.array(z.enum(RULE_IDS)).max(RULE_IDS.length),
})

export type Cotizacion = z.infer<typeof quoteSchema>

export const guardCheckSchema = z.object({ id: z.string().max(30), ok: z.boolean(), detail: z.string().max(300) })

export type GuardCheck = z.infer<typeof guardCheckSchema>

export const actionSchema = z.object({
  id: z.string().regex(/^A-\d{1,3}$/),
  tipo: z.enum(ACTION_KINDS),
  estado: z.enum(ACTION_STATES),
  cotizacionId: z.string().regex(/^C-[0-9a-z]{6}$/),
  items: z.array(quoteItemSchema).min(1).max(6),
  zona: z.enum(ZONE_IDS),
  fecha: isoDate,
  franja: z.enum(SLOT_IDS).nullable(),
  cliente: z.string().max(60).nullable(),
  regla: z.string().max(40).nullable(),
  totalCop: cop.nullable(),
  descuentoCop: cop.nullable(),
  cambia: z.string().max(400),
  origen: z.string().max(PYME_MESSAGE_MAX),
  guardas: z.array(guardCheckSchema).max(12),
  motivo: z.string().max(PYME_REASON_MAX).nullable(),
  fallo: z.string().max(300).nullable(),
})

export type AccionPyme = z.infer<typeof actionSchema>

export const sessionSchema = z.object({
  quotes: z.array(quoteSchema).max(12),
  pending: z.array(actionSchema).max(20),
  confirmed: z.array(actionSchema).max(20),
  rejected: z.array(actionSchema).max(20),
})

export type PymeSession = z.infer<typeof sessionSchema>

export const EMPTY_SESSION: PymeSession = { quotes: [], pending: [], confirmed: [], rejected: [] }

export const CHAT_ROLES = ['cliente', 'agente'] as const

export const chatMessageSchema = z.object({ role: z.enum(CHAT_ROLES), text: z.string().min(1).max(2000) })

export type ChatMessage = z.infer<typeof chatMessageSchema>

export const turnRequestSchema = z.object({
  lang: z.enum(['es', 'en']),
  afterHours: z.boolean(),
  consent: z.boolean().optional(),
  messages: z.array(chatMessageSchema).min(1).max(40),
  session: sessionSchema,
})

export type PymeTurnRequest = z.infer<typeof turnRequestSchema>

export const DECISIONS = ['aprobar', 'rechazar'] as const

export type Decision = (typeof DECISIONS)[number]

export const approveRequestSchema = z.object({
  lang: z.enum(['es', 'en']),
  action: actionSchema,
  decision: z.enum(DECISIONS),
  motivo: z.string().max(PYME_REASON_MAX).nullable().optional(),
  session: sessionSchema,
})

export type PymeApproveRequest = z.infer<typeof approveRequestSchema>

export const replySchema = z.object({ reply: z.string() })

export type GuardId = 'cifras' | 'ya-quedo' | 'agenda' | 'inyeccion' | 'privacidad' | 'pasos' | 'fuera-de-horario' | 'reintento'

export type GuardOutcome = 'paso' | 'corrigio' | 'bloqueo' | 'aviso'

export type TraceGuard = { id: GuardId; outcome: GuardOutcome; detail: string }

export type TraceCall = { tool: string; args: unknown; ok: boolean; code: string | null; result: unknown }

export type TraceStep = {
  n: number
  provider: ProviderId
  model: string
  inputTokens: number
  outputTokens: number
  latencyMs: number
  costUsd: number
  calls: TraceCall[]
}

export type TurnTrace = {
  steps: TraceStep[]
  guards: TraceGuard[]
  inputTokens: number
  outputTokens: number
  latencyMs: number
  costUsd: number
  costCop: number
}

export type PymeNotice = 'privacy' | 'money' | 'pending' | 'injection'

export type PymeTurnReply = {
  reply: string
  quote: Cotizacion | null
  quotes: Cotizacion[]
  newPending: AccionPyme[]
  escalations: string[]
  notices: PymeNotice[]
  trace: TurnTrace
  usage: { inputTokens: number; outputTokens: number }
  costUsd: number
  provider: ProviderId
  model: string
  simulated: boolean
}

export type PymeApproveReply =
  | { ok: true; action: AccionPyme; notice: string; freeSlots: null }
  | { ok: false; action: AccionPyme; reason: string; notice: string; freeSlots: string[] | null }

export type PymeLang = Locale

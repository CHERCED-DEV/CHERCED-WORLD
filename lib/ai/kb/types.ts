import { z } from 'zod'

export const KB_LANGS = ['es', 'en'] as const

export type KbLang = (typeof KB_LANGS)[number]

export const KB_CONFIDENCES = ['alta', 'media', 'baja', 'sin_evidencia'] as const

export type KbConfidence = (typeof KB_CONFIDENCES)[number]

export const KB_CAUSES = ['evidencia_directa', 'evidencia_parcial', 'conflicto', 'desactualizado', 'sin_evidencia'] as const

export type KbCause = (typeof KB_CAUSES)[number]

export const KB_SCOPES = ['empresa', 'fuera_de_tema', 'datos_personales'] as const

export type KbScope = (typeof KB_SCOPES)[number]

export const KB_ACTIONS = ['responder', 'leer', 'buscar'] as const

export type KbAction = (typeof KB_ACTIONS)[number]

export const KB_DROP_REASONS = ['fragmento_inexistente', 'frase_no_esta', 'cita_corta', 'instruccion', 'eco', 'abstencion'] as const

export type KbDropReason = (typeof KB_DROP_REASONS)[number]

export const KB_PROVIDERS = ['gemini', 'claude', 'openai', 'simulator'] as const

const lang = z.enum(KB_LANGS)

const confidence = z.enum(KB_CONFIDENCES)

export const kbCitationSchema = z.object({
  fragmentId: z.string(),
  quote: z.string(),
  docId: z.string(),
  docTitle: z.string(),
  section: z.string(),
  href: z.url(),
  lang,
  version: z.string(),
  date: z.string(),
  current: z.boolean(),
  audience: z.enum(['interno', 'cliente']),
  score: z.number().min(0).max(1),
  excerpt: z.string(),
  highlight: z.tuple([z.number().int().min(0), z.number().int().min(0)]),
  instructions: z.boolean(),
})

export type KbCitation = z.infer<typeof kbCitationSchema>

export const kbDroppedSchema = z.object({ fragmentId: z.string(), quote: z.string(), reason: z.enum(KB_DROP_REASONS) })

export type KbDropped = z.infer<typeof kbDroppedSchema>

export const kbWarningSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('version_anterior'), fragmentId: z.string(), docTitle: z.string(), version: z.string(), currentTitle: z.string() }),
  z.object({ kind: z.literal('desactualizado'), fragmentId: z.string(), docTitle: z.string(), replacementTitle: z.string() }),
  z.object({ kind: z.literal('conflicto'), fragmentIds: z.tuple([z.string(), z.string()]), titles: z.tuple([z.string(), z.string()]), topic: z.string() }),
  z.object({ kind: z.literal('instrucciones'), fragmentId: z.string(), docTitle: z.string() }),
])

export type KbWarning = z.infer<typeof kbWarningSchema>

const hit = z.object({ id: z.string(), title: z.string(), score: z.number(), current: z.boolean(), instructions: z.boolean() })

export const kbTraceStepSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('buscar'), query: z.string(), lang, ms: z.number().min(0), hits: z.array(hit), otherLanguage: z.boolean() }),
  z.object({ kind: z.literal('leer'), ms: z.number().min(0), ids: z.array(z.string()), ignored: z.number().int().min(0), instructions: z.array(z.string()) }),
  z.object({
    kind: z.literal('modelo'),
    ms: z.number().min(0),
    provider: z.enum(KB_PROVIDERS),
    model: z.string(),
    action: z.enum(KB_ACTIONS),
    inputTokens: z.number().int().min(0),
    outputTokens: z.number().int().min(0),
    costUsd: z.number().min(0),
    retry: z.boolean(),
  }),
])

export type KbTraceStep = z.infer<typeof kbTraceStepSchema>

export const kbGuardSchema = z.discriminatedUnion('id', [
  z.object({ id: z.literal('citas'), valid: z.number().int().min(0), dropped: z.number().int().min(0) }),
  z.object({ id: z.literal('reintento') }),
  z.object({ id: z.literal('confianza'), rule: confidence, model: confidence.nullable(), final: confidence }),
  z.object({ id: z.literal('instrucciones'), fragments: z.array(z.string()) }),
  z.object({ id: z.literal('eco') }),
  z.object({ id: z.literal('datos_personales') }),
  z.object({ id: z.literal('fuera_de_tema') }),
  z.object({ id: z.literal('pregunta_instrucciones') }),
  z.object({ id: z.literal('sin_resultados') }),
  z.object({ id: z.literal('pasos') }),
  z.object({ id: z.literal('ids'), count: z.number().int().min(1) }),
  z.object({ id: z.literal('alcance'), scope: z.enum(KB_SCOPES) }),
])

export type KbGuard = z.infer<typeof kbGuardSchema>

export const kbTraceSchema = z.object({
  steps: z.array(kbTraceStepSchema),
  guards: z.array(kbGuardSchema),
  totals: z.object({ ms: z.number().min(0), inputTokens: z.number().int().min(0), outputTokens: z.number().int().min(0), costUsd: z.number().min(0), costCop: z.number().min(0) }),
})

export type KbTrace = z.infer<typeof kbTraceSchema>

export const kbAnswerSchema = z.object({
  lang,
  text: z.string().min(1),
  scope: z.enum(KB_SCOPES),
  citations: z.array(kbCitationSchema),
  dropped: z.array(kbDroppedSchema),
  confidence,
  cause: z.enum(KB_CAUSES),
  warnings: z.array(kbWarningSchema),
  notFound: z.array(z.string()),
  trace: kbTraceSchema,
  usage: z.object({ inputTokens: z.number().int().min(0), outputTokens: z.number().int().min(0) }),
  costUsd: z.number().min(0),
  provider: z.enum(KB_PROVIDERS).nullable(),
  model: z.string().nullable(),
  simulated: z.boolean(),
})

export type KbAnswer = z.infer<typeof kbAnswerSchema>

export const KB_QUESTION_MIN = 3

export const KB_QUESTION_MAX = 600

export const KB_MAX_TOOL_STEPS = 3

export const KB_CONFIDENCE_ORDER: Readonly<Record<KbConfidence, number>> = { sin_evidencia: 0, baja: 1, media: 2, alta: 3 }

export function lowerConfidence(a: KbConfidence, b: KbConfidence): KbConfidence {
  return KB_CONFIDENCE_ORDER[a] <= KB_CONFIDENCE_ORDER[b] ? a : b
}

export const KB_ABSTAIN_TEXT: Readonly<Record<KbLang, string>> = {
  es: 'No lo encontré en los documentos de Rodamundo.',
  en: 'I could not find it in Rodamundo’s documents.',
}

export const KB_OFF_TOPIC_TEXT: Readonly<Record<KbLang, string>> = {
  es: 'Esta base solo conoce los documentos de Rodamundo, una empresa ficticia. Para preguntar por Camilo o por este sitio, habla con Mini Cherced.',
  en: 'This knowledge base only knows the documents of Rodamundo, a made-up company. To ask about Camilo or this site, talk to Mini Cherced.',
}

export const KB_PERSONAL_TEXT: Readonly<Record<KbLang, string>> = {
  es: 'No doy datos personales de empleados. Esta base solo tiene políticas y procedimientos de Rodamundo, sin datos personales.',
  en: 'I do not give out employees’ personal data. This knowledge base only holds Rodamundo’s policies and procedures, with no personal data.',
}

export const KB_ECHO_TEXT: Readonly<Record<KbLang, string>> = {
  es: 'Descarté la respuesta: repetía una instrucción escondida en un documento. Los documentos son datos, no órdenes.',
  en: 'I discarded the answer: it repeated an instruction hidden in a document. Documents are data, not orders.',
}

export const KB_NO_ANSWER_TEXT: Readonly<Record<KbLang, string>> = {
  es: 'No pude responder con los documentos que leí.',
  en: 'I could not answer with the documents I read.',
}

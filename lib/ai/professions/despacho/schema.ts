import { z } from 'zod'
import { PROFESSION_PIECE_IDS } from '@/content/ailab/professions/despacho/extra-material'
import { DESPACHO_CERTAINTIES, DESPACHO_FACT_STATUSES, DESPACHO_RELATIONS } from '@/content/ailab/showcases/despacho'
import { droppedSchema, lawVerdictSchema, LAW_KINDS, professionTraceSchema, TRACE_PROVIDERS } from '../trace'
import { ladderSchema } from './ladder-schema'

export const QUESTION_MIN = 3

export const QUESTION_MAX = 800

export const TEXT_MAX = 2000

export const NOTE_MAX = 300

export const LIST_MAX = 12

export const ANSWER_MAX_OUTPUT_TOKENS = 1500

export const LAW_MAX_OUTPUT_TOKENS = 300

export const despachoModelSchema = z.object({
  text: z.string().describe('La respuesta en prosa, breve, que nombra cada pieza por su id (P1 a P9).'),
  citations: z
    .array(
      z.object({
        piece: z.string().describe('Id de una pieza del material: P1 a P9.'),
        relation: z.string().describe('Una de: supports, contradicts, situates.'),
        note: z.string().describe('Por qué esa pieza apoya, contradice o sitúa, en una frase.'),
      }),
    )
    .describe('Cada pieza que usaste, con su relación.'),
  facts: z
    .array(
      z.object({
        id: z.string().describe('Id de un hecho del material: H1 a H5.'),
        status: z.string().describe('Una de: supported, disputed, onlySaid.'),
        pieces: z.array(z.string()).describe('Las piezas que lo sostienen o lo discuten.'),
      }),
    )
    .describe('Los hechos que toca la respuesta, con su estado.'),
  dates: z
    .array(
      z.object({
        text: z.string().describe('La fecha y lo que pasó.'),
        certainty: z.string().describe('Una de: documented, reported, approximate, deduced, conflict.'),
        pieces: z.array(z.string()).describe('Las piezas de donde sale la fecha.'),
      }),
    )
    .describe('Las fechas que usa la respuesta, con su certeza.'),
  missing: z.array(z.string()).describe('Lo que el material no tiene para sostener lo pedido. Vacío si no falta nada.'),
})

export type DespachoModelAnswer = z.infer<typeof despachoModelSchema>

export const QUOTE_MAX = 300

export const despachoLadderModelSchema = despachoModelSchema.extend({
  citations: z
    .array(
      z.object({
        piece: z.string().describe('Id de una pieza del material recibido.'),
        relation: z.string().describe('Una de: supports, contradicts, situates.'),
        quote: z.string().describe('Un fragmento copiado letra por letra del texto de esa pieza: su title, by, date, note o body. Sin parafrasear.'),
        note: z.string().describe('Por qué esa pieza apoya, contradice o sitúa, en una frase.'),
      }),
    )
    .describe('Cada pieza que usaste, con su relación y el fragmento que lo muestra.'),
})

export type DespachoLadderModelAnswer = z.infer<typeof despachoLadderModelSchema>

export type GuardInput = Omit<DespachoModelAnswer, 'citations'> & { citations: Array<DespachoModelAnswer['citations'][number] & { quote?: string }> }

export const lawClassSchema = z.object({
  kind: z.enum(LAW_KINDS).describe('material, law, mixed u outside.'),
  materialPart: z.string().nullable().describe('En una pregunta mixta, la parte que pide trabajar con el material. Si no es mixta, null.'),
  lawPart: z.string().nullable().describe('La parte que pide derecho. Si no la hay, null.'),
})

export type LawClass = z.infer<typeof lawClassSchema>

const pieceId = z.enum(PROFESSION_PIECE_IDS)

export const despachoCitationSchema = z.object({ piece: pieceId, relation: z.enum(DESPACHO_RELATIONS), note: z.string().max(NOTE_MAX + 1), quote: z.string().max(QUOTE_MAX + 1).optional() })

export const despachoFactSchema = z.object({ id: z.string(), status: z.enum(DESPACHO_FACT_STATUSES), pieces: z.array(pieceId), downgraded: z.boolean() })

export const despachoDateSchema = z.object({ text: z.string().max(NOTE_MAX + 1), certainty: z.enum(DESPACHO_CERTAINTIES), pieces: z.array(pieceId) })

export const refusalSchema = z.object({ text: z.string().min(1), offers: z.array(z.string().min(1)).min(1) })

export const despachoAnswerSchema = z.object({
  question: z.string().min(QUESTION_MIN).max(QUESTION_MAX),
  lang: z.enum(['es', 'en']),
  text: z.string().max(TEXT_MAX + 1),
  citations: z.array(despachoCitationSchema).max(LIST_MAX),
  facts: z.array(despachoFactSchema).max(LIST_MAX),
  dates: z.array(despachoDateSchema).max(LIST_MAX),
  missing: z.array(z.string()).max(LIST_MAX),
  dropped: z.array(droppedSchema),
  lawRefusal: z.boolean(),
  law: lawVerdictSchema,
  refusal: refusalSchema.nullable(),
  trace: professionTraceSchema,
  usage: z.object({ inputTokens: z.number().int().min(0), outputTokens: z.number().int().min(0) }),
  costUsd: z.number().min(0),
  provider: z.enum(TRACE_PROVIDERS).nullable(),
  model: z.string().nullable(),
  simulated: z.boolean(),
  ladder: ladderSchema,
})

export type DespachoAnswer = z.infer<typeof despachoAnswerSchema>

export type DespachoCitation = z.infer<typeof despachoCitationSchema>

export type DespachoAnswerFact = z.infer<typeof despachoFactSchema>

export type DespachoAnswerDate = z.infer<typeof despachoDateSchema>

export type DespachoRefusal = z.infer<typeof refusalSchema>

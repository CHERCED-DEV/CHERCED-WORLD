import type { Localized } from '@/content/types'
import { PYME_HOURS } from './business'

export type PymeFaq = { id: string; keywords: readonly string[]; question: Localized; answer: Localized }

export const PYME_FAQ: readonly PymeFaq[] = [
  {
    id: 'horario',
    keywords: ['horario', 'hora', 'abren', 'cierran', 'abierto', 'domingo', 'hours', 'open', 'close', 'sunday'],
    question: { es: '¿Cuál es el horario?', en: 'What are your hours?' },
    answer: PYME_HOURS,
  },
  {
    id: 'entregas',
    keywords: ['entregan', 'domicilio', 'domicilios', 'zonas', 'barrios', 'cobertura', 'deliver', 'delivery', 'areas', 'coverage'],
    question: { es: '¿A dónde entregan?', en: 'Where do you deliver?' },
    answer: {
      es: 'Entregamos en Armenia: Centro, Norte, La Castellana y Sur, de lunes a sábado, desde el día siguiente al pedido y hasta 30 días después. Fuera de Armenia no tenemos cobertura, pero puedes recoger en la tienda.',
      en: 'We deliver in Armenia: Downtown, North, La Castellana and South, Monday to Saturday, from the day after the order and up to 30 days ahead. Outside Armenia we have no coverage, but you can pick up at the shop.',
    },
  },
  {
    id: 'pagos',
    keywords: ['pago', 'pagar', 'pagos', 'efectivo', 'transferencia', 'tarjeta de credito', 'pay', 'payment', 'cash', 'transfer'],
    question: { es: '¿Cómo se paga?', en: 'How do I pay?' },
    answer: {
      es: 'En esta demo no se paga nada. En el negocio ficticio, el dueño confirma el pedido y acuerda el pago contigo después.',
      en: 'Nothing is paid in this demo. In the fictional shop, the owner confirms the order and agrees on payment with you afterwards.',
    },
  },
  {
    id: 'tarjeta',
    keywords: ['mensaje', 'dedicatoria', 'nota', 'message', 'note', 'dedication'],
    question: { es: '¿Puedo mandar un mensaje con las flores?', en: 'Can I send a message with the flowers?' },
    answer: {
      es: 'Sí: la tarjeta con mensaje está en el catálogo y se suma a la cotización.',
      en: 'Yes: the card with a message is in the catalog and is added to the quote.',
    },
  },
  {
    id: 'duracion',
    keywords: ['duran', 'cuidar', 'cuidado', 'agua', 'last', 'care', 'water'],
    question: { es: '¿Cuánto duran las flores?', en: 'How long do the flowers last?' },
    answer: {
      es: 'Con agua fresca y el tallo recortado, de 5 a 7 días; la orquídea y la suculenta, mucho más.',
      en: 'With fresh water and a trimmed stem, 5 to 7 days; the orchid and the succulent, much longer.',
    },
  },
  {
    id: 'aprobacion',
    keywords: ['confirmado', 'confirmar', 'aprobar', 'aprobacion', 'cuando', 'confirmed', 'confirm', 'approve', 'approval'],
    question: { es: '¿Cuándo queda confirmado mi pedido?', en: 'When is my order confirmed?' },
    answer: {
      es: 'Cuando el dueño lo aprueba. Yo lo dejo listo y pendiente; él revisa precio, franja y reglas, y te aviso aquí mismo.',
      en: 'When the owner approves it. I get it ready and pending; the owner checks price, slot and rules, and I let you know right here.',
    },
  },
  {
    id: 'descuentos',
    keywords: ['descuento', 'descuentos', 'promocion', 'promo', 'oferta', 'discount', 'discounts', 'deal', 'offer'],
    question: { es: '¿Tienen descuentos?', en: 'Do you have discounts?' },
    answer: {
      es: 'Dos, cerrados: 10 % en pedidos desde COP 250.000 en productos, o domicilio gratis desde COP 180.000. Uno por pedido, y lo aprueba el dueño.',
      en: 'Two, fixed: 10% on orders from COP 250,000 in products, or free delivery from COP 180,000. One per order, and the owner approves it.',
    },
  },
  {
    id: 'cambios',
    keywords: ['cambiar', 'cambio', 'cancelar', 'cancelo', 'change', 'cancel'],
    question: { es: '¿Puedo cambiar o cancelar un pedido?', en: 'Can I change or cancel an order?' },
    answer: {
      es: 'Mientras esté pendiente, sí: me dices qué cambiar y preparo una cotización nueva. Ya confirmado, lo ve el dueño.',
      en: 'While it is pending, yes: tell me what to change and I prepare a new quote. Once confirmed, the owner handles it.',
    },
  },
]

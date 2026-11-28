import type { Localized } from '@/content/types'

export const KB_COMPANY = {
  name: 'Rodamundo',
  fictional: true,
  sector: { es: 'alquiler y taller de bicicletas eléctricas en Colombia', en: 'e-bike rental and repair shop in Colombia' },
} as const

export const KB_AREAS = ['personas', 'gastos', 'taller', 'garantias', 'clientes', 'mantenimiento', 'seguridad', 'operaciones'] as const

export type KbArea = (typeof KB_AREAS)[number]

export const KB_AUDIENCES = ['interno', 'cliente'] as const

export type KbAudience = (typeof KB_AUDIENCES)[number]

export type KbDocumentMeta = {
  id: string
  area: KbArea
  version: string
  date: string
  audience: KbAudience
  replaces: string | null
  fictional: true
  keywords: Localized
}

export type KbConflict = { id: string; fragments: readonly [string, string]; topic: Localized }

export const KB_REPO_CORPUS = 'https://github.com/CHERCED-DEV/CHERCED-WORLD/blob/main/content/ailab/kb/corpus'

function doc(id: string, area: KbArea, version: string, date: string, audience: KbAudience, keywords: Localized, replaces: string | null = null): KbDocumentMeta {
  return { id, area, version, date, audience, replaces, fictional: true, keywords }
}

export const KB_DOCUMENTS: readonly KbDocumentMeta[] = [
  doc('bienvenida', 'personas', '2026.1', '2026-01-15', 'interno', {
    es: 'bienvenida empresa sedes inducción oficinas horario canales',
    en: 'welcome company locations induction onboarding offices hours channels',
  }),
  doc('vacaciones', 'personas', '2026.1', '2026-01-15', 'interno', {
    es: 'vacaciones descanso días libres primer año acumular',
    en: 'vacation holidays time off days first year carry over',
  }),
  doc(
    'gastos-viaje-2025',
    'gastos',
    '2025.1',
    '2025-02-01',
    'interno',
    { es: 'viaje viáticos gastos tope hotel kilometraje', en: 'travel per diem expenses cap hotel mileage' },
  ),
  doc(
    'gastos-viaje-2026',
    'gastos',
    '2026.1',
    '2026-02-01',
    'interno',
    { es: 'viaje viáticos gastos tope hotel kilometraje', en: 'travel per diem expenses cap hotel mileage' },
    'gastos-viaje-2025',
  ),
  doc('reembolsos', 'gastos', '2026.1', '2026-02-01', 'interno', {
    es: 'reembolso gastos factura nómina pago',
    en: 'reimbursement expenses invoice payroll payment',
  }),
  doc('horarios-taller', 'taller', '2026.1', '2026-01-15', 'interno', {
    es: 'horario turnos taller domingos festivos',
    en: 'hours shifts workshop sundays holidays schedule',
  }),
  doc('trabajo-remoto', 'personas', '2026.1', '2026-01-15', 'interno', {
    es: 'trabajo remoto casa teletrabajo portátil',
    en: 'remote work home telework laptop',
  }),
  doc('permisos', 'personas', '2026.1', '2026-01-15', 'interno', {
    es: 'permisos ausencias calamidad incapacidad cita médica',
    en: 'leave absences emergency sick leave medical appointment',
  }),
  doc('capacitacion', 'personas', '2026.1', '2026-01-15', 'interno', {
    es: 'capacitación cursos formación presupuesto certificados',
    en: 'training courses learning budget certificates',
  }),
  doc('garantia-baterias', 'garantias', '2026.1', '2026-03-01', 'interno', {
    es: 'garantía batería baterías ciclos plazo',
    en: 'warranty battery batteries cycles period',
  }),
  doc('garantia-bicicletas', 'garantias', '2025.1', '2025-06-01', 'cliente', {
    es: 'garantía bicicleta marco motor desgaste',
    en: 'warranty bike frame motor wear',
  }),
  doc('faq-clientes', 'clientes', '2025.2', '2025-09-10', 'cliente', {
    es: 'preguntas frecuentes clientes garantía casco lluvia carga',
    en: 'frequently asked questions customers warranty helmet rain charge',
  }),
  doc('alquiler-tarifas', 'clientes', '2026.1', '2026-01-15', 'cliente', {
    es: 'alquiler tarifas precios bicicleta hora día semana depósito',
    en: 'rental rates prices bike hour day week deposit',
  }),
  doc('alquiler-requisitos', 'clientes', '2026.1', '2026-01-15', 'cliente', {
    es: 'alquilar alquiler requisitos bicicleta documentos edad casco',
    en: 'rent rental requirements bike documents age helmet',
  }),
  doc('taller-recepcion', 'taller', '2026.1', '2026-01-15', 'interno', {
    es: 'taller recepción bicicleta llega orden de servicio fotos diagnóstico',
    en: 'workshop intake bike arrives service order photos diagnosis',
  }),
  doc('diagnostico-bateria', 'taller', '2026.1', '2026-03-01', 'interno', {
    es: 'diagnóstico batería voltaje ciclos capacidad',
    en: 'diagnosis battery voltage cycles capacity',
  }),
  doc('mantenimiento-preventivo', 'mantenimiento', '2026.1', '2026-01-15', 'interno', {
    es: 'mantenimiento preventivo revisión cadena lubricar kilómetros',
    en: 'preventive maintenance check chain lubricate kilometers',
  }),
  doc('frenos', 'mantenimiento', '2026.1', '2026-01-15', 'interno', {
    es: 'frenos pastillas discos prueba de frenado',
    en: 'brakes pads discs brake test',
  }),
  doc('seguridad-taller', 'seguridad', '2026.1', '2026-01-15', 'interno', {
    es: 'seguridad taller protección baterías litio incendio extintor',
    en: 'safety workshop protection lithium batteries fire extinguisher',
  }),
  doc('devoluciones', 'clientes', '2026.1', '2026-01-15', 'cliente', {
    es: 'devoluciones devolver accesorio alquiler dinero',
    en: 'returns return accessory rental refund money',
  }),
  doc('promociones-temporada', 'clientes', '2026.1', '2026-03-01', 'interno', {
    es: 'promociones descuentos precios temporada estudiantes',
    en: 'promotions discounts prices season students',
  }),
  doc('atencion-quejas', 'clientes', '2026.1', '2026-01-15', 'interno', {
    es: 'quejas reclamos clientes plazo respuesta escalamiento',
    en: 'complaints claims customers response deadline escalation',
  }),
  doc('repuestos', 'operaciones', '2026.1', '2026-01-15', 'interno', {
    es: 'repuestos inventario stock pedidos proveedor',
    en: 'spare parts inventory stock orders supplier',
  }),
  doc('flota', 'operaciones', '2026.1', '2026-01-15', 'interno', {
    es: 'flota modelos bicicletas autonomía baja',
    en: 'fleet models bikes range retire',
  }),
]

export const KB_CONFLICTS: readonly KbConflict[] = [
  {
    id: 'garantia-bateria',
    fragments: ['garantia-baterias#plazo', 'faq-clientes#garantia-bateria'],
    topic: { es: 'el plazo de garantía de la batería', en: 'the battery warranty period' },
  },
]

export function kbDocumentMeta(id: string): KbDocumentMeta | undefined {
  return KB_DOCUMENTS.find((item) => item.id === id)
}

export function kbReplacedBy(id: string): string | null {
  return KB_DOCUMENTS.find((item) => item.replaces === id)?.id ?? null
}

export function kbDocumentHref(lang: 'es' | 'en', id: string): string {
  return `${KB_REPO_CORPUS}/${lang}/${id}.md`
}

import type { Localized } from '@/content/types'
import type { PizarraScript } from '@/lib/ailab/pizarra/model'

export const PIZARRA_CARDS = ['novedades', 'correcciones', 'riesgos', 'resumen'] as const

export type PizarraCardId = (typeof PIZARRA_CARDS)[number]

export const PIZARRA_RELEASE: Localized = {
  es: 'Notas de la versión 2.4 de una app de tareas inventada',
  en: 'Release notes for version 2.4 of a made-up to-do app',
}

export const PIZARRA_CARD_TITLES: Readonly<Record<PizarraCardId, Localized>> = {
  novedades: { es: 'Novedades', en: 'New features' },
  correcciones: { es: 'Correcciones', en: 'Fixes' },
  riesgos: { es: 'Cambios que rompen', en: 'Breaking changes' },
  resumen: { es: 'Resumen', en: 'Summary' },
}

export const PIZARRA_APORTES: Readonly<Record<string, Localized>> = {
  'novedades-plan': { es: 'Objetivo: las tres novedades, una frase cada una.', en: 'Goal: the three new features, one sentence each.' },
  'novedades-prioridad': { es: 'Prioridad alta: es lo primero que se lee.', en: 'High priority: it is the first thing people read.' },
  'novedades-borrador': {
    es: 'Borrador: listas compartidas, recordatorios por voz y modo sin conexión.',
    en: 'Draft: shared lists, voice reminders and offline mode.',
  },
  'novedades-ejemplo': { es: 'Ejemplo: una lista de mercado compartida con la familia.', en: 'Example: a grocery list shared with the family.' },
  'novedades-aprobada': { es: 'Aprobada: clara y corta.', en: 'Approved: clear and short.' },
  'correcciones-plan': { es: 'Objetivo: solo los errores que reportó la gente.', en: 'Goal: only the bugs people reported.' },
  'correcciones-borrador': { es: 'Borrador: ya no se duplican tareas al sincronizar.', en: 'Draft: tasks no longer duplicate when syncing.' },
  'correcciones-observacion': { es: 'Falta decir desde qué versión pasaba.', en: 'It should say since which version it happened.' },
  'riesgos-plan': { es: 'Objetivo: avisar qué cambia para quien exporta.', en: 'Goal: warn what changes for people who export.' },
  'riesgos-borrador': { es: 'Borrador: el CSV exportado cambia el orden de sus columnas.', en: 'Draft: the exported CSV changes the order of its columns.' },
  'riesgos-aprobada': { es: 'Aprobada: el aviso es claro.', en: 'Approved: the warning is clear.' },
  'resumen-plan': { es: 'Objetivo: un párrafo para la tienda de apps.', en: 'Goal: one paragraph for the app store.' },
  'resumen-critica': { es: 'Pendiente: el resumen debe nombrar el modo sin conexión.', en: 'To do: the summary must mention offline mode.' },
}

export const PIZARRA_SCRIPT: PizarraScript = {
  agents: {
    planificador: {
      start: 0,
      think: [30, 90],
      pause: [10, 40],
      steps: [
        { kind: 'crear', card: 'novedades', aporte: 'novedades-plan', estado: 'por-hacer' },
        { kind: 'crear', card: 'correcciones', aporte: 'correcciones-plan', estado: 'por-hacer' },
        { kind: 'crear', card: 'riesgos', aporte: 'riesgos-plan', estado: 'por-hacer' },
        { kind: 'aportar', card: 'novedades', aporte: 'novedades-prioridad' },
        { kind: 'crear', card: 'resumen', aporte: 'resumen-plan', estado: 'por-hacer' },
      ],
    },
    redactor: {
      start: 120,
      think: [80, 200],
      pause: [10, 50],
      steps: [
        { kind: 'aportar', card: 'novedades', aporte: 'novedades-borrador', to: 'revision', from: ['por-hacer', 'en-curso'] },
        { kind: 'aportar', card: 'correcciones', aporte: 'correcciones-borrador', to: 'revision', from: ['por-hacer', 'en-curso'] },
        { kind: 'aportar', card: 'riesgos', aporte: 'riesgos-borrador', to: 'revision', from: ['por-hacer', 'en-curso'] },
        { kind: 'aportar', card: 'novedades', aporte: 'novedades-ejemplo' },
      ],
    },
    critico: {
      start: 300,
      think: [60, 160],
      pause: [10, 50],
      steps: [
        { kind: 'aprobar', card: 'novedades', aporte: 'novedades-aprobada' },
        { kind: 'aportar', card: 'correcciones', aporte: 'correcciones-observacion', to: 'en-curso', from: ['revision'] },
        { kind: 'crear', card: 'resumen', aporte: 'resumen-critica', estado: 'por-hacer' },
        { kind: 'aprobar', card: 'riesgos', aporte: 'riesgos-aprobada' },
      ],
    },
  },
  merge: [10, 30],
  network: 5,
  maxRetries: 3,
}

import en from '@/content/i18n/en/fabrica.json'
import es from '@/content/i18n/es/fabrica.json'
import { FABRICA_TITLE_KEY } from '@/lib/fabrica/paths'
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n/config'
import { t } from '@/lib/i18n/translate'
import { OG_DEFAULT_ID } from '@/lib/og/sections'
import { ogImageMetadata, renderOgImage, type OgInput } from '@/lib/og/template'

type Params = { lang: string }

const COPY = { es, en: { ...es, ...en } } as const

function fabricaOg(lang: Locale): OgInput {
  return { lang, title: t(COPY[lang], FABRICA_TITLE_KEY), line: t(COPY[lang], 'fabrica.meta.description') }
}

export async function generateImageMetadata({ params }: { params: Params | Promise<Params> }) {
  const { lang } = await params
  return isLocale(lang) ? [ogImageMetadata(OG_DEFAULT_ID, fabricaOg(lang))] : []
}

export default async function Image({ params }: { params: Promise<Params> }) {
  const { lang } = await params
  return renderOgImage(fabricaOg(isLocale(lang) ? lang : defaultLocale))
}

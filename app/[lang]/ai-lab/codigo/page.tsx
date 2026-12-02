import type { Metadata } from 'next'
import { CodeTour } from '@/components/ailab/code/CodeTour'
import { BackgroundIntensity } from '@/components/motion'
import { resolveLang, type LangParams } from '@/components/site/lang'
import { pageMetadata } from '@/components/site/metadata'
import { t } from '@/lib/i18n'
import { getDictionary } from '@/lib/i18n/server'

type Props = { params: LangParams }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await resolveLang(params)
  const [ailab, common] = await Promise.all([getDictionary(lang, 'ailab'), getDictionary(lang, 'common')])
  return pageMetadata({ lang, path: '/ai-lab/codigo', title: t(ailab, 'ailab.codeTour.meta.title'), description: t(ailab, 'ailab.codeTour.meta.description'), common })
}

export default async function CodeTourPage({ params }: Props) {
  const lang = await resolveLang(params)
  return (
    <>
      <BackgroundIntensity value="subtle" />
      <CodeTour lang={lang} />
    </>
  )
}

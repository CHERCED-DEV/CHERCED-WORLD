import type { Metadata } from 'next'
import { FabricaPage, fabricaSections } from '@/components/fabrica/FabricaPage'
import { BackgroundIntensity } from '@/components/motion'
import { resolveLang, type LangParams } from '@/components/site/lang'
import { pageMetadata } from '@/components/site/metadata'
import { SectionNav } from '@/components/site/section-nav/SectionNav'
import { deployInfo } from '@/lib/engineering/dashboard'
import { loadFabricaData } from '@/lib/fabrica/data'
import { FABRICA_PATH, FABRICA_TITLE_KEY } from '@/lib/fabrica/paths'
import { t } from '@/lib/i18n'
import { getDictionary } from '@/lib/i18n/server'

type Props = { params: LangParams }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await resolveLang(params)
  const [dict, common] = await Promise.all([getDictionary(lang, 'fabrica'), getDictionary(lang, 'common')])
  return pageMetadata({
    lang,
    path: FABRICA_PATH,
    title: t(dict, FABRICA_TITLE_KEY),
    description: t(dict, 'fabrica.meta.description'),
    common,
    ogImageFile: true,
  })
}

export default async function FabricaRoute({ params }: Props) {
  const lang = await resolveLang(params)
  const dict = await getDictionary(lang, 'fabrica')
  const { ref } = deployInfo(process.env, new Date())
  return (
    <>
      <BackgroundIntensity value="subtle" />
      <SectionNav label={t(dict, 'fabrica.sections')} sections={fabricaSections(dict)}>
        <FabricaPage lang={lang} dict={dict} data={loadFabricaData()} gitRef={ref} />
      </SectionNav>
    </>
  )
}

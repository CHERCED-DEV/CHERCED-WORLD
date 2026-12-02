import { VISOR_SANDBOX } from '@/lib/ailab/visor/document'
import styles from './Visor.module.scss'

export type VisorFrameKind = 'draft' | 'gallery' | 'paste' | 'noscript'

export function VisorFrame({ doc, title, kind, onLoad }: { doc: string; title: string; kind: VisorFrameKind; onLoad?: () => void }) {
  return (
    <iframe
      className={styles.frame}
      sandbox={VISOR_SANDBOX}
      srcDoc={doc}
      title={title}
      referrerPolicy="no-referrer"
      tabIndex={-1}
      onLoad={onLoad}
      data-cw-visor-frame={kind}
    />
  )
}

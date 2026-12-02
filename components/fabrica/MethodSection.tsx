import { GlassSurface } from '@/components/ui/GlassSurface'
import type { FabricaData } from '@/lib/fabrica/data'
import { specFileUrl } from '@/lib/fabrica/links'
import { t, type Dictionary } from '@/lib/i18n/translate'
import styles from './Fabrica.module.scss'

export const METHOD_SECTION_ID = 'fab-metodo'

export const APPROVALS_FILE = 'specs/041-pruebame-en-vivo/aprobacion.md'

export const CONSTITUTION_FILE = '.specify/memory/constitution.md'

type Props = { dict: Dictionary; data: FabricaData | null; gitRef: string | null }

function Constitution({ dict, data, gitRef }: Props) {
  const constitution = data?.constitution ?? null
  if (!constitution) return <p className={styles.warn}>{t(dict, 'fabrica.method.constitution.none')}</p>
  const blocking = constitution.principles.filter((principle) => principle.blocking).length
  return (
    <div data-cw-fab-constitution={constitution.version}>
      <h3 className={styles.h3}>{t(dict, 'fabrica.method.constitution.title', { version: constitution.version })}</h3>
      <p>{t(dict, 'fabrica.method.constitution.intro', { count: constitution.principles.length, blocking })}</p>
      <ul className={styles.principles}>
        {constitution.principles.map((principle) => (
          <li key={principle.number} data-cw-fab-principle={principle.number} data-blocking={principle.blocking ? '' : undefined}>
            <span className={styles.numeral}>{principle.number}.</span>
            <span className={styles.principle}>
              <span lang="es">{principle.title}</span>
              {principle.blocking ? (
                <span className={styles.badge} data-tone="mark">
                  {t(dict, 'fabrica.method.constitution.blocking')}
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.source}>
        {t(dict, 'fabrica.method.constitution.source')}{' '}
        <a className={styles.link} href={specFileUrl(CONSTITUTION_FILE, gitRef)}>
          {CONSTITUTION_FILE}
        </a>
      </p>
    </div>
  )
}

type Approval = FabricaData['approvals'][number]

export const APPROVALS_VISIBLE = 5

function ApprovalList({ dict, approvals }: { dict: Dictionary; approvals: readonly Approval[] }) {
  return (
    <ol className={styles.approvals}>
      {approvals.map((approval, index) => (
        <li key={`${approval.date}-${approval.specs}-${index}`} data-cw-fab-approval="">
          <p className={styles.kind}>
            <span lang="es">{approval.date}</span> · {t(dict, 'fabrica.method.approvals.specs')} <span lang="es">{approval.specs}</span>
          </p>
          <blockquote className={styles.words} lang="es">
            {approval.words}
          </blockquote>
          <p className={styles.muted} lang="es">
            {approval.decision}
          </p>
        </li>
      ))}
    </ol>
  )
}

function Approvals({ dict, data, gitRef }: Props) {
  const approvals = [...(data?.approvals ?? [])].reverse()
  const recent = approvals.slice(0, APPROVALS_VISIBLE)
  const older = approvals.slice(APPROVALS_VISIBLE)
  return (
    <div className={styles.block} data-cw-fab-approvals={approvals.length}>
      <h3 className={styles.h3}>{t(dict, 'fabrica.method.approvals.title')}</h3>
      <p>{t(dict, 'fabrica.method.approvals.intro')}</p>
      {approvals.length === 0 ? (
        <p className={styles.warn}>{t(dict, 'fabrica.method.approvals.empty')}</p>
      ) : (
        <>
          <ApprovalList dict={dict} approvals={recent} />
          {older.length > 0 ? (
            <details className={styles.more}>
              <summary>{t(dict, 'fabrica.method.approvals.more', { count: older.length })}</summary>
              <ApprovalList dict={dict} approvals={older} />
            </details>
          ) : null}
        </>
      )}
      <p className={styles.source}>
        {t(dict, 'fabrica.method.approvals.source')}{' '}
        <a className={styles.link} href={specFileUrl(APPROVALS_FILE, gitRef)}>
          {APPROVALS_FILE}
        </a>
      </p>
    </div>
  )
}

export function MethodSection(props: Props) {
  const { dict } = props
  return (
    <GlassSurface as="section" id={METHOD_SECTION_ID} className={styles.panel} aria-labelledby="fab-metodo-title" data-cw-fab-section="metodo">
      <h2 id="fab-metodo-title" className={styles.h2}>
        {t(dict, 'fabrica.method.title')}
      </h2>
      <div className={styles.split}>
        <div>
          <h3 className={styles.h3}>{t(dict, 'fabrica.method.speckit.title')}</h3>
          <ul className={styles.list}>
            <li>{t(dict, 'fabrica.method.speckit.spec')}</li>
            <li>{t(dict, 'fabrica.method.speckit.plan')}</li>
            <li>{t(dict, 'fabrica.method.speckit.tasks')}</li>
          </ul>
          <p>{t(dict, 'fabrica.method.speckit.rule')}</p>
        </div>
        <Constitution {...props} />
      </div>
      <Approvals {...props} />
    </GlassSurface>
  )
}

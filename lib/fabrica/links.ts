import { commitUrl, repoFileUrl } from '@/components/engineering/links'

export function specFileUrl(file: string, ref: string | null): string {
  return repoFileUrl(file, ref)
}

export function specLineUrl(file: string, line: number, ref: string | null): string {
  return `${repoFileUrl(file, ref)}#L${line}`
}

export function eventCommitUrl(sha: string): string {
  return commitUrl(sha)
}

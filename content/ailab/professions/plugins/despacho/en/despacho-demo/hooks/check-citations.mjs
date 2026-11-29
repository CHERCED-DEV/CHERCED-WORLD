import { existsSync, readFileSync } from 'node:fs'

const DRAFT = /[\\/]drafts[\\/][^\\/]+\.md$/i
const PIECES = new Set(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9'])
const LAW = /\barticle\s*\d|\bstatute\b|\btime[- ]barred\b|\bprescri(be|bed|ption)\b|\blimitation period\b/i

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'))
  } catch {
    return {}
  }
}

const file = readInput().tool_input?.file_path ?? ''

if (DRAFT.test(file) && existsSync(file)) {
  const text = readFileSync(file, 'utf8')
  const unknown = [...new Set([...text.matchAll(/\bP\d+\b/g)].map((cite) => cite[0]).filter((id) => !PIECES.has(id)))]
  const problems = []
  if (unknown.length > 0) problems.push(`cites pieces that are not in the case (${unknown.join(', ')})`)
  if (LAW.test(text)) problems.push('cites a statute or a legal deadline, and that is for the lawyer to decide')
  if (problems.length > 0) {
    process.stderr.write(`The draft ${file} ${problems.join(' and ')}.\n`)
    process.exit(2)
  }
}

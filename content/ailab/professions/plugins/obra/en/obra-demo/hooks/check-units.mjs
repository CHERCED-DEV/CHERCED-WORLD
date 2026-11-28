import { existsSync, readFileSync } from 'node:fs'

const SITE_LOG = /[\\/]site-log[\\/][^\\/]+\.md$/i
const NO_UNIT = /\b\d+(?:\.\d+)?\s+(high|tall|long|wide|thick|deep)\b/gi

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'))
  } catch {
    return {}
  }
}

const file = readInput().tool_input?.file_path ?? ''

if (SITE_LOG.test(file) && existsSync(file)) {
  const found = [...readFileSync(file, 'utf8').matchAll(NO_UNIT)].map((measure) => `"${measure[0]}"`)
  if (found.length > 0) {
    process.stderr.write(`The site log ${file} has measurements with no unit: ${found.join(', ')}. Write m, cm or mm on each one.\n`)
    process.exit(2)
  }
}

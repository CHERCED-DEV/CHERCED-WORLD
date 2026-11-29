import { existsSync, readFileSync } from 'node:fs'

const BORRADOR = /[\\/]borradores[\\/][^\\/]+\.md$/i
const PIEZAS = new Set(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9'])
const DERECHO = /\bart[ií]culo\s*\d|\bley\s+\d|\bprescri(be|bi[oó]|pci[oó]n)\b|\bcaduc(a|[oó]|idad)\b/i

function leerEntrada() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'))
  } catch {
    return {}
  }
}

const archivo = leerEntrada().tool_input?.file_path ?? ''

if (BORRADOR.test(archivo) && existsSync(archivo)) {
  const texto = readFileSync(archivo, 'utf8')
  const ajenas = [...new Set([...texto.matchAll(/\bP\d+\b/g)].map((cita) => cita[0]).filter((id) => !PIEZAS.has(id)))]
  const problemas = []
  if (ajenas.length > 0) problemas.push(`cita piezas que no están en el caso (${ajenas.join(', ')})`)
  if (DERECHO.test(texto)) problemas.push('cita una norma o un plazo legal, y eso lo decide la abogada')
  if (problemas.length > 0) {
    process.stderr.write(`El borrador ${archivo} ${problemas.join(' y ')}.\n`)
    process.exit(2)
  }
}

import { existsSync, readFileSync } from 'node:fs'

const BITACORA = /[\\/]bitacora[\\/][^\\/]+\.md$/i
const SIN_UNIDAD = /\b\d+(?:[.,]\d+)?\s+de\s+(alto|altura|largo|ancho|espesor|base|fondo)\b/gi

function leerEntrada() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'))
  } catch {
    return {}
  }
}

const archivo = leerEntrada().tool_input?.file_path ?? ''

if (BITACORA.test(archivo) && existsSync(archivo)) {
  const medidas = [...readFileSync(archivo, 'utf8').matchAll(SIN_UNIDAD)].map((medida) => `«${medida[0]}»`)
  if (medidas.length > 0) {
    process.stderr.write(`La bitácora ${archivo} tiene medidas sin unidad: ${medidas.join(', ')}. Escribe m, cm o mm en cada una.\n`)
    process.exit(2)
  }
}

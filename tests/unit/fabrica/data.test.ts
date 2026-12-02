import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CORE_VERSION } from 'cotejo-core'
import { describe, expect, it } from 'vitest'
import { FABRICA_DATA_FILE, loadFabricaData, parseFabricaData } from '@/lib/fabrica/data'
import { familiesMatchCounts } from '@/lib/fabrica/cotejo'

const ROOT = process.cwd()
const NAMES_LIST = join(ROOT, 'specs', '041-pruebame-en-vivo', 'privado', 'nombres-prohibidos.txt')
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/
const text = readFileSync(join(ROOT, FABRICA_DATA_FILE), 'utf8')
const data = loadFabricaData()

describe('archivo de datos versionado de «Así se construye» (FR-5215, FR-5216)', () => {
  it('cumple el esquema y dice su fecha y su commit', () => {
    expect(data).not.toBeNull()
    expect(data!.head).toMatch(/^[0-9a-f]{7}$/)
    expect(Number.isNaN(Date.parse(data!.takenAt))).toBe(false)
    expect(data!.cotejo.version).toBe(CORE_VERSION)
  })

  it('un archivo que no cumple el esquema da null, para que la página lo diga y no invente', () => {
    expect(parseFabricaData(null)).toBeNull()
    expect(parseFabricaData({ ...JSON.parse(text), version: 2 })).toBeNull()
    expect(parseFabricaData({ ...JSON.parse(text), specs: [{ number: '1' }] })).toBeNull()
  })

  it('no inventa specs: cada una existe en specs/ con su archivo principal', () => {
    const folders = new Set(readdirSync(join(ROOT, 'specs'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name))
    for (const spec of data!.specs) {
      expect(folders.has(`${spec.number}-${spec.slug}`), spec.number).toBe(true)
      expect(existsSync(join(ROOT, spec.main)), spec.main).toBe(true)
    }
    expect(data!.specs.map((spec) => spec.number)).toEqual([...data!.specs.map((spec) => spec.number)].sort())
  })

  it('las familias de cada spec suman lo mismo que sus severidades, y cada ejemplo apunta a una spec revisada', () => {
    for (const spec of data!.specs) expect(familiesMatchCounts(spec), spec.number).toBe(true)
    const reviewed = new Map(data!.specs.flatMap((spec) => (spec.cotejo && !('failed' in spec.cotejo) ? [[spec.number, spec]] : [])))
    for (const example of data!.examples) {
      const spec = reviewed.get(example.spec)
      expect(spec?.main, `${example.spec}:${example.line}`).toBe(example.file)
      expect(Number(example.spec)).toBeGreaterThanOrEqual(41)
    }
    expect(new Set(data!.examples.map((example) => example.family)).size).toBe(data!.examples.length)
    expect(data!.examples.length).toBeLessThanOrEqual(6)
  })

  it('los eventos de las olas vienen en orden de fecha', () => {
    const dates = data!.events.map((event) => Date.parse(event.date))
    expect(dates).toEqual([...dates].sort((a, b) => a - b))
    expect(data!.events.filter((event) => event.kind === 'base').length).toBeGreaterThan(0)
  })

  it('no trae correos, URLs de vista previa ni rutas de privado/', () => {
    expect(text).not.toMatch(EMAIL)
    expect(text).not.toMatch(/vercel\.app/i)
    expect(text).not.toMatch(/privado\//i)
    expect(text).not.toMatch(/"(author|email|committer)"/i)
  })

  it.skipIf(!existsSync(NAMES_LIST))('no trae ningún nombre de la lista privada (solo corre en local, donde está la lista)', () => {
    const folded = text.toLowerCase()
    const found = readFileSync(NAMES_LIST, 'utf8')
      .split(/\r?\n/)
      .map((name) => name.trim().toLowerCase())
      .filter((name) => name.length >= 3 && folded.includes(name))
    expect(found).toHaveLength(0)
  })

  it('pesa menos de 150 KB', () => {
    expect(Buffer.byteLength(text)).toBeLessThan(150 * 1024)
  })
})

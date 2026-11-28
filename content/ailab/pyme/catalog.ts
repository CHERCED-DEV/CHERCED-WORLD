import type { Localized } from '@/content/types'

export type PymeCategory = 'ramo' | 'planta' | 'arreglo' | 'detalle'

export type PymeProduct = {
  sku: string
  name: Localized
  description: Localized
  priceCop: number
  maxPerOrder: number
  category: PymeCategory
  tags: readonly string[]
}

export const PYME_CATALOG: readonly PymeProduct[] = [
  {
    sku: 'GIR-06',
    name: { es: 'Ramo de 6 girasoles', en: 'Bouquet of 6 sunflowers' },
    description: { es: 'Seis girasoles con follaje, envueltos en papel kraft.', en: 'Six sunflowers with greenery, wrapped in kraft paper.' },
    priceCop: 65_000,
    maxPerOrder: 20,
    category: 'ramo',
    tags: ['girasol', 'girasoles', 'sunflower', 'sunflowers', 'ramo', 'bouquet', 'amarillo', 'yellow'],
  },
  {
    sku: 'GIR-12',
    name: { es: 'Ramo de 12 girasoles', en: 'Bouquet of 12 sunflowers' },
    description: { es: 'Doce girasoles en ramo grande, con lazo.', en: 'Twelve sunflowers in a large bouquet, with a ribbon.' },
    priceCop: 110_000,
    maxPerOrder: 10,
    category: 'ramo',
    tags: ['girasol', 'girasoles', 'sunflower', 'sunflowers', 'ramo', 'bouquet', 'grande', 'large', 'docena', 'dozen'],
  },
  {
    sku: 'ROS-06',
    name: { es: 'Media docena de rosas rojas', en: 'Half a dozen red roses' },
    description: { es: 'Seis rosas rojas de tallo largo.', en: 'Six long-stem red roses.' },
    priceCop: 55_000,
    maxPerOrder: 20,
    category: 'ramo',
    tags: ['rosa', 'rosas', 'rose', 'roses', 'roja', 'rojas', 'red', 'media', 'half', 'ramo', 'bouquet'],
  },
  {
    sku: 'ROS-12',
    name: { es: 'Docena de rosas rojas', en: 'A dozen red roses' },
    description: { es: 'Doce rosas rojas de tallo largo, con follaje.', en: 'Twelve long-stem red roses, with greenery.' },
    priceCop: 95_000,
    maxPerOrder: 15,
    category: 'ramo',
    tags: ['rosa', 'rosas', 'rose', 'roses', 'roja', 'rojas', 'red', 'docena', 'dozen', 'ramo', 'bouquet', 'amor', 'love'],
  },
  {
    sku: 'ROS-24',
    name: { es: 'Bouquet de 24 rosas', en: 'Bouquet of 24 roses' },
    description: { es: 'Veinticuatro rosas en tonos rojo y rosado.', en: 'Twenty-four roses in red and pink.' },
    priceCop: 180_000,
    maxPerOrder: 5,
    category: 'ramo',
    tags: ['rosa', 'rosas', 'rose', 'roses', 'bouquet', 'ramo', 'grande', 'large'],
  },
  {
    sku: 'ORQ-01',
    name: { es: 'Orquídea en matera', en: 'Potted orchid' },
    description: { es: 'Una orquídea phalaenopsis en matera de cerámica.', en: 'A phalaenopsis orchid in a ceramic pot.' },
    priceCop: 120_000,
    maxPerOrder: 5,
    category: 'planta',
    tags: ['orquidea', 'orquideas', 'orchid', 'orchids', 'matera', 'pot', 'planta', 'plant'],
  },
  {
    sku: 'HEL-05',
    name: { es: 'Heliconias del Quindío (5 tallos)', en: 'Quindío heliconias (5 stems)' },
    description: { es: 'Cinco heliconias tropicales con hojas de plátano.', en: 'Five tropical heliconias with banana leaves.' },
    priceCop: 70_000,
    maxPerOrder: 10,
    category: 'ramo',
    tags: ['heliconia', 'heliconias', 'tropical', 'tropicales', 'ramo', 'bouquet'],
  },
  {
    sku: 'LIR-06',
    name: { es: 'Lirios blancos (6 tallos)', en: 'White lilies (6 stems)' },
    description: { es: 'Seis lirios blancos con follaje.', en: 'Six white lilies with greenery.' },
    priceCop: 75_000,
    maxPerOrder: 10,
    category: 'ramo',
    tags: ['lirio', 'lirios', 'lily', 'lilies', 'blanco', 'blancos', 'white', 'ramo', 'bouquet'],
  },
  {
    sku: 'MIX-01',
    name: { es: 'Arreglo mixto de temporada', en: 'Seasonal mixed arrangement' },
    description: { es: 'Flores de temporada en base de madera.', en: 'Seasonal flowers on a wooden base.' },
    priceCop: 85_000,
    maxPerOrder: 10,
    category: 'arreglo',
    tags: ['arreglo', 'arrangement', 'mixto', 'mixed', 'temporada', 'seasonal', 'flores', 'flowers'],
  },
  {
    sku: 'CAJ-01',
    name: { es: 'Caja de flores con chocolates', en: 'Flower box with chocolates' },
    description: { es: 'Rosas y astromelias en caja, con seis chocolates.', en: 'Roses and alstroemerias in a box, with six chocolates.' },
    priceCop: 135_000,
    maxPerOrder: 5,
    category: 'arreglo',
    tags: ['caja', 'box', 'chocolate', 'chocolates', 'regalo', 'gift', 'flores', 'flowers'],
  },
  {
    sku: 'MES-01',
    name: { es: 'Centro de mesa', en: 'Table centerpiece' },
    description: { es: 'Arreglo bajo para mesa, con velas.', en: 'Low table arrangement, with candles.' },
    priceCop: 90_000,
    maxPerOrder: 8,
    category: 'arreglo',
    tags: ['centro', 'mesa', 'centerpiece', 'table', 'arreglo', 'arrangement', 'evento', 'event'],
  },
  {
    sku: 'SUC-01',
    name: { es: 'Suculenta en matera de barro', en: 'Succulent in a clay pot' },
    description: { es: 'Una suculenta pequeña en matera de barro.', en: 'A small succulent in a clay pot.' },
    priceCop: 28_000,
    maxPerOrder: 20,
    category: 'planta',
    tags: ['suculenta', 'suculentas', 'succulent', 'succulents', 'cactus', 'planta', 'plant', 'matera', 'pot'],
  },
  {
    sku: 'CHO-06',
    name: { es: 'Chocolates artesanales (caja de 6)', en: 'Handmade chocolates (box of 6)' },
    description: { es: 'Seis chocolates con café del Quindío.', en: 'Six chocolates made with Quindío coffee.' },
    priceCop: 32_000,
    maxPerOrder: 10,
    category: 'detalle',
    tags: ['chocolate', 'chocolates', 'cafe', 'coffee', 'detalle', 'gift', 'regalo'],
  },
  {
    sku: 'GLO-01',
    name: { es: 'Globo metalizado', en: 'Foil balloon' },
    description: { es: 'Un globo metalizado con helio.', en: 'A helium foil balloon.' },
    priceCop: 12_000,
    maxPerOrder: 10,
    category: 'detalle',
    tags: ['globo', 'globos', 'balloon', 'balloons', 'detalle', 'cumpleanos', 'birthday'],
  },
  {
    sku: 'TAR-01',
    name: { es: 'Tarjeta con mensaje', en: 'Card with a message' },
    description: { es: 'Una tarjeta escrita a mano con tu mensaje.', en: 'A handwritten card with your message.' },
    priceCop: 5_000,
    maxPerOrder: 5,
    category: 'detalle',
    tags: ['tarjeta', 'card', 'mensaje', 'message', 'nota', 'note'],
  },
]

export const PYME_CATEGORY_HINTS: Readonly<Record<PymeCategory, readonly string[]>> = {
  ramo: ['flor', 'flores', 'flower', 'flowers', 'tulipan', 'tulipanes', 'tulip', 'tulips', 'clavel', 'claveles', 'carnation', 'carnations', 'margarita', 'margaritas', 'daisy', 'daisies', 'gerbera', 'gerberas', 'peonia', 'peonias', 'peony', 'peonies', 'ramo', 'bouquet'],
  planta: ['planta', 'plantas', 'plant', 'plants', 'bonsai', 'helecho', 'fern', 'cactus', 'matera', 'pot'],
  arreglo: ['arreglo', 'arreglos', 'arrangement', 'corona', 'wreath', 'canasta', 'basket', 'evento', 'event', 'boda', 'wedding'],
  detalle: ['peluche', 'peluches', 'teddy', 'oso', 'bear', 'vino', 'wine', 'detalle', 'regalo', 'gift', 'torta', 'cake'],
}

export function pymeProduct(sku: string): PymeProduct | undefined {
  return PYME_CATALOG.find((product) => product.sku === sku)
}

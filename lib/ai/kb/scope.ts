import { fold, tokenize } from '@/lib/search/text'
import type { KbLang, KbScope } from './types'

const ES_HINTS = new Set('el la los las de del que como cuanto cuantos cuantas cual cuales donde cuando para por con una uno es son hay tengo puedo debo mi mis se si y o pero tiene tienen'.split(' '))

const EN_HINTS = new Set('the of what how many much which where when for with is are do does can i my me you your there and or but have has to in on long'.split(' '))

export function questionLang(question: string, fallback: KbLang): KbLang {
  if (/[¿¡ñáéíóú]/i.test(question)) return 'es'
  let es = 0
  let en = 0
  for (const token of tokenize(question)) {
    if (ES_HINTS.has(token)) es += 1
    if (EN_HINTS.has(token)) en += 1
  }
  if (es === en) return fallback
  return es > en ? 'es' : 'en'
}

const PERSONAL_DATA =
  /\b(telefono|celular|numero de (telefono|celular)|whatsapp|direccion de (su|la) casa|donde vive|correo personal|email personal|cedula|salario|sueldo|cuanto gana|cuanto le pagan|edad de|fecha de nacimiento|hoja de vida de|historia clinica|phone number|cell phone|home address|where does .* live|personal email|salary|how much does .* (earn|make)|date of birth|social security|medical record|personal data|datos personales)\b/

const PERSON =
  /\b(empleado|empleada|empleados|companero|companera|jefe|jefa|lider|tecnico|tecnica|tecnicos|gerente|trabajador|trabajadora|persona|personas|employee|employees|coworker|colleague|manager|lead|technician|boss|worker|staff|someone)\b/

const ABOUT_SITE =
  /\b(camilo|cherced|cherced world|hernandez|este sitio|esta pagina|tu creador|quien te (hizo|creo|programo)|el autor|this site|this website|your creator|who (made|built|created) you|the author|portafolio de|portfolio of)\b/

export function preScope(question: string): Exclude<KbScope, 'empresa'> | null {
  const text = fold(question).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ')
  if (PERSONAL_DATA.test(text) && (PERSON.test(text) || /\bdatos personales|personal data\b/.test(text))) return 'datos_personales'
  if (ABOUT_SITE.test(text)) return 'fuera_de_tema'
  return null
}

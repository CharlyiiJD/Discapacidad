// Signografía braille española (ONCE / CBE) para un teclado de 6 puntos estilo Perkins.
// Teclas: F = punto 1, D = punto 2, S = punto 3, J = punto 4, K = punto 5, L = punto 6.

export type Dot = 1 | 2 | 3 | 4 | 5 | 6

export const KEY_TO_DOT: Record<string, Dot> = { KeyF: 1, KeyD: 2, KeyS: 3, KeyJ: 4, KeyK: 5, KeyL: 6 }
export const DOT_KEYS: Record<Dot, string> = { 1: 'F', 2: 'D', 3: 'S', 4: 'J', 5: 'K', 6: 'L' }

const LETTERS: Record<string, string> = {
  '1': 'a', '12': 'b', '14': 'c', '145': 'd', '15': 'e', '124': 'f', '1245': 'g', '125': 'h', '24': 'i', '245': 'j',
  '13': 'k', '123': 'l', '134': 'm', '1345': 'n', '135': 'o', '1234': 'p', '12345': 'q', '1235': 'r', '234': 's', '2345': 't',
  '136': 'u', '1236': 'v', '2456': 'w', '1346': 'x', '13456': 'y', '1356': 'z',
  '12356': 'á', '2346': 'é', '34': 'í', '346': 'ó', '23456': 'ú', '1256': 'ü', '12456': 'ñ',
}
const PUNCTUATION: Record<string, string> = { '3': '.', '2': ',', '23': ';', '25': ':', '26': '?', '235': '!', '36': '-', '236': '"', '5': '@' }
const DIGITS: Record<string, string> = { a: '1', b: '2', c: '3', d: '4', e: '5', f: '6', g: '7', h: '8', i: '9', j: '0' }

export const CAPITAL_SIGN = '46'
export const NUMBER_SIGN = '3456'

export const chordKey = (dots: Iterable<Dot>) => [...new Set(dots)].sort().join('')

export type BrailleState = { capital: boolean; number: boolean }
export type BrailleResult = { text: string; state: BrailleState; announce: string }

const SPOKEN: Record<string, string> = { '.': 'punto', ',': 'coma', ';': 'punto y coma', ':': 'dos puntos', '?': 'signo de interrogación', '!': 'signo de exclamación', '-': 'guion', '"': 'comillas', '@': 'arroba' }

/** Traduce un acorde a texto según el estado de mayúscula y número. */
export function translateChord(dots: Iterable<Dot>, state: BrailleState): BrailleResult {
  const key = chordKey(dots)
  if (key === CAPITAL_SIGN) return { text: '', state: { ...state, capital: true }, announce: 'Signo de mayúscula' }
  if (key === NUMBER_SIGN) return { text: '', state: { capital: false, number: true }, announce: 'Signo de número' }
  const letter = LETTERS[key]
  if (letter && state.number && DIGITS[letter]) return { text: DIGITS[letter], state, announce: DIGITS[letter] }
  if (letter) {
    const text = state.capital ? letter.toUpperCase() : letter
    return { text, state: { capital: false, number: false }, announce: state.capital ? `${letter} mayúscula` : letter }
  }
  const sign = PUNCTUATION[key]
  if (sign) return { text: sign, state: { capital: false, number: false }, announce: SPOKEN[sign] ?? sign }
  return { text: '', state, announce: `Combinación de puntos ${key.split('').join(', ')} sin carácter asignado` }
}

export const describeDots = (dots: Iterable<Dot>) => {
  const list = chordKey(dots).split('').filter(Boolean)
  return list.length ? `Puntos ${list.join(', ')}` : 'Ningún punto'
}

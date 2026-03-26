import crypto from 'crypto'

export function calcularHash(
  personaId: string,
  institucionId: string,
  tituloObtenido: string,
  fechaFin: string,
  hashAnterior: string,
  nonce: number
): string {
  const contenido = `${personaId}${institucionId}${tituloObtenido}${fechaFin}${hashAnterior}${nonce}`
  return crypto.createHash('sha256').update(contenido).digest('hex')
}

// Proof of Work: el hash debe empezar con N ceros
export function proofOfWork(
  personaId: string,
  institucionId: string,
  tituloObtenido: string,
  fechaFin: string,
  hashAnterior: string,
  dificultad: number = 4
): { nonce: number; hash: string } {
  const prefijo = '0'.repeat(dificultad)
  let nonce = 0
  let hash = ''
  do {
    nonce++
    hash = calcularHash(personaId, institucionId, tituloObtenido, fechaFin, hashAnterior, nonce)
  } while (!hash.startsWith(prefijo))
  return { nonce, hash }
}

export function validarBloque(bloque: {
  persona_id: string
  institucion_id: string
  titulo_obtenido: string
  fecha_fin: string
  hash_anterior: string
  nonce: number
  hash_actual: string
}, dificultad: number = 4): boolean {
  const hashCalculado = calcularHash(
    bloque.persona_id,
    bloque.institucion_id,
    bloque.titulo_obtenido,
    bloque.fecha_fin,
    bloque.hash_anterior,
    bloque.nonce
  )
  return (
    hashCalculado === bloque.hash_actual &&
    bloque.hash_actual.startsWith('0'.repeat(dificultad))
  )
}
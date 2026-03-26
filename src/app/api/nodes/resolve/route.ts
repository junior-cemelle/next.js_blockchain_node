import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { validarBloque } from '@/lib/blockchain'
import { getPeers } from '@/lib/peers'

type Bloque = {
  persona_id: string
  institucion_id: string
  titulo_obtenido: string
  fecha_fin: string
  hash_actual: string
  hash_anterior: string
  nonce: number
  [key: string]: unknown
}

function validarCadena(cadena: Bloque[]): boolean {
  for (let i = 0; i < cadena.length; i++) {
    const bloque = cadena[i]

    // Validar hash y PoW del bloque
    if (!validarBloque(bloque)) return false

    // Validar encadenamiento (excepto el bloque génesis)
    if (i > 0) {
      if (bloque.hash_anterior !== cadena[i - 1].hash_actual) return false
    }
  }
  return true
}

export async function GET() {
  const peers = getPeers()

  // Obtener cadena local
  const { data: cadenaLocal, error } = await supabaseAdmin
    .from('grados')
    .select('*')
    .order('creado_en', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  let cadenaGanadora: Bloque[] = cadenaLocal as Bloque[]
  let reemplazada = false
  const reporte: { peer: string; estado: string; longitud?: number }[] = []

  // Consultar cada peer
  for (const peer of peers) {
    try {
      const res = await fetch(`${peer}/api/chain`, {
        signal: AbortSignal.timeout(4000),
      })

      if (!res.ok) {
        reporte.push({ peer, estado: 'error HTTP' })
        continue
      }

      const { chain } = await res.json()

      if (
        Array.isArray(chain) &&
        chain.length > cadenaGanadora.length &&
        validarCadena(chain)
      ) {
        cadenaGanadora = chain
        reemplazada = true
        reporte.push({ peer, estado: 'cadena adoptada', longitud: chain.length })
      } else {
        reporte.push({ peer, estado: 'cadena descartada', longitud: chain?.length })
      }
    } catch (err) {
      reporte.push({ peer, estado: `no disponible: ${(err as Error).message}` })
    }
  }

  // Si encontramos una cadena más larga válida, reemplazar la local
  if (reemplazada) {
    // Limpiar cadena local y reemplazar con la ganadora
    await supabaseAdmin.from('grados').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    
    if (cadenaGanadora.length > 0) {
      const { error: insertError } = await supabaseAdmin
        .from('grados')
        .insert(cadenaGanadora.map((b) => ({
          id:              b.id,
          persona_id:      b.persona_id,
          institucion_id:  b.institucion_id,
          programa_id:     b.programa_id ?? null,
          fecha_inicio:    b.fecha_inicio ?? null,
          fecha_fin:       b.fecha_fin,
          titulo_obtenido: b.titulo_obtenido,
          numero_cedula:   b.numero_cedula ?? null,
          titulo_tesis:    b.titulo_tesis ?? null,
          menciones:       b.menciones ?? null,
          hash_actual:     b.hash_actual,
          hash_anterior:   b.hash_anterior,
          nonce:           b.nonce,
          firmado_por:     b.firmado_por ?? null,
          creado_en:       b.creado_en,
        })))

      if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 })
    }
  }

  return NextResponse.json({
    message: reemplazada ? 'Cadena reemplazada con la más larga válida' : 'Cadena local ya es la más larga',
    longitud_actual: cadenaGanadora.length,
    peers_consultados: reporte,
  })
}

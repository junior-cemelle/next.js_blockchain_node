import { NextResponse, NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getPeers } from '@/lib/peers'
import { propagarATodos } from '@/lib/propagate'

export async function POST(req: NextRequest) {
  const body = await req.json()

  const {
    persona_id,
    institucion_id,
    programa_id,
    titulo_obtenido,
    fecha_inicio,
    fecha_fin,
    numero_cedula,
    titulo_tesis,
    menciones,
  } = body

  if (!persona_id || !institucion_id || !titulo_obtenido || !fecha_fin) {
    return NextResponse.json(
      { error: 'Campos requeridos: persona_id, institucion_id, titulo_obtenido, fecha_fin' },
      { status: 400 }
    )
  }

  const { error } = await supabaseAdmin
    .from('transacciones_pendientes')
    .insert({
      persona_id,
      institucion_id,
      programa_id:    programa_id    || null,
      titulo_obtenido,
      fecha_inicio:   fecha_inicio   || null,
      fecha_fin,
      numero_cedula:  numero_cedula  || null,
      titulo_tesis:   titulo_tesis   || null,
      menciones:      menciones      || null,
      origen_nodo:    process.env.NODE_ID ?? 'nodo-nextjs',
    })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Propagar a peers (fire-and-forget)
  const peers = getPeers()
  if (peers.length > 0) {
    propagarATodos('/api/transactions', body, peers)
  }

  return NextResponse.json({ message: 'Transacción recibida y propagada' })
}
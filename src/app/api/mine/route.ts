import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { proofOfWork } from '@/lib/blockchain'
import { getPeers } from '@/lib/peers'
import { propagarATodos } from '@/lib/propagate'

export async function POST() {
  // 1. Obtener transacciones pendientes
  const { data: pendientes, error: errPendientes } = await supabaseAdmin
    .from('transacciones_pendientes')
    .select('*')
    .order('creado_en', { ascending: true })

  if (errPendientes) return NextResponse.json({ error: errPendientes.message }, { status: 500 })
  if (!pendientes || pendientes.length === 0) {
    return NextResponse.json({ message: 'No hay transacciones pendientes para minar' }, { status: 200 })
  }

  // 2. Obtener el último hash de la cadena local
  const { data: ultimo } = await supabaseAdmin
    .from('grados')
    .select('hash_actual')
    .order('creado_en', { ascending: false })
    .limit(1)
    .single()

  let hashAnterior = ultimo?.hash_actual ?? '0'.repeat(64)

  const bloquesMinados = []

  // 3. Minar cada transacción pendiente
  for (const tx of pendientes) {
    const { nonce, hash } = proofOfWork(
      tx.persona_id,
      tx.institucion_id,
      tx.titulo_obtenido,
      tx.fecha_fin,
      hashAnterior
    )

    const nuevoBloque = {
      persona_id:      tx.persona_id,
      institucion_id:  tx.institucion_id,
      programa_id:     tx.programa_id ?? null,
      fecha_inicio:    tx.fecha_inicio ?? null,
      fecha_fin:       tx.fecha_fin,
      titulo_obtenido: tx.titulo_obtenido,
      numero_cedula:   tx.numero_cedula ?? null,
      titulo_tesis:    tx.titulo_tesis ?? null,
      menciones:       tx.menciones ?? null,
      hash_actual:     hash,
      hash_anterior:   hashAnterior,
      nonce:           nonce,
      firmado_por:     process.env.NODE_ID ?? 'nodo-nextjs',
    }

    // 4. Insertar en grados (cadena permanente)
    const { data: insertado, error: errInsert } = await supabaseAdmin
      .from('grados')
      .insert(nuevoBloque)
      .select()
      .single()

    if (errInsert) return NextResponse.json({ error: errInsert.message }, { status: 500 })

    bloquesMinados.push(insertado)
    hashAnterior = hash
  }

  // 5. Limpiar transacciones pendientes minadas
  const idsPendientes = pendientes.map((tx) => tx.id)
  await supabaseAdmin.from('transacciones_pendientes').delete().in('id', idsPendientes)

  // 6. Propagar cada bloque a los peers
  const peers = getPeers()
  for (const bloque of bloquesMinados) {
    propagarATodos('/api/blocks/receive', bloque, peers)
  }

  return NextResponse.json({
    message: `${bloquesMinados.length} bloque(s) minado(s) y propagado(s)`,
    bloques: bloquesMinados,
  })
}

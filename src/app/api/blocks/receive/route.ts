import { NextResponse, NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { validarBloque } from '@/lib/blockchain'

export async function POST(req: NextRequest) {
  const bloque = await req.json()

  const camposRequeridos = [
    'persona_id', 'institucion_id', 'titulo_obtenido',
    'fecha_fin', 'hash_actual', 'hash_anterior', 'nonce'
  ]
  for (const campo of camposRequeridos) {
    if (!bloque[campo] && bloque[campo] !== 0) {
      return NextResponse.json({ error: `Campo requerido: ${campo}` }, { status: 400 })
    }
  }

  // Validar que el hash y PoW sean correctos
  const esValido = validarBloque(bloque)
  if (!esValido) {
    return NextResponse.json(
      { error: 'Bloque inválido: hash incorrecto o PoW no cumple dificultad' },
      { status: 400 }
    )
  }

  // Verificar que hash_anterior coincida con el último bloque local
  const { data: ultimo } = await supabaseAdmin
    .from('grados')
    .select('hash_actual')
    .order('creado_en', { ascending: false })
    .limit(1)
    .single()

  const hashEsperado = ultimo?.hash_actual ?? '0'.repeat(64)
  if (bloque.hash_anterior !== hashEsperado) {
    return NextResponse.json(
      { error: 'hash_anterior no coincide con la cadena local — usa /nodes/resolve para sincronizar' },
      { status: 409 }
    )
  }

  // Insertar el bloque en grados
  const { error } = await supabaseAdmin.from('grados').insert({
    persona_id:      bloque.persona_id,
    institucion_id:  bloque.institucion_id,
    programa_id:     bloque.programa_id ?? null,
    fecha_inicio:    bloque.fecha_inicio ?? null,
    fecha_fin:       bloque.fecha_fin,
    titulo_obtenido: bloque.titulo_obtenido,
    numero_cedula:   bloque.numero_cedula ?? null,
    titulo_tesis:    bloque.titulo_tesis ?? null,
    menciones:       bloque.menciones ?? null,
    hash_actual:     bloque.hash_actual,
    hash_anterior:   bloque.hash_anterior,
    nonce:           bloque.nonce,
    firmado_por:     bloque.firmado_por ?? process.env.NODE_ID ?? 'nodo-externo',
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ message: 'Bloque aceptado y agregado a la cadena' })
}

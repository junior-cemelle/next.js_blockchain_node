import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('grados')
    .select(`
      id, hash_actual, hash_anterior, nonce, firmado_por, creado_en,
      titulo_obtenido, fecha_fin,
      persona_id, institucion_id, programa_id
    `)
    .order('creado_en', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ chain: data, length: data.length })
}
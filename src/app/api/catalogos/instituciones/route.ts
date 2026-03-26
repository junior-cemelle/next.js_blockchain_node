import { NextResponse, NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('instituciones')
    .select('id, nombre, pais, estado')
    .order('nombre', { ascending: true })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { nombre, pais, estado } = body
  if (!nombre) return NextResponse.json({ error: 'nombre requerido' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('instituciones')
    .insert({ nombre, pais: pais || null, estado: estado || null })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}

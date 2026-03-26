import { NextResponse, NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('personas')
    .select('id, nombre, apellido_paterno, apellido_materno, curp, correo')
    .order('apellido_paterno', { ascending: true })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { nombre, apellido_paterno, apellido_materno, curp, correo } = body
  if (!nombre || !apellido_paterno)
    return NextResponse.json({ error: 'nombre y apellido_paterno requeridos' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('personas')
    .insert({ nombre, apellido_paterno, apellido_materno: apellido_materno || null, curp: curp || null, correo: correo || null })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}

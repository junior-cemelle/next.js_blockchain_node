// src/app/api/catalogos/programas/route.ts
import { NextResponse, NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('programas')
    .select('id, nombre, nivel_grado_id')
    .order('nombre', { ascending: true })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { nombre, nivel_grado_id } = body
  if (!nombre || !nivel_grado_id)
    return NextResponse.json({ error: 'nombre y nivel_grado_id requeridos' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('programas')
    .insert({ nombre, nivel_grado_id: Number(nivel_grado_id) })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}

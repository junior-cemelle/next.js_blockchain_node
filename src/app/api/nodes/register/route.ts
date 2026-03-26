import { NextResponse, NextRequest } from 'next/server'
import { addPeer, hasPeer } from '@/lib/peers'

export async function POST(req: NextRequest) {
  const { node_url } = await req.json()
  if (!node_url) return NextResponse.json({ error: 'node_url requerido' }, { status: 400 })

  const yaExiste = hasPeer(node_url)
  addPeer(node_url)

  return NextResponse.json({
    message: yaExiste ? 'Peer ya registrado' : 'Peer registrado exitosamente',
    node_url,
  })
}
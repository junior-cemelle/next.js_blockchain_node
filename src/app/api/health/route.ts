import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    node: process.env.NODE_ID,
    timestamp: new Date().toISOString(),
  })
}
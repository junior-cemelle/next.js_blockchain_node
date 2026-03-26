import { supabaseAdmin } from '@/lib/supabase'

// Cache en memoria para evitar queries en cada propagación
const peers: Set<string> = new Set(
  (process.env.INITIAL_PEERS || '').split(',').filter(Boolean)
)

export const getPeers = () => Array.from(peers)

export const hasPeer = (url: string) => peers.has(url.replace(/\/$/, ''))

export async function addPeer(url: string): Promise<void> {
  const normalizada = url.replace(/\/$/, '')
  peers.add(normalizada)

  // Persistir en Supabase para sobrevivir reinicios
  await supabaseAdmin
    .from('nodos')
    .upsert({ url: normalizada }, { onConflict: 'url' })
}

// Llamar al arrancar el servidor para cargar peers persistidos
export async function cargarPeersDesdeDB(): Promise<void> {
  const { data } = await supabaseAdmin.from('nodos').select('url')
  if (data) {
    data.forEach((row) => peers.add(row.url))
  }
}

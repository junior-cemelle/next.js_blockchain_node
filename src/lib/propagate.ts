export async function propagarATodos(
  endpoint: string,
  body: object,
  peers: string[]
) {
  const resultados = await Promise.allSettled(
    peers.map((peer) =>
      fetch(`${peer}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(3000), // 3s timeout
      })
    )
  )
  resultados.forEach((r, i) => {
    if (r.status === 'rejected') {
      console.warn(`[propagate] Peer ${peers[i]} no disponible: ${r.reason}`)
    }
  })
}
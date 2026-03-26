'use client'

import { useState, useEffect, useCallback } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────
type Tab = 'dashboard' | 'alta' | 'cadena' | 'red'

type Persona = { id: string; nombre: string; apellido_paterno: string; apellido_materno?: string; curp?: string; correo?: string }
type Institucion = { id: string; nombre: string; pais?: string; estado?: string }
type Programa = { id: string; nombre: string; nivel_grado_id?: number }
type NivelGrado = { id: number; nombre: string }
type Bloque = { id: string; titulo_obtenido: string; hash_actual: string; hash_anterior: string; nonce: number; firmado_por: string; creado_en: string; persona_id: string; institucion_id: string }
type Pendiente = { id: string; titulo_obtenido: string; persona_id: string; institucion_id: string; creado_en: string }

// ── Helpers ────────────────────────────────────────────────────────────────
const api = async (path: string, opts?: RequestInit) => {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  })
  return res.json()
}

const short = (h: string) => h ? `${h.slice(0, 8)}…${h.slice(-6)}` : '—'

// ── Pill component ─────────────────────────────────────────────────────────
const Pill = ({ children, color }: { children: React.ReactNode; color: 'green' | 'amber' | 'blue' | 'gray' }) => {
  const colors = {
    green: 'bg-emerald-900/40 text-emerald-300 border-emerald-700/50',
    amber: 'bg-amber-900/40 text-amber-300 border-amber-700/50',
    blue:  'bg-blue-900/40 text-blue-300 border-blue-700/50',
    gray:  'bg-zinc-800 text-zinc-400 border-zinc-700',
  }
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono border ${colors[color]}`}>
      {children}
    </span>
  )
}

// ── Toast ──────────────────────────────────────────────────────────────────
type Toast = { id: number; msg: string; type: 'ok' | 'err' }
let toastId = 0

// ── Main component ─────────────────────────────────────────────────────────
export default function Dashboard() {
  const [tab, setTab] = useState<Tab>('dashboard')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [health, setHealth] = useState<{ status: string; node: string } | null>(null)

  // Catálogos
  const [personas, setPersonas] = useState<Persona[]>([])
  const [instituciones, setInstituciones] = useState<Institucion[]>([])
  const [programas, setProgramas] = useState<Programa[]>([])
  const [niveles, setNiveles] = useState<NivelGrado[]>([])

  // Cadena
  const [cadena, setCadena] = useState<Bloque[]>([])
  const [pendientes, setPendientes] = useState<Pendiente[]>([])
  const [minando, setMinando] = useState(false)

  // Red
  const [peers, setPeers] = useState<string[]>([])
  const [nuevoPeer, setNuevoPeer] = useState('')

  const toast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    const id = toastId++
    setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
  }

  // ── Cargar catálogos ───────────────────────────────────────────────────
  const cargarCatalogos = useCallback(async () => {
    const [p, i, pr, n] = await Promise.all([
      api('/catalogos/personas'),
      api('/catalogos/instituciones'),
      api('/catalogos/programas'),
      api('/catalogos/niveles'),
    ])
    setPersonas(p.data ?? [])
    setInstituciones(i.data ?? [])
    setProgramas(pr.data ?? [])
    setNiveles(n.data ?? [])
  }, [])

  const cargarCadena = useCallback(async () => {
    const [c, pend] = await Promise.all([
      api('/chain'),
      api('/transactions/pending'),
    ])
    setCadena((c.chain ?? []).reverse())
    setPendientes(pend.data ?? [])
  }, [])

  const cargarHealth = useCallback(async () => {
    const h = await api('/health')
    setHealth(h)
  }, [])

  useEffect(() => {
    cargarHealth()
    cargarCatalogos()
    cargarCadena()
  }, [cargarHealth, cargarCatalogos, cargarCadena])

  // ── Minar ─────────────────────────────────────────────────────────────
  const minar = async () => {
    setMinando(true)
    try {
      const res = await api('/mine', { method: 'POST' })
      toast(res.message ?? 'Minado completo', res.bloques ? 'ok' : 'err')
      cargarCadena()
    } catch {
      toast('Error al minar', 'err')
    } finally {
      setMinando(false)
    }
  }

  // ── Registrar peer ────────────────────────────────────────────────────
  const registrarPeer = async () => {
    if (!nuevoPeer) return
    const res = await api('/nodes/register', {
      method: 'POST',
      body: JSON.stringify({ node_url: nuevoPeer }),
    })
    toast(res.message ?? 'Peer registrado')
    setPeers((p) => [...new Set([...p, nuevoPeer])])
    setNuevoPeer('')
  }

  const resolver = async () => {
    const res = await api('/nodes/resolve')
    toast(res.message ?? 'Consenso aplicado')
    cargarCadena()
  }

  // ── Tabs ──────────────────────────────────────────────────────────────
  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'dashboard', label: 'Inicio', icon: '⬡' },
    { id: 'alta',      label: 'Nuevo grado', icon: '+' },
    { id: 'cadena',    label: 'Cadena',  icon: '⛓' },
    { id: 'red',       label: 'Red',     icon: '◎' },
  ]

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100" style={{ fontFamily: "'DM Mono', monospace" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@700;800&display=swap');
        .chain-line { border-left: 2px solid #27272a; margin-left: 1.5rem; padding-left: 1.25rem; }
        .block-card:hover { border-color: #52525b; }
        .tab-active { background: #18181b; color: #f4f4f5; border-bottom: 2px solid #6ee7b7; }
        input, select, textarea { background: #18181b !important; border: 1px solid #3f3f46; color: #f4f4f5; border-radius: 0.375rem; padding: 0.5rem 0.75rem; width: 100%; outline: none; font-family: inherit; }
        input:focus, select:focus, textarea:focus { border-color: #6ee7b7; }
        .btn-primary { background: #059669; color: #fff; padding: 0.5rem 1.25rem; border-radius: 0.375rem; font-weight: 500; transition: background 0.15s; cursor: pointer; border: none; }
        .btn-primary:hover { background: #047857; }
        .btn-primary:disabled { background: #3f3f46; color: #71717a; cursor: not-allowed; }
        .btn-ghost { background: transparent; color: #a1a1aa; padding: 0.5rem 1rem; border-radius: 0.375rem; border: 1px solid #3f3f46; cursor: pointer; transition: all 0.15s; }
        .btn-ghost:hover { border-color: #52525b; color: #f4f4f5; }
        .stat-card { background: #18181b; border: 1px solid #27272a; border-radius: 0.5rem; padding: 1.25rem 1.5rem; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: #3f3f46; border-radius: 2px; }
      `}</style>

      {/* Toasts */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className={`px-4 py-2 rounded text-sm font-mono shadow-lg transition-all ${t.type === 'ok' ? 'bg-emerald-900 text-emerald-200 border border-emerald-700' : 'bg-red-900 text-red-200 border border-red-700'}`}>
            {t.type === 'ok' ? '✓' : '✗'} {t.msg}
          </div>
        ))}
      </div>

      {/* Header */}
      <header className="border-b border-zinc-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span style={{ fontFamily: 'Syne, sans-serif', fontSize: '1.35rem', fontWeight: 800, letterSpacing: '-0.02em' }} className="text-emerald-400">
            ⬡ BLOCKCHAIN
          </span>
          <span className="text-zinc-600 text-sm">/ grados académicos</span>
        </div>
        <div className="flex items-center gap-3">
          {health && (
            <Pill color="green">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {health.node ?? 'nodo'}
            </Pill>
          )}
          <Pill color="gray">{cadena.length} bloques</Pill>
          {pendientes.length > 0 && <Pill color="amber">{pendientes.length} pendientes</Pill>}
        </div>
      </header>

      {/* Tabs */}
      <nav className="border-b border-zinc-800 flex px-6">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-3 text-sm transition-all ${tab === t.id ? 'tab-active' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <span className="mr-1.5">{t.icon}</span>{t.label}
          </button>
        ))}
      </nav>

      <main className="max-w-5xl mx-auto px-6 py-8">

        {/* ── DASHBOARD ─────────────────────────────────────── */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <h1 style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: '1.75rem', letterSpacing: '-0.03em' }}>
                Estado del nodo
              </h1>
              <p className="text-zinc-500 text-sm mt-1">Nodo Next.js · puerto 8001</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Bloques minados', value: cadena.length, color: 'text-emerald-400' },
                { label: 'Pendientes', value: pendientes.length, color: 'text-amber-400' },
                { label: 'Peers activos', value: peers.length, color: 'text-blue-400' },
                { label: 'Personas', value: personas.length, color: 'text-zinc-300' },
              ].map((s) => (
                <div key={s.label} className="stat-card">
                  <div className={`text-3xl font-mono font-light ${s.color}`}>{s.value}</div>
                  <div className="text-xs text-zinc-500 mt-1">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Último bloque */}
            {cadena.length > 0 && (
              <div className="stat-card">
                <div className="text-xs text-zinc-500 mb-2">Último bloque</div>
                <div className="font-medium">{cadena[0].titulo_obtenido}</div>
                <div className="text-xs text-zinc-500 mt-1 font-mono">{short(cadena[0].hash_actual)}</div>
              </div>
            )}

            {/* Acción minar */}
            <div className="stat-card flex items-center justify-between">
              <div>
                <div className="font-medium">Minar transacciones pendientes</div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  {pendientes.length === 0 ? 'Sin transacciones en espera' : `${pendientes.length} transacción(es) lista(s) para minar`}
                </div>
              </div>
              <button className="btn-primary" onClick={minar} disabled={minando || pendientes.length === 0}>
                {minando ? '⏳ Minando…' : '⛏ Minar'}
              </button>
            </div>

            {/* Pendientes lista */}
            {pendientes.length > 0 && (
              <div>
                <div className="text-xs text-zinc-500 mb-2">Transacciones en cola</div>
                <div className="space-y-2">
                  {pendientes.map((p) => (
                    <div key={p.id} className="stat-card flex items-center justify-between py-2.5">
                      <span className="text-sm">{p.titulo_obtenido}</span>
                      <Pill color="amber">pendiente</Pill>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── ALTA DE GRADO ──────────────────────────────────── */}
        {tab === 'alta' && (
          <AltaGrado
            personas={personas}
            instituciones={instituciones}
            programas={programas}
            niveles={niveles}
            onRefresh={cargarCatalogos}
            onSuccess={(msg) => { toast(msg); cargarCadena() }}
            onError={(msg) => toast(msg, 'err')}
          />
        )}

        {/* ── CADENA ────────────────────────────────────────── */}
        {tab === 'cadena' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: '1.4rem' }}>Cadena de bloques</h2>
              <button className="btn-ghost text-sm" onClick={cargarCadena}>↻ Actualizar</button>
            </div>

            {cadena.length === 0 ? (
              <div className="text-center py-16 text-zinc-600">Sin bloques todavía. Agrega un grado y mina.</div>
            ) : (
              <div className="space-y-3">
                {cadena.map((b, i) => (
                  <div key={b.id} className="relative">
                    {i < cadena.length - 1 && (
                      <div className="absolute left-6 top-full h-3 w-0.5 bg-zinc-800 z-10" />
                    )}
                    <div className="block-card border border-zinc-800 rounded-lg p-4 bg-zinc-900/50 transition-colors">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Pill color="blue">#{cadena.length - i}</Pill>
                            <span className="font-medium text-sm truncate">{b.titulo_obtenido}</span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-xs text-zinc-500 mt-2">
                            <span>hash: <span className="font-mono text-emerald-400/80">{short(b.hash_actual)}</span></span>
                            <span>anterior: <span className="font-mono text-zinc-400">{short(b.hash_anterior)}</span></span>
                            <span>nonce: <span className="font-mono text-zinc-300">{b.nonce}</span></span>
                            <span>firmado: <span className="text-zinc-300">{b.firmado_por}</span></span>
                          </div>
                        </div>
                        <div className="text-xs text-zinc-600 whitespace-nowrap">
                          {new Date(b.creado_en).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── RED ───────────────────────────────────────────── */}
        {tab === 'red' && (
          <div className="space-y-6">
            <h2 style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: '1.4rem' }}>Red de nodos</h2>

            <div className="stat-card space-y-3">
              <div className="text-sm font-medium">Registrar peer</div>
              <div className="flex gap-2">
                <input
                  value={nuevoPeer}
                  onChange={(e) => setNuevoPeer(e.target.value)}
                  placeholder="http://localhost:8002"
                  onKeyDown={(e) => e.key === 'Enter' && registrarPeer()}
                />
                <button className="btn-primary whitespace-nowrap" onClick={registrarPeer}>Agregar</button>
              </div>
            </div>

            {peers.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs text-zinc-500">Peers registrados</div>
                {peers.map((p) => (
                  <div key={p} className="stat-card flex items-center justify-between py-2.5">
                    <span className="font-mono text-sm text-zinc-300">{p}</span>
                    <Pill color="green">activo</Pill>
                  </div>
                ))}
              </div>
            )}

            <div className="stat-card flex items-center justify-between">
              <div>
                <div className="font-medium">Resolver consenso</div>
                <div className="text-xs text-zinc-500 mt-0.5">Adopta la cadena válida más larga entre todos los peers</div>
              </div>
              <button className="btn-ghost" onClick={resolver}>⚖ Resolver</button>
            </div>
          </div>
        )}

      </main>
    </div>
  )
}

// ── Alta de Grado (subcomponente) ──────────────────────────────────────────
function AltaGrado({
  personas, instituciones, programas, niveles,
  onRefresh, onSuccess, onError,
}: {
  personas: Persona[]
  instituciones: Institucion[]
  programas: Programa[]
  niveles: NivelGrado[]
  onRefresh: () => void
  onSuccess: (msg: string) => void
  onError: (msg: string) => void
}) {
  const [seccion, setSeccion] = useState<'grado' | 'persona' | 'institucion' | 'programa'>('grado')
  const [loading, setLoading] = useState(false)

  // Grado form
  const [grado, setGrado] = useState({
    persona_id: '', institucion_id: '', programa_id: '',
    titulo_obtenido: '', fecha_inicio: '', fecha_fin: '',
    numero_cedula: '', titulo_tesis: '', menciones: '',
  })

  // Persona form
  const [persona, setPersona] = useState({ nombre: '', apellido_paterno: '', apellido_materno: '', curp: '', correo: '' })

  // Institución form
  const [inst, setInst] = useState({ nombre: '', pais: 'México', estado: '' })

  // Programa form
  const [prog, setProg] = useState({ nombre: '', nivel_grado_id: '' })

  const enviarGrado = async () => {
    if (!grado.persona_id || !grado.institucion_id || !grado.titulo_obtenido || !grado.fecha_fin) {
      onError('Completa los campos requeridos')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(grado),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      onSuccess('Grado enviado — pendiente de minar')
      setGrado({ persona_id: '', institucion_id: '', programa_id: '', titulo_obtenido: '', fecha_inicio: '', fecha_fin: '', numero_cedula: '', titulo_tesis: '', menciones: '' })
    } catch (e: unknown) {
      onError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const enviarPersona = async () => {
    if (!persona.nombre || !persona.apellido_paterno) { onError('Nombre y apellido paterno requeridos'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/catalogos/personas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(persona) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      onSuccess('Persona registrada')
      setPersona({ nombre: '', apellido_paterno: '', apellido_materno: '', curp: '', correo: '' })
      onRefresh()
    } catch (e: unknown) { onError((e as Error).message) } finally { setLoading(false) }
  }

  const enviarInstitucion = async () => {
    if (!inst.nombre) { onError('Nombre de institución requerido'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/catalogos/instituciones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(inst) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      onSuccess('Institución registrada')
      setInst({ nombre: '', pais: 'México', estado: '' })
      onRefresh()
    } catch (e: unknown) { onError((e as Error).message) } finally { setLoading(false) }
  }

  const enviarPrograma = async () => {
    if (!prog.nombre || !prog.nivel_grado_id) { onError('Nombre y nivel requeridos'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/catalogos/programas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...prog, nivel_grado_id: Number(prog.nivel_grado_id) }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      onSuccess('Programa registrado')
      setProg({ nombre: '', nivel_grado_id: '' })
      onRefresh()
    } catch (e: unknown) { onError((e as Error).message) } finally { setLoading(false) }
  }

  const secciones = [
    { id: 'grado', label: 'Grado académico' },
    { id: 'persona', label: 'Nueva persona' },
    { id: 'institucion', label: 'Nueva institución' },
    { id: 'programa', label: 'Nuevo programa' },
  ] as const

  return (
    <div className="space-y-6">
      <div>
        <h2 style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: '1.4rem' }}>Registrar grado</h2>
        <p className="text-zinc-500 text-sm mt-1">El grado queda como transacción pendiente hasta ser minado.</p>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 bg-zinc-900 p-1 rounded-lg border border-zinc-800 w-fit">
        {secciones.map((s) => (
          <button
            key={s.id}
            onClick={() => setSeccion(s.id)}
            className={`px-3 py-1.5 rounded text-sm transition-all ${seccion === s.id ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* ── Formulario Grado ── */}
      {seccion === 'grado' && (
        <div className="space-y-4 max-w-xl">
          <div className="grid grid-cols-1 gap-4">

            <div>
              <label className="text-xs text-zinc-500 block mb-1">Persona *</label>
              <select value={grado.persona_id} onChange={(e) => setGrado({ ...grado, persona_id: e.target.value })}>
                <option value="">— Seleccionar persona —</option>
                {personas.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre} {p.apellido_paterno} {p.apellido_materno ?? ''}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs text-zinc-500 block mb-1">Institución *</label>
              <select value={grado.institucion_id} onChange={(e) => setGrado({ ...grado, institucion_id: e.target.value })}>
                <option value="">— Seleccionar institución —</option>
                {instituciones.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs text-zinc-500 block mb-1">Programa</label>
              <select value={grado.programa_id} onChange={(e) => setGrado({ ...grado, programa_id: e.target.value })}>
                <option value="">— Seleccionar programa —</option>
                {programas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs text-zinc-500 block mb-1">Título obtenido *</label>
              <input value={grado.titulo_obtenido} onChange={(e) => setGrado({ ...grado, titulo_obtenido: e.target.value })} placeholder="Ej. Ingeniero en Sistemas Computacionales" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Fecha inicio</label>
                <input type="date" value={grado.fecha_inicio} onChange={(e) => setGrado({ ...grado, fecha_inicio: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Fecha fin *</label>
                <input type="date" value={grado.fecha_fin} onChange={(e) => setGrado({ ...grado, fecha_fin: e.target.value })} />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-500 block mb-1">Número de cédula</label>
              <input value={grado.numero_cedula} onChange={(e) => setGrado({ ...grado, numero_cedula: e.target.value })} placeholder="12345678" />
            </div>

            <div>
              <label className="text-xs text-zinc-500 block mb-1">Título de tesis</label>
              <textarea value={grado.titulo_tesis} onChange={(e) => setGrado({ ...grado, titulo_tesis: e.target.value })} rows={2} placeholder="Opcional" style={{ resize: 'none' }} />
            </div>

            <div>
              <label className="text-xs text-zinc-500 block mb-1">Menciones</label>
              <input value={grado.menciones} onChange={(e) => setGrado({ ...grado, menciones: e.target.value })} placeholder="Cum laude, Mención honorífica…" />
            </div>
          </div>

          <button className="btn-primary w-full" onClick={enviarGrado} disabled={loading}>
            {loading ? '⏳ Enviando…' : '+ Enviar a cola de minado'}
          </button>
        </div>
      )}

      {/* ── Formulario Persona ── */}
      {seccion === 'persona' && (
        <div className="space-y-4 max-w-xl">
          <div className="grid grid-cols-1 gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Nombre *</label>
                <input value={persona.nombre} onChange={(e) => setPersona({ ...persona, nombre: e.target.value })} placeholder="Juan" />
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Apellido paterno *</label>
                <input value={persona.apellido_paterno} onChange={(e) => setPersona({ ...persona, apellido_paterno: e.target.value })} placeholder="García" />
              </div>
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Apellido materno</label>
              <input value={persona.apellido_materno} onChange={(e) => setPersona({ ...persona, apellido_materno: e.target.value })} placeholder="López" />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">CURP</label>
              <input value={persona.curp} onChange={(e) => setPersona({ ...persona, curp: e.target.value.toUpperCase() })} placeholder="GALO900101HQRRPN00" maxLength={18} />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Correo</label>
              <input type="email" value={persona.correo} onChange={(e) => setPersona({ ...persona, correo: e.target.value })} placeholder="juan@ejemplo.com" />
            </div>
          </div>
          <button className="btn-primary w-full" onClick={enviarPersona} disabled={loading}>
            {loading ? '⏳ Guardando…' : '+ Registrar persona'}
          </button>
        </div>
      )}

      {/* ── Formulario Institución ── */}
      {seccion === 'institucion' && (
        <div className="space-y-4 max-w-xl">
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Nombre *</label>
              <input value={inst.nombre} onChange={(e) => setInst({ ...inst, nombre: e.target.value })} placeholder="Universidad Autónoma de Querétaro" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-zinc-500 block mb-1">País</label>
                <input value={inst.pais} onChange={(e) => setInst({ ...inst, pais: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Estado</label>
                <input value={inst.estado} onChange={(e) => setInst({ ...inst, estado: e.target.value })} placeholder="Querétaro" />
              </div>
            </div>
          </div>
          <button className="btn-primary w-full" onClick={enviarInstitucion} disabled={loading}>
            {loading ? '⏳ Guardando…' : '+ Registrar institución'}
          </button>
        </div>
      )}

      {/* ── Formulario Programa ── */}
      {seccion === 'programa' && (
        <div className="space-y-4 max-w-xl">
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Nombre del programa *</label>
              <input value={prog.nombre} onChange={(e) => setProg({ ...prog, nombre: e.target.value })} placeholder="Ingeniería en Sistemas Computacionales" />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Nivel *</label>
              <select value={prog.nivel_grado_id} onChange={(e) => setProg({ ...prog, nivel_grado_id: e.target.value })}>
                <option value="">— Seleccionar nivel —</option>
                {niveles.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}
              </select>
            </div>
          </div>
          <button className="btn-primary w-full" onClick={enviarPrograma} disabled={loading}>
            {loading ? '⏳ Guardando…' : '+ Registrar programa'}
          </button>
        </div>
      )}
    </div>
  )
}

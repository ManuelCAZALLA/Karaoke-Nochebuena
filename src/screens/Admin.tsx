import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  deactivateParticipant,
  deletePerformance,
  deleteSong,
  finalizeRoom,
  movePerformance,
  revealPerformance,
  renameParticipant,
  savePerformance,
  saveSong,
  shufflePendingPerformances,
  setPerformanceStatus,
  setPhase,
} from '../lib/actions'
import { friendlyError, statusLabel, typeIcon, typeLabel } from '../lib/utils'
import type {
  Participant,
  Performance,
  PerformanceType,
  Room,
  Song,
  WithId,
} from '../types'
import { useCollection, useDoc } from '../hooks/useFirestore'
import { useCountdown } from '../hooks/useCountdown'
import { Badge, Button, Card, ConnectionBadge, Field, Screen, Title, inputClass } from '../ui'
import { CountdownOverlay } from './CountdownOverlay'

type Tab = 'actuaciones' | 'participantes' | 'canciones'

interface PerfDraft {
  id?: string
  type: PerformanceType
  songId: string
  participantIds: string[]
  challenge: string
}

interface SongDraft {
  id?: string
  title: string
  artist: string
  notes: string
  url: string
}

const emptySong: SongDraft = { title: '', artist: '', notes: '', url: '' }

export function Admin({ roomId, uid, onExit }: { roomId: string; uid: string; onExit: () => void }) {
  const roomState = useDoc<Room>(`rooms/${roomId}`)
  const participants = useCollection<Participant>(`rooms/${roomId}/participants`)
  const songs = useCollection<Song>(`rooms/${roomId}/songs`)
  const performances = useCollection<Performance>(`rooms/${roomId}/performances`, 'order')

  const [tab, setTab] = useState<Tab>('actuaciones')
  const [perfDraft, setPerfDraft] = useState<PerfDraft | null>(null)
  const [songDraft, setSongDraft] = useState<SongDraft | null>(null)
  const [nameDrafts, setNameDrafts] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const room = roomState.data
  const isAdmin = room?.adminUid === uid
  const live = room?.phase === 'live'
  const nextPending = performances.docs.find((p) => p.status === 'pending') ?? null
  const countdown = useCountdown(room ?? null)
  const joinUrl = `${window.location.origin}/join/${roomId}`

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  if (roomState.loading && !room) {
    return (
      <Screen>
        <Title>Cargando sala…</Title>
      </Screen>
    )
  }

  if (!room || !isAdmin) {
    return (
      <Screen>
        <Title subtitle="Esta zona es solo de Papá Noel">🔒 Panel privado</Title>
        <Card className="space-y-4 text-center">
          <p className="text-sm text-noel-green/80">
            {room ? 'Este móvil no es el administrador de la sala.' : 'No se ha encontrado la sala.'}
          </p>
          <Button full variant="ghost" onClick={onExit}>
            Volver al inicio
          </Button>
        </Card>
      </Screen>
    )
  }

  function openPerfDraft(performance?: WithId<Performance>) {
    setPerfDraft(
      performance
        ? {
            id: performance.id,
            type: performance.type,
            songId: performance.songId ?? '',
            participantIds: performance.participantIds,
            challenge: performance.challenge ?? '',
          }
        : {
            type: 'solo',
            songId: '',
            participantIds: [],
            challenge: '',
          },
    )
  }

  function submitPerfDraft() {
    if (!perfDraft) return
    const song = songs.docs.find((s) => s.id === perfDraft.songId)
    const order = perfDraft.id
      ? (performances.docs.find((p) => p.id === perfDraft.id)?.order ?? performances.docs.length + 1)
      : performances.docs.length + 1
    void run(async () => {
      await savePerformance(
        roomId,
        {
          type: perfDraft.type,
          songId: song?.id ?? null,
          songTitle: song?.title ?? null,
          songArtist: song?.artist ?? null,
          songUrl: song?.url ?? null,
          participantIds: perfDraft.participantIds,
          challenge: perfDraft.challenge,
          order,
        },
        perfDraft.id,
      )
      setPerfDraft(null)
    })
  }

  function submitSongDraft() {
    if (!songDraft) return
    void run(async () => {
      await saveSong(roomId, songDraft, songDraft.id)
      setSongDraft(null)
    })
  }

  const statusForRoom = () => {
    if (room.phase === 'finished') return 'Concurso finalizado'
    if (live) return nextPending ? 'Hay actuaciones pendientes' : 'No quedan actuaciones pendientes'
    if (room.phase === 'lobby') return 'Sala de espera abierta'
    return 'Preparando el concurso'
  }

  return (
    <Screen wide>
      <div className="mb-4 flex items-center justify-between gap-2">
        <ConnectionBadge fromCache={roomState.fromCache || participants.fromCache} error={roomState.error} />
        <button onClick={onExit} className="text-xs font-bold text-white/80 underline">
          Salir
        </button>
      </div>

      <Title subtitle={room.name}>🎅 Panel de Papá Noel</Title>

      <Card className="mb-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-noel-green/60">Código de acceso</p>
            <p className="text-2xl font-black tracking-[0.25em] text-noel-red">{room.accessCode}</p>
            <p className="mt-1 text-xs text-noel-green/60">{statusForRoom()}</p>
          </div>
          <div className="rounded-2xl bg-white p-2">
            <QRCodeSVG value={joinUrl} size={108} bgColor="#ffffff" fgColor="#14532d" />
          </div>
        </div>
        <Button
          variant="ghost"
          full
          onClick={() => void navigator.clipboard?.writeText(joinUrl)}
        >
          📋 Copiar enlace para compartir
        </Button>

        {room.phase === 'config' && (
          <Button full disabled={busy} onClick={() => void run(() => setPhase(roomId, 'lobby'))}>
            🚪 Abrir sala de espera
          </Button>
        )}
        {room.phase === 'lobby' && (
          <Button full disabled={busy} onClick={() => void run(() => setPhase(roomId, 'live'))}>
            ▶️ ¡Empezar el concurso!
          </Button>
        )}
        {live && (
          <Button
            full
            variant="gold"
            disabled={busy || !nextPending}
            onClick={() => nextPending && void run(() => revealPerformance(roomId, nextPending.id))}
          >
            🎁 SIGUIENTE ACTUACIÓN
          </Button>
        )}
        {room.phase !== 'finished' && (
          <button
            className="w-full text-center text-xs font-bold text-noel-green/60 underline"
            onClick={() => {
              if (window.confirm('¿Terminar el concurso? La sala pasará a ser de solo lectura.')) {
                void run(() => finalizeRoom(roomId))
              }
            }}
          >
            Finalizar concurso
          </button>
        )}
      </Card>

      {error && <p className="mb-4 rounded-2xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="mb-4 flex gap-2">
        {(['actuaciones', 'participantes', 'canciones'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-2xl px-2 py-2 text-xs font-bold capitalize ${
              tab === t ? 'bg-noel-gold text-noel-green' : 'bg-white/15 text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'actuaciones' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <Button
              full
              variant="gold"
              disabled={room.phase === 'finished'}
              onClick={() => openPerfDraft()}
            >
              ➕ Añadir actuación
            </Button>
            <Button
              variant="ghost"
              disabled={busy || room.phase === 'finished' || nextPending === null || performances.docs.filter((p) => p.status === 'pending').length < 2}
              onClick={() =>
                void run(() =>
                  shufflePendingPerformances(
                    roomId,
                    performances.docs.filter((p) => p.status === 'pending'),
                  ),
                )
              }
            >
              🎲 Mezclar
            </Button>
          </div>

          {perfDraft && (
            <Card className="space-y-3">
              <p className="font-black text-noel-green">
                {perfDraft.id ? 'Editar actuación' : 'Nueva actuación'}
              </p>
              <Field label="Tipo">
                <select
                  className={inputClass}
                  value={perfDraft.type}
                  onChange={(e) => setPerfDraft({ ...perfDraft, type: e.target.value as PerformanceType })}
                >
                  <option value="solo">Solista</option>
                  <option value="duo">Dúo</option>
                  <option value="group">Grupo</option>
                  <option value="challenge">Reto musical</option>
                  <option value="joke">Chiste (sin cantar)</option>
                </select>
              </Field>
              {!['challenge', 'joke'].includes(perfDraft.type) && (
                <Field label="Canción">
                  <select
                    className={inputClass}
                    value={perfDraft.songId}
                    onChange={(e) => setPerfDraft({ ...perfDraft, songId: e.target.value })}
                  >
                    <option value="">— Sin canción —</option>
                    {songs.docs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} · {s.artist}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label="Participantes">
                <div className="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto rounded-2xl border border-slate-200 p-2">
                  {participants.docs
                    .filter((p) => p.active)
                    .map((p) => (
                      <label key={p.id} className="flex items-center gap-1 text-sm text-noel-green">
                        <input
                          type="checkbox"
                          checked={perfDraft.participantIds.includes(p.id)}
                          onChange={(e) =>
                            setPerfDraft({
                              ...perfDraft,
                              participantIds: e.target.checked
                                ? [...perfDraft.participantIds, p.id]
                                : perfDraft.participantIds.filter((id) => id !== p.id),
                            })
                          }
                        />
                        <span className="truncate">{p.name}</span>
                      </label>
                    ))}
                </div>
              </Field>
              <Field
                label={
                  perfDraft.type === 'joke'
                    ? 'Tema del chiste (opcional)'
                    : 'Reto / detalle (obligatorio si es Reto musical)'
                }
              >
                <input
                  className={inputClass}
                  value={perfDraft.challenge}
                  onChange={(e) => setPerfDraft({ ...perfDraft, challenge: e.target.value })}
                  placeholder={
                    perfDraft.type === 'joke'
                      ? 'Un chiste navideño…'
                      : 'Cantar con voz de ópera…'
                  }
                />
              </Field>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setPerfDraft(null)}>
                  Cancelar
                </Button>
                <Button full disabled={busy} onClick={submitPerfDraft}>
                  Guardar
                </Button>
              </div>
            </Card>
          )}

          {performances.docs.map((p, index) => {
            const names = p.participantIds
              .map((id) => participants.docs.find((x) => x.id === id)?.name ?? '?')
              .join(' + ')
            const songUrl = p.songUrl ?? songs.docs.find((s) => s.id === p.songId)?.url ?? null
            return (
              <Card key={p.id} className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-black text-noel-green">
                      {p.order}. {typeIcon[p.type]} {typeLabel[p.type]}
                    </p>
                    <p className="text-sm text-noel-green/80">{names}</p>
                    {(p.songTitle || p.challenge) && (
                      <p className="text-xs text-noel-green/60">
                        {p.songTitle ? `“${p.songTitle}” · ${p.songArtist}` : ''}
                        {p.challenge ? ` 🎩 ${p.challenge}` : ''}
                      </p>
                    )}
                    {songUrl && (
                      <a
                        href={songUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-xs font-bold text-noel-red underline"
                      >
                        🔗 Abrir canción
                      </a>
                    )}
                  </div>
                  <Badge tone={p.status === 'inProgress' ? 'gold' : p.status === 'finished' ? 'green' : 'gray'}>
                    {statusLabel[p.status]}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button variant="danger" disabled={busy || index === 0} onClick={() => void run(() => movePerformance(roomId, p, performances.docs[index - 1]))}>
                    ↑
                  </Button>
                  <Button variant="danger" disabled={busy || index === performances.docs.length - 1} onClick={() => void run(() => movePerformance(roomId, p, performances.docs[index + 1]))}>
                    ↓
                  </Button>
                  <Button variant="danger" disabled={busy} onClick={() => openPerfDraft(p)}>
                    Editar
                  </Button>
                  {p.status === 'pending' && (
                    <Button
                      variant="gold"
                      disabled={busy}
                      onClick={() => void run(() => revealPerformance(roomId, p.id))}
                    >
                      Revelar
                    </Button>
                  )}
                  {p.status === 'revealed' && (
                    <Button disabled={busy} onClick={() => void run(() => setPerformanceStatus(roomId, p.id, 'inProgress'))}>
                      Iniciar
                    </Button>
                  )}
                  {p.status === 'inProgress' && (
                    <Button variant="gold" disabled={busy} onClick={() => void run(() => setPerformanceStatus(roomId, p.id, 'finished'))}>
                      Finalizar
                    </Button>
                  )}
                  {!['finished', 'skipped'].includes(p.status) && (
                    <Button variant="danger" disabled={busy} onClick={() => void run(() => setPerformanceStatus(roomId, p.id, 'skipped'))}>
                      Saltar
                    </Button>
                  )}
                  <Button variant="danger" disabled={busy} onClick={() => void run(() => deletePerformance(roomId, p.id))}>
                    Borrar
                  </Button>
                </div>
              </Card>
            )
          })}
          {performances.docs.length === 0 && (
            <p className="text-center text-sm text-white/70">Todavía no hay actuaciones.</p>
          )}
        </div>
      )}

      {tab === 'participantes' && (
        <div className="space-y-3">
          <Card>
            <p className="text-sm text-noel-green/80">
              Comparte el QR para que entren. Aquí puedes corregir apodos y dar de baja antes de
              empezar.
            </p>
          </Card>
          {participants.docs.map((p) => (
            <Card key={p.id} className="flex flex-wrap items-center gap-2">
              <input
                className={`${inputClass} flex-1`}
                value={nameDrafts[p.id] ?? p.name}
                disabled={!p.active || room.phase !== 'lobby'}
                onChange={(e) => setNameDrafts({ ...nameDrafts, [p.id]: e.target.value })}
              />
              {p.active ? (
                <>
                  <Button
                    variant="danger"
                    disabled={busy || room.phase !== 'lobby'}
                    onClick={() =>
                      void run(async () => {
                        await renameParticipant(roomId, p.id, nameDrafts[p.id] ?? p.name)
                        setNameDrafts({ ...nameDrafts, [p.id]: '' })
                      })
                    }
                  >
                    Guardar
                  </Button>
                  <Button
                    variant="danger"
                    disabled={busy || room.phase !== 'lobby'}
                    onClick={() => void run(() => deactivateParticipant(roomId, p.id))}
                  >
                    Dar de baja
                  </Button>
                </>
              ) : (
                <Badge tone="gray">De baja</Badge>
              )}
            </Card>
          ))}
          <p className="text-center text-sm text-white/70">
            {participants.docs.filter((p) => p.active).length} participantes activos
          </p>
        </div>
      )}

      {tab === 'canciones' && (
        <div className="space-y-3">
          <Button full variant="gold" onClick={() => setSongDraft(emptySong)}>
            ➕ Añadir canción
          </Button>
          {songDraft && (
            <Card className="space-y-3">
              <Field label="Título">
                <input
                  className={inputClass}
                  value={songDraft.title}
                  onChange={(e) => setSongDraft({ ...songDraft, title: e.target.value })}
                />
              </Field>
              <Field label="Artista">
                <input
                  className={inputClass}
                  value={songDraft.artist}
                  onChange={(e) => setSongDraft({ ...songDraft, artist: e.target.value })}
                />
              </Field>
              <Field label="Enlace (YouTube, etc., opcional)">
                <input
                  className={inputClass}
                  type="url"
                  value={songDraft.url}
                  onChange={(e) => setSongDraft({ ...songDraft, url: e.target.value })}
                  placeholder="https://..."
                />
              </Field>
              <Field label="Observaciones (opcional)">
                <input
                  className={inputClass}
                  value={songDraft.notes}
                  onChange={(e) => setSongDraft({ ...songDraft, notes: e.target.value })}
                />
              </Field>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setSongDraft(null)}>
                  Cancelar
                </Button>
                <Button full disabled={busy} onClick={submitSongDraft}>
                  Guardar
                </Button>
              </div>
            </Card>
          )}
          {songs.docs.map((s) => (
            <Card key={s.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-bold text-noel-green">{s.title}</p>
                <p className="truncate text-xs text-noel-green/60">{s.artist}</p>
                {s.url && (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate text-xs font-bold text-noel-red underline"
                  >
                    🔗 Abrir enlace
                  </a>
                )}
                {s.notes && <p className="truncate text-xs text-noel-green/50">{s.notes}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => setSongDraft({ ...s, url: s.url ?? '' })}
                >
                  Editar
                </Button>
                <Button variant="danger" disabled={busy} onClick={() => void run(() => deleteSong(roomId, s.id))}>
                  Borrar
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {countdown && (
        <CountdownOverlay
          countdown={countdown}
          performance={
            performances.docs.find((p) => p.id === countdown.performanceId) ?? null
          }
          participants={participants.docs}
        />
      )}
    </Screen>
  )
}

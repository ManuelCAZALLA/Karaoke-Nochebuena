import type { Participant, Performance, Room, WithId } from '../types'
import { useCollection, useDoc } from '../hooks/useFirestore'
import { useCountdown } from '../hooks/useCountdown'
import { statusLabel, typeIcon, typeLabel } from '../lib/utils'
import { Badge, Button, Card, ConnectionBadge, Screen, Title } from '../ui'
import { CountdownOverlay } from './CountdownOverlay'
import { JoinRoom } from './JoinRoom'

function PerformanceCard({
  performance,
  participants,
}: {
  performance: WithId<Performance>
  participants: WithId<Participant>[]
}) {
  const names = performance.participantIds
    .map((id) => participants.find((p) => p.id === id)?.name ?? 'Participante')
    .join(' + ')

  return (
    <Card className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="font-black text-noel-green">
          {typeIcon[performance.type]} {typeLabel[performance.type]}
        </p>
        <Badge tone={performance.status === 'inProgress' ? 'gold' : performance.status === 'finished' ? 'green' : 'gray'}>
          {statusLabel[performance.status]}
        </Badge>
      </div>
      <p className="text-lg font-bold text-noel-red">{names}</p>
      {performance.songTitle && (
        <p className="text-sm text-noel-green/80">
          🎵 “{performance.songTitle}” · {performance.songArtist}
        </p>
      )}
      {performance.challenge && (
        <p className="text-sm text-noel-green/80">🎩 {performance.challenge}</p>
      )}
    </Card>
  )
}

export function ParticipantScreen({
  roomId,
  uid,
  onBack,
}: {
  roomId: string
  uid: string
  onBack: () => void
}) {
  const roomState = useDoc<Room>(`rooms/${roomId}`)
  const me = useDoc<Participant>(`rooms/${roomId}/participants/${uid}`)
  const participants = useCollection<Participant>(`rooms/${roomId}/participants`)
  const performances = useCollection<Performance>(`rooms/${roomId}/performances`, 'order')

  const room = roomState.data
  const countdown = useCountdown(room ?? null)
  const fromCache = roomState.fromCache || me.fromCache || participants.fromCache || performances.fromCache
  const error = roomState.error || me.error || performances.error

  if (!room) {
    return (
      <Screen>
        <Title>Cargando sala…</Title>
      </Screen>
    )
  }

  if (!me.data && !me.loading) {
    return (
      <JoinRoom
        roomId={roomId}
        roomName={room.name}
        onJoined={() => window.location.reload()}
      />
    )
  }

  const current = performances.docs.find((p) => p.id === room.currentPerformanceId)
  const mine = performances.docs.filter(
    (p) => p.participantIds.includes(uid) && p.status !== 'pending' && p.status !== 'skipped',
  )
  const pendingMine = performances.docs.filter(
    (p) => p.participantIds.includes(uid) && p.status === 'pending',
  ).length

  return (
    <Screen>
      <div className="mb-4 flex items-center justify-between gap-2">
        <ConnectionBadge fromCache={fromCache} error={error} />
        <button onClick={onBack} className="text-xs font-bold text-white/80 underline">
          Cambiar de sala
        </button>
      </div>

      <Title subtitle={`${room.name} · ${me.data?.name ?? ''}`}>
        🎄 Nochebuena de los Colmenero
      </Title>

      {error && <p className="mb-4 rounded-2xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {room.phase === 'config' && (
        <Card className="text-center">
          <p className="text-4xl">🎄</p>
          <p className="mt-3 font-bold text-noel-green">Papá Noel está preparando el concurso</p>
          <p className="mt-1 text-sm text-noel-green/70">Enseguida abrirá la sala de espera.</p>
        </Card>
      )}

      {room.phase === 'lobby' && (
        <Card className="space-y-3 text-center">
          <p className="text-4xl">🎅</p>
          <p className="font-bold text-noel-green">¡Ya estás dentro, {me.data?.name}!</p>
          <p className="text-sm text-noel-green/70">
            {participants.docs.filter((p) => p.active).length} participantes en la sala de espera.
          </p>
          <p className="text-sm text-noel-green/70">Espera a que empiece el concurso… 🎶</p>
        </Card>
      )}

      {room.phase === 'live' && (
        <div className="space-y-4">
          {current && current.status !== 'skipped' ? (
            <div>
              <p className="mb-2 text-center text-xs font-black uppercase tracking-widest text-noel-gold">
                ✨ Actuación en curso ✨
              </p>
              <PerformanceCard performance={current} participants={participants.docs} />
            </div>
          ) : (
            <Card className="text-center text-sm text-noel-green/70">
              El concurso ha empezado. ¡Atento a la siguiente actuación!
            </Card>
          )}

          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-wide text-white/90">
              Tus actuaciones
            </p>
            <div className="space-y-3">
              {mine.map((p) => (
                <PerformanceCard key={p.id} performance={p} participants={participants.docs} />
              ))}
              {mine.length === 0 && (
                <Card className="text-center text-sm text-noel-green/70">
                  Todavía no te han revelado ninguna actuación.
                </Card>
              )}
            </div>
            {pendingMine > 0 && (
              <p className="mt-3 text-center text-xs text-white/70">
                Te quedan {pendingMine} actuaciones por revelar 🎁
              </p>
            )}
          </div>
        </div>
      )}

      {room.phase === 'finished' && (
        <Card className="space-y-3 text-center">
          <p className="text-5xl">🎄</p>
          <p className="text-xl font-black text-noel-red">¡Fin del karaoke!</p>
          <p className="text-sm text-noel-green/70">
            ¡Gracias a todos por cantar! El resultado lo ha anunciado Papá Noel en persona. 🎅
          </p>
          <Button full variant="ghost" onClick={onBack}>
            Volver al inicio
          </Button>
        </Card>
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

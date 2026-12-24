import type { Participant, Performance, WithId } from '../types'
import { typeIcon, typeLabel } from '../lib/utils'
import type { ActiveCountdown } from '../hooks/useCountdown'

export function CountdownOverlay({
  countdown,
  performance,
  participants,
}: {
  countdown: ActiveCountdown
  performance: WithId<Performance> | null
  participants: WithId<Participant>[]
}) {
  const isShuffle = countdown.kind === 'shuffle'
  const names = performance
    ? performance.participantIds
        .map((id) => participants.find((p) => p.id === id)?.name ?? 'Participante')
        .join(' + ')
    : ''

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-noel-green/95 px-4 text-center text-white backdrop-blur">
      <div className="pop-in w-full max-w-sm">
        <div className="text-6xl">{isShuffle ? '🎲' : '🎁'}</div>
        <p className="mt-4 text-lg font-bold tracking-wide">
          {isShuffle ? 'MEZCLANDO EL ORDEN…' : '¡SIGUIENTE ACTUACIÓN!'}
        </p>
        <p className="mt-1 text-5xl font-black text-noel-gold pulse-glow">{countdown.count}</p>
        {isShuffle ? (
          <div className="mt-5 rounded-3xl bg-white/10 p-5 ring-1 ring-white/25">
            <p className="text-base font-bold">La suerte decidirá el orden 🎅</p>
            <p className="mt-1 text-sm text-white/75">¡Preparaos!</p>
          </div>
        ) : (
          <div className="mt-5 rounded-3xl bg-white/10 p-5 ring-1 ring-white/25">
            {performance && (
              <p className="text-sm text-white/75">
                {typeIcon[performance.type]} {typeLabel[performance.type]}
              </p>
            )}
            <p className="mt-2 text-2xl font-black">{names}</p>
            {performance?.songTitle && (
              <p className="mt-1 text-sm text-white/80">🎵 “{performance.songTitle}”</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

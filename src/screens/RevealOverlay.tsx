import { useEffect, useRef, useState } from 'react'
import type { Participant, Performance, WithId } from '../types'
import { typeIcon, typeLabel } from '../lib/utils'

export function RevealOverlay({
  performance,
  participants,
  onComplete,
}: {
  performance: WithId<Performance>
  participants: WithId<Participant>[]
  onComplete: () => void
}) {
  const [count, setCount] = useState(5)
  const done = useRef(false)

  useEffect(() => {
    if (count === 0) {
      if (!done.current) {
        done.current = true
        onComplete()
      }
      return
    }
    const timer = window.setTimeout(() => setCount((c) => c - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [count, onComplete])

  const names = performance.participantIds
    .map((id) => participants.find((p) => p.id === id)?.name ?? 'Participante')
    .join(' + ')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-noel-green/95 px-4 text-center text-white backdrop-blur">
      <div className="pop-in w-full max-w-sm">
        <div className="text-6xl">🎁</div>
        <p className="mt-4 text-lg font-bold tracking-wide">¡SIGUIENTE ACTUACIÓN!</p>
        <p className="mt-1 text-5xl font-black text-noel-gold pulse-glow">{count}</p>
        <div className="mt-5 rounded-3xl bg-white/10 p-5 ring-1 ring-white/25">
          <p className="text-sm text-white/75">
            {typeIcon[performance.type]} {typeLabel[performance.type]}
          </p>
          <p className="mt-2 text-2xl font-black">{names}</p>
        </div>
        <p className="mt-5 text-sm text-white/70">¡Preparaos! 🎅</p>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { toMillis } from '../lib/utils'
import type { Room } from '../types'

export interface ActiveCountdown {
  kind: 'reveal' | 'shuffle'
  performanceId: string | null
  count: number
}

const DURATION_SECONDS = 5

export function useCountdown(room: Room | null): ActiveCountdown | null {
  const startedAt = room ? toMillis(room.countdownStartedAt) : null
  const kind = room?.countdownKind ?? null
  const [dismissedKey, setDismissedKey] = useState<number | null>(null)
  const [count, setCount] = useState(DURATION_SECONDS)

  useEffect(() => {
    if (startedAt === null || !kind || dismissedKey === startedAt) return
    const tick = () => {
      const remaining = Math.max(
        0,
        DURATION_SECONDS - Math.floor((Date.now() - startedAt) / 1000),
      )
      setCount(remaining)
      if (remaining === 0) setDismissedKey(startedAt)
    }
    tick()
    const timer = window.setInterval(tick, 200)
    return () => window.clearInterval(timer)
  }, [startedAt, kind, dismissedKey])

  if (!room || !kind || startedAt === null || dismissedKey === startedAt || count <= 0) {
    return null
  }
  return { kind, performanceId: room.countdownPerformanceId ?? null, count }
}

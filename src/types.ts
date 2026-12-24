export type Phase = 'config' | 'lobby' | 'live' | 'finished'

export type PerformanceType = 'solo' | 'duo' | 'group' | 'challenge' | 'joke'

export type PerformanceStatus =
  | 'pending'
  | 'revealed'
  | 'inProgress'
  | 'finished'
  | 'skipped'

export interface Room {
  name: string
  accessCode: string
  adminUid: string
  phase: Phase
  currentPerformanceId: string | null
  countdownKind?: 'reveal' | 'shuffle' | null
  countdownPerformanceId?: string | null
  countdownStartedAt?: unknown
  createdAt?: unknown
}

export interface Participant {
  uid: string
  name: string
  nameKey: string
  joinedAt?: unknown
  active: boolean
}

export interface Song {
  title: string
  artist: string
  notes: string
  url: string
  createdAt?: unknown
}

export interface Performance {
  type: PerformanceType
  songId: string | null
  songTitle: string | null
  songArtist: string | null
  songUrl: string | null
  participantIds: string[]
  challenge: string | null
  order: number
  status: PerformanceStatus
  createdAt?: unknown
  completedAt?: unknown
}

export type WithId<T> = T & { id: string }

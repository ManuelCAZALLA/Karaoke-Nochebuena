import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { makeAccessCode, nameKeyOf } from './utils'
import type {
  Participant,
  PerformanceStatus,
  PerformanceType,
  Phase,
  Song,
} from '../types'

function requireUid() {
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('Todavía no estamos conectados. Espera un segundo.')
  return uid
}

const roomRef = (roomId: string) => doc(db, 'rooms', roomId)
const participantRef = (roomId: string, uid: string) =>
  doc(db, 'rooms', roomId, 'participants', uid)
const claimRef = (roomId: string, nameKey: string) =>
  doc(db, 'rooms', roomId, 'nameClaims', nameKey)
const songsCol = (roomId: string) => collection(db, 'rooms', roomId, 'songs')
const songRef = (roomId: string, songId: string) =>
  doc(db, 'rooms', roomId, 'songs', songId)
const performancesCol = (roomId: string) => collection(db, 'rooms', roomId, 'performances')
const performanceRef = (roomId: string, performanceId: string) =>
  doc(db, 'rooms', roomId, 'performances', performanceId)

export async function createRoom(name: string) {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Escribe el nombre del concurso')
  const roomId = doc(collection(db, 'rooms')).id
  await setDoc(roomRef(roomId), {
    name: trimmed,
    accessCode: makeAccessCode(),
    adminUid: requireUid(),
    phase: 'config' satisfies Phase,
    currentPerformanceId: null,
    createdAt: serverTimestamp(),
  })
  return roomId
}

export async function joinRoom(roomId: string, rawName: string) {
  const name = rawName.trim()
  if (name.length < 2) throw new Error('Escribe un apodo de al menos 2 letras')
  const uid = requireUid()

  const existing = await getDoc(participantRef(roomId, uid))
  if (existing.exists()) return

  const nameKey = nameKeyOf(name)
  await setDoc(claimRef(roomId, nameKey), { participantId: uid })
  await setDoc(participantRef(roomId, uid), {
    uid,
    name,
    nameKey,
    joinedAt: serverTimestamp(),
    active: true,
  } satisfies Participant)
}

export async function renameParticipant(roomId: string, uid: string, rawName: string) {
  const name = rawName.trim()
  if (name.length < 2) throw new Error('El apodo debe tener al menos 2 letras')
  const current = await getDoc(participantRef(roomId, uid))
  if (!current.exists()) return
  const oldKey = (current.data() as Participant).nameKey
  const newKey = nameKeyOf(name)

  if (oldKey !== newKey) {
    await setDoc(claimRef(roomId, newKey), { participantId: uid })
    await updateDoc(participantRef(roomId, uid), { name, nameKey: newKey })
    await deleteDoc(claimRef(roomId, oldKey))
  } else {
    await updateDoc(participantRef(roomId, uid), { name })
  }
}

export async function deactivateParticipant(roomId: string, uid: string) {
  const current = await getDoc(participantRef(roomId, uid))
  if (!current.exists()) return
  const { nameKey } = current.data() as Participant
  await updateDoc(participantRef(roomId, uid), { active: false })
  await deleteDoc(claimRef(roomId, nameKey))
}

export async function saveSong(
  roomId: string,
  values: Pick<Song, 'title' | 'artist' | 'notes' | 'url'>,
  songId?: string,
) {
  if (!values.title.trim() || !values.artist.trim()) {
    throw new Error('La canción necesita título e intérprete')
  }
  const data = {
    title: values.title.trim(),
    artist: values.artist.trim(),
    notes: values.notes.trim(),
    url: values.url.trim(),
  }
  if (songId) {
    await updateDoc(songRef(roomId, songId), data)
  } else {
    await setDoc(doc(songsCol(roomId)), { ...data, createdAt: serverTimestamp() })
  }
}

export async function deleteSong(roomId: string, songId: string) {
  await deleteDoc(songRef(roomId, songId))
}

export interface PerformanceInput {
  type: PerformanceType
  songId: string | null
  songTitle: string | null
  songArtist: string | null
  songUrl: string | null
  participantIds: string[]
  challenge: string | null
  order: number
}

export async function savePerformance(
  roomId: string,
  values: PerformanceInput,
  performanceId?: string,
) {
  if (values.participantIds.length === 0) {
    throw new Error('Elige al menos un participante')
  }
  if (values.type === 'challenge' && !values.challenge?.trim()) {
    throw new Error('Escribe en qué consiste el reto')
  }
  if (!['challenge', 'joke'].includes(values.type) && !values.songId) {
    throw new Error('Elige una canción (o marca la actuación como reto/chiste)')
  }
  const data = {
    ...values,
    challenge: values.challenge?.trim() || null,
  }
  if (performanceId) {
    await updateDoc(performanceRef(roomId, performanceId), data)
  } else {
    await setDoc(doc(performancesCol(roomId)), {
      ...data,
      status: 'pending' satisfies PerformanceStatus,
      createdAt: serverTimestamp(),
      completedAt: null,
    })
  }
}

export async function deletePerformance(roomId: string, performanceId: string) {
  await deleteDoc(performanceRef(roomId, performanceId))
}

export async function movePerformance(
  roomId: string,
  a: { id: string; order: number },
  b: { id: string; order: number },
) {
  const batch = writeBatch(db)
  batch.update(performanceRef(roomId, a.id), { order: b.order })
  batch.update(performanceRef(roomId, b.id), { order: a.order })
  await batch.commit()
}

export async function shufflePendingPerformances(
  roomId: string,
  pending: { id: string; order: number }[],
) {
  if (pending.length < 2) return
  const orders = pending.map((p) => p.order)
  const shuffled = [...pending]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  const batch = writeBatch(db)
  shuffled.forEach((p, index) => {
    batch.update(performanceRef(roomId, p.id), { order: orders[index] })
  })
  batch.update(roomRef(roomId), {
    countdownKind: 'shuffle',
    countdownPerformanceId: null,
    countdownStartedAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function setPhase(roomId: string, phase: Phase) {
  await updateDoc(roomRef(roomId), { phase })
}

export async function revealPerformance(roomId: string, performanceId: string) {
  const batch = writeBatch(db)
  batch.update(performanceRef(roomId, performanceId), { status: 'revealed' })
  batch.update(roomRef(roomId), {
    currentPerformanceId: performanceId,
    countdownKind: 'reveal',
    countdownPerformanceId: performanceId,
    countdownStartedAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function setPerformanceStatus(
  roomId: string,
  performanceId: string,
  status: PerformanceStatus,
) {
  await updateDoc(performanceRef(roomId, performanceId), {
    status,
    ...(status === 'finished' || status === 'skipped' ? { completedAt: serverTimestamp() } : {}),
  })
}

export async function finalizeRoom(roomId: string) {
  await updateDoc(roomRef(roomId), { phase: 'finished' satisfies Phase })
}

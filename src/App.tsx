import { useEffect, useState } from 'react'
import { ensureSignedIn, isFirebaseConfigured, watchAuth } from './lib/firebase'
import { useDoc } from './hooks/useFirestore'
import { useRoute } from './hooks/useRoute'
import type { Room } from './types'
import { Screen, Title } from './ui'
import { Admin } from './screens/Admin'
import { CreateRoom } from './screens/CreateRoom'
import { JoinRoom } from './screens/JoinRoom'
import { ParticipantScreen } from './screens/ParticipantScreen'
import { Setup } from './screens/Setup'
import { Welcome } from './screens/Welcome'

export default function App() {
  const { path, go } = useRoute()
  const [uid, setUid] = useState<string | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)

  const parts = path.split('/').filter(Boolean)
  const joinRoomId = parts[0] === 'join' ? parts[1] ?? null : null
  const joinRoom = useDoc<Room>(joinRoomId ? `rooms/${joinRoomId}` : null)

  useEffect(() => {
    if (!isFirebaseConfigured) return
    const unsubscribe = watchAuth((user) => setUid(user?.uid ?? null))
    ensureSignedIn().catch((error: unknown) => setAuthError(String(error)))
    return unsubscribe
  }, [])

  if (!isFirebaseConfigured) return <Setup />

  if (authError) {
    return (
      <Screen>
        <Title subtitle="Revisa que Authentication esté habilitado">No se pudo conectar 🔌</Title>
      </Screen>
    )
  }

  if (!uid) {
    return (
      <Screen>
        <Title subtitle="Preparando tu acceso anónimo…">Conectando 🎄</Title>
      </Screen>
    )
  }

  if (parts.length === 0) return <Welcome onCreate={() => go('/create')} />

  if (parts[0] === 'create') {
    return <CreateRoom onCreated={(id) => go(`/admin/${id}`)} onBack={() => go('/')} />
  }

  if (joinRoomId) {
    return (
      <JoinRoom
        roomId={joinRoomId}
        roomName={joinRoom.data?.name ?? 'Sala de karaoke'}
        onJoined={() => go(`/room/${joinRoomId}`)}
      />
    )
  }

  if (parts[0] === 'admin' && parts[1]) {
    return <Admin roomId={parts[1]} uid={uid} onExit={() => go('/')} />
  }

  if (parts[0] === 'room' && parts[1]) {
    return <ParticipantScreen roomId={parts[1]} uid={uid} onBack={() => go('/')} />
  }

  return <Welcome onCreate={() => go('/create')} />
}

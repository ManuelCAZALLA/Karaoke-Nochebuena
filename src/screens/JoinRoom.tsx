import { useState } from 'react'
import { joinRoom } from '../lib/actions'
import { friendlyError } from '../lib/utils'
import { Button, Card, Field, Screen, Title, inputClass } from '../ui'

export function JoinRoom({
  roomId,
  roomName,
  onJoined,
}: {
  roomId: string
  roomName: string
  onJoined: () => void
}) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await joinRoom(roomId, name)
      onJoined()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <Title subtitle={roomName || 'Cargando sala…'}>¡Bienvenido! 🎄</Title>
      <Card className="space-y-5">
        <p className="text-center text-sm text-noel-green/80">
          Escribe tu apodo para entrar en la sala de espera.
        </p>
        <Field label="Tu apodo">
          <input
            className={inputClass}
            value={name}
            maxLength={24}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="Por ejemplo: Tía Lucía"
          />
        </Field>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <Button full disabled={busy || name.trim().length < 2} onClick={submit}>
          {busy ? 'Entrando…' : 'Entrar en la sala 🎅'}
        </Button>
      </Card>
    </Screen>
  )
}

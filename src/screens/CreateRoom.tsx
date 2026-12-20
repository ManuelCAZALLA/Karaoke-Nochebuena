import { useState } from 'react'
import { createRoom } from '../lib/actions'
import { friendlyError } from '../lib/utils'
import { Button, Card, Field, Screen, Title, inputClass } from '../ui'

export function CreateRoom({
  onCreated,
  onBack,
}: {
  onCreated: (roomId: string) => void
  onBack: () => void
}) {
  const [name, setName] = useState('Nochebuena de los Colmenero')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      onCreated(await createRoom(name))
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <Title subtitle="Un nombre y ya está">Nueva partida 🎅</Title>
      <Card className="space-y-5">
        <Field label="Nombre del concurso">
          <input
            className={inputClass}
            value={name}
            maxLength={48}
            onChange={(e) => setName(e.target.value)}
            placeholder="Karaoke de la familia"
          />
        </Field>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onBack}>
            Volver
          </Button>
          <Button full disabled={busy} onClick={submit}>
            {busy ? 'Creando…' : 'Crear sala 🎄'}
          </Button>
        </div>
      </Card>
    </Screen>
  )
}

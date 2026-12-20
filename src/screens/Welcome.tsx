import { Button, Card, Screen, Title } from '../ui'

export function Welcome({ onCreate }: { onCreate: () => void }) {
  return (
    <Screen>
      <Title subtitle="La Nochebuena de los Colmenero">
        🎅 Karaoke familiar
      </Title>
      <Card className="space-y-4">
        <div className="text-center text-5xl">🎄🎶🎁</div>
        <p className="text-center text-sm leading-relaxed text-noel-green/80">
          Papá Noel organiza el concurso desde su móvil. La familia entra escaneando un QR, sin
          instalar nada.
        </p>
        <Button full variant="gold" onClick={onCreate}>
          Soy Papá Noel · Crear partida
        </Button>
        <p className="text-center text-xs text-noel-green/60">
          Familiares: esperad a que Papá Noel comparta el código QR.
        </p>
      </Card>
      <p className="mt-6 text-center text-xs text-white/60">
        La música la pone Papá Noel con su móvil y el altavoz Bluetooth.
      </p>
    </Screen>
  )
}

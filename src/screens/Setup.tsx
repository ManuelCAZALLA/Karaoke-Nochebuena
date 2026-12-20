import { Card, Screen, Title } from '../ui'

export function Setup() {
  return (
    <Screen wide>
      <Title subtitle="Falta conectar tu proyecto Firebase (solo la primera vez)">
        Configuración inicial 🎄
      </Title>
      <Card className="space-y-4 text-sm leading-relaxed text-noel-green/85">
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            Crea un proyecto en <b>Firebase Console</b> con el plan <b>Spark</b> (gratuito).
          </li>
          <li>
            En <b>Authentication → Sign-in method</b>, habilita <b>Anónimo</b>. No hace falta
            ningún correo ni contraseña.
          </li>
          <li>
            Crea la base de datos <b>Cloud Firestore</b> en la región <b>europe-southwest1</b>{' '}
            (Madrid).
          </li>
          <li>
            Copia <code className="rounded bg-slate-100 px-1">.env.example</code> a{' '}
            <code className="rounded bg-slate-100 px-1">.env.local</code> y pega los valores de
            «Configuración del proyecto → Tu app web».
          </li>
          <li>
            En <b>.firebaserc</b>, sustituye <code className="rounded bg-slate-100 px-1">TU-PROYECTO-ID</code>{' '}
            por el ID real.
          </li>
          <li>
            Ejecuta <code className="rounded bg-slate-100 px-1">npm run dev</code> y comprueba la
            app en el navegador.
          </li>
        </ol>
        <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900">
          Los valores de <code>firebaseConfig</code> son públicos: la protección está en{' '}
          <code>firestore.rules</code>. Antes de publicar:{' '}
          <code>npm run build &amp;&amp; firebase deploy</code>.
        </p>
      </Card>
    </Screen>
  )
}

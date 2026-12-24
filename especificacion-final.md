# 🎅 Karaoke de Papá Noel — especificación final v1.2

**Fecha:** 2026-12-19
**Documento vigente.** Sustituye a la spec original y a `revision-especificacion.md`.
**Principio:** lo más sencillo posible, 100 % gratuito, sin votos, sin puntuaciones, sin música en la web.

---

## 1. Qué es la app

Una herramienta para que Papá Noel organice el concurso desde su móvil y la familia entre desde un QR con el suyo.

La app **prepara, revela y secuencia las actuaciones**. El resultado se decide **a mano alzada y se anuncia verbalmente**: no hay votos, ni notas, ni clasificación en pantalla.

Papá Noel reproduce la música por su cuenta desde YouTube u otra app, con el móvil conectado al altavoz Bluetooth. La web **no reproduce, descarga ni enlaza música**.

### Fuera del MVP (lista cerrada)

Votos, puntuaciones, clasificación, reproductor, YouTube, Spotify, televisión, chat, IA, selección automática, registro con contraseña, servidor, Functions, servicios de pago, PWA, dominio propio.

---

## 2. Arquitectura

| Capa | Elección |
|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS, mobile-first |
| Hosting | Firebase Hosting (plan Spark, subdominio `web.app`) |
| Datos | Cloud Firestore en tiempo real, región `europe-southwest1` (Madrid) |
| Acceso | Firebase Auth: **sign-in anónimo para todos**. Quien crea la sala es su administrador; sin correos ni contraseñas |
| QR | Generado en el navegador; contenido = URL de la sala |
| Código | GitHub + Git; despliegue con `firebase deploy` |

Sin Cloud Functions, sin Cloud Storage, sin Realtime Database, sin SMS, sin servidor propio, sin servicios externos.

---

## 3. Usuarios

### Papá Noel (admin)
No necesita cuenta ni contraseña: al crear la partida se le asigna un UID anónimo que pasa a ser el dueño de la sala. Puede:

- Crear una partida con nombre y código de acceso.
- Compartir enlace y QR.
- Ver quién ha entrado, corregir apodos y dar de baja a alguien antes de empezar.
- Añadir, editar y borrar canciones.
- Crear solistas, dúos, grupos y retos.
- Asignar canciones a mano, fijar el orden o mezclar aleatoriamente las actuaciones pendientes.
- Revelar actuaciones con cuenta atrás de 5 s.
- Marcar cada actuación como iniciada, finalizada o saltada.
- Finalizar el concurso.

> Si Papá Noel borra los datos de su navegador o cambia de móvil, su UID anónimo desaparece y ya no podría administrar esa sala: tendría que crear otra. Es el coste de no tener cuentas; para una sola noche es suficiente.

### Familiares (participantes)
Entran con el QR o enlace, sin registro. Pueden:

- Escribir su apodo y entrar en la sala de espera.
- Ver si el concurso está en preparación, en marcha o terminado.
- Ver sus próximas actuaciones **cuando se revelan**, con canción, compañeros y reto.
- Ver sus canciones asignadas.
- Ver el estado de conexión.

No pueden cambiar datos generales, actuaciones ni el perfil de otros.

---

## 4. Modelo de datos (5 colecciones)

```
rooms/{roomId}
  name, accessCode (6 caracteres), adminUid,
  phase: 'config'|'lobby'|'live'|'finished',
  currentPerformanceId: string|null,
  createdAt

rooms/{roomId}/participants/{uid}     // uid = UID de Firebase Auth
  name, nameKey, joinedAt, active

rooms/{roomId}/nameClaims/{nameKey}   // nombre normalizado, sin acentos
  participantId

rooms/{roomId}/songs/{songId}
  title, artist, notes, createdAt

rooms/{roomId}/performances/{performanceId}
  type: 'solo'|'duo'|'group'|'challenge',
  songId|null, songTitle|null, songArtist|null,
  participantIds: [uid...],
  challenge: string|null,
  order: int,
  status: 'pending'|'revealed'|'inProgress'|'finished'|'skipped',
  createdAt, completedAt
```

`songTitle` y `songArtist` se copian al crear la actuación: es la única duplicación, y evita que borrar una canción rompa el historial.

**No existen** `votes`, `scores`, `settings`, `showDetails`, `openVotingPerformanceId`, `votingEnabled` ni `scoringEnabled`.

---

## 5. Estados y flujo

**Sala:** `config` → `lobby` → `live` → `finished` (solo lectura).

**Actuación:** `pending` → `revealed` → `inProgress` → `finished`; `skipped` desde cualquier estado previo.

**Revelación**

1. Papá Noel pulsa **SIGUIENTE ACTUACIÓN**.
2. En una sola escritura se marca `status='revealed'`, `room.currentPerformanceId` y `room.countdownStartedAt` (serverTimestamp).
3. **Todos los móviles** (admin y familia) muestran la misma cuenta atrás visual de 5 s calculada desde `countdownStartedAt`; al terminar desaparece y aparece la actuación revelada.
4. Al mezclar el orden, se escribe `countdownKind='shuffle'` y todos ven «Mezclando… 5…1»; el panel muestra el nuevo orden al acabar.
5. Papá Noel marca `inProgress` y después `finished`. Siempre decide cuándo pasar a la siguiente.

No hay temporizador de servidor ni escrituras extra al terminar el contador: cada móvil calcula el tiempo restante a partir del instante guardado.

**Alta de participante (2 escrituras)**

1. Crear `nameClaims/{nameKey}`. Si ya existe → «Ese apodo está en uso, elige otro».
2. Crear `participants/{uid}` con `active=true`. Las reglas comprueban que la claim es suya y que la sala está en `lobby`.

Solo se entra en `lobby`. El admin corrige apodos en `lobby` (editar participante + mover la claim) y da de baja con `active=false` + borrado de la claim.

---

## 6. Reglas de seguridad

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() { return request.auth != null; }
    function roomRef(r) { return /databases/$(database)/documents/rooms/$(r); }
    function claimRef(r, k) { return /databases/$(database)/documents/rooms/$(r)/nameClaims/$(k); }
    function isAdmin(r) { return signedIn() && get(roomRef(r)).data.adminUid == request.auth.uid; }

    match /rooms/{r} {
      allow read: if signedIn();
      allow create: if signedIn()
        && request.resource.data.adminUid == request.auth.uid
        && request.resource.data.phase == 'config'
        && request.resource.data.accessCode is string
        && request.resource.data.accessCode.size() == 6;
      allow update: if isAdmin(r)
        && resource.data.phase != 'finished'
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([
             'name','phase','currentPerformanceId',
             'countdownKind','countdownPerformanceId','countdownStartedAt'
           ]);
      allow delete: if false;

      match /participants/{uid} {
        allow read: if signedIn();
        allow create: if signedIn() && uid == request.auth.uid
          && get(roomRef(r)).data.phase == 'lobby'
          && get(claimRef(r, request.resource.data.nameKey)).data.participantId == request.auth.uid
          && request.resource.data.uid == request.auth.uid
          && request.resource.data.active == true;
        allow update: if isAdmin(r)
          && get(roomRef(r)).data.phase == 'lobby'
          && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['name','nameKey','active']);
        allow delete: if false;
      }

      match /nameClaims/{nameKey} {
        allow read: if false;
        allow create: if signedIn()
          && get(roomRef(r)).data.phase == 'lobby'
          && !exists(claimRef(r, nameKey))
          && request.resource.data.participantId == request.auth.uid;
        allow update: if false;
        allow delete: if signedIn()
          && get(roomRef(r)).data.phase == 'lobby'
          && (isAdmin(r) || resource.data.participantId == request.auth.uid);
      }

      match /songs/{songId} {
        allow read: if signedIn();
        allow write: if isAdmin(r) && get(roomRef(r)).data.phase in ['config','lobby','live'];
      }

      match /performances/{p} {
        allow read: if signedIn();
        allow write: if isAdmin(r) && get(roomRef(r)).data.phase in ['config','lobby','live'];
      }
    }
  }
}
```

**Pruebas en emulador antes de publicar**

1. Participante no escribe en `songs`, `performances` ni cambia la fase.
2. Participante no edita el perfil de otro.
3. Apodo duplicado → falla la claim.
4. Un participante de la sala no puede administrarla: su UID no coincide con `adminUid`.
5. Con la sala `finished`, toda escritura falla.

---

## 7. Pantallas (10)

1. Bienvenida
2. Crear partida
3. Entrar en partida
4. Sala de espera
5. Panel de administrador
6. Gestión de participantes
7. Gestión de canciones
8. Gestión de actuaciones
9. Revelación de actuación
10. Actuación en curso

Al finalizar, el panel muestra un cierre sencillo («¡Fin del karaoke! ¡Gracias a todos!») sin podio ni resultados.

**Identidad visual:** rojo navideño, verde oscuro, dorado, blanco cálido; tarjetas grandes, botones fáciles de pulsar, animación suave de revelación y cuenta atrás visual. Sin interfaz recargada.

---

## 8. Conectividad

Indicador de conexión, reconexión automática de Firestore y mensaje claro si se pierde Internet. Los cambios pendientes se marcan como **no sincronizados**; nunca se presentan como guardados. Sin promesa de sincronización sin red. Los recursos estáticos se sirven desde Hosting.

---

## 9. Plan de desarrollo (5 fases)

1. **Fundamentos:** repo, Vite + React + TS + Tailwind, proyecto Firebase, Hosting, Firestore, reglas, primera versión desplegada.
2. **Salas y participantes:** crear partida, QR, enlace, apodos únicos, sala de espera, tiempo real.
3. **Repertorio y actuaciones:** canciones, asignación manual, solistas, dúos, grupos, retos, orden.
4. **Motor del concurso:** siguiente actuación, cuenta atrás, revelación, inicio/fin/salto, finalizar sala.
5. **Pruebas y publicación:** Safari de iPhone, Chrome de Android, varios móviles a la vez, desconexión/reconexión, reglas en emulador, cuotas, despliegue definitivo.

---

## 10. Criterios de aceptación

1. Papá Noel crea una partida con un solo clic.
2. Los familiares entran escaneando el QR.
3. Cada familiar elige apodo; no se repiten dentro de la sala.
4. El admin añade, edita y borra canciones.
5. El admin asigna canciones manualmente.
6. Se crean solistas, dúos, grupos y retos musicales.
7. El admin fija, cambia o mezcla aleatoriamente el orden de las pendientes antes de empezar (o entre actuaciones).
8. «Siguiente actuación» muestra presentación y cuenta atrás de 5 s.
9. Los participantes ven sus actuaciones en cuanto se revelan.
10. El admin inicia, finaliza y salta actuaciones.
11. Los móviles reciben los cambios en tiempo real.
12. Funciona en Safari de iPhone y Chrome de Android.
13. Las reglas de Firestore están implementadas y probadas en emulador; solo el creador administra su sala.
14. La app está publicada en Firebase Hosting.
15. Todo funciona dentro del plan gratuito Spark.
16. No existe ninguna pantalla de votos, puntuación o clasificación; el resultado se decide verbalmente.
17. La app no reproduce ni enlaza música.

---

## 11. Cuotas Spark (verificado 19-12-2026)

| Producto | Gratuito |
|---|---|
| Firestore | 1 GiB, 50 000 lecturas/día, 20 000 escrituras/día, 10 GiB egress/mes |
| Hosting | 10 GB, 360 MB transferencia/día, SSL y `web.app` |
| Auth | Email/contraseña y anónimo sin coste |
| Functions / Storage / SMS | No disponibles en Spark → no usados |

Fuentes: https://firebase.google.com/pricing · https://cloud.google.com/firestore/pricing · https://firebase.google.com/docs/auth/limits

---

## 12. Para empezar a implementar

No hacen falta datos personales ni contraseñas. Solo el `firebaseConfig` público del proyecto, que se deja como placeholder hasta que tengas el proyecto creado. Para recuperar la administración en otro dispositivo más adelante, bastaría con cambiar el acceso anónimo por una cuenta de email; no afecta al modelo de datos.

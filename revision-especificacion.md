# Karaoke de Papá Noel — especificación simplificada v1.1

> **Documento histórico:** ya no es la spec vigente. La versión definitiva (sin votos ni puntuación) está en `especificacion-final.md`.

**Fecha:** 2026-12-19
**Principio rector:** lo más sencillo posible, 100 % gratuito, sin Functions ni servidor.
**Estado:** sustituye a la revisión anterior (v1.0 de este documento). La arquitectura, fases y exclusiones de la spec original se mantienen.

---

## 1. Decisiones para minimizar complejidad

| Decisión | Elección simple |
|---|---|
| Admin | Una cuenta de email/contraseña creada a mano en Firebase Console. Su email va escrito en las reglas; el doc de sala guarda `adminUid`. Sin `custom claims` (requieren Functions). |
| Participantes | **Sign-in anónimo** de Firebase Auth. No hay formulario de registro, contraseña ni verificación. |
| Identidad del participante | El ID del doc es el UID anónimo. Así las reglas saben quién vota sin consultas. |
| Entrada a la sala | Solo mientras la sala está en `lobby`. Sin llegadas tardías ni `acceptingJoiners`. |
| Nombres repetidos | Doc `nameClaims/{nombreNormalizado}`. El participante crea primero su claim y luego su perfil. Dos personas con el mismo nombre: la segunda claim falla. |
| Cambio de apodo | Solo lo corrige el admin, en `lobby`. El participante no edita su perfil después de entrar. |
| Revelación | El admin pulsa «SIGUIENTE ACTUACIÓN», ve la animación y cuenta atrás de 5 s **en su móvil**, y al terminar escribe `status='revealed'`. Un solo paso, sin `showDetails`. |
| Votos | Doc `votes/{uidDelVotante}` dentro de la actuación. Un voto por persona garantizado por el ID. |
| Clasificación | El panel del admin recalcula `scores` al cerrar cada votación. Los participantes solo leen. Empate = misma posición. |
| Canciones | Catálogo `songs` + copia de `songTitle`/`songArtist` en la actuación para no romper el historial si se borra una canción. |
| QR | Generado en el navegador con una librería pequeña; contenido = URL de la sala. Sin servicio externo. |
| Dominio | El gratuito `<proyecto>.web.app`. Sin dominio propio. |
| Despliegue | `firebase deploy` desde la CLI. GitHub Actions queda fuera del MVP. |
| PWA | Fuera del MVP (se puede añadir después sin tocar datos). |
| Región Firestore | `europe-southwest1` (Madrid), elegida al crear la BD (no se cambia después). |

**Resultado:** 6 colecciones en Firestore, 1 cuenta de admin, 1 proveedor anónimo, 0 Functions, 0 servidores, 0 servicios de pago.

---

## 2. Lo que se ha recortado frente a la propuesta anterior

| Recortado | Motivo |
|---|---|
| `performanceDetails/{id}` (doc privado separado) | Duplicaba escrituras y lecturas. La ocultación hasta la revelación se hace en la UI; las reglas siguen protegiendo las escrituras, que es lo relevante para el concurso. Un curioso con devtools podría anticiparse: aceptable en un juego familiar. |
| `showDetails` y la revelación en dos pasos | La cuenta atrás es local del admin; basta una escritura al final. |
| `settings/config` como doc separado | Se integran `scoringEnabled` y `accessCode` en `rooms/{id}`. Countdown fijo de 5 s en código. |
| `acceptingJoiners`, `allowLateJoiners`, `revealCountdownSeconds` | No se usan. |
| `nameClaims` con `getAfter()` + batch atómico | Dos escrituras secuenciales simples bastan: el ID de la claim ya garantiza unicidad. |
| Autogestión del apodo por el participante | Lo corrige el admin en `lobby`; evita el intercambio atómico de claims. |
| `songSnapshot` como mapa anidado | Dos campos planos en la actuación (`songTitle`, `songArtist`). |
| `App Check`, `Analytics`, dominio propio, PWA, CI | Gratuitos, pero innecesarios para la primera entrega. |

---

## 3. Lo que NO se recorta (seguridad mínima imprescindible)

Aunque el objetivo es simplicidad, estas cinco reglas se mantienen porque son baratas y evitan los fallos típicos:

1. Toda lectura/escritura exige `request.auth != null` (admin o anónimo).
2. Solo el admin de la sala (`adminUid == uid`) puede crear/modificar canciones, actuaciones, fases, votación y `scores`.
3. Un participante solo puede crear **su propio** perfil (`uid == auth.uid`) y **su propio** voto (`voterUid == auth.uid`).
4. El voto valida en reglas: puntuación entera 1-5, actuación `finished`, votación abierta, y **no pertenecer** a `participantIds`.
5. La sala `finished` es de solo lectura.

Consecuencia deliberada: los votos son legibles por cualquier participante de la sala (el doc lleva su UID y su nota). Es un concurso familiar, no un secreto profesional. Si se quisiera anonimato, son dos líneas más de reglas.

---

## 4. Modelo de datos (6 colecciones)

```
rooms/{roomId}
  name, accessCode (6 caracteres), adminUid,
  phase: 'config'|'lobby'|'live'|'finished',
  currentPerformanceId: string|null,
  openVotingPerformanceId: string|null,
  scoringEnabled: bool,
  createdAt

rooms/{roomId}/participants/{uid}          // uid = Firebase Auth UID
  name, nameKey, joinedAt, active

rooms/{roomId}/nameClaims/{nameKey}        // nameKey = nombre normalizado
  participantId

rooms/{roomId}/songs/{songId}
  title, artist, notes, createdAt

rooms/{roomId}/performances/{performanceId}
  type: 'solo'|'duo'|'group'|'challenge',
  songId|null, songTitle|null, songArtist|null,
  participantIds: [uid...], challenge|null,
  order: int,
  status: 'pending'|'revealed'|'inProgress'|'finished'|'skipped',
  votingEnabled: bool, createdAt, completedAt

rooms/{roomId}/performances/{performanceId}/votes/{voterUid}
  score: int, createdAt

rooms/{roomId}/scores/{participantId}
  totalScore, votesReceived, performancesCount, updatedAt
```

`adminUid` y `accessCode` son inmutables. El `songId` sirve para editar desde el catálogo; `songTitle`/`songArtist` se copian al crear la actuación y son los que se muestran.

---

## 5. Flujos

**Alta del participante (2 escrituras secuenciales)**

1. `nameClaims/{nameKey}` con `participantId = uid`. Si ya existe → mensaje «Ese apodo está en uso, elige otro».
2. `participants/{uid}` con nombre, `nameKey`, `joinedAt`, `active=true`. Las reglas comprueban que la claim es suya y que la sala está en `lobby`.

**Revelación**

`pending` → (admin pulsa, animación + 5 s en su móvil) → `revealed` → `inProgress` → `finished`.
El admin nunca pierde el control: solo él escribe el `status`.

**Votación**

1. Admin pone `openVotingPerformanceId = performanceId`.
2. Participante escribe `votes/{suUid}`; las reglas validan todo.
3. Admin cierra (`openVotingPerformanceId = null`) y recalcula `scores` leyendo los votos.
4. Admin puede revelar la siguiente actuación.

**Corrección de nombre (admin, en lobby)**

Actualizar `participants/{uid}` + crear claim nueva + borrar claim vieja. Si la nueva ya está ocupada, la claim falla y no se aplica nada.

**Baja de participante (admin, antes de empezar)**

`active=false` + borrar su claim. Se conserva el doc para no dejar huérfanos.

**Clasificación**

Orden por `totalScore` descendente; mismo `position` para empatados; columna secundaria `media = totalScore / performancesCount`. En dúos/grupos la nota se suma íntegra a cada participante, según la spec. Si una actuación tiene `votingEnabled=false`, aparece como «Sin votación» y no suma.

---

## 4.1. Reglas de seguridad (borrador simple)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() { return request.auth != null; }
    function roomRef(r) { return /databases/$(database)/documents/rooms/$(r); }
    function claimRef(r, k) { return /databases/$(database)/documents/rooms/$(r)/nameClaims/$(k); }
    function perfRef(r, p) { return /databases/$(database)/documents/rooms/$(r)/performances/$(p); }
    function isAdmin(r) { return signedIn() && get(roomRef(r)).data.adminUid == request.auth.uid; }
    function validScore(v) { return v is int && v >= 1 && v <= 5; }

    match /rooms/{r} {
      allow read: if signedIn();
      allow create: if signedIn()
        && request.auth.token.email == 'santa@ejemplo.com'   // ← cambiar
        && request.resource.data.adminUid == request.auth.uid
        && request.resource.data.phase == 'config'
        && request.resource.data.accessCode is string
        && request.resource.data.accessCode.size() == 6;
      allow update: if isAdmin(r)
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([
             'name','phase','currentPerformanceId','openVotingPerformanceId',
             'scoringEnabled'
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
          && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['name','nameKey','active']);
        allow delete: if false;
      }

      match /nameClaims/{nameKey} {
        allow read: if false;
        allow create: if signedIn()
          && !exists(claimRef(r, nameKey))
          && request.resource.data.participantId == request.auth.uid;
        allow update: if false;
        allow delete: if signedIn() && (isAdmin(r) || resource.data.participantId == request.auth.uid);
      }

      match /songs/{songId} {
        allow read: if signedIn();
        allow write: if isAdmin(r) && get(roomRef(r)).data.phase in ['config','lobby','live'];
      }

      match /performances/{p} {
        allow read: if signedIn();
        allow write: if isAdmin(r) && get(roomRef(r)).data.phase in ['config','lobby','live'];
      }

      match /performances/{p}/votes/{voterUid} {
        allow read: if signedIn();
        allow create: if signedIn()
          && voterUid == request.auth.uid
          && get(roomRef(r)).data.phase == 'live'
          && get(roomRef(r)).data.openVotingPerformanceId == p
          && get(perfRef(r, p)).data.status == 'finished'
          && get(perfRef(r, p)).data.votingEnabled == true
          && !get(perfRef(r, p)).data.participantIds.hasAny([request.auth.uid])
          && validScore(request.resource.data.score)
          && request.resource.data.keys().hasOnly(['score','createdAt','voterUid'])
          && request.resource.data.voterUid == request.auth.uid
          && request.resource.data.createdAt == request.time;
        allow update, delete: if false;
      }

      match /scores/{participantId} {
        allow read: if signedIn();
        allow write: if isAdmin(r) && get(roomRef(r)).data.phase in ['live','finished'];
      }
    }
  }
}
```

Antes de desplegar: probar en emulador los 6 casos críticos — voto duplicado, autovoto, voto cerrado, nota inválida, participante escribiendo en `songs`/`performances`, y admin escribiendo en `votes` ajenos.

---

## 5.1. Cuotas Spark verificadas (19-12-2026)

| Producto | Cuota gratuita |
|---|---|
| Firestore Standard | 1 GiB, 50 000 lecturas/día, 20 000 escrituras/día, 20 000 borrados/día, 10 GiB egress/mes. Una BD gratuita por proyecto. |
| Hosting | 10 GB almacenamiento, 360 MB transferencia/día, SSL y subdominio `web.app` gratis. |
| Authentication | Email/contraseña y anónimo sin coste. **Phone/SMS exige Blaze → no usar.** |
| Cloud Functions / Storage | No disponibles en Spark → no usar. |

Fuentes: https://firebase.google.com/pricing · https://cloud.google.com/firestore/pricing · https://firebase.google.com/docs/auth/limits

Consumo estimado para 12 móviles: < 2 000 lecturas y < 400 escrituras al día (2-4 % del cupo). Al superar una cuota, Firebase desactiva ese producto hasta el siguiente periodo; las de Firestore se reinician diariamente alrededor de medianoche (Pacífico).

---

## 6. Comprobación «todo gratuito»

- [x] Firebase Spark: Hosting + Firestore + Auth anónimo/email
- [x] Sin Cloud Functions, sin servidor, sin Cloud Storage, sin Realtime Database
- [x] Sin SMS ni proveedores de pago
- [x] Subdominio `web.app` (dominio propio opcional y gratuito, pero fuera del MVP)
- [x] GitHub público/privado gratuito; CLI de Firebase gratuita
- [x] QR generado en el cliente, sin API externa
- [x] Sin servicios de IA, YouTube, Spotify ni almacenamiento de canciones

Único dato que tendrás que proporcionar al implementar: el email real de Papá Noel para la regla de creación de sala (y la config web de Firebase, que se dejará como placeholder).

---

## 7. Criterios de aceptación añadidos

20. Un participante no puede escribir en `songs`, `performances`, `scores` ni cambiar la fase, aunque manipule la UI.
21. Voto duplicado, autovoto y voto cerrado fallan en reglas.
22. Solo el admin puede crear salas (email fijo en reglas).
23. Con la sala `finished`, toda escritura falla.
24. Las reglas pasan en el emulador antes del despliegue.

# 🎅 Karaoke de Papá Noel

MVP de karaoke familiar para Nochebuena. Papá Noel organiza desde su móvil; la familia entra con un QR. **Sin votos, sin puntuaciones, sin música en la web** (la reproduce Papá Noel desde YouTube u otra app con Bluetooth).

## Stack

React + TypeScript + Vite + Tailwind CSS + Firebase (Hosting, Firestore, Authentication anónima). Todo dentro del plan gratuito Spark. Sin Functions, sin servidor.

## Puesta en marcha

1. Crea un proyecto en [Firebase Console](https://console.firebase.google.com/) con plan **Spark**.
2. Activa **Authentication → Sign-in method → Anónimo**.
3. Crea **Cloud Firestore** en región `europe-southwest1` (Madrid).
4. Copia `.env.example` a `.env.local` y rellena los valores de *Configuración del proyecto → Tu app web*.
5. Sustituye `TU-PROYECTO-ID` en `.firebaserc` por el ID real.
6. Instala y arranca:

```bash
npm install
npm run dev
```

## Publicación

```bash
npm run build
firebase deploy
```

El enlace será `https://<proyecto>.web.app`. El QR se genera en el navegador y apunta a `/join/<roomId>`.

## Estructura

- `firestore.rules` — seguridad: solo el creador administra la sala; cada persona crea su apodo y entra solo en `lobby`.
- `src/lib/actions.ts` — operaciones de Firestore.
- `src/hooks/useFirestore.ts` — listeners en tiempo real.
- `src/screens/` — las 10 pantallas.
- `especificacion-final.md` — spec vigente.

## Pruebas recomendadas antes de Nochebuena

- Safari de iPhone y Chrome de Android.
- Varios móviles entrando a la vez con el mismo QR.
- Dos personas intentando ponerse el mismo apodo.
- Desconexión y reconexión: el indicador debe pasar a «Sin conexión».
- Verificar en Firebase Emulator que un participante no puede escribir en `songs` ni `performances`, y que nadie más que el admin cambia la fase de la sala.

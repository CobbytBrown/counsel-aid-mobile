# Counsel Aid — mobile app

The iOS and Android companion to the Counsel Aid web workspace. It is built with Expo (SDK 58), Expo Router and TypeScript.

The app is a native client for the **same** Supabase project and the **same** web API as the web app. It has no separate backend.

| Area | What it does | Talks to |
| --- | --- | --- |
| Account | Sign in/up, email-verification gate, password reset, profile, appearance, password change | Supabase Auth, `profiles` |
| Study & Learn | Persisted conversations, streaming answers, reasoning, attach up to 4 private documents, opt-in public legal web search, copy/save/regenerate, read aloud, dictation | `conversations`, `messages`, `POST /api/study-chat` |
| Moot Court | Ready-made or own problem, court/proceeding/party (shared `moot-rules`), typed or spoken hearing, timer, four-criterion assessment | `moot_sessions`, `POST /api/moot-chat`, `POST /api/moot-assess` |
| Library | Upload/download/delete private PDF, TXT or MD documents (up to 10 MB), browse and full-text search the approved knowledge library | `private-documents` storage, `user_documents`, `knowledge_documents`, `search_knowledge` |
| Voice | 16 kHz mono WAV dictation, spoken playback | `POST /api/transcribe`, `POST /api/speech` |

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and fill in the three values:
   - `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — the same as the web app's `VITE_SUPABASE_*`.
   - `EXPO_PUBLIC_API_URL` — the origin of the deployed web app. When you test against a local web dev server, use your computer's LAN address (for example `http://192.168.1.20:3000`), because `localhost` on a phone means the phone itself.
3. Make a development build. Voice recording, secure storage and the PDF reader use native modules, so **Expo Go is not enough**. Use one of:
   - `npx expo run:android` or `npx expo run:ios` (needs Android Studio or Xcode).
   - `npx eas-cli@latest build --profile development` (built in the cloud).
4. Start Metro with `npx expo start`, then open the app from the development build.

Before you commit, run the checks: `npx tsc --noEmit`, `npx expo lint` and `npx expo-doctor`.

## How it maps to the web app

- **Auth and privacy.** Sessions are stored in the device keychain or keystore (`src/lib/supabase.ts`). Every read and write runs under the user's own session, so the database's row-level security (RLS) keeps data owner-scoped. Administrator keys never ship in the app.
- **Server functions.** The web app's TanStack `createServerFn` calls are mirrored in `src/lib/data.ts` as direct Supabase queries that RLS protects. AI endpoints are called with `Authorization: Bearer <access token>`, which the web API already requires.
- **Shared rules.** `src/lib/shared/moot-rules.ts` and `account-rules.ts` are verbatim copies of the web app's `src/lib` files. Keep them in sync when the web rules change.
- **Database types.** `src/lib/database.types.ts` is a copy of the web app's `src/integrations/supabase/types.ts`.
- **PDF text.** PDF.js cannot run on Hermes, the app's JavaScript engine. So `useDocumentText` parses PDFs in a short-lived hidden WebView, using PDF.js 3.11.174 loaded from cdnjs. The output keeps the web app's `[Page n]` markers. TXT and MD files are decoded directly.
- **Streaming.** The AI SDK `useChat` hook runs over `expo/fetch` with the polyfills in `src/polyfills.ts`.

## Before release

- **Icons and splash screen.** Replace the Expo placeholder files in `assets/images` and `assets/expo.icon` with Counsel Aid artwork. The web logo PNGs were hosted on Lovable and are not in the repository. `public/favicon.png` is only 64×64.
- **Bundle identifiers.** Set the real values in `app.json` (`com.counselaid.app` is a placeholder).
- **Email links.** Verification and password-reset emails link to the web app, which confirms the address. The user then signs in on the phone.
- **Knowledge-editor uploads and approvals.** These stay on the web app. The mobile app is read-only for the shared library.

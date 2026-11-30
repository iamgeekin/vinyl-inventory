/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  /** Only for development: host:port of the Firestore emulator. */
  readonly VITE_FIRESTORE_EMULATOR?: string;
}

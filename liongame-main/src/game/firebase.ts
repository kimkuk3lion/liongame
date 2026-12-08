import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously, browserLocalPersistence, setPersistence } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';

export async function firebaseConnection() {
  const env = import.meta.env;
  const emulator = env.VITE_FIREBASE_EMULATORS === 'true';
  const projectId = emulator ? 'demo-liongame' : env.VITE_FIREBASE_PROJECT_ID;
  if (!projectId || (!emulator && (!env.VITE_FIREBASE_API_KEY || !env.VITE_FIREBASE_DATABASE_URL))) {
    throw new Error('Firebase 설정이 없습니다. .env.example과 MULTIPLAYER.md를 확인하세요.');
  }
  const app = initializeApp({ projectId,
    apiKey: emulator ? 'demo-key' : env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    databaseURL: emulator ? 'https://demo-liongame-default-rtdb.firebaseio.com' : env.VITE_FIREBASE_DATABASE_URL,
    appId: env.VITE_FIREBASE_APP_ID,
  });
  const auth = getAuth(app);
  const db = getDatabase(app);
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
  }
  await setPersistence(auth, browserLocalPersistence);
  await auth.authStateReady();
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
  return { db, uid: user.uid };
}

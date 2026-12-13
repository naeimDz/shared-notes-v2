'use client';

import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';

let cachedAuth: Auth | null = null;

/**
 * Tree-shaken, zero-persistence Firebase Auth helper loaded dynamically only on Google OAuth click.
 * Uses `inMemoryPersistence` + immediate `signOut` so 0 tokens remain in browser IndexedDB/localStorage,
 * and avoids bundling ~90KB of unused IndexedDB/iframe redirect managers from `getAuth()`.
 */
export async function signInWithGooglePopup(): Promise<{
  idToken: string;
  refreshToken: string;
}> {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_APP_ID,
  };

  if (!config.apiKey || !config.projectId) {
    throw new Error('Firebase web configuration is missing in .env.local');
  }

  const [
    { getApps, initializeApp },
    {
      browserPopupRedirectResolver,
      GoogleAuthProvider,
      initializeAuth,
      inMemoryPersistence,
      signInWithPopup,
      signOut,
    },
  ] = await Promise.all([import('firebase/app'), import('firebase/auth')]);

  const apps = getApps();
  const app: FirebaseApp = apps.length > 0 ? apps[0] : initializeApp(config);

  if (!cachedAuth) {
    cachedAuth = initializeAuth(app, {
      persistence: inMemoryPersistence,
    });
  }

  const provider = new GoogleAuthProvider();
  provider.addScope('profile');
  provider.addScope('email');

  const credential = await signInWithPopup(
    cachedAuth,
    provider,
    browserPopupRedirectResolver,
  );

  const idToken = await credential.user.getIdToken();
  const refreshToken = credential.user.refreshToken;

  // Wipe client memory immediately; HttpOnly server cookies own the session lifecycle.
  await signOut(cachedAuth);

  return { idToken, refreshToken };
}

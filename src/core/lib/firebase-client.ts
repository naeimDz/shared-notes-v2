'use client';

import type { FirebaseApp } from 'firebase/app';
import type {
  Auth,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';

interface InternalPopupAuth extends Auth {
  _popupRedirectResolver?: {
    _initialize?: (auth: Auth) => Promise<unknown>;
  };
}

interface GoogleAuthBundle {
  auth: Auth;
  browserPopupRedirectResolver: typeof browserPopupRedirectResolver;
  GoogleAuthProvider: typeof GoogleAuthProvider;
  signInWithPopup: typeof signInWithPopup;
  signOut: typeof signOut;
}

let bundlePromise: Promise<GoogleAuthBundle> | null = null;
let resolvedBundle: GoogleAuthBundle | null = null;

function readFirebaseWebConfig() {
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

  return config;
}

/**
 * Warms the lazy-loaded Firebase Auth client AND its cross-origin OAuth iframe on `/login`.
 *
 * Desktop Chrome triggers lazy `gapi` + `__/auth/iframe` initialization only on first
 * `signInWithPopup()` click because Firebase's `_shouldInitProactively` is false on desktop;
 * awaiting those external scripts inside the click expires transient user activation and
 * causes `auth/popup-blocked`. Pre-initializing here lets `window.open()` fire immediately.
 */
export function preloadGoogleAuth(): Promise<GoogleAuthBundle> {
  if (resolvedBundle) return Promise.resolve(resolvedBundle);
  if (bundlePromise) return bundlePromise;

  bundlePromise = (async () => {
    const config = readFirebaseWebConfig();
    const [
      { getApps, initializeApp },
      {
        browserPopupRedirectResolver: resolver,
        GoogleAuthProvider: Provider,
        initializeAuth,
        inMemoryPersistence,
        signInWithPopup: openPopup,
        signOut: fbSignOut,
      },
    ] = await Promise.all([import('firebase/app'), import('firebase/auth')]);

    const apps = getApps();
    const app: FirebaseApp = apps.length > 0 ? apps[0] : initializeApp(config);
    const auth = initializeAuth(app, {
      persistence: inMemoryPersistence,
      popupRedirectResolver: resolver,
    }) as InternalPopupAuth;

    // Warm the popup resolver iframe (gapi + __/auth/iframe) before the user clicks.
    await auth._popupRedirectResolver?._initialize?.(auth).catch(() => undefined);

    const bundle: GoogleAuthBundle = {
      auth,
      browserPopupRedirectResolver: resolver,
      GoogleAuthProvider: Provider,
      signInWithPopup: openPopup,
      signOut: fbSignOut,
    };
    resolvedBundle = bundle;
    return bundle;
  })().catch((err) => {
    bundlePromise = null;
    throw err;
  });

  return bundlePromise;
}

function runPopupSync(bundle: GoogleAuthBundle) {
  const provider = new bundle.GoogleAuthProvider();
  provider.addScope('profile');
  provider.addScope('email');

  return bundle.signInWithPopup(bundle.auth, provider);
}

/**
 * Triggers Google OAuth popup synchronously when pre-warmed, extracts tokens, and wipes
 * in-memory client auth state immediately so HttpOnly server cookies remain the single source of truth.
 */
export async function signInWithGooglePopup(): Promise<{
  idToken: string;
  refreshToken: string;
}> {
  const bundle = resolvedBundle ?? (await preloadGoogleAuth());

  let credential;
  try {
    credential = await runPopupSync(bundle);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'Browser blocked the Google sign-in popup. Please allow popups for this site or use Email/Password below.',
      );
    }
    throw error;
  }

  const idToken = await credential.user.getIdToken();
  const refreshToken = credential.user.refreshToken;

  await bundle.signOut(bundle.auth);
  return { idToken, refreshToken };
}

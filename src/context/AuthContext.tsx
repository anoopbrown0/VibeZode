import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, browserPopupRedirectResolver, googleProvider } from '../lib/firebase';

const REDIRECT_FLAG_KEY = 'vibezode_google_redirect_pending';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  authErrorCode: string | null;
  isTopLevel: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isTopLevelWindow(): boolean {
  try {
    return typeof window !== 'undefined' && window.self === window.top;
  } catch {
    return false;
  }
}

function getAuthErrorDetails(error: unknown): { code: string; message: string } {
  if (typeof error === 'object' && error !== null) {
    const code = 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
    const message = 'message' in error ? String((error as { message?: unknown }).message ?? '') : '';
    return { code, message };
  }
  return { code: '', message: String(error ?? '') };
}

function formatGoogleAuthError(code: string): string {
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  const suffix = code ? ` [${code}]` : '';
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${host}" is not authorized in Firebase Console → Authentication → Settings → Authorized domains.${suffix}`;
    case 'auth/operation-not-allowed':
      return `Google sign-in is currently disabled in Firebase Authentication settings.${suffix}`;
    case 'auth/popup-blocked':
      return `Sign-in popup was blocked by your browser. Allow popups for "${host}" or use redirect sign-in.${suffix}`;
    case 'auth/popup-closed-by-user':
      return `Sign-in popup closed before completing. Allow popups/cookies or open "${host}" in a regular browser tab.${suffix}`;
    case 'auth/operation-not-supported-in-this-environment':
      return `Google sign-in is not supported in this browser view. Open "${host}" in Chrome or Safari.${suffix}`;
    case 'auth/web-storage-unsupported':
      return `Browser storage or cookies are blocked. Enable cookies/site data for Google sign-in.${suffix}`;
    case 'auth/network-request-failed':
      return `Network error while connecting to Google sign-in. Check your connection or disable blockers.${suffix}`;
    case 'auth/user-disabled':
      return `This Google account has been disabled for this app.${suffix}`;
    case 'auth/disallowed-useragent':
      return `Google sign-in cannot run inside this in-app browser. Open "${host}" in Safari or Chrome.${suffix}`;
    case 'auth/account-exists-with-different-credential':
      return `An account already exists with this email using a different sign-in method.${suffix}`;
    case 'auth/missing-initial-state':
    case 'auth/no-auth-event':
      return `Sign-in session was blocked by browser storage/cookies on "${host}". Allow cookies/popups or try a regular Chrome/Safari tab.${suffix}`;
    case 'auth/internal-error':
      return `Google sign-in hit a browser popup error on "${host}". Allow popups/third-party cookies or open in a regular browser tab.${suffix}`;
    case 'auth/timeout':
      return `Google sign-in timed out. Please try again.${suffix}`;
    default:
      return code
        ? `Could not complete Google sign-in (${code}). Please try again.`
        : 'Could not complete Google sign-in. Please try again.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const signInInFlightRef = useRef(false);
  const isTopLevel = isTopLevelWindow();

  const clearAuthError = () => {
    setAuthError(null);
    setAuthErrorCode(null);
  };

  useEffect(() => {
    let active = true;

    // Only check redirect result if this tab explicitly initiated a redirect sign-in
    let redirectPending = false;
    try {
      redirectPending = sessionStorage.getItem(REDIRECT_FLAG_KEY) === '1';
      if (redirectPending) {
        sessionStorage.removeItem(REDIRECT_FLAG_KEY);
      }
    } catch {
      redirectPending = false;
    }

    if (redirectPending) {
      getRedirectResult(auth, browserPopupRedirectResolver)
        .then((result) => {
          if (!active) return;
          if (result?.user) {
            setUser(result.user);
            clearAuthError();
          }
        })
        .catch((error) => {
          if (!active) return;
          const { code, message } = getAuthErrorDetails(error);
          console.error('Google redirect result error:', { code, message });
          if (code !== 'auth/cancelled-popup-request') {
            setAuthErrorCode(code || 'unknown');
            setAuthError(formatGoogleAuthError(code));
          }
        });
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        if (!active) return;
        setUser(nextUser);
        if (nextUser) {
          clearAuthError();
        }
        setAuthReady(true);
      },
      (error) => {
        if (!active) return;
        const { code, message } = getAuthErrorDetails(error);
        console.error('Firebase auth state error:', { code, message });
        setAuthReady(true);
        if (code !== 'auth/cancelled-popup-request') {
          setAuthErrorCode(code || 'unknown');
          setAuthError(formatGoogleAuthError(code));
        }
      }
    );

    // Ensure Sign-in UI never stays stuck behind a loading placeholder if storage stalls on mobile
    const readyTimer = window.setTimeout(() => {
      if (active) setAuthReady(true);
    }, 3000);

    return () => {
      active = false;
      window.clearTimeout(readyTimer);
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    if (signInInFlightRef.current) return;
    signInInFlightRef.current = true;
    setSigningIn(true);
    clearAuthError();

    const startedAt = Date.now();
    // Guard against browsers (notably iOS Safari / in-app WebViews) swallowing the popup close event
    const stuckTimer = window.setTimeout(() => {
      if (signInInFlightRef.current) {
        signInInFlightRef.current = false;
        setSigningIn(false);
      }
    }, 45000);

    try {
      // Keep signInWithPopup as the direct synchronous call inside the user tap/click handler
      // so browsers treat it as user-initiated and never block it.
      const result = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      setUser(result.user);
      clearAuthError();
    } catch (error) {
      const { code, message } = getAuthErrorDetails(error);
      const elapsedMs = Date.now() - startedAt;
      console.error('Google sign-in error:', {
        code,
        message,
        elapsedMs,
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        isTopLevel: isTopLevelWindow(),
      });

      if (code === 'auth/cancelled-popup-request') {
        return;
      }

      // Only stay silent if the user likely closed the popup themselves after it opened (>1.5s)
      if (code === 'auth/popup-closed-by-user' && elapsedMs > 1500) {
        return;
      }

      setAuthErrorCode(code || 'unknown');
      setAuthError(formatGoogleAuthError(code));
    } finally {
      window.clearTimeout(stuckTimer);
      signInInFlightRef.current = false;
      setSigningIn(false);
    }
  };

  const signInWithGoogleRedirect = async () => {
    if (signInInFlightRef.current) return;
    signInInFlightRef.current = true;
    setSigningIn(true);
    clearAuthError();
    try {
      try {
        sessionStorage.setItem(REDIRECT_FLAG_KEY, '1');
      } catch {
        // ignore storage errors
      }
      await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
    } catch (error) {
      try {
        sessionStorage.removeItem(REDIRECT_FLAG_KEY);
      } catch {
        // ignore storage errors
      }
      const { code, message } = getAuthErrorDetails(error);
      console.error('Google redirect sign-in error:', { code, message });
      setAuthErrorCode(code || 'unknown');
      setAuthError(formatGoogleAuthError(code));
      signInInFlightRef.current = false;
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    clearAuthError();
    try {
      await signOut(auth);
      setUser(null);
    } catch (error) {
      const { code, message } = getAuthErrorDetails(error);
      console.error('Sign-out error:', { code, message });
      setAuthErrorCode(code || 'unknown');
      setAuthError('Could not sign out. Please try again.');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        authError,
        authErrorCode,
        isTopLevel,
        signInWithGoogle,
        signInWithGoogleRedirect,
        signOutUser,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

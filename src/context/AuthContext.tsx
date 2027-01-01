import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, browserPopupRedirectResolver, googleProvider } from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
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
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Google sign-in is blocked because "${host}" is not listed under Authorized domains in Firebase Authentication settings.`;
    case 'auth/operation-not-allowed':
      return 'Google sign-in is currently disabled in Firebase Authentication settings.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and click Sign in again.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Google sign-in is not supported in this browser view. Please open the site in Chrome or Safari and try again.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage or cookies are blocked. Please enable cookies/site data for Google sign-in.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Google sign-in. Check your connection or disable blockers and try again.';
    case 'auth/user-disabled':
      return 'This Google account has been disabled for this app.';
    case 'auth/disallowed-useragent':
      return 'Google sign-in cannot run inside this in-app browser. Please open the site in Safari or Chrome.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/missing-initial-state':
    case 'auth/no-auth-event':
      return 'Sign-in session was blocked by browser storage/cookies. Allow cookies and popups for this site, or open it in a regular Chrome/Safari tab and try again.';
    case 'auth/internal-error':
      return 'Google sign-in hit a browser popup error. Allow popups and third-party cookies for this site, or try opening in a regular Chrome/Safari tab.';
    case 'auth/timeout':
      return 'Google sign-in timed out. Please try again.';
    default:
      return code
        ? `Could not complete Google sign-in (${code}). Please try again.`
        : 'Could not complete Google sign-in. Please try again.';
  }
}

const IGNORED_AUTH_CODES = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const signInInFlightRef = useRef(false);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        if (!active) return;
        setUser(nextUser);
        if (nextUser) setAuthError(null);
        setAuthReady(true);
      },
      (error) => {
        if (!active) return;
        const { code, message } = getAuthErrorDetails(error);
        console.error('Firebase auth state error:', { code, message });
        setAuthReady(true);
        if (!IGNORED_AUTH_CODES.has(code)) {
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
    setAuthError(null);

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
      setAuthError(null);
    } catch (error) {
      const { code, message } = getAuthErrorDetails(error);
      console.error('Google sign-in error:', {
        code,
        message,
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        isTopLevel: isTopLevelWindow(),
      });

      if (IGNORED_AUTH_CODES.has(code)) {
        return;
      }

      setAuthError(formatGoogleAuthError(code));
    } finally {
      window.clearTimeout(stuckTimer);
      signInInFlightRef.current = false;
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      setUser(null);
    } catch (error) {
      const { code, message } = getAuthErrorDetails(error);
      console.error('Sign-out error:', { code, message });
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
        signInWithGoogle,
        signOutUser,
        clearAuthError: () => setAuthError(null),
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

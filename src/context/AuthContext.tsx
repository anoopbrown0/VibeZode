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
      return `Google sign-in is blocked because "${host}" is not authorized in Firebase Authentication settings.`;
    case 'auth/operation-not-allowed':
      return 'Google sign-in is currently disabled in Firebase Authentication settings.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site or open it in a new tab and try again.';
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
    case 'auth/internal-error':
      return 'Google sign-in encountered an internal browser error. Please allow third-party cookies/popups or try opening in Chrome/Safari.';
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
  const signInInFlightRef = useRef(false);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        if (!active) return;
        setUser(nextUser);
        setAuthReady(true);
      },
      (error) => {
        if (!active) return;
        const { code, message } = getAuthErrorDetails(error);
        console.error('Firebase auth state error:', { code, message });
        setAuthReady(true);
        setAuthError(formatGoogleAuthError(code));
      }
    );

    // Ensure Sign-in UI never stays stuck behind a loading placeholder if storage stalls on mobile
    const readyTimer = window.setTimeout(() => {
      if (active) setAuthReady(true);
    }, 3000);

    // Complete redirect sign-in on top-level windows (mobile/desktop/PWA fallback)
    if (isTopLevelWindow()) {
      void getRedirectResult(auth, browserPopupRedirectResolver)
        .then((result) => {
          if (!active || !result?.user) return;
          setUser(result.user);
          setAuthError(null);
          setAuthReady(true);
        })
        .catch((error) => {
          if (!active) return;
          const { code, message } = getAuthErrorDetails(error);
          if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
            return;
          }
          console.error('Google redirect sign-in error:', {
            code,
            message,
            origin: window.location.origin,
          });
          setAuthError(formatGoogleAuthError(code));
        });
    }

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

    try {
      // Keep signInWithPopup as the direct synchronous call inside the user tap/click handler
      // so Safari/iOS/Chrome treat it as a user-initiated popup.
      const result = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      setUser(result.user);
    } catch (error) {
      const { code, message } = getAuthErrorDetails(error);
      console.error('Google sign-in error:', {
        code,
        message,
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        isTopLevel: isTopLevelWindow(),
      });

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }

      if (
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment') &&
        isTopLevelWindow()
      ) {
        try {
          await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
          return;
        } catch (redirectError) {
          const redirectDetails = getAuthErrorDetails(redirectError);
          console.error('Google redirect fallback error:', {
            code: redirectDetails.code,
            message: redirectDetails.message,
            origin: typeof window !== 'undefined' ? window.location.origin : '',
          });
          setAuthError(formatGoogleAuthError(redirectDetails.code || code));
          return;
        }
      }

      setAuthError(formatGoogleAuthError(code));
    } finally {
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

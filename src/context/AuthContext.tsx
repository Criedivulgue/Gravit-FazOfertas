'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  clearCrossDomainAuthCookie,
  isProductionCitySubdomain,
  setCrossDomainAuthCookie,
} from '@/lib/auth/cross-domain';
import { auth, googleProvider } from '@/lib/firebase/client';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    name: string,
    email: string,
    password: string
  ) => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      console.warn('[Auth] Redirect result warning:', err);
    });

    let hasAttemptedSync = false;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          const token = await currentUser.getIdToken();
          setCrossDomainAuthCookie(token);
        } catch {
          // Ignora falha eventual ao sincronizar cookie SSO
        }
        setUser(currentUser);
        setLoading(false);
        return;
      }

      if (!hasAttemptedSync && isProductionCitySubdomain()) {
        hasAttemptedSync = true;
        try {
          const res = await fetch('/api/auth/sync', { method: 'POST' });
          if (res.ok) {
            const data = (await res.json()) as {
              authenticated?: boolean;
              customToken?: string;
            };
            if (data.authenticated && data.customToken) {
              await signInWithCustomToken(auth, data.customToken);
              return;
            }
          }
        } catch (err) {
          console.warn('[Auth] Erro na sincronização SSO:', err);
        }
      }

      setUser(null);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string }).code ?? '';
      // Fallback para mobile/Safari caso popup seja bloqueado
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw error;
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
    },
    []
  );

  const logout = useCallback(async () => {
    clearCrossDomainAuthCookie();
    await signOut(auth);
  }, []);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        logout,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de <AuthProvider>.');
  }
  return ctx;
}

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';
import { checkIsAdmin, syncUserProfile } from '../lib/firestoreService';
import type { UserProfile } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.email) {
        const emailIsAdmin = user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
        try {
          const [synced, adminFlag] = await Promise.all([
            syncUserProfile({
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || user.email.split('@')[0],
              photoURL: user.photoURL,
            }),
            checkIsAdmin(user.uid, user.email),
          ]);
          setProfile(synced);
          setIsAdmin(emailIsAdmin || adminFlag || synced.role === 'admin');
        } catch (err) {
          console.error('Failed to synchronize user profile:', err);
          setProfile({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || user.email.split('@')[0],
            photoURL: user.photoURL || '',
            role: emailIsAdmin ? 'admin' : 'owner',
          });
          setIsAdmin(emailIsAdmin);
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      console.error('Google Sign-In failed:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      const combined = `${code} ${msg}`;

      if (combined.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setAuthError(
          `This domain (${host}) is not authorized for Firebase Google Sign-In. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (combined.includes('operation-not-allowed')) {
        setAuthError(
          'Google Sign-In is not enabled in Firebase Authentication. Enable the Google provider in Firebase Console.'
        );
      } else if (combined.includes('popup-closed-by-user') || combined.includes('cancelled-popup-request')) {
        setAuthError('Sign-in popup was closed before completing.');
      } else if (combined.includes('popup-blocked')) {
        setAuthError('Popup was blocked by the browser. Please allow popups for this site and try again.');
      } else if (combined.includes('network-request-failed')) {
        setAuthError('Network error while connecting to Google Sign-In. Please check your connection and try again.');
      } else {
        const detail = code || msg;
        setAuthError(
          `Could not complete Google Sign-In (${detail}). Please try again.`
        );
      }
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        isAdmin,
        authReady,
        signingIn,
        authError,
        signInWithGoogle,
        logout,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

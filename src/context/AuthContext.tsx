import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  inMemoryPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';
import { checkIsAdmin, syncUserProfile } from '../lib/firestoreService';
import { validateAdultBirthDate } from '../lib/validation';
import type { UserProfile } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: (dateOfBirth: string) => Promise<void>;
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
  const pendingBirthDateRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && user.email) {
        const emailIsAdmin = user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
        const submittedDob = pendingBirthDateRef.current ?? undefined;
        pendingBirthDateRef.current = null;

        try {
          const [synced, adminFlag] = await Promise.all([
            syncUserProfile({
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || user.email.split('@')[0],
              photoURL: user.photoURL,
              dateOfBirth: submittedDob,
            }),
            checkIsAdmin(user.uid, user.email),
          ]);

          const dobCheck = synced.dateOfBirth
            ? validateAdultBirthDate(synced.dateOfBirth)
            : null;

          if (!synced.ageVerified || !dobCheck || !dobCheck.isAdult) {
            await signOut(auth).catch(() => undefined);
            setFirebaseUser(null);
            setProfile(null);
            setIsAdmin(false);
            setAuthError(
              dobCheck && dobCheck.valid && !dobCheck.isAdult
                ? dobCheck.error || 'Access denied: Minors under 18 are not permitted to sign in.'
                : 'Age verification required: Please enter your date of birth (18+) before signing in.'
            );
            setAuthReady(true);
            return;
          }

          setFirebaseUser(user);
          setProfile(synced);
          setIsAdmin(emailIsAdmin || adminFlag || synced.role === 'admin');
        } catch (err) {
          console.error('Failed to synchronize user profile:', err);
          await signOut(auth).catch(() => undefined);
          setFirebaseUser(null);
          setProfile(null);
          setIsAdmin(false);

          const message = err instanceof Error ? err.message : '';
          if (message.includes('MINOR_ACCOUNT_BLOCKED')) {
            setAuthError('Access denied: Minors under 18 are not permitted to sign in.');
          } else if (message.includes('AGE_VERIFICATION_REQUIRED')) {
            setAuthError('Please enter your date of birth to confirm you are 18 or older before signing in.');
          } else {
            setAuthError('Could not verify account age eligibility. Please enter your date of birth and sign in again.');
          }
        }
      } else {
        setFirebaseUser(null);
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = async (dateOfBirth: string) => {
    const cleanDob = dateOfBirth.trim();
    const ageCheck = validateAdultBirthDate(cleanDob);
    if (!ageCheck.valid || !ageCheck.isAdult) {
      const msg =
        ageCheck.error ||
        'Access denied: You must be at least 18 years old to sign in.';
      setAuthError(msg);
      throw new Error(msg);
    }

    setSigningIn(true);
    setAuthError(null);
    pendingBirthDateRef.current = cleanDob;

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const initialCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const initialMsg = err instanceof Error ? err.message : '';
      const isStorageError =
        initialCode.includes('internal-error') ||
        initialMsg.includes('disk full') ||
        initialMsg.includes('QuotaExceeded') ||
        initialMsg.includes('transaction');

      if (isStorageError) {
        try {
          await setPersistence(auth, inMemoryPersistence);
          await signInWithPopup(auth, googleProvider);
          return;
        } catch (retryErr) {
          err = retryErr;
        }
      }

      pendingBirthDateRef.current = null;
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
      } else if (combined.includes('disk full') || combined.includes('QuotaExceeded')) {
        setAuthError(
          'Browser storage is full or restricted. Clear site data or free disk space and try signing in again.'
        );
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
    pendingBirthDateRef.current = null;
    await signOut(auth).catch(() => undefined);
    setFirebaseUser(null);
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

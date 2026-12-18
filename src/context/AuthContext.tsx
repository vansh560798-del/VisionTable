import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';
import { checkIsAdmin, syncUserProfile } from '../lib/firestoreService';
import { validateAdultBirthDate } from '../lib/validation';
import type { UserProfile } from '../types';

interface SignUpCredentialsInput {
  name: string;
  email: string;
  password: string;
  dateOfBirth: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  unverifiedEmail: string | null;
  signInWithGoogle: (dateOfBirth: string) => Promise<void>;
  signInWithCredentials: (
    email: string,
    password: string,
    dateOfBirth: string
  ) => Promise<void>;
  signUpWithCredentials: (input: SignUpCredentialsInput) => Promise<void>;
  sendCredentialsPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function pendingDobStorageKey(uid: string): string {
  return `vs_pending_dob_${uid}`;
}

function savePendingDob(uid: string, dob: string) {
  if (typeof window === 'undefined' || !dob.trim()) return;
  try {
    sessionStorage.setItem(pendingDobStorageKey(uid), dob.trim());
  } catch {
    // Ignore storage quota errors
  }
}

function consumePendingDob(uid: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const val = sessionStorage.getItem(pendingDobStorageKey(uid));
    if (val) {
      sessionStorage.removeItem(pendingDobStorageKey(uid));
      return val;
    }
  } catch {
    // Ignore storage access errors
  }
  return undefined;
}

function mapFirebaseAuthError(err: unknown, context: 'google' | 'credentials' | 'signup' | 'reset'): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : '';
  const combined = `${code} ${msg}`;

  if (combined.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `This domain (${host}) is not authorized for Firebase Auth. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (combined.includes('operation-not-allowed')) {
    if (context === 'google') {
      return 'Google Sign-In is not enabled in Firebase Authentication. Enable the Google provider in Firebase Console.';
    }
    return 'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable the Email/Password provider under Firebase Console → Authentication → Sign-in method.';
  }
  if (combined.includes('invalid-credential') || combined.includes('wrong-password') || combined.includes('user-not-found')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (combined.includes('email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In or reset your password.';
  }
  if (combined.includes('weak-password')) {
    return 'Password must be at least 8 characters long.';
  }
  if (combined.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (combined.includes('too-many-requests')) {
    return 'Too many failed attempts. Please wait a moment before trying again.';
  }
  if (combined.includes('popup-closed-by-user') || combined.includes('cancelled-popup-request')) {
    return 'Sign-in popup was closed before completing.';
  }
  if (combined.includes('popup-blocked')) {
    return 'Popup was blocked by the browser. Please allow popups for this site and try again.';
  }
  if (combined.includes('network-request-failed')) {
    return 'Network error while contacting authentication service. Please check your connection and try again.';
  }
  if (combined.includes('disk full') || combined.includes('QuotaExceeded')) {
    return 'Browser storage is full or restricted. Clear site data or free disk space and try signing in again.';
  }

  const detail = code || msg || 'Authentication failed';
  if (context === 'signup') return `Could not create account (${detail}). Please try again.`;
  if (context === 'reset') return `Could not send password reset email (${detail}).`;
  if (context === 'credentials') return `Could not sign in with credentials (${detail}). Please try again.`;
  return `Could not complete Google Sign-In (${detail}). Please try again.`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const pendingBirthDateRef = useRef<string | null>(null);

  const finalizeAuthenticatedUser = async (user: User, explicitDob?: string) => {
    if (!user.email) {
      setFirebaseUser(null);
      setProfile(null);
      setIsAdmin(false);
      setUnverifiedEmail(null);
      return;
    }

    if (!user.emailVerified) {
      if (pendingBirthDateRef.current) {
        savePendingDob(user.uid, pendingBirthDateRef.current);
      } else if (explicitDob) {
        savePendingDob(user.uid, explicitDob);
      }
      setFirebaseUser(null);
      setProfile(null);
      setIsAdmin(false);
      setUnverifiedEmail(user.email);
      return;
    }

    const emailIsAdmin = user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
    const submittedDob =
      explicitDob?.trim() ||
      pendingBirthDateRef.current ||
      consumePendingDob(user.uid) ||
      undefined;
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
        setUnverifiedEmail(null);
        setAuthError(
          dobCheck && dobCheck.valid && !dobCheck.isAdult
            ? dobCheck.error || 'Access denied: Minors under 18 are not permitted to sign in.'
            : 'Age verification required: Please enter your date of birth (18+) before signing in.'
        );
        return;
      }

      setUnverifiedEmail(null);
      setFirebaseUser(user);
      setProfile(synced);
      setIsAdmin(emailIsAdmin || adminFlag || synced.role === 'admin');
    } catch (err) {
      console.error('Failed to synchronize user profile:', err);
      await signOut(auth).catch(() => undefined);
      setFirebaseUser(null);
      setProfile(null);
      setIsAdmin(false);
      setUnverifiedEmail(null);

      const message = err instanceof Error ? err.message : '';
      if (message.includes('MINOR_ACCOUNT_BLOCKED')) {
        setAuthError('Access denied: Minors under 18 are not permitted to sign in.');
      } else if (message.includes('AGE_VERIFICATION_REQUIRED')) {
        setAuthError('Please enter your date of birth to confirm you are 18 or older before signing in.');
      } else {
        setAuthError('Could not verify account age eligibility. Please enter your date of birth and sign in again.');
      }
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && user.email) {
        await finalizeAuthenticatedUser(user);
      } else {
        setFirebaseUser(null);
        setProfile(null);
        setIsAdmin(false);
        setUnverifiedEmail(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const validateAndStorePendingDob = (dateOfBirth: string): string => {
    const cleanDob = dateOfBirth.trim();
    const ageCheck = validateAdultBirthDate(cleanDob);
    if (!ageCheck.valid || !ageCheck.isAdult) {
      const msg =
        ageCheck.error ||
        'Access denied: You must be at least 18 years old to sign in.';
      setAuthError(msg);
      throw new Error(msg);
    }
    return cleanDob;
  };

  const signInWithGoogle = async (dateOfBirth: string) => {
    const cleanDob = validateAndStorePendingDob(dateOfBirth);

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
      setAuthError(mapFirebaseAuthError(err, 'google'));
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const signInWithCredentials = async (
    email: string,
    password: string,
    dateOfBirth: string
  ) => {
    const cleanDob = validateAndStorePendingDob(dateOfBirth);
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      const msg = 'Please enter both your email address and password.';
      setAuthError(msg);
      throw new Error(msg);
    }

    setSigningIn(true);
    setAuthError(null);
    pendingBirthDateRef.current = cleanDob;

    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      if (cred.user && !cred.user.emailVerified) {
        savePendingDob(cred.user.uid, cleanDob);
        setUnverifiedEmail(cred.user.email || cleanEmail);
      }
    } catch (err: unknown) {
      const initialCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (initialCode.includes('internal-error')) {
        try {
          await setPersistence(auth, inMemoryPersistence);
          const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
          if (cred.user && !cred.user.emailVerified) {
            savePendingDob(cred.user.uid, cleanDob);
            setUnverifiedEmail(cred.user.email || cleanEmail);
          }
          return;
        } catch (retryErr) {
          err = retryErr;
        }
      }
      pendingBirthDateRef.current = null;
      console.error('Email Sign-In failed:', err);
      setAuthError(mapFirebaseAuthError(err, 'credentials'));
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const signUpWithCredentials = async ({
    name,
    email,
    password,
    dateOfBirth,
  }: SignUpCredentialsInput) => {
    const cleanDob = validateAndStorePendingDob(dateOfBirth);
    const cleanName = name.trim().slice(0, 120);
    const cleanEmail = email.trim();

    if (cleanName.length < 2) {
      const msg = 'Please enter your full name (at least 2 characters).';
      setAuthError(msg);
      throw new Error(msg);
    }
    if (!cleanEmail) {
      const msg = 'Please enter a valid email address.';
      setAuthError(msg);
      throw new Error(msg);
    }
    if (password.length < 8) {
      const msg = 'Password must be at least 8 characters long.';
      setAuthError(msg);
      throw new Error(msg);
    }

    setSigningIn(true);
    setAuthError(null);
    pendingBirthDateRef.current = cleanDob;

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      savePendingDob(cred.user.uid, cleanDob);
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => undefined);
      await sendEmailVerification(cred.user).catch(() => undefined);
      setUnverifiedEmail(cred.user.email || cleanEmail);
    } catch (err: unknown) {
      pendingBirthDateRef.current = null;
      console.error('Email Sign-Up failed:', err);
      setAuthError(mapFirebaseAuthError(err, 'signup'));
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const sendCredentialsPasswordReset = async (email: string) => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      const msg = 'Enter your account email address first to receive a password reset link.';
      setAuthError(msg);
      throw new Error(msg);
    }
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (err: unknown) {
      setAuthError(mapFirebaseAuthError(err, 'reset'));
      throw err;
    }
  };

  const resendVerificationEmail = async () => {
    const current = auth.currentUser;
    if (!current) {
      setAuthError('Sign-in session expired. Please sign in again.');
      return;
    }
    setAuthError(null);
    try {
      await sendEmailVerification(current);
    } catch (err: unknown) {
      setAuthError(mapFirebaseAuthError(err, 'credentials'));
      throw err;
    }
  };

  const refreshVerificationStatus = async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    setSigningIn(true);
    setAuthError(null);
    try {
      await current.reload();
      await current.getIdToken(true);
      if (current.emailVerified) {
        await finalizeAuthenticatedUser(current);
        return true;
      }
      setAuthError('Your email is still unverified. Click the verification link in your inbox, then try again.');
      return false;
    } catch (err: unknown) {
      setAuthError(mapFirebaseAuthError(err, 'credentials'));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    if (auth.currentUser) {
      consumePendingDob(auth.currentUser.uid);
    }
    pendingBirthDateRef.current = null;
    await signOut(auth).catch(() => undefined);
    setFirebaseUser(null);
    setProfile(null);
    setIsAdmin(false);
    setUnverifiedEmail(null);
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
        unverifiedEmail,
        signInWithGoogle,
        signInWithCredentials,
        signUpWithCredentials,
        sendCredentialsPasswordReset,
        resendVerificationEmail,
        refreshVerificationStatus,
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

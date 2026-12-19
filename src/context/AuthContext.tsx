import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { ADMIN_EMAIL, supabase } from '../lib/supabase';
import { checkIsAdmin, syncUserProfile } from '../lib/supabaseService';
import { validateAdultBirthDate } from '../lib/validation';
import type { UserProfile } from '../types';

export interface AppAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

interface SignUpCredentialsInput {
  name: string;
  email: string;
  password: string;
  dateOfBirth: string;
}

export type OAuthProviderKey = 'google' | 'azure' | 'apple';

interface AuthContextValue {
  user: AppAuthUser | null;
  firebaseUser: AppAuthUser | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  unverifiedEmail: string | null;
  signInWithGoogle: (dateOfBirth: string) => Promise<void>;
  signInWithMicrosoft: (dateOfBirth: string) => Promise<void>;
  signInWithApple: (dateOfBirth: string) => Promise<void>;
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
const OAUTH_PENDING_DOB_KEY = 'vs_pending_dob_oauth';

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

function saveOAuthPendingDob(dob: string) {
  if (typeof window === 'undefined' || !dob.trim()) return;
  try {
    sessionStorage.setItem(OAUTH_PENDING_DOB_KEY, dob.trim());
  } catch {
    // Ignore storage errors
  }
}

function consumePendingDob(uid: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const byUid = sessionStorage.getItem(pendingDobStorageKey(uid));
    if (byUid) {
      sessionStorage.removeItem(pendingDobStorageKey(uid));
      return byUid;
    }
    const oauthDob = sessionStorage.getItem(OAUTH_PENDING_DOB_KEY);
    if (oauthDob) {
      sessionStorage.removeItem(OAUTH_PENDING_DOB_KEY);
      return oauthDob;
    }
  } catch {
    // Ignore storage errors
  }
  return undefined;
}

function toAppUser(u: SupabaseUser): AppAuthUser {
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  const displayName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    u.email?.split('@')[0] ||
    null;
  const photoURL =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    null;
  return {
    uid: u.id,
    email: u.email ?? null,
    displayName,
    photoURL,
    emailVerified: Boolean(u.email_confirmed_at),
  };
}

const OAUTH_PROVIDER_LABELS: Record<OAuthProviderKey, string> = {
  google: 'Google',
  azure: 'Microsoft',
  apple: 'Apple',
};

function mapSupabaseAuthError(
  err: unknown,
  context: OAuthProviderKey | 'credentials' | 'signup' | 'reset'
): string {
  const msg =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : err instanceof Error
      ? err.message
      : '';
  const lower = msg.toLowerCase();
  const providerLabel =
    context === 'google' || context === 'azure' || context === 'apple'
      ? OAUTH_PROVIDER_LABELS[context]
      : null;

  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address using the link sent to your inbox before signing in.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Switch to Sign In or reset your password.';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    const label = providerLabel || 'This sign-in provider';
    const providerHint = context === 'azure' ? 'Azure (Microsoft)' : label;
    return `${label} Sign-In is not enabled in your Supabase Auth settings yet. Enable ${providerHint} under Authentication → Providers in your Supabase Dashboard.`;
  }
  if (lower.includes('password') && (lower.includes('6') || lower.includes('8') || lower.includes('weak'))) {
    return 'Password must be at least 8 characters long.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Unable to reach Supabase authentication service. Check your connection and try again.';
  }

  if (msg) return msg;
  if (context === 'signup') return 'Could not create account. Please try again.';
  if (context === 'reset') return 'Could not send password reset email.';
  if (context === 'credentials') return 'Could not sign in with credentials. Please try again.';
  return `Could not complete ${providerLabel || 'OAuth'} Sign-In. Please try again.`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppAuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const pendingBirthDateRef = useRef<string | null>(null);
  const unverifiedEmailRef = useRef<string | null>(null);

  const finalizeAuthenticatedUser = async (supaUser: SupabaseUser, explicitDob?: string) => {
    const appUser = toAppUser(supaUser);
    if (!appUser.email) {
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      setUnverifiedEmail(null);
      return;
    }

    if (!appUser.emailVerified) {
      if (pendingBirthDateRef.current) {
        savePendingDob(appUser.uid, pendingBirthDateRef.current);
      } else if (explicitDob) {
        savePendingDob(appUser.uid, explicitDob);
      }
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      unverifiedEmailRef.current = appUser.email;
      setUnverifiedEmail(appUser.email);
      return;
    }

    const emailIsAdmin = appUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
    const submittedDob =
      explicitDob?.trim() ||
      pendingBirthDateRef.current ||
      consumePendingDob(appUser.uid) ||
      undefined;
    pendingBirthDateRef.current = null;

    try {
      const [synced, adminFlag] = await Promise.all([
        syncUserProfile({
          uid: appUser.uid,
          email: appUser.email,
          displayName: appUser.displayName || appUser.email.split('@')[0],
          photoURL: appUser.photoURL,
          dateOfBirth: submittedDob,
        }),
        checkIsAdmin(appUser.uid, appUser.email),
      ]);

      const dobCheck = synced.dateOfBirth ? validateAdultBirthDate(synced.dateOfBirth) : null;
      if (!synced.ageVerified || !dobCheck || !dobCheck.isAdult) {
        await supabase.auth.signOut().catch(() => undefined);
        setUser(null);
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

      unverifiedEmailRef.current = null;
      setUnverifiedEmail(null);
      setUser(appUser);
      setProfile(synced);
      setIsAdmin(emailIsAdmin || adminFlag || synced.role === 'admin');
    } catch (err) {
      console.error('Failed to synchronize user profile:', err);
      await supabase.auth.signOut().catch(() => undefined);
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      setUnverifiedEmail(null);

      const message = err instanceof Error ? err.message : '';
      if (message.includes('MINOR_ACCOUNT_BLOCKED')) {
        setAuthError('Access denied: Minors under 18 are not permitted to sign in.');
      } else if (message.includes('AGE_VERIFICATION_REQUIRED')) {
        setAuthError('Please enter your date of birth to confirm you are 18 or older before signing in.');
      } else {
        setAuthError(
          'Could not verify user profile in Supabase. Make sure database migrations have been pushed to your project.'
        );
      }
    }
  };

  useEffect(() => {
    let active = true;

    const bootstrapSession = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        if (data.session?.user) {
          await finalizeAuthenticatedUser(data.session.user);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    };

    void bootstrapSession();

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        void finalizeAuthenticatedUser(session.user).finally(() => setAuthReady(true));
      } else {
        setUser(null);
        setProfile(null);
        setIsAdmin(false);
        if (!unverifiedEmailRef.current) {
          setUnverifiedEmail(null);
        }
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const validateAndStorePendingDob = (dateOfBirth: string): string => {
    const cleanDob = dateOfBirth.trim();
    const ageCheck = validateAdultBirthDate(cleanDob);
    if (!ageCheck.valid || !ageCheck.isAdult) {
      const msg =
        ageCheck.error || 'Access denied: You must be at least 18 years old to sign in.';
      setAuthError(msg);
      throw new Error(msg);
    }
    return cleanDob;
  };

  const signInWithOAuthProvider = async (
    provider: OAuthProviderKey,
    dateOfBirth: string
  ) => {
    const cleanDob = validateAndStorePendingDob(dateOfBirth);
    setSigningIn(true);
    setAuthError(null);
    pendingBirthDateRef.current = cleanDob;
    saveOAuthPendingDob(cleanDob);

    try {
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;
      const options: {
        redirectTo?: string;
        scopes?: string;
        queryParams?: Record<string, string>;
      } = { redirectTo };

      if (provider === 'google') {
        options.queryParams = { prompt: 'select_account' };
      } else if (provider === 'azure') {
        options.scopes = 'email';
        options.queryParams = { prompt: 'select_account' };
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options,
      });
      if (error) throw error;
    } catch (err) {
      pendingBirthDateRef.current = null;
      setAuthError(mapSupabaseAuthError(err, provider));
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const signInWithGoogle = (dateOfBirth: string) =>
    signInWithOAuthProvider('google', dateOfBirth);

  const signInWithMicrosoft = (dateOfBirth: string) =>
    signInWithOAuthProvider('azure', dateOfBirth);

  const signInWithApple = (dateOfBirth: string) =>
    signInWithOAuthProvider('apple', dateOfBirth);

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
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          unverifiedEmailRef.current = cleanEmail;
          setUnverifiedEmail(cleanEmail);
        }
        throw error;
      }
      if (data.user && !data.user.email_confirmed_at) {
        savePendingDob(data.user.id, cleanDob);
        unverifiedEmailRef.current = data.user.email || cleanEmail;
        setUnverifiedEmail(data.user.email || cleanEmail);
      }
    } catch (err) {
      pendingBirthDateRef.current = null;
      setAuthError(mapSupabaseAuthError(err, 'credentials'));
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
      const emailRedirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: cleanName,
            date_of_birth: cleanDob,
          },
        },
      });
      if (error) throw error;

      if (data.user) {
        savePendingDob(data.user.id, cleanDob);
        if (!data.user.email_confirmed_at) {
          unverifiedEmailRef.current = data.user.email || cleanEmail;
          setUnverifiedEmail(data.user.email || cleanEmail);
        }
      }
    } catch (err) {
      pendingBirthDateRef.current = null;
      setAuthError(mapSupabaseAuthError(err, 'signup'));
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
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
      if (error) throw error;
    } catch (err) {
      setAuthError(mapSupabaseAuthError(err, 'reset'));
      throw err;
    }
  };

  const resendVerificationEmail = async () => {
    const targetEmail = unverifiedEmail || user?.email;
    if (!targetEmail) {
      setAuthError('Sign-in session expired. Please sign in again.');
      return;
    }
    setAuthError(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
      });
      if (error) throw error;
    } catch (err) {
      setAuthError(mapSupabaseAuthError(err, 'credentials'));
      throw err;
    }
  };

  const refreshVerificationStatus = async (): Promise<boolean> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await supabase.auth.refreshSession().catch(() => undefined);
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (data.user && data.user.email_confirmed_at) {
        await finalizeAuthenticatedUser(data.user);
        return true;
      }
      setAuthError('Your email is still unverified. Click the verification link in your inbox, then try again.');
      return false;
    } catch (err) {
      setAuthError(mapSupabaseAuthError(err, 'credentials'));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    if (user) {
      consumePendingDob(user.uid);
    }
    pendingBirthDateRef.current = null;
    unverifiedEmailRef.current = null;
    await supabase.auth.signOut().catch(() => undefined);
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
    setUnverifiedEmail(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser: user,
        profile,
        isAdmin,
        authReady,
        signingIn,
        authError,
        unverifiedEmail,
        signInWithGoogle,
        signInWithMicrosoft,
        signInWithApple,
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

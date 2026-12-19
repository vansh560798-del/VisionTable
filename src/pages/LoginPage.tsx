import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BellRing,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Store,
  User as UserIcon,
  UtensilsCrossed,
} from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import { VisionStackLogo } from '../components/VisionStackLogo';
import { useAuth } from '../context/AuthContext';
import { ASSETS } from '../lib/demoData';
import {
  getTodayDateKey,
  MIN_SIGNIN_AGE,
  validateAdultBirthDate,
} from '../lib/validation';

type LoginPortalRole = 'owner' | 'waiter' | 'admin';
type CredentialsMode = 'signin' | 'signup';

function parseRoleParam(value: string | null): LoginPortalRole {
  if (value === 'waiter') return 'waiter';
  if (value === 'admin') return 'admin';
  return 'owner';
}

export function LoginPage() {
  const {
    firebaseUser,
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
    clearAuthError,
  } = useAuth();
  const [activeOAuthProvider, setActiveOAuthProvider] = useState<
    'google' | 'azure' | 'apple' | null
  >(null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [imgFailed, setImgFailed] = useState(false);

  const [portalRole, setPortalRole] = useState<LoginPortalRole>(() =>
    parseRoleParam(searchParams.get('role'))
  );
  const [credMode, setCredMode] = useState<CredentialsMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [dateOfBirth, setDateOfBirth] = useState('');
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const dobInputRef = useRef<HTMLInputElement | null>(null);

  const maxDob = useMemo(() => getTodayDateKey(), []);
  const dobCheck = useMemo(
    () => (dateOfBirth ? validateAdultBirthDate(dateOfBirth, MIN_SIGNIN_AGE) : null),
    [dateOfBirth]
  );
  const isMinorBlocked = Boolean(dobCheck && dobCheck.valid && !dobCheck.isAdult);
  const isAdultVerified = Boolean(dobCheck && dobCheck.valid && dobCheck.isAdult);

  useEffect(() => {
    setPortalRole(parseRoleParam(searchParams.get('role')));
  }, [searchParams]);

  const requestedPlanParam = searchParams.get('plan');
  const validPlanParam =
    requestedPlanParam === 'enterprise' ||
    requestedPlanParam === 'pro' ||
    requestedPlanParam === 'starter'
      ? requestedPlanParam
      : null;

  const targetDestination =
    portalRole === 'waiter'
      ? '/waiter'
      : portalRole === 'admin'
      ? '/admin'
      : validPlanParam
      ? `/dashboard?plan=${validPlanParam}`
      : '/dashboard';

  useEffect(() => {
    if (authReady && firebaseUser) {
      navigate(targetDestination, { replace: true });
    }
  }, [authReady, firebaseUser, navigate, targetDestination]);

  const handleSelectRole = (nextRole: LoginPortalRole) => {
    setPortalRole(nextRole);
    const nextParams: Record<string, string> = {};
    if (nextRole !== 'owner') nextParams.role = nextRole;
    if (validPlanParam && nextRole === 'owner') nextParams.plan = validPlanParam;
    setSearchParams(nextParams, { replace: true });
  };

  const handleDobChange = (nextDob: string) => {
    setDateOfBirth(nextDob);
    setLocalError(null);
    setInfoMessage(null);
    if (authError) clearAuthError();
  };

  const validateComplianceGate = (): boolean => {
    const check = validateAdultBirthDate(dateOfBirth, MIN_SIGNIN_AGE);
    if (!check.valid || !check.isAdult) {
      setLocalError(
        check.error ||
          `Access denied: You must be at least ${MIN_SIGNIN_AGE} years old to sign in.`
      );
      dobInputRef.current?.focus();
      return false;
    }
    if (!acceptedPolicy) {
      setLocalError(
        'Please accept the Privacy Policy and Terms & Conditions (DPDP Act, 2023) before signing in.'
      );
      return false;
    }
    return true;
  };

  const handleCredentialsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setInfoMessage(null);

    if (!validateComplianceGate()) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (credMode === 'signup' && fullName.trim().length < 2) {
      setLocalError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (password.length < 8) {
      setLocalError('Password must be at least 8 characters long.');
      return;
    }

    setLocalError(null);
    try {
      if (credMode === 'signup') {
        await signUpWithCredentials({
          name: fullName,
          email: cleanEmail,
          password,
          dateOfBirth,
        });
        setInfoMessage(
          `Verification link sent to ${cleanEmail}. Check your inbox and verify to enter your console.`
        );
      } else {
        await signInWithCredentials(cleanEmail, password, dateOfBirth);
      }
    } catch {
      // Handled via authError state
    }
  };

  const handleForgotPassword = async () => {
    clearAuthError();
    setLocalError(null);
    setInfoMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('Enter your email address above first so we can send a password reset link.');
      return;
    }

    try {
      await sendCredentialsPasswordReset(cleanEmail);
      setInfoMessage(`Password reset instructions sent to ${cleanEmail}.`);
    } catch {
      // Handled via authError state
    }
  };

  const handleOAuthSignIn = async (provider: 'google' | 'azure' | 'apple') => {
    clearAuthError();
    setInfoMessage(null);
    if (!validateComplianceGate()) return;

    setLocalError(null);
    setActiveOAuthProvider(provider);
    try {
      if (provider === 'google') {
        await signInWithGoogle(dateOfBirth);
      } else if (provider === 'azure') {
        await signInWithMicrosoft(dateOfBirth);
      } else {
        await signInWithApple(dateOfBirth);
      }
    } catch {
      // Handled via authError state
    } finally {
      setActiveOAuthProvider(null);
    }
  };

  const displayError =
    localError ||
    (isMinorBlocked ? dobCheck?.error ?? null : null) ||
    authError;

  return (
    <div className="min-h-screen bg-canvas text-ink grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Forest & Photo Showcase */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-forest overflow-hidden flex-col justify-between p-12 border-r border-line">
        {!imgFailed ? (
          <img
            src={ASSETS.grandCafeBanner}
            alt="Minimalist European bistro interior"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-forest">
            <UtensilsCrossed className="w-14 h-14 text-sage/50" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/55 to-forest/70" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <VisionStackLogo size="md" tone="cream" />
          </Link>
          <span className="text-xs font-medium text-sage whitespace-nowrap shrink-0">
            {portalRole === 'admin'
              ? 'Platform Governance'
              : portalRole === 'waiter'
              ? 'Floor Operations'
              : 'Hospitality Hub'}
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-3">
          <p className="font-heading text-2xl font-semibold leading-snug text-cream text-balance">
            {portalRole === 'admin'
              ? 'Monitor every live restaurant hub, billing cycle, revenue metric, and overdue reminder from one platform console.'
              : portalRole === 'waiter'
              ? 'Respond to table calls, advance kitchen tickets from preparing to served, and verify UPI payments on one floor console.'
              : 'Bring your restaurant’s digital experience together with smart NFC and QR solutions — menus, reviews, payments, and links in one tap.'}
          </p>
          <p className="text-xs font-medium text-sage">
            Every connection starts with a tap.
          </p>
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="lg:col-span-6 flex flex-col justify-between p-5 sm:p-10 lg:p-12 bg-canvas text-ink gap-6">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="lg:hidden whitespace-nowrap shrink-0">
            <VisionStackLogo size="md" />
          </Link>
          <div className="flex items-center gap-3 ml-auto lg:ml-0 lg:w-full lg:justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to home</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>

        <div className="max-w-md w-full mx-auto bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8 shadow-lg">
          {unverifiedEmail ? (
            <div className="space-y-5">
              <div className="w-11 h-11 rounded-[var(--radius-button)] bg-accent/15 text-accent flex items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Email Verification Required
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-ink">
                  Verify your email address
                </h1>
                <p className="text-sm text-muted leading-relaxed">
                  We sent a verification link to{' '}
                  <span className="font-semibold text-ink break-all">{unverifiedEmail}</span>.
                  Open the link in your inbox, then continue below.
                </p>
              </div>

              {infoMessage && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-[var(--radius-button)] bg-accent/10 border border-accent/30 text-xs text-ink">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {displayError && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-[var(--radius-button)] bg-red-700/10 dark:bg-red-500/15 border border-red-700/30 dark:border-red-500/35 text-xs text-red-900 dark:text-red-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700 dark:text-red-400" />
                  <span>{displayError}</span>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={async () => {
                    const ok = await refreshVerificationStatus();
                    if (ok) {
                      navigate(targetDestination, { replace: true });
                    }
                  }}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-accent-hover transition-colors disabled:opacity-55 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${signingIn ? 'animate-spin' : ''}`} />
                  <span>I&apos;ve Verified — Continue</span>
                </button>

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={async () => {
                    try {
                      await resendVerificationEmail();
                      setInfoMessage(`A fresh verification email was sent to ${unverifiedEmail}.`);
                    } catch {
                      // Handled via authError
                    }
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-[var(--radius-button)] border border-line bg-canvas text-ink text-xs font-semibold hover:bg-surface-hover transition-colors cursor-pointer"
                >
                  Resend verification email
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setInfoMessage(null);
                    setLocalError(null);
                    void logout();
                  }}
                  className="w-full min-h-[40px] px-3 py-2 text-xs font-medium text-muted hover:text-ink transition-colors cursor-pointer"
                >
                  Use a different account
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 3-Role Portal Switcher */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-[var(--radius-button)] bg-canvas border border-line mb-6">
                <button
                  type="button"
                  onClick={() => handleSelectRole('owner')}
                  className={`py-2 px-2 rounded-[var(--radius-input)] text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                    portalRole === 'owner'
                      ? 'bg-accent text-accent-fg shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span>Owner</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectRole('waiter')}
                  className={`py-2 px-2 rounded-[var(--radius-input)] text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                    portalRole === 'waiter'
                      ? 'bg-accent text-accent-fg shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <BellRing className="w-3.5 h-3.5 shrink-0" />
                  <span>Waiter</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectRole('admin')}
                  className={`py-2 px-2 rounded-[var(--radius-input)] text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                    portalRole === 'admin'
                      ? 'bg-accent text-accent-fg shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>Super Admin</span>
                </button>
              </div>

              <p className="text-xs font-semibold tracking-wider text-accent mb-1.5">
                {portalRole === 'admin'
                  ? 'Platform Super Admin Console'
                  : portalRole === 'waiter'
                  ? 'Floor Service Console'
                  : 'Restaurant Owner Console'}
              </p>
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-ink leading-tight">
                {portalRole === 'admin'
                  ? 'Super Admin Sign-In'
                  : portalRole === 'waiter'
                  ? 'Waiter Floor Sign-In'
                  : 'Owner Dashboard Sign-In'}
              </h1>
              <p className="mt-2 text-sm text-muted leading-relaxed">
                {portalRole === 'admin'
                  ? 'Manage all registered venues, toggle active hubs, configure billing plans, and dispatch payment reminders.'
                  : portalRole === 'waiter'
                  ? 'View assigned dining tables, respond to guest waiter bells, track kitchen orders, and verify table payments.'
                  : 'Manage your digital menu, UPI QR setup, NFC stands, table management, analytics, and waiter team access.'}
              </p>

              {/* Credentials Mode Switcher: Sign In vs Create Account */}
              <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-[var(--radius-button)] bg-canvas border border-line">
                <button
                  type="button"
                  onClick={() => {
                    setCredMode('signin');
                    setLocalError(null);
                    setInfoMessage(null);
                    clearAuthError();
                  }}
                  className={`py-2 px-3 rounded-[var(--radius-input)] text-xs font-semibold transition-colors cursor-pointer ${
                    credMode === 'signin'
                      ? 'bg-surface text-ink border border-line shadow-2xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCredMode('signup');
                    setLocalError(null);
                    setInfoMessage(null);
                    clearAuthError();
                  }}
                  className={`py-2 px-3 rounded-[var(--radius-input)] text-xs font-semibold transition-colors cursor-pointer ${
                    credMode === 'signup'
                      ? 'bg-surface text-ink border border-line shadow-2xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleCredentialsSubmit} className="mt-4 space-y-3.5" noValidate>
                {credMode === 'signup' && (
                  <div className="space-y-1.5">
                    <label htmlFor="login-fullname" className="block text-xs font-semibold text-ink">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-fullname"
                        type="text"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (localError) setLocalError(null);
                        }}
                        placeholder="Aarav Mehta"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-[var(--radius-input)] bg-canvas text-sm text-ink border border-line focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="login-email" className="block text-xs font-semibold text-ink">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (localError) setLocalError(null);
                        if (authError) clearAuthError();
                      }}
                      placeholder="owner@restaurant.com"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-[var(--radius-input)] bg-canvas text-sm text-ink border border-line focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="login-password" className="block text-xs font-semibold text-ink">
                      Password
                    </label>
                    {credMode === 'signin' && (
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="text-[11px] font-semibold text-accent hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={credMode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (localError) setLocalError(null);
                        if (authError) clearAuthError();
                      }}
                      placeholder={credMode === 'signup' ? 'Minimum 8 characters' : 'Enter your password'}
                      className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-[var(--radius-input)] bg-canvas text-sm text-ink border border-line focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-muted hover:text-ink cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* 18+ Age Verification Gate */}
                <div className="p-3.5 rounded-[var(--radius-button)] bg-canvas border border-line space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="login-dob"
                      className="text-xs font-semibold text-ink inline-flex items-center gap-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5 text-accent" />
                      <span>Date of Birth</span>
                    </label>
                    <span className="text-[11px] font-semibold text-accent">
                      {MIN_SIGNIN_AGE}+ required
                    </span>
                  </div>

                  <input
                    ref={dobInputRef}
                    id="login-dob"
                    type="date"
                    value={dateOfBirth}
                    max={maxDob}
                    onChange={(e) => handleDobChange(e.target.value)}
                    aria-describedby="dob-verification-note"
                    className={`w-full min-h-[42px] px-3 py-2 rounded-[var(--radius-input)] bg-surface text-sm text-ink border transition-colors focus:outline-none focus:ring-2 ${
                      isMinorBlocked
                        ? 'border-red-700/60 dark:border-red-400/60 focus:ring-red-700/25 focus:border-red-700'
                        : 'border-line focus:ring-accent/30 focus:border-accent'
                    }`}
                  />

                  <div id="dob-verification-note" className="text-[11px] leading-relaxed">
                    {isMinorBlocked && dobCheck ? (
                      <p className="inline-flex items-start gap-1.5 text-red-800 dark:text-red-300 font-medium">
                        <ShieldAlert className="w-3.5 h-3.5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                        <span>
                          Age {dobCheck.age} detected — Minors under {MIN_SIGNIN_AGE} cannot sign in.
                        </span>
                      </p>
                    ) : isAdultVerified && dobCheck ? (
                      <p className="inline-flex items-center gap-1.5 text-ink font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />
                        <span>Age {dobCheck.age} verified — Eligible to sign in.</span>
                      </p>
                    ) : (
                      <p className="text-muted">
                        Enter your date of birth to confirm you are {MIN_SIGNIN_AGE} or older.
                      </p>
                    )}
                  </div>
                </div>

                {/* DPDP Act 2023 Consent & Data Disclosure */}
                <label className="flex items-start gap-2.5 text-xs text-muted leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedPolicy}
                    onChange={(e) => {
                      setAcceptedPolicy(e.target.checked);
                      if (localError) setLocalError(null);
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-line accent-accent shrink-0"
                  />
                  <span>
                    I agree to the{' '}
                    <Link to="/terms" className="text-accent font-semibold hover:underline">
                      Terms &amp; Conditions
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" className="text-accent font-semibold hover:underline">
                      Privacy Policy
                    </Link>
                    , and consent to collecting only essential sign-in data (email &amp; 18+ verification) under the DPDP Act, 2023.
                  </span>
                </label>

                {infoMessage && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-[var(--radius-button)] bg-accent/10 border border-accent/30 text-xs text-ink">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
                    <span>{infoMessage}</span>
                  </div>
                )}

                {displayError && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-[var(--radius-button)] bg-red-700/10 dark:bg-red-500/15 border border-red-700/30 dark:border-red-500/35 text-xs text-red-900 dark:text-red-200">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700 dark:text-red-400" />
                    <span>{displayError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={signingIn || !authReady || isMinorBlocked}
                  className="w-full min-h-[46px] px-4 py-3 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold flex items-center justify-center gap-2 hover:bg-accent-hover transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>
                    {isMinorBlocked
                      ? `Sign-In Blocked (Under ${MIN_SIGNIN_AGE})`
                      : signingIn
                      ? credMode === 'signup'
                        ? 'Creating account...'
                        : 'Signing in...'
                      : credMode === 'signup'
                      ? 'Create Account with Email'
                      : portalRole === 'admin'
                      ? 'Sign In as Super Admin'
                      : portalRole === 'waiter'
                      ? 'Sign In as Waiter'
                      : 'Sign In with Email'}
                  </span>
                </button>
              </form>

              <div className="my-4 flex items-center gap-3">
                <div className="flex-1 h-px bg-line" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
                  or continue with
                </span>
                <div className="flex-1 h-px bg-line" />
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleOAuthSignIn('google')}
                  disabled={signingIn || !authReady || isMinorBlocked}
                  className="w-full min-h-[46px] px-4 py-3 rounded-[var(--radius-button)] border border-line bg-canvas text-ink text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-surface-hover transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.62-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.01.77 3.7 1.43l2.52-2.43C16.77 4.1 14.68 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.07-1.04-.15-1.27z"
                    />
                  </svg>
                  <span className="truncate">
                    {isMinorBlocked
                      ? `Sign-In Blocked (Under ${MIN_SIGNIN_AGE})`
                      : signingIn && activeOAuthProvider === 'google'
                      ? 'Connecting to Google...'
                      : 'Continue with Google'}
                  </span>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOAuthSignIn('azure')}
                    disabled={signingIn || !authReady || isMinorBlocked}
                    className="w-full min-h-[46px] px-4 py-3 rounded-[var(--radius-button)] border border-line bg-canvas text-ink text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-surface-hover transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#F25022" d="M2 2h9.5v9.5H2z" />
                      <path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z" />
                      <path fill="#00A4EF" d="M2 12.5h9.5V22H2z" />
                      <path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z" />
                    </svg>
                    <span className="truncate">
                      {signingIn && activeOAuthProvider === 'azure'
                        ? 'Connecting...'
                        : 'Microsoft'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOAuthSignIn('apple')}
                    disabled={signingIn || !authReady || isMinorBlocked}
                    className="w-full min-h-[46px] px-4 py-3 rounded-[var(--radius-button)] border border-line bg-canvas text-ink text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-surface-hover transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"
                      />
                    </svg>
                    <span className="truncate">
                      {signingIn && activeOAuthProvider === 'apple'
                        ? 'Connecting...'
                        : 'Apple'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-line flex items-start gap-2.5 text-xs text-muted leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <p>
                  {portalRole === 'admin'
                    ? 'Sign in with the authorized platform administrator Google, Microsoft, Apple, or verified email account to open /admin.'
                    : portalRole === 'waiter'
                    ? 'Sign in with the verified email added by your restaurant owner under Settings → Waiters & Floor Staff.'
                    : 'Only essential account details are collected (DPDP Act, 2023). You can manage or delete your venue hub anytime from Settings.'}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1 text-xs text-muted">
          <span>Preview guest flow:</span>
          <Link to="/r/the-grand-cafe" className="text-accent font-semibold hover:underline whitespace-nowrap">
            The Grand Cafe Hub
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/privacy" className="hover:text-ink hover:underline whitespace-nowrap">
            Privacy
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/terms" className="hover:text-ink hover:underline whitespace-nowrap">
            Terms
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/refund-policy" className="hover:text-ink hover:underline whitespace-nowrap">
            Refund Policy
          </Link>
        </div>
      </div>
    </div>
  );
}

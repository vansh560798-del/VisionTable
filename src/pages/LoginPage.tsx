import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BellRing,
  Calendar,
  CheckCircle2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ASSETS } from '../lib/demoData';
import { ADMIN_EMAIL } from '../lib/firebase';
import {
  getTodayDateKey,
  MIN_SIGNIN_AGE,
  validateAdultBirthDate,
} from '../lib/validation';

type LoginPortalRole = 'owner' | 'waiter' | 'admin';

function parseRoleParam(value: string | null): LoginPortalRole {
  if (value === 'waiter') return 'waiter';
  if (value === 'admin') return 'admin';
  return 'owner';
}

export function LoginPage() {
  const { firebaseUser, authReady, signingIn, authError, signInWithGoogle, clearAuthError } =
    useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [imgFailed, setImgFailed] = useState(false);

  const [portalRole, setPortalRole] = useState<LoginPortalRole>(() =>
    parseRoleParam(searchParams.get('role'))
  );
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [localAgeError, setLocalAgeError] = useState<string | null>(null);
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

  const targetDestination =
    portalRole === 'waiter' ? '/waiter' : portalRole === 'admin' ? '/admin' : '/dashboard';

  useEffect(() => {
    if (authReady && firebaseUser) {
      navigate(targetDestination, { replace: true });
    }
  }, [authReady, firebaseUser, navigate, targetDestination]);

  const handleSelectRole = (nextRole: LoginPortalRole) => {
    setPortalRole(nextRole);
    setSearchParams(nextRole === 'owner' ? {} : { role: nextRole }, { replace: true });
  };

  const handleDobChange = (nextDob: string) => {
    setDateOfBirth(nextDob);
    setLocalAgeError(null);
    if (authError) clearAuthError();
  };

  const handleGoogle = async () => {
    clearAuthError();
    const check = validateAdultBirthDate(dateOfBirth, MIN_SIGNIN_AGE);
    if (!check.valid || !check.isAdult) {
      setLocalAgeError(
        check.error ||
          `Access denied: You must be at least ${MIN_SIGNIN_AGE} years old to sign in.`
      );
      dobInputRef.current?.focus();
      return;
    }

    setLocalAgeError(null);
    try {
      await signInWithGoogle(dateOfBirth);
      navigate(targetDestination, { replace: true });
    } catch {
      // Handled via authError state
    }
  };

  const displayError =
    localAgeError ||
    (isMinorBlocked ? dobCheck?.error ?? null : null) ||
    authError;

  return (
    <div className="min-h-screen bg-[#FFF8F0] text-[#432818] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Espresso & Photo Showcase */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-[#432818] overflow-hidden flex-col justify-between p-12 border-r border-[#7F5539]/25">
        {!imgFailed ? (
          <img
            src={ASSETS.grandCafeBanner}
            alt="Minimalist European bistro interior"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[#432818]">
            <UtensilsCrossed className="w-14 h-14 text-[#E6CCB2]/50" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#432818] via-[#432818]/55 to-[#432818]/70" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-[#FFF8F0] whitespace-nowrap shrink-0"
          >
            VisionStack
          </Link>
          <span className="text-xs font-medium text-[#E6CCB2] whitespace-nowrap shrink-0">
            {portalRole === 'admin'
              ? 'Platform Governance'
              : portalRole === 'waiter'
              ? 'Floor Operations'
              : 'Hospitality Hub'}
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <p className="text-2xl font-semibold leading-snug text-[#FFF8F0] text-balance">
            {portalRole === 'admin'
              ? '“Monitor every live restaurant hub, billing cycle, MRR, and overdue payment reminder from one platform console.”'
              : portalRole === 'waiter'
              ? '“Waiters respond to table bells, move dishes from kitchen to table, and verify UPI bills on one fast floor console.”'
              : '“Guests confirm their table, order dishes, summon a server, and settle the UPI bill directly from the table card.”'}
          </p>
          <p className="text-xs font-medium text-[#E6CCB2]">
            Elena Rostova · General Manager, The Grand Cafe
          </p>
        </div>
      </div>

      {/* Right Warm Cream Auth Column */}
      <div className="lg:col-span-6 flex flex-col justify-between p-5 sm:p-10 lg:p-12 bg-[#FFF8F0] text-[#432818] gap-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="lg:hidden text-xl font-bold tracking-tight text-[#432818] whitespace-nowrap shrink-0"
          >
            VisionStack
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6C4832] hover:text-[#432818] transition-colors ml-auto lg:ml-0 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to home</span>
          </Link>
        </div>

        <div className="max-w-md w-full mx-auto bg-[#E6CCB2] border border-[#7F5539]/25 rounded-2xl p-6 sm:p-8 shadow-lg">
          {/* 3-Role Portal Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#FFF8F0] border border-[#7F5539]/20 mb-6">
            <button
              type="button"
              onClick={() => handleSelectRole('owner')}
              className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                portalRole === 'owner'
                  ? 'bg-[#7F5539] text-white shadow-xs'
                  : 'text-[#6C4832] hover:text-[#432818]'
              }`}
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>Owner</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectRole('waiter')}
              className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                portalRole === 'waiter'
                  ? 'bg-[#7F5539] text-white shadow-xs'
                  : 'text-[#6C4832] hover:text-[#432818]'
              }`}
            >
              <BellRing className="w-3.5 h-3.5 shrink-0" />
              <span>Waiter</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectRole('admin')}
              className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                portalRole === 'admin'
                  ? 'bg-[#7F5539] text-white shadow-xs'
                  : 'text-[#6C4832] hover:text-[#432818]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>Super Admin</span>
            </button>
          </div>

          <p className="text-xs font-semibold tracking-wider text-[#7F5539] mb-1.5">
            {portalRole === 'admin'
              ? 'Platform Super Admin Console'
              : portalRole === 'waiter'
              ? 'Floor Service Console'
              : 'Restaurant Owner Console'}
          </p>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#432818] leading-tight">
            {portalRole === 'admin'
              ? 'Super Admin Sign-In'
              : portalRole === 'waiter'
              ? 'Waiter Floor Sign-In'
              : 'Owner Dashboard Sign-In'}
          </h1>
          <p className="mt-2 text-sm text-[#6C4832] leading-relaxed">
            {portalRole === 'admin'
              ? 'Manage all registered venues, toggle active hubs, configure billing plans, and dispatch payment reminders.'
              : portalRole === 'waiter'
              ? 'View assigned dining tables, respond to guest waiter bells, track kitchen orders, and verify table payments.'
              : 'Manage your digital menu, UPI QR setup, NFC stands, table management, analytics, and waiter team access.'}
          </p>

          {/* 18+ Age Verification Gate */}
          <div className="mt-5 p-4 rounded-xl bg-[#FFF8F0]/85 border border-[#7F5539]/25 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="login-dob"
                className="text-xs font-semibold text-[#432818] inline-flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-[#7F5539]" />
                <span>Date of Birth</span>
              </label>
              <span className="text-[11px] font-semibold text-[#7F5539]">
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
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] text-sm text-[#432818] border transition-colors focus:outline-none focus:ring-2 ${
                isMinorBlocked
                  ? 'border-red-700/60 focus:ring-red-700/25 focus:border-red-700'
                  : 'border-[#7F5539]/30 focus:ring-[#7F5539]/30 focus:border-[#7F5539]'
              }`}
            />

            <div id="dob-verification-note" className="text-xs leading-relaxed">
              {isMinorBlocked && dobCheck ? (
                <p className="inline-flex items-start gap-1.5 text-red-900 font-medium">
                  <ShieldAlert className="w-3.5 h-3.5 text-red-700 shrink-0 mt-0.5" />
                  <span>
                    Age {dobCheck.age} detected — Minors under {MIN_SIGNIN_AGE} cannot sign in.
                  </span>
                </p>
              ) : isAdultVerified && dobCheck ? (
                <p className="inline-flex items-center gap-1.5 text-[#432818] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#7F5539] shrink-0" />
                  <span>Age {dobCheck.age} verified — Eligible to sign in.</span>
                </p>
              ) : (
                <p className="text-[#6C4832]">
                  Enter your date of birth to confirm you are {MIN_SIGNIN_AGE} or older before connecting with Google.
                </p>
              )}
            </div>
          </div>

          {displayError && (
            <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-700/12 border border-red-700/30 text-xs text-red-900">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
              <span>{displayError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogle}
            disabled={signingIn || !authReady || isMinorBlocked}
            className="mt-5 w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#7F5539] text-white text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-[#6A452E] transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer shadow-xs whitespace-nowrap"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.62-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.01.77 3.7 1.43l2.52-2.43C16.77 4.1 14.68 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.07-1.04-.15-1.27z"
              />
            </svg>
            <span className="truncate">
              {isMinorBlocked
                ? `Sign-In Blocked (Under ${MIN_SIGNIN_AGE})`
                : signingIn
                ? 'Connecting to Google...'
                : portalRole === 'admin'
                ? 'Continue as Super Admin'
                : portalRole === 'waiter'
                ? 'Continue as Waiter'
                : 'Continue as Owner'}
            </span>
          </button>

          <div className="mt-6 pt-5 border-t border-[#7F5539]/20 flex items-start gap-2.5 text-xs text-[#6C4832] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#7F5539] shrink-0 mt-0.5" />
            <p>
              {portalRole === 'admin'
                ? `Sign in with the platform administrator Google account (${ADMIN_EMAIL}) to open /admin.`
                : portalRole === 'waiter'
                ? 'Sign in with the Google email added by your restaurant owner under Settings → Waiters & Floor Staff.'
                : 'New venue hubs initialize automatically on first sign-in with sample dishes, UPI QR setup, and table NFC codes.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1 text-xs text-[#6C4832]">
          <span>Preview guest flow:</span>
          <Link to="/r/the-grand-cafe" className="text-[#7F5539] font-semibold hover:underline whitespace-nowrap">
            The Grand Cafe Hub
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/r/the-grand-cafe?view=menu" className="text-[#7F5539] font-semibold hover:underline whitespace-nowrap">
            Digital Menu
          </Link>
        </div>
      </div>
    </div>
  );
}

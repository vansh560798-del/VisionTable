import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, SlidersHorizontal, X } from 'lucide-react';
import { useCookieConsent } from '../context/CookieConsentContext';

export function CookieConsentBanner() {
  const {
    consent,
    hasDecided,
    preferencesOpen,
    openPreferences,
    closePreferences,
    acceptAll,
    rejectNonEssential,
    savePreferences,
  } = useCookieConsent();

  const [analyticsDraft, setAnalyticsDraft] = useState<boolean>(consent?.analytics ?? true);

  useEffect(() => {
    if (preferencesOpen) {
      setAnalyticsDraft(consent?.analytics ?? true);
    }
  }, [preferencesOpen, consent]);

  return (
    <>
      {!hasDecided && !preferencesOpen && (
        <aside
          aria-label="Cookie and storage consent"
          className="fixed bottom-4 left-4 right-4 z-50 max-w-4xl mx-auto bg-surface border border-line rounded-[var(--radius-card)] p-4 sm:p-5 shadow-xl"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-[var(--radius-input)] bg-canvas border border-line text-accent flex items-center justify-center shrink-0 mt-0.5">
                <Cookie className="w-4 h-4" />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="font-heading text-sm font-bold text-ink">
                  We use essential storage &amp; cookies
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Essential cookies and local storage keep your sign-in session and theme working. Optional analytics measure anonymous NFC tap and link counts. Read our{' '}
                  <Link to="/privacy" className="text-accent font-semibold hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={rejectNonEssential}
                className="min-h-[40px] px-3.5 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-semibold text-ink hover:bg-surface-hover transition-colors cursor-pointer whitespace-nowrap"
              >
                Reject all
              </button>
              <button
                type="button"
                onClick={openPreferences}
                className="min-h-[40px] px-3.5 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-semibold text-ink hover:bg-surface-hover transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-muted" />
                <span>Preferences</span>
              </button>
              <button
                type="button"
                onClick={acceptAll}
                className="min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap"
              >
                Accept all
              </button>
            </div>
          </div>
        </aside>
      )}

      {preferencesOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60"
          onClick={closePreferences}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-prefs-title"
            className="bg-surface border border-line rounded-[var(--radius-card)] max-w-md w-full p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="cookie-prefs-title" className="font-heading text-lg font-bold text-ink">
                  Cookie &amp; Storage Preferences
                </h2>
                <p className="text-xs text-muted mt-1">
                  Manage how VisionStack uses browser storage and anonymous analytics under the DPDP Act, 2023.
                </p>
              </div>
              <button
                type="button"
                onClick={closePreferences}
                className="p-1.5 rounded-[var(--radius-input)] text-muted hover:text-ink hover:bg-surface-hover cursor-pointer"
                aria-label="Close cookie preferences"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-4 rounded-[var(--radius-button)] bg-canvas border border-line flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-ink">Essential Auth &amp; Theme Storage</p>
                  <p className="text-[11px] text-muted mt-0.5 leading-relaxed">
                    Required for Firebase sign-in sessions, role security, and saving your Light/Dark mode setting.
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-accent whitespace-nowrap shrink-0">
                  Always active
                </span>
              </div>

              <label className="p-4 rounded-[var(--radius-button)] bg-canvas border border-line flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-ink">Anonymous Tap &amp; Link Analytics</p>
                  <p className="text-[11px] text-muted mt-0.5 leading-relaxed">
                    Counts anonymous NFC taps, QR scans, and menu link clicks without cross-site ad tracking.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analyticsDraft}
                  onChange={(e) => setAnalyticsDraft(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-line accent-accent shrink-0"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
              <Link
                to="/privacy"
                onClick={closePreferences}
                className="text-xs font-semibold text-accent hover:underline"
              >
                Read Privacy Policy
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={rejectNonEssential}
                  className="min-h-[38px] px-3.5 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-semibold text-ink hover:bg-surface-hover cursor-pointer"
                >
                  Reject non-essential
                </button>
                <button
                  type="button"
                  onClick={() => savePreferences(analyticsDraft)}
                  className="min-h-[38px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover cursor-pointer"
                >
                  Save preferences
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

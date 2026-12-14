import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { VisionStackLogo } from './VisionStackLogo';
import { useAuth } from '../context/AuthContext';
import { useCookieConsent } from '../context/CookieConsentContext';
import { ADMIN_EMAIL } from '../lib/firebase';

export function SiteHeader() {
  const { firebaseUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/about', label: 'About' },
    { to: '/pricing', label: 'Pricing' },
    { to: '/contact', label: 'Contact' },
    { to: '/terms', label: 'Legal' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-md border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <Link
          to="/"
          className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 rounded-lg"
        >
          <VisionStackLogo size="md" />
        </Link>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-muted"
        >
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          <ThemeToggle compact />
          <Link
            to={firebaseUser ? '/dashboard' : '/login'}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
          >
            <span>{firebaseUser ? 'Dashboard' : 'Get Started'}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </Link>
        </div>

        <div className="md:hidden flex items-center gap-2 shrink-0">
          <ThemeToggle compact />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[var(--radius-input)] text-ink hover:bg-surface-hover cursor-pointer shrink-0"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-line bg-surface px-4 py-4 space-y-3">
          <div className="flex flex-col space-y-1 text-sm font-medium text-ink">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="min-h-[44px] flex items-center px-2 rounded-[var(--radius-input)] hover:bg-surface-hover transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <Link
            to={firebaseUser ? '/dashboard' : '/login'}
            onClick={() => setMobileOpen(false)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold flex items-center justify-center gap-2"
          >
            <span>{firebaseUser ? 'Open Dashboard' : 'Get Started'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { firebaseUser } = useAuth();
  const { openPreferences } = useCookieConsent();

  return (
    <footer className="relative z-10 mt-auto border-t border-line bg-surface py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-line">
          <div className="space-y-3">
            <VisionStackLogo size="md" />
            <p className="text-xs text-muted leading-relaxed max-w-xs">
              Every connection starts with a tap. Smart digital experiences for modern businesses.
            </p>
            <div className="pt-1 space-y-1 text-xs text-muted">
              <p className="font-semibold text-ink">VisionStack Digital Platform</p>
              <p>Operating Region: India</p>
              <p>
                Support &amp; Grievance:{' '}
                <a
                  href={`mailto:${ADMIN_EMAIL}`}
                  className="text-accent hover:underline break-all"
                >
                  {ADMIN_EMAIL}
                </a>
              </p>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-ink">Company &amp; Product</p>
            <div className="flex flex-col space-y-2 text-muted">
              <Link to="/" className="hover:text-ink">Home</Link>
              <Link to="/about" className="hover:text-ink">About Us</Link>
              <Link to="/pricing" className="hover:text-ink">Pricing</Link>
              <Link to="/contact" className="hover:text-ink">Contact Us</Link>
              <Link to="/r/the-grand-cafe" className="hover:text-ink">Guest Hub Demo</Link>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-ink">Portals</p>
            <div className="flex flex-col space-y-2 text-muted">
              <Link to={firebaseUser ? '/dashboard' : '/login'} className="hover:text-ink">
                Owner Dashboard
              </Link>
              <Link to={firebaseUser ? '/waiter' : '/login?role=waiter'} className="hover:text-ink">
                Waiter Console
              </Link>
              <Link to={firebaseUser ? '/admin' : '/login?role=admin'} className="hover:text-ink">
                Super Admin
              </Link>
              <Link to="/r/the-grand-cafe?view=menu" className="hover:text-ink">
                Digital Menu Demo
              </Link>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-ink">Legal &amp; Compliance</p>
            <div className="flex flex-col space-y-2 text-muted">
              <Link to="/privacy" className="hover:text-ink">
                Privacy Policy (DPDP 2023)
              </Link>
              <Link to="/terms" className="hover:text-ink">
                Terms &amp; Conditions
              </Link>
              <Link to="/refund-policy" className="hover:text-ink">
                Refund &amp; Cancellation Policy
              </Link>
              <Link to="/privacy#grievance" className="hover:text-ink">
                Grievance Officer
              </Link>
              <button
                type="button"
                onClick={openPreferences}
                className="text-left hover:text-ink cursor-pointer"
              >
                Cookie settings
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted">
          <span>© {new Date().getFullYear()} visionstack · All rights reserved</span>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/privacy" className="hover:text-ink">Privacy</Link>
            <span aria-hidden="true">·</span>
            <Link to="/terms" className="hover:text-ink">Terms</Link>
            <span aria-hidden="true">·</span>
            <Link to="/refund-policy" className="hover:text-ink">Refunds</Link>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px]">https://visionstack.ai.studio</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

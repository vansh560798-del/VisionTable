import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Clock, Mail, ShieldCheck } from 'lucide-react';
import { ContactFormBlock } from '../components/ContactFormBlock';
import { SiteFooter, SiteHeader } from '../components/SiteHeaderFooter';
import { useAuth } from '../context/AuthContext';
import { PLAN_CATALOG } from '../lib/demoData';
import { ADMIN_EMAIL } from '../lib/supabase';

export function AboutPage() {
  const { firebaseUser } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <SiteHeader />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        <div className="space-y-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to VisionStack home</span>
          </Link>

          <div className="space-y-3 max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">
              About VisionStack
            </p>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-ink text-balance">
              Every connection starts with a tap.
            </h1>
            <p className="text-sm sm:text-base text-muted leading-relaxed">
              VisionStack is a digital hospitality and business experience platform built to connect guests to digital restaurant menus, Google Reviews, direct UPI payments, and social channels from a single NFC tap or QR scan.
            </p>
          </div>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: 'Mobile-First Guest Hubs',
              body: 'Every venue receives its own customizable hub URL (/r/slug) with light or dark styling, dietary tags, table confirmation, and zero app installation required.',
            },
            {
              title: 'Three Dedicated Portals',
              body: 'Owners manage menus, QR codes, and analytics; Waiters respond to table bells and orders on /waiter; the Super Admin verifies plan activations on /admin.',
            },
            {
              title: 'Compliance by Design',
              body: 'Built with 18+ age verification, admin-reviewed plan approvals, transparent monthly rupee pricing with no hidden fees, and DPDP Act 2023 consent controls.',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="bg-surface border border-line rounded-[var(--radius-card)] p-6 space-y-2.5"
            >
              <h2 className="font-heading text-base font-bold text-ink">{card.title}</h2>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">{card.body}</p>
            </div>
          ))}
        </section>

        <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-heading text-lg font-bold text-ink">
              Explore VisionStack live
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              Try our sample cafe hub or create your own venue workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/r/the-grand-cafe"
              className="min-h-[42px] px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-semibold text-ink hover:bg-surface-hover inline-flex items-center"
            >
              View Demo Hub
            </Link>
            <Link
              to={firebaseUser ? '/dashboard' : '/login'}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
            >
              <span>{firebaseUser ? 'Open Dashboard' : 'Get Started'}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

export function ContactPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <SiteHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        <div className="space-y-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to VisionStack home</span>
          </Link>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">
            Contact VisionStack
          </p>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-ink text-balance">
            Let&apos;s talk about your venue deployment
          </h1>
          <p className="text-sm sm:text-base text-muted max-w-2xl leading-relaxed">
            Questions about NFC table stands, multi-outlet Enterprise plans, billing approvals, or data requests? Reach us directly below.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h2 className="font-heading text-lg font-bold text-ink">Direct Channels</h2>
              <p className="text-xs text-muted">
                Operated in India for cafes, dining rooms, and hospitality groups.
              </p>
            </div>

            <div className="space-y-4 pt-2 border-t border-line text-xs sm:text-sm">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-ink">Support &amp; Plan Approvals</p>
                  <a
                    href={`mailto:${ADMIN_EMAIL}`}
                    className="text-accent hover:underline break-all"
                  >
                    {ADMIN_EMAIL}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-ink">Support Hours</p>
                  <p className="text-muted">Monday – Friday · 10:00 AM – 6:00 PM IST</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-ink">Grievance &amp; Privacy Desk</p>
                  <p className="text-muted">
                    View full DPDP Act 2023 disclosures and 48-hour SLA on our{' '}
                    <Link to="/privacy#grievance" className="text-accent font-semibold hover:underline">
                      Grievance Officer page
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8">
            <h2 className="font-heading text-lg font-bold text-ink">Contact our team</h2>
            <p className="text-xs sm:text-sm text-muted mt-1">
              Share your venue details and phone number and our team will follow up.
            </p>
            <ContactFormBlock />
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

export function PricingPage() {
  const { firebaseUser } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <SiteHeader />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        <div className="space-y-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to VisionStack home</span>
          </Link>

          <div className="space-y-3 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">
              Transparent Software Subscriptions
            </p>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-ink text-balance">
              Clear monthly pricing with zero hidden charges
            </h1>
            <p className="text-sm sm:text-base text-muted leading-relaxed">
              Every plan includes your customizable NFC and QR hub, digital menu editor, table reservations widget, UPI QR checkout, and live floor consoles. Physical NFC cards &amp; table stands are priced separately.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(['starter', 'pro', 'enterprise'] as const).map((planKey) => {
            const plan = PLAN_CATALOG[planKey];
            const featured = planKey === 'pro';
            return (
              <div
                key={planKey}
                className={`bg-surface rounded-[var(--radius-card)] p-6 sm:p-8 flex flex-col justify-between border ${
                  featured ? 'border-accent ring-1 ring-accent/30' : 'border-line'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-accent">{plan.audience}</p>
                    {featured && (
                      <span className="text-[11px] font-mono font-semibold text-accent uppercase tracking-wider">
                        Popular
                      </span>
                    )}
                  </div>
                  <h2 className="font-heading text-xl font-bold mt-1 text-ink">{plan.name}</h2>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold font-mono tabular-nums text-ink">
                      ₹{plan.price.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-muted">/ month · Software only</span>
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-muted">
                    {plan.hardwareNote}
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 shrink-0 text-accent" />
                        <span className="leading-snug text-ink">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={firebaseUser ? `/dashboard?plan=${planKey}` : `/login?plan=${planKey}`}
                  className={`mt-7 min-h-[44px] py-2.5 px-4 rounded-[var(--radius-button)] text-xs font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap ${
                    featured
                      ? 'bg-accent text-accent-fg hover:bg-accent-hover'
                      : 'bg-canvas border border-line text-ink hover:bg-surface-hover'
                  }`}
                >
                  {firebaseUser ? 'Request / Open Dashboard' : `Get Started with ${plan.name}`}
                </Link>
              </div>
            );
          })}
        </div>

        <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 space-y-2 text-xs sm:text-sm text-muted">
          <p className="font-semibold text-ink">Software Subscriptions vs. Physical NFC Cards</p>
          <p className="leading-relaxed">
            Monthly subscription prices cover software hosting, digital menus, reservations, analytics, and tracked NFC/QR slot limits. Physical NFC cards and acrylic table stands are billed separately (not included in monthly plan prices). New venue plans start in{' '}
            <span className="font-semibold text-ink">Pending Approval</span> and activate once verified by the platform administrator. Review our{' '}
            <Link to="/refund-policy" className="text-accent font-semibold hover:underline">
              Refund &amp; Cancellation Policy
            </Link>{' '}
            or{' '}
            <Link to="/terms" className="text-accent font-semibold hover:underline">
              Terms &amp; Conditions
            </Link>{' '}
            anytime.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

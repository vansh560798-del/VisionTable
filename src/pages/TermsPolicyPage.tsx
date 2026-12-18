import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Mail, ShieldCheck } from 'lucide-react';
import { SiteFooter, SiteHeader } from '../components/SiteHeaderFooter';
import { useCookieConsent } from '../context/CookieConsentContext';
import { ADMIN_EMAIL } from '../lib/supabase';

export type LegalSectionView = 'terms' | 'privacy' | 'refund';

interface TermsPolicyPageProps {
  initialSection?: LegalSectionView;
}

const TERMS_SECTIONS = [
  {
    number: '01',
    title: 'Acceptance & 18+ Eligibility',
    body: 'By creating an account or accessing VisionStack Owner, Waiter, or Super Admin portals, you agree to these Terms & Conditions and our Privacy Policy. You must verify that you are at least 18 years old via date of birth prior to Google authentication.',
  },
  {
    number: '02',
    title: 'Plan Requests & Admin Approval',
    body: 'New venue hubs and plan upgrades (Starter, Pro, or Enterprise) begin in Pending Approval status. Public guest hubs and plan-specific NFC/QR card quotas remain locked until verified and activated by the platform administrator.',
  },
  {
    number: '03',
    title: 'Software Pricing & Separate Hardware Costs',
    body: 'Monthly software tiers (Starter at ₹499/month, Pro at ₹1,499/month, and Enterprise at ₹2,999/month) cover software platform access and tracked card quotas with zero hidden convenience fees. Physical NFC cards and acrylic table stands are billed separately and are not included in monthly subscription prices.',
  },
  {
    number: '04',
    title: 'Venue Owner Responsibilities',
    body: 'Restaurant owners are responsible for the accuracy and legality of menu listings, item pricing, tax display, UPI merchant IDs/QR codes, external links, and floor waiter assignments under their venue.',
  },
  {
    number: '05',
    title: 'Intellectual Property & Acceptable Use',
    body: 'The VisionStack brand, software architecture, and visual design remain the property of VisionStack. Custom venue logos, dish photos, and menu copy remain owned by the respective business. Misleading redirects, spoofed UPI details, or unauthorized tampering are prohibited.',
  },
  {
    number: '06',
    title: 'Governing Law & Jurisdiction',
    body: 'These Terms are governed by the laws of India, including the Information Technology Act, 2000, the Consumer Protection Act, 2019, and the Digital Personal Data Protection Act, 2023. Disputes are subject to competent Indian courts.',
  },
];

const PRIVACY_DATA_ROWS = [
  {
    field: 'Name & Google Email',
    purpose: 'Account creation, role matching (Owner / Waiter / Admin), and support communication',
    retention: 'Until account or venue hub deletion',
  },
  {
    field: 'Phone Number (Inquiries & Venues)',
    purpose: 'Responding to deployment inquiries and displaying guest host-desk contact if configured',
    retention: 'Until inquiry closure or venue edit',
  },
  {
    field: 'Date of Birth (Verification Input)',
    purpose: 'Confirming 18+ age eligibility during sign-in (Digital Personal Data Protection Act, 2023)',
    retention: 'Verified at sign-in; eligibility recorded on profile',
  },
  {
    field: 'Anonymous Guest Tap & Click Events',
    purpose: 'Powering the restaurant’s own NFC/QR analytics, table calls, and order floor console',
    retention: 'Session-scoped visitor IDs; aggregated for venue',
  },
  {
    field: 'Browser Theme & Consent Choice',
    purpose: 'Remembering Light/Dark mode and cookie preferences locally on your device',
    retention: 'Stored locally until cleared by browser',
  },
];

const THIRD_PARTY_SERVICES = [
  {
    service: 'Firebase Authentication & Cloud Firestore',
    category: 'Essential Infrastructure',
    purpose: 'Google sign-in security, venue profiles, digital menus, table orders, and role rules',
    consentMode: 'Always active (essential)',
  },
  {
    service: 'Google Fonts (Manrope & Inter)',
    category: 'Typography',
    purpose: 'Consistent typographic rendering across landing, dashboard, and guest hub views',
    consentMode: 'Standard asset request',
  },
  {
    service: 'Third-Party Ad Pixels / Behavioral Trackers',
    category: 'Marketing / Tracking',
    purpose: 'None used — VisionStack loads zero external ad pixels or cross-site trackers',
    consentMode: 'Not present',
  },
];

const REFUND_TIMELINE_STEPS = [
  'Plan / Order Requested',
  'Pending Review Window',
  'Cancellation or Check',
  'Decision Confirmed',
  'Refund Credited (5–7 Days)',
];

export function TermsPolicyPage({ initialSection = 'terms' }: TermsPolicyPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { openPreferences } = useCookieConsent();
  const [activeTab, setActiveTab] = useState<LegalSectionView>(initialSection);

  useEffect(() => {
    setActiveTab(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (location.hash === '#grievance') {
      setActiveTab('privacy');
      const timer = window.setTimeout(() => {
        document.getElementById('grievance')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0 });
    return undefined;
  }, [location.hash, location.pathname]);

  const handleSwitchSection = (next: LegalSectionView) => {
    setActiveTab(next);
    const route =
      next === 'privacy' ? '/privacy' : next === 'refund' ? '/refund-policy' : '/terms';
    if (location.pathname !== route) {
      navigate(route);
    }
  };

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

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>Legal &amp; Compliance</span>
              <span aria-hidden="true">·</span>
              <span>DPDP Act 2023 &amp; IT Act 2000</span>
              <span aria-hidden="true">·</span>
              <span>Effective 2026</span>
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-ink text-balance">
              {activeTab === 'privacy'
                ? 'Privacy Policy & Grievance Redressal'
                : activeTab === 'refund'
                ? 'Refund & Cancellation Policy'
                : 'Terms & Conditions'}
            </h1>
            <p className="text-sm sm:text-base text-muted leading-relaxed max-w-2xl">
              Clear disclosures governing data collection under India’s Digital Personal Data Protection Act, 2023, transparent billing terms, and cancellation timelines.
            </p>
          </div>

          {/* Standalone Route Switcher */}
          <div
            role="tablist"
            aria-label="Legal policy documents"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[var(--radius-button)] bg-surface border border-line"
          >
            {(
              [
                { key: 'terms', label: 'Terms & Conditions' },
                { key: 'privacy', label: 'Privacy Policy' },
                { key: 'refund', label: 'Refund & Cancellation' },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={activeTab === item.key}
                onClick={() => handleSwitchSection(item.key)}
                className={`min-h-[38px] px-4 py-1.5 rounded-[var(--radius-input)] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === item.key
                    ? 'bg-accent text-accent-fg'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* TERMS & CONDITIONS */}
        {activeTab === 'terms' && (
          <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8 space-y-6">
            <div className="pb-4 border-b border-line space-y-1">
              <p className="font-mono text-xs uppercase tracking-[0.12em] text-accent">
                Legal · Terms &amp; Conditions
              </p>
              <h2 className="font-heading text-2xl font-bold text-ink">
                Platform Terms of Service
              </h2>
              <p className="text-xs sm:text-sm text-muted">
                Please read these terms before activating a venue hub or requesting a paid subscription plan.
              </p>
            </div>

            <div className="divide-y divide-line">
              {TERMS_SECTIONS.map((item) => (
                <article
                  key={item.number}
                  className="py-5 first:pt-1 last:pb-1 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6"
                >
                  <div className="md:col-span-4 flex items-baseline gap-2.5">
                    <span className="font-mono text-xs text-accent tabular-nums">
                      {item.number}.
                    </span>
                    <h3 className="font-heading text-sm sm:text-base font-semibold text-ink">
                      {item.title}
                    </h3>
                  </div>
                  <p className="md:col-span-8 text-xs sm:text-sm text-muted leading-relaxed">
                    {item.body}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* PRIVACY POLICY (DPDP ACT 2023 + GRIEVANCE OFFICER + THIRD-PARTY AUDIT) */}
        {activeTab === 'privacy' && (
          <div className="space-y-8">
            <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8 space-y-6">
              <div className="pb-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-accent">
                    DPDP Act, 2023 · Data Minimization
                  </p>
                  <h2 className="font-heading text-2xl font-bold text-ink">
                    1. Information We Collect &amp; Why
                  </h2>
                  <p className="text-xs sm:text-sm text-muted">
                    VisionStack collects only the essential data required to operate hospitality hubs and verify eligibility. We never sell personal data.
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[var(--radius-input)] bg-canvas border border-line text-xs font-semibold text-ink shrink-0 self-start">
                  <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
                  <span>DPDP Act, 2023 Aligned</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-line text-muted font-mono text-[11px] uppercase tracking-wider">
                      <th className="py-3 pr-4">Data Collected</th>
                      <th className="py-3 pr-4">Why We Collect It</th>
                      <th className="py-3">Retention</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {PRIVACY_DATA_ROWS.map((row) => (
                      <tr key={row.field}>
                        <td className="py-3.5 pr-4 font-semibold text-ink align-top">
                          {row.field}
                        </td>
                        <td className="py-3.5 pr-4 text-muted leading-relaxed align-top">
                          {row.purpose}
                        </td>
                        <td className="py-3.5 text-muted align-top whitespace-nowrap">
                          {row.retention}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Cookies & Third-Party Scripts Transparency */}
            <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8 space-y-6">
              <div className="pb-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-accent">
                    2. Cookies &amp; Third-Party Services
                  </p>
                  <h2 className="font-heading text-xl font-bold text-ink">
                    Script &amp; Storage Disclosure
                  </h2>
                  <p className="text-xs sm:text-sm text-muted">
                    Essential cookies/storage keep sign-in and theme settings working. Optional analytics can be managed anytime.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openPreferences}
                  className="min-h-[38px] px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-semibold text-ink hover:bg-surface-hover cursor-pointer whitespace-nowrap self-start sm:self-center"
                >
                  Manage Cookie Preferences
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-line text-muted font-mono text-[11px] uppercase tracking-wider">
                      <th className="py-3 pr-4">Service</th>
                      <th className="py-3 pr-4">Category</th>
                      <th className="py-3 pr-4">Purpose</th>
                      <th className="py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {THIRD_PARTY_SERVICES.map((svc) => (
                      <tr key={svc.service}>
                        <td className="py-3.5 pr-4 font-semibold text-ink align-top">
                          {svc.service}
                        </td>
                        <td className="py-3.5 pr-4 text-muted align-top whitespace-nowrap">
                          {svc.category}
                        </td>
                        <td className="py-3.5 pr-4 text-muted leading-relaxed align-top">
                          {svc.purpose}
                        </td>
                        <td className="py-3.5 font-medium text-accent align-top whitespace-nowrap">
                          {svc.consentMode}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Grievance Officer (IT Act 2000 & DPDP Act 2023) */}
            <section
              id="grievance"
              className="bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8 scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-8 space-y-4">
                <div className="space-y-1">
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-accent">
                    3. IT Act, 2000 &amp; DPDP Act, 2023
                  </p>
                  <h2 className="font-heading text-2xl font-bold text-ink">
                    Grievance Officer
                  </h2>
                  <p className="text-xs sm:text-sm text-muted leading-relaxed">
                    As required under the Information Technology Act, 2000, the Intermediary Guidelines Rules, and the Digital Personal Data Protection Act, 2023, complaints or data-deletion requests may be directed to our Grievance Desk.
                  </p>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-line text-xs sm:text-sm">
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Designated Officer
                    </dt>
                    <dd className="font-semibold text-ink mt-1">
                      VisionStack Grievance Desk (Platform Administrator)
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Official Grievance Email
                    </dt>
                    <dd className="font-semibold text-ink mt-1">
                      <a
                        href={`mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent('VisionStack Grievance / Privacy Request')}`}
                        className="text-accent hover:underline inline-flex items-center gap-1.5 break-all"
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>{ADMIN_EMAIL}</span>
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Jurisdiction &amp; Region
                    </dt>
                    <dd className="text-ink mt-1">India · VisionStack Digital Platform</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Support Hours
                    </dt>
                    <dd className="text-ink mt-1">Mon – Fri · 10:00 AM – 6:00 PM IST</dd>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-4 bg-canvas border border-line rounded-[var(--radius-button)] p-5 space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  Acknowledgment SLA
                </p>
                <p className="font-heading text-3xl font-bold font-mono tabular-nums text-ink">
                  48 hours
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Grievances and personal data erasure requests are acknowledged within 48 hours and resolved within 15 working days.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* REFUND & CANCELLATION POLICY */}
        {activeTab === 'refund' && (
          <div className="space-y-8">
            <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8 space-y-6">
              <div className="pb-4 border-b border-line space-y-1">
                <p className="font-mono text-xs uppercase tracking-[0.12em] text-accent">
                  Consumer Protection (E-Commerce) Rules, 2020
                </p>
                <h2 className="font-heading text-2xl font-bold text-ink">
                  Refund &amp; Cancellation Windows
                </h2>
                <p className="text-xs sm:text-sm text-muted">
                  Clear, upfront timelines for plan cancellations, billing adjustments, and NFC stand replacements.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="p-5 rounded-[var(--radius-button)] bg-canvas border border-line space-y-2">
                  <p className="font-heading text-2xl font-bold font-mono tabular-nums text-ink">
                    24 hours
                  </p>
                  <p className="text-sm font-semibold text-ink">Cancel pending requests</p>
                  <p className="text-xs text-muted leading-relaxed">
                    Cancel any pending subscription or hardware request within 24 hours (or anytime before Super Admin approval) with zero penalty.
                  </p>
                </div>

                <div className="p-5 rounded-[var(--radius-button)] bg-canvas border border-line space-y-2">
                  <p className="font-heading text-2xl font-bold font-mono tabular-nums text-ink">
                    7 days
                  </p>
                  <p className="text-sm font-semibold text-ink">Billing &amp; hardware review</p>
                  <p className="text-xs text-muted leading-relaxed">
                    Report duplicate charges, plan billing errors, or defective physical NFC cards/stands within 7 days of delivery or activation.
                  </p>
                </div>

                <div className="p-5 rounded-[var(--radius-button)] bg-canvas border border-line space-y-2">
                  <p className="font-heading text-2xl font-bold font-mono tabular-nums text-ink">
                    5–7 days
                  </p>
                  <p className="text-sm font-semibold text-ink">Refund credited</p>
                  <p className="text-xs text-muted leading-relaxed">
                    Approved refunds are returned to the original UPI ID, bank account, or card payment method within 5–7 business days.
                  </p>
                </div>
              </div>

              {/* Step Strip */}
              <div className="pt-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted mb-3">
                  Refund Lifecycle
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {REFUND_TIMELINE_STEPS.map((step, idx) => (
                    <div
                      key={step}
                      className="px-3 py-2.5 rounded-[var(--radius-input)] bg-canvas border border-line flex items-center gap-2 text-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />
                      <span className="font-medium text-ink truncate">
                        {idx + 1}. {step}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-line grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm text-muted leading-relaxed">
                <div className="space-y-1.5">
                  <h3 className="font-heading text-sm font-semibold text-ink">
                    Monthly SaaS Subscriptions
                  </h3>
                  <p>
                    You may pause your restaurant hub or request plan cancellation at any time before your next monthly due date so you are not billed for subsequent cycles. No hidden cancellation fees apply.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-heading text-sm font-semibold text-ink">
                    How to Request a Cancellation or Refund
                  </h3>
                  <p>
                    Email{' '}
                    <a href={`mailto:${ADMIN_EMAIL}`} className="text-accent font-semibold hover:underline">
                      {ADMIN_EMAIL}
                    </a>{' '}
                    with your restaurant name, slug, and payment/UPI reference, or send a note via our{' '}
                    <Link to="/contact" className="text-accent font-semibold hover:underline">
                      Contact page
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Bottom Contact Callout */}
        <section className="bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-heading text-base font-bold text-ink flex items-center gap-2">
              <Clock className="w-4 h-4 text-accent" />
              <span>Need help with compliance, billing, or onboarding?</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              Reach our team directly via our Contact page or review transparent plan pricing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/pricing"
              className="min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-semibold text-ink hover:bg-surface-hover inline-flex items-center"
            >
              View Pricing
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
            >
              <span>Contact our team</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Check,
  CheckCircle2,
  Contact2,
  CreditCard,
  Instagram,
  LayoutGrid,
  Link2,
  Menu,
  QrCode,
  Shield,
  Smartphone,
  Star,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { LandingSceneCanvas } from '../components/LandingSceneCanvas';
import { ThemeToggle } from '../components/ThemeToggle';
import { VisionStackLogo } from '../components/VisionStackLogo';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ASSETS, PLAN_CATALOG } from '../lib/demoData';

type HeroTab = 'hub' | 'menu' | 'review' | 'pay';
type ShowcaseTab = 'cards' | 'stands' | 'mobile' | 'dashboards';
type ChapterId = 'home' | 'features' | 'solutions' | 'pricing' | 'contact';

const CHAPTER_RAIL: ReadonlyArray<{ id: ChapterId; num: string; label: string }> = [
  { id: 'home', num: '00', label: 'Overview' },
  { id: 'features', num: '01', label: 'Capabilities' },
  { id: 'solutions', num: '02', label: 'Solutions' },
  { id: 'pricing', num: '03', label: 'Workflow & Plans' },
  { id: 'contact', num: '04', label: 'Contact' },
];

const HERO_INDEX_ITEMS: ReadonlyArray<{
  num: string;
  title: string;
  target: string;
  focusIdx: number;
}> = [
  { num: '01', title: 'NFC Hubs', target: '#features', focusIdx: 0 },
  { num: '02', title: 'Digital Menus', target: '#solutions', focusIdx: 1 },
  { num: '03', title: 'UPI & Reviews', target: '#solutions', focusIdx: 2 },
  { num: '04', title: 'Floor Consoles', target: '#pricing', focusIdx: 3 },
];

export function LandingPage() {
  const { firebaseUser } = useAuth();
  const { isDark } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroTab, setHeroTab] = useState<HeroTab>('hub');
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('cards');
  const [activeChapter, setActiveChapter] = useState<ChapterId>('home');

  // Camera choreography refs (updated without re-rendering React)
  const scrollProgressRef = useRef<number>(0);
  const focusIndexRef = useRef<number | null>(null);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactVenue, setContactVenue] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  // Legal notice modal state
  const [legalDialog, setLegalDialog] = useState<'privacy' | 'terms' | null>(null);

  // Continuous scroll progress + chapter tracking
  useEffect(() => {
    const updateScroll = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(doc.scrollHeight - window.innerHeight, 1);
      scrollProgressRef.current = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveChapter(entry.target.id as ChapterId);
          }
        }
      },
      { rootMargin: '-38% 0px -48% 0px', threshold: 0.01 },
    );

    CHAPTER_RAIL.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
      observer.disconnect();
    };
  }, []);

  const scrollToChapter = (id: ChapterId) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleContactSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = contactName.trim();
    const trimmedEmail = contactEmail.trim();
    const trimmedMsg = contactMessage.trim();

    if (!trimmedName) {
      setContactError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setContactError('Please enter a valid email address.');
      return;
    }
    if (trimmedMsg.length < 10) {
      setContactError('Please include a brief note (at least 10 characters).');
      return;
    }

    setContactError(null);
    setContactSubmitted(true);
  };

  return (
    <div id="home" className="relative min-h-screen bg-canvas text-ink flex flex-col">
      {/* Fixed 3D Architectural Courtyard Backdrop */}
      <LandingSceneCanvas
        isDark={isDark}
        scrollProgressRef={scrollProgressRef}
        focusIndexRef={focusIndexRef}
      />

      {/* Sticky Single-Row Top Bar (3-Zone Contract, glass-free scrim for WebGL performance) */}
      <header className="sticky top-0 z-40 landing-bar-scrim border-b border-line">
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
            {[
              ['#home', 'Home'],
              ['#features', 'Features'],
              ['#solutions', 'Solutions'],
              ['#pricing', 'Pricing'],
              ['#contact', 'Contact'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {label}
              </a>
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
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[var(--radius-input)] text-ink hover:bg-surface-hover cursor-pointer shrink-0"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-line bg-surface px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-1 text-sm font-medium text-ink">
              {[
                ['#home', 'Home'],
                ['#features', 'Features'],
                ['#solutions', 'Solutions'],
                ['#pricing', 'Pricing'],
                ['#contact', 'Contact'],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] flex items-center px-2 rounded-[var(--radius-input)] hover:bg-surface-hover transition-colors"
                >
                  {label}
                </a>
              ))}
            </div>
            <div className="pt-3 border-t border-line grid grid-cols-2 gap-2">
              <Link
                to={firebaseUser ? '/dashboard' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center justify-center px-3 rounded-[var(--radius-button)] bg-accent text-xs font-semibold text-accent-fg whitespace-nowrap"
              >
                {firebaseUser ? 'Dashboard' : 'Get Started'}
              </Link>
              <Link
                to="/r/the-grand-cafe"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center justify-center px-3 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-semibold text-ink whitespace-nowrap"
              >
                Live Hub Demo
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Desktop Right-Edge Chapter Progress Rail */}
      <aside
        aria-label="Chapter progress"
        className="hidden xl:flex fixed right-6 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-3 pointer-events-auto"
      >
        {CHAPTER_RAIL.map((ch) => {
          const active = activeChapter === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => scrollToChapter(ch.id)}
              aria-label={`Jump to ${ch.label}`}
              className="group flex items-center gap-2.5 cursor-pointer py-0.5"
            >
              <span
                className={`font-mono text-[10px] tracking-wider uppercase transition-opacity ${
                  active
                    ? 'opacity-100 text-ink font-semibold'
                    : 'opacity-0 group-hover:opacity-80 text-muted'
                }`}
              >
                {ch.num} {ch.label}
              </span>
              <span
                className={`block h-[2px] transition-all duration-300 rounded-full ${
                  active
                    ? 'w-7 bg-accent'
                    : 'w-3 bg-muted/40 group-hover:w-5 group-hover:bg-ink/70'
                }`}
              />
            </button>
          );
        })}
      </aside>

      {/* Main Editorial Scroll Flow Layered Above 3D Scene */}
      <main className="relative z-10 flex-1">
        {/* Chapter 00: Editorial Split Hero */}
        <section className="min-h-[calc(100svh-4rem)] flex flex-col justify-between border-b border-line/70">
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 lg:pt-14 lg:pb-12 flex-1 flex flex-col justify-between gap-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center my-auto">
              {/* Left Editorial Manifesto */}
              <div className="lg:col-span-6 space-y-6 landing-scrim border border-line/80 rounded-[var(--radius-card)] p-6 sm:p-8 lg:p-9">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                  00 · Smart digital experiences for modern businesses
                </p>

                <h1 className="font-heading text-3xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight text-ink leading-[1.06] text-balance">
                  Every connection starts with a tap.
                </h1>

                <p className="text-base sm:text-lg text-muted leading-relaxed max-w-[54ch]">
                  Bring your restaurant&apos;s digital experience together with smart NFC and QR
                  solutions. Menus, reviews, payments and social links — all in one place.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to={firebaseUser ? '/dashboard' : '/login'}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{firebaseUser ? 'Open Dashboard' : 'Get Started'}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </Link>
                  <a
                    href="#solutions"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[var(--radius-button)] bg-surface border border-line text-ink text-sm font-semibold hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Explore Solutions</span>
                  </a>
                </div>

                <div className="pt-4 border-t border-line flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
                  <span>Zero app download required</span>
                  <span aria-hidden="true">·</span>
                  <span>Custom per-venue branding</span>
                  <span aria-hidden="true">·</span>
                  <Link
                    to="/r/the-grand-cafe"
                    className="font-semibold text-ink hover:text-accent underline underline-offset-4 whitespace-nowrap"
                  >
                    Open sample guest page
                  </Link>
                </div>
              </div>

              {/* Right Interactive Guest Hub & Hardware Preview Window */}
              <div className="lg:col-span-6">
                <div className="landing-card-scrim border border-line rounded-[var(--radius-card)] p-4 sm:p-6 shadow-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
                    {/* Hardware NFC Surface */}
                    <div className="sm:col-span-6 relative rounded-[var(--radius-button)] overflow-hidden bg-forest min-h-[260px] flex flex-col justify-between">
                      <img
                        src={ASSETS.heroNfcCard}
                        alt="Minimalist tabletop NFC stand ready for guest tap"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-80"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/45 to-forest/25" />

                      <div className="relative z-10 p-4 flex items-center justify-between">
                        <VisionStackLogo variant="mark" size="sm" tone="cream" />
                        <span className="text-[11px] font-mono text-sage">NFC · QR</span>
                      </div>

                      <div className="relative z-10 p-4 space-y-1 text-cream">
                        <p className="text-[11px] font-medium text-sage">
                          Table 04 · Ready to scan
                        </p>
                        <p className="font-heading text-lg font-bold leading-snug">The Grand Cafe</p>
                        <p className="text-xs text-cream/80 leading-relaxed">
                          Tap a smartphone to launch the venue hub directly in the browser.
                        </p>
                      </div>
                    </div>

                    {/* Live Interactive Phone Hub Preview */}
                    <div className="sm:col-span-6 bg-canvas border border-line rounded-[var(--radius-button)] p-4 flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink">Guest Experience</span>
                          <span className="text-[11px] text-muted font-mono">visionstack.ai.studio</span>
                        </div>

                        <div
                          role="tablist"
                          aria-label="Preview NFC guest actions"
                          className="grid grid-cols-4 gap-1 p-1 bg-surface border border-line rounded-[var(--radius-input)]"
                        >
                          {(
                            [
                              ['hub', 'Hub'],
                              ['menu', 'Menu'],
                              ['review', 'Review'],
                              ['pay', 'Pay'],
                            ] as const
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              role="tab"
                              aria-selected={heroTab === id}
                              onClick={() => setHeroTab(id)}
                              className={`py-1.5 px-1 rounded-[7px] text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                heroTab === id
                                  ? 'bg-accent text-accent-fg'
                                  : 'text-muted hover:text-ink'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        {heroTab === 'hub' && (
                          <div className="space-y-2">
                            <div className="p-2.5 rounded-[var(--radius-input)] bg-surface border border-line flex items-center justify-between">
                              <div className="flex items-center gap-2 min-w-0">
                                <UtensilsCrossed className="w-3.5 h-3.5 text-accent shrink-0" />
                                <span className="text-xs font-semibold text-ink truncate">Digital Menu</span>
                              </div>
                              <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
                            </div>
                            <div className="p-2.5 rounded-[var(--radius-input)] bg-surface border border-line flex items-center justify-between">
                              <div className="flex items-center gap-2 min-w-0">
                                <Star className="w-3.5 h-3.5 text-accent shrink-0" />
                                <span className="text-xs font-semibold text-ink truncate">Google Review</span>
                              </div>
                              <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
                            </div>
                            <div className="p-2.5 rounded-[var(--radius-input)] bg-surface border border-line flex items-center justify-between">
                              <div className="flex items-center gap-2 min-w-0">
                                <QrCode className="w-3.5 h-3.5 text-accent shrink-0" />
                                <span className="text-xs font-semibold text-ink truncate">UPI Table Payment</span>
                              </div>
                              <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
                            </div>
                          </div>
                        )}

                        {heroTab === 'menu' && (
                          <div className="space-y-2">
                            <div className="p-2.5 rounded-[var(--radius-input)] bg-surface border border-line flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-ink truncate">
                                  Black Truffle Tagliatelle
                                </p>
                                <p className="text-[11px] text-muted truncate">Veg · Signatures</p>
                              </div>
                              <span className="text-xs font-mono font-semibold tabular-nums text-ink shrink-0">
                                ₹320
                              </span>
                            </div>
                            <div className="p-2.5 rounded-[var(--radius-input)] bg-surface border border-line flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-ink truncate">
                                  Kyoto Matcha Tiramisu
                                </p>
                                <p className="text-[11px] text-muted truncate">Veg · Patisserie</p>
                              </div>
                              <span className="text-xs font-mono font-semibold tabular-nums text-ink shrink-0">
                                ₹180
                              </span>
                            </div>
                          </div>
                        )}

                        {heroTab === 'review' && (
                          <div className="p-3 rounded-[var(--radius-input)] bg-surface border border-line space-y-2">
                            <p className="text-xs font-semibold text-ink">Direct Google Review Link</p>
                            <p className="text-[11px] text-muted leading-relaxed">
                              Send guests straight to your Google Maps review box before they leave the table.
                            </p>
                          </div>
                        )}

                        {heroTab === 'pay' && (
                          <div className="p-3 rounded-[var(--radius-input)] bg-surface border border-line space-y-2">
                            <div className="flex items-center justify-between text-xs font-semibold text-ink">
                              <span>UPI Bill Checkout</span>
                              <span className="font-mono tabular-nums">₹500</span>
                            </div>
                            <p className="text-[11px] text-muted leading-relaxed">
                              Dynamic QR code and UPI deep link with table verification in Waiter Console.
                            </p>
                          </div>
                        )}
                      </div>

                      <Link
                        to={heroTab === 'menu' ? '/r/the-grand-cafe?view=menu' : '/r/the-grand-cafe'}
                        className="w-full min-h-[40px] px-3 py-2 rounded-[var(--radius-button)] bg-ink-btn text-ink-btn-fg text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-ink-btn-hover transition-colors whitespace-nowrap"
                      >
                        <span>Try Live Guest Hub</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Editorial Chapter Index Strip (Hover focuses the 3D scene) */}
            <div className="landing-card-scrim border border-line rounded-[var(--radius-card)] grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-line">
              {HERO_INDEX_ITEMS.map((item) => (
                <a
                  key={item.num}
                  href={item.target}
                  onMouseEnter={() => {
                    focusIndexRef.current = item.focusIdx;
                  }}
                  onMouseLeave={() => {
                    focusIndexRef.current = null;
                  }}
                  onFocus={() => {
                    focusIndexRef.current = item.focusIdx;
                  }}
                  onBlur={() => {
                    focusIndexRef.current = null;
                  }}
                  className="plate-hover-line px-5 py-4 flex items-center justify-between gap-3 hover:bg-surface-hover/50 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] text-accent block">{item.num}</span>
                    <span className="font-heading text-sm font-bold text-ink truncate block">
                      {item.title}
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* Chapter 01: Platform Capabilities Spread */}
        <section id="features" className="py-16 lg:py-24 border-b border-line/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            {/* Editorial Spread Header */}
            <div className="landing-scrim border border-line rounded-[var(--radius-card)] p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
              <div className="lg:col-span-7 space-y-3">
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">
                  01 · Platform capabilities
                </p>
                <h2 className="font-heading text-2xl sm:text-4xl font-bold tracking-tight text-ink text-balance leading-[1.15]">
                  Everything connected in one streamlined workspace
                </h2>
              </div>
              <div className="lg:col-span-5">
                <p className="text-sm sm:text-base text-muted leading-relaxed">
                  Every feature below is built directly into VisionStack so restaurants can launch digital touchpoints without stitching together extra third-party tools.
                </p>
              </div>
            </div>

            {/* 4-Column Ruled Architecture Strip */}
            <div className="landing-card-scrim border border-line rounded-[var(--radius-card)] grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-line">
              {[
                { label: 'Guest Entry', value: 'Tap or Scan', note: 'Instant mobile browser launch' },
                { label: 'Table Identity', value: 'Per-Venue', note: 'Custom colors, typography & logo' },
                { label: 'Floor Operations', value: '3 Portals', note: 'Owner, Waiter & Super Admin' },
                { label: 'Payment Flow', value: 'UPI Ready', note: 'Pre-filled QR with UTR check' },
              ].map((stat) => (
                <div key={stat.label} className="p-5 sm:p-6 space-y-1">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    {stat.label}
                  </p>
                  <p className="font-heading text-xl sm:text-2xl font-bold text-ink">
                    {stat.value}
                  </p>
                  <p className="text-xs text-muted">{stat.note}</p>
                </div>
              ))}
            </div>

            {/* 8 Verified Capabilities Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Contact2,
                  title: 'NFC digital experiences',
                  desc: 'Assign tracked NFC cards and table stands that open your restaurant hub immediately in mobile browsers.',
                },
                {
                  icon: UtensilsCrossed,
                  title: 'Digital restaurant menus',
                  desc: 'Organize categories, dietary labels, availability toggles, cart ordering, and an AI dish assistant.',
                },
                {
                  icon: Star,
                  title: 'Google Review redirection',
                  desc: 'Place a dedicated Google Reviews card near the top of your guest hub to simplify post-meal feedback.',
                },
                {
                  icon: QrCode,
                  title: 'Payment QR codes',
                  desc: 'Generate UPI QR codes pre-filled with order totals and record UTR references on the floor console.',
                },
                {
                  icon: Instagram,
                  title: 'Social media integration',
                  desc: 'Connect Instagram, pre-filled WhatsApp chats, host desk calling, and Google Maps directions.',
                },
                {
                  icon: Link2,
                  title: 'Custom business link pages',
                  desc: 'Style each venue hub with its own colors, logo, banner photo, typography, and custom URL cards.',
                },
                {
                  icon: CreditCard,
                  title: 'QR code generation',
                  desc: 'Create and download high-contrast QR codes per table zone or menu hub for print stands and cards.',
                },
                {
                  icon: BarChart3,
                  title: 'Analytics and management',
                  desc: 'Track page views, link clicks, device breakdown, table calls, and revenue across Owner, Waiter, and Admin portals.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="plate-hover-line landing-card-scrim border border-line rounded-[var(--radius-card)] p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-hidden"
                  >
                    <div className="space-y-3">
                      <div className="w-9 h-9 rounded-[var(--radius-input)] bg-canvas border border-line text-accent flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="font-heading text-base font-bold text-ink leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-muted leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Chapter 02: Solutions Asymmetric Mosaic */}
        <section id="solutions" className="py-16 lg:py-24 border-b border-line/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="landing-scrim border border-line rounded-[var(--radius-card)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">
                  02 · Product showcase
                </p>
                <h2 className="font-heading text-2xl sm:text-4xl font-bold tracking-tight text-ink">
                  Physical touchpoints paired with live SaaS control
                </h2>
                <p className="text-sm sm:text-base text-muted leading-relaxed">
                  Switch views below to inspect NFC hardware formats, guest-facing pages, and role-specific operational consoles.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Showcase views"
                className="flex flex-wrap gap-1.5 p-1 bg-surface border border-line rounded-[var(--radius-button)] self-start"
              >
                {(
                  [
                    ['cards', 'NFC Cards'],
                    ['stands', 'NFC Stands'],
                    ['mobile', 'Digital Menus'],
                    ['dashboards', 'Dashboards'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={showcaseTab === id}
                    onClick={() => setShowcaseTab(id)}
                    className={`px-3.5 py-2 rounded-[var(--radius-input)] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      showcaseTab === id
                        ? 'bg-accent text-accent-fg'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Asymmetric Showcase Panels */}
            {showcaseTab === 'cards' && (
              <div className="landing-card-scrim border border-line rounded-[var(--radius-card)] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
                      Smart Table &amp; Host Cards
                    </span>
                    <h3 className="font-heading text-2xl font-bold text-ink">
                      NFC Business &amp; Table Cards
                    </h3>
                    <p className="text-sm text-muted leading-relaxed">
                      Compact cards programmed with your unique{' '}
                      <span className="font-mono text-ink">/r/slug?src=nfc</span> route. Manage card codes, toggle active cards, and compare tap performance across zones.
                    </p>
                  </div>

                  <div className="pt-4 border-t border-line flex flex-wrap gap-3">
                    <Link
                      to={firebaseUser ? '/dashboard' : '/login'}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
                    >
                      <span>Manage NFC Cards</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="aspect-[1.58/1] rounded-[var(--radius-card)] bg-forest text-cream p-6 flex flex-col justify-between border border-moss">
                    <div className="flex items-center justify-between">
                      <VisionStackLogo size="sm" tone="cream" />
                      <span className="font-mono text-[11px] text-sage">CARD #01</span>
                    </div>
                    <div>
                      <p className="font-heading text-base font-bold">The Grand Cafe</p>
                      <p className="text-xs text-cream/75 mt-0.5">
                        Tap smartphone for menu, reviews &amp; bill pay
                      </p>
                    </div>
                  </div>

                  <div className="aspect-[1.58/1] rounded-[var(--radius-card)] bg-cream text-forest p-6 flex flex-col justify-between border border-stone">
                    <div className="flex items-center justify-between">
                      <VisionStackLogo size="sm" tone="forest" />
                      <span className="font-mono text-[11px] text-moss">HOST DESK</span>
                    </div>
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <p className="font-heading text-base font-bold">Instant Guest Hub</p>
                        <p className="text-xs text-charcoal/75 mt-0.5">/r/the-grand-cafe</p>
                      </div>
                      <QrCode className="w-8 h-8 text-forest shrink-0" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {showcaseTab === 'stands' && (
              <div className="landing-card-scrim border border-line rounded-[var(--radius-card)] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
                      Dual-Mode Table Hardware
                    </span>
                    <h3 className="font-heading text-2xl font-bold text-ink">
                      NFC Restaurant Stands
                    </h3>
                    <p className="text-sm text-muted leading-relaxed">
                      Pair every indoor table, terrace seat, or bar counter with both an NFC tap surface and a printed QR fallback generated directly inside the Table Management &amp; NFC QR tabs.
                    </p>
                  </div>

                  <div className="pt-4 border-t border-line">
                    <Link
                      to="/r/the-grand-cafe"
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
                    >
                      <span>Test Table Hub Flow</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
                  <div className="rounded-[var(--radius-button)] overflow-hidden border border-line bg-canvas min-h-[240px]">
                    <img
                      src={ASSETS.heroNfcCard}
                      alt="Tabletop NFC restaurant stand setup"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="rounded-[var(--radius-button)] border border-line bg-canvas p-6 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-accent">TABLE #04</span>
                      <VisionStackLogo variant="mark" size="sm" />
                    </div>
                    <div className="my-4 mx-auto w-24 h-24 rounded-[var(--radius-input)] bg-white border border-stone flex items-center justify-center">
                      <QrCode className="w-16 h-16 text-forest" />
                    </div>
                    <div className="text-center space-y-0.5">
                      <p className="font-heading text-sm font-bold text-ink">Tap NFC or Scan QR</p>
                      <p className="text-xs text-muted">Menu · Call Waiter · Pay Bill</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {showcaseTab === 'mobile' && (
              <div className="landing-card-scrim border border-line rounded-[var(--radius-card)] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
                      Mobile-First Guest Hub
                    </span>
                    <h3 className="font-heading text-2xl font-bold text-ink">
                      Digital Menus &amp; Custom Guest Pages
                    </h3>
                    <p className="text-sm text-muted leading-relaxed">
                      Each restaurant owns its visual identity—custom colors, typography, dish photos, dietary filters, cart checkout, and AI dish Q&amp;A—powered silently by VisionStack.
                    </p>
                  </div>
                  <div className="pt-4 border-t border-line flex flex-wrap gap-2.5">
                    <Link
                      to="/r/the-grand-cafe?view=menu"
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
                    >
                      <span>Open Sample Menu</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to="/r/lumin-bistro"
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-ink text-xs font-semibold hover:bg-surface-hover transition-colors whitespace-nowrap"
                    >
                      <span>Dark Bistro Theme Demo</span>
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <div className="sm:col-span-12 h-40 rounded-[var(--radius-button)] overflow-hidden border border-line relative">
                    <img
                      src={ASSETS.grandCafeBanner}
                      alt="Sunlit dining room showcasing custom restaurant hub aesthetic"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-forest/80 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-cream">
                      <span className="font-heading text-sm font-bold">The Grand Cafe · Custom Venue Theme</span>
                      <span className="font-mono text-[11px] text-sage">/r/the-grand-cafe</span>
                    </div>
                  </div>

                  <div className="sm:col-span-6 rounded-[var(--radius-button)] border border-line bg-canvas overflow-hidden">
                    <div className="h-28 overflow-hidden">
                      <img
                        src={ASSETS.dishTrufflePasta}
                        alt="Black Truffle Tagliatelle"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-ink truncate">
                          Black Truffle Tagliatelle
                        </p>
                        <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                          ₹320
                        </span>
                      </div>
                      <p className="text-xs text-muted line-clamp-2">
                        Hand-rolled egg ribbon pasta, Normandy butter emulsion &amp; shaved truffle.
                      </p>
                    </div>
                  </div>

                  <div className="sm:col-span-6 rounded-[var(--radius-button)] border border-line bg-canvas overflow-hidden">
                    <div className="h-28 overflow-hidden">
                      <img
                        src={ASSETS.dishMatchaTiramisu}
                        alt="Kyoto Matcha Tiramisu"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-ink truncate">
                          Kyoto Matcha Tiramisu
                        </p>
                        <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                          ₹180
                        </span>
                      </div>
                      <p className="text-xs text-muted line-clamp-2">
                        Ceremonial Uji matcha sponge layered with airy mascarpone cream.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {showcaseTab === 'dashboards' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="landing-card-scrim border border-line rounded-[var(--radius-card)] p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                        <LayoutGrid className="w-4 h-4 shrink-0" />
                        <span>Owner Console</span>
                      </span>
                      <span className="font-mono text-[11px] text-muted">/dashboard</span>
                    </div>
                    <h3 className="font-heading text-lg font-bold text-ink">
                      Business Management
                    </h3>
                    <p className="text-xs sm:text-sm text-muted leading-relaxed">
                      Edit venue profile, theme styling, digital menus, table QR sheets, NFC cards, payment setups, and live analytics.
                    </p>
                  </div>
                  <Link
                    to={firebaseUser ? '/dashboard' : '/login'}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
                  >
                    <span>{firebaseUser ? 'Open Owner Dashboard' : 'Owner Sign In'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="landing-card-scrim border border-line rounded-[var(--radius-card)] p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                        <BellRing className="w-4 h-4 shrink-0" />
                        <span>Floor Staff</span>
                      </span>
                      <span className="font-mono text-[11px] text-muted">/waiter</span>
                    </div>
                    <h3 className="font-heading text-lg font-bold text-ink">
                      Waiter Floor Console
                    </h3>
                    <p className="text-xs sm:text-sm text-muted leading-relaxed">
                      Monitor active waiter calls, advance kitchen tickets from preparing to served, update table occupancy, and verify UPI bills.
                    </p>
                  </div>
                  <Link
                    to={firebaseUser ? '/waiter' : '/login?role=waiter'}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-ink text-xs font-semibold hover:bg-surface-hover transition-colors whitespace-nowrap"
                  >
                    <span>{firebaseUser ? 'Open Waiter Console' : 'Waiter Sign In'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="landing-card-scrim border border-line rounded-[var(--radius-card)] p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                        <Shield className="w-4 h-4 shrink-0" />
                        <span>Platform Control</span>
                      </span>
                      <span className="font-mono text-[11px] text-muted">/admin</span>
                    </div>
                    <h3 className="font-heading text-lg font-bold text-ink">
                      Super Admin Console
                    </h3>
                    <p className="text-xs sm:text-sm text-muted leading-relaxed">
                      Oversee registered hospitality hubs, manage monthly billing subscriptions, review analytics, and send overdue reminders.
                    </p>
                  </div>
                  <Link
                    to={firebaseUser ? '/admin' : '/login?role=admin'}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-ink text-xs font-semibold hover:bg-surface-hover transition-colors whitespace-nowrap"
                  >
                    <span>{firebaseUser ? 'Open Super Admin' : 'Super Admin Sign In'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Chapter 03: How It Works Atlas + Pricing */}
        <section id="pricing" className="py-16 lg:py-24 border-b border-line/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            {/* How It Works 4-Plate Atlas */}
            <div className="space-y-8">
              <div className="landing-scrim border border-line rounded-[var(--radius-card)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">
                    03 · How it works
                  </p>
                  <h2 className="font-heading text-2xl sm:text-4xl font-bold tracking-tight text-ink">
                    From setup to first tap in four clear steps
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-muted max-w-sm">
                  Hover any step plate below to inspect the corresponding station in the architectural preview.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {[
                  {
                    step: '01',
                    focusIdx: 0,
                    title: 'Create your digital business page.',
                    desc: 'Sign in as a business owner and personalize your restaurant slug, logo, colors, and light or dark guest theme.',
                  },
                  {
                    step: '02',
                    focusIdx: 1,
                    title: 'Add your links and business information.',
                    desc: 'Publish your digital menu, opening hours, Google Reviews URL, UPI payment details, and social profiles.',
                  },
                  {
                    step: '03',
                    focusIdx: 2,
                    title: 'Connect your NFC card or QR code.',
                    desc: 'Link each table number or dining zone to an NFC code and export print-ready QR codes from your dashboard.',
                  },
                  {
                    step: '04',
                    focusIdx: 3,
                    title: 'Let customers access everything with one tap.',
                    desc: 'Guests confirm their table on entry, browse dishes, call a waiter, and settle bills straight from their phone.',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    onMouseEnter={() => {
                      focusIndexRef.current = item.focusIdx;
                    }}
                    onMouseLeave={() => {
                      focusIndexRef.current = null;
                    }}
                    className="plate-hover-line landing-card-scrim border border-line rounded-[var(--radius-card)] p-6 space-y-3 overflow-hidden"
                  >
                    <span className="font-mono text-xs font-semibold tabular-nums text-accent">
                      PLATE {item.step}
                    </span>
                    <h3 className="font-heading text-base font-bold text-ink leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-muted leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Pricing Tiers */}
            <div className="space-y-8">
              <div className="landing-scrim border border-line rounded-[var(--radius-card)] p-6 sm:p-8 max-w-3xl space-y-2">
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">
                  Transparent subscriptions
                </p>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                  Plans sized for cafes, dining rooms, and hospitality groups
                </h2>
                <p className="text-sm sm:text-base text-muted leading-relaxed">
                  Every plan includes your customizable NFC and QR hub, digital menu editor, and live floor tools.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {(['starter', 'growth', 'enterprise'] as const).map((planKey) => {
                  const plan = PLAN_CATALOG[planKey];
                  const featured = planKey === 'growth';
                  return (
                    <div
                      key={planKey}
                      className={`landing-card-scrim rounded-[var(--radius-card)] p-6 sm:p-7 flex flex-col justify-between border ${
                        featured
                          ? 'border-accent ring-1 ring-accent/30'
                          : 'border-line'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-accent">{plan.audience}</p>
                        <h3 className="font-heading text-xl font-bold mt-1 text-ink">{plan.name}</h3>
                        <div className="mt-4 flex items-baseline gap-1">
                          <span className="text-3xl font-bold font-mono tabular-nums text-ink">
                            ₹{plan.price.toLocaleString('en-IN')}
                          </span>
                          <span className="text-xs text-muted">/ month</span>
                        </div>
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
                        to={firebaseUser ? '/dashboard' : '/login'}
                        className={`mt-7 min-h-[44px] py-2.5 px-4 rounded-[var(--radius-button)] text-xs font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap ${
                          featured
                            ? 'bg-accent text-accent-fg hover:bg-accent-hover'
                            : 'bg-canvas border border-line text-ink hover:bg-surface-hover'
                        }`}
                      >
                        {firebaseUser ? 'Open Dashboard' : `Get Started with ${plan.name}`}
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Chapter 04: Closing CTA Spread & Contact Inquiry */}
        <section id="contact" className="py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-6 landing-scrim border border-line rounded-[var(--radius-card)] p-6 sm:p-8 lg:p-10 space-y-5">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">
                04 · Ready to launch
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-ink text-balance leading-tight">
                Make every customer interaction simpler.
              </h2>
              <p className="text-sm sm:text-base text-muted leading-relaxed max-w-lg">
                Create your venue hub in minutes, customize it to match your restaurant&apos;s branding, and connect NFC cards or QR stands across your dining floor.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={firebaseUser ? '/dashboard' : '/login'}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
                >
                  <span>{firebaseUser ? 'Go to Dashboard' : 'Get Started'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
                <Link
                  to="/r/the-grand-cafe"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[var(--radius-button)] border border-line bg-surface text-ink text-sm font-semibold hover:bg-surface-hover transition-colors whitespace-nowrap"
                >
                  <Smartphone className="w-4 h-4 text-accent shrink-0" />
                  <span>View Demo Page</span>
                </Link>
              </div>
            </div>

            {/* Contact Inquiry Card */}
            <div className="lg:col-span-6 landing-card-scrim border border-line rounded-[var(--radius-card)] p-6 sm:p-8">
              <h3 className="font-heading text-lg font-bold text-ink">Contact our team</h3>
              <p className="text-xs sm:text-sm text-muted mt-1">
                Planning NFC deployments across multiple tables or locations? Send us a note.
              </p>

              {contactSubmitted ? (
                <div className="mt-6 p-5 rounded-[var(--radius-button)] bg-canvas border border-line space-y-3">
                  <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
                    <span>Inquiry received</span>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    Thank you, {contactName.trim()}. Your message for{' '}
                    <span className="font-medium text-ink">
                      {contactVenue.trim() || 'your business'}
                    </span>{' '}
                    has been recorded for <span className="font-medium text-ink">{contactEmail.trim()}</span>.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setContactSubmitted(false);
                      setContactMessage('');
                    }}
                    className="text-xs font-semibold text-accent hover:underline cursor-pointer"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="mt-5 space-y-4" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-medium text-ink mb-1.5">
                        Your name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        maxLength={80}
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Alex Verma"
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-medium text-ink mb-1.5">
                        Work email
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        maxLength={120}
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="alex@restaurant.com"
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-venue" className="block text-xs font-medium text-ink mb-1.5">
                      Business or restaurant name (optional)
                    </label>
                    <input
                      id="contact-venue"
                      type="text"
                      maxLength={100}
                      value={contactVenue}
                      onChange={(e) => setContactVenue(e.target.value)}
                      placeholder="The Grand Cafe"
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-medium text-ink mb-1.5">
                      How can we help?
                    </label>
                    <textarea
                      id="contact-message"
                      rows={3}
                      required
                      maxLength={600}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Tell us about your number of tables, locations, or NFC stand needs..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
                    />
                  </div>

                  {contactError && (
                    <p className="text-xs font-medium text-red-700 dark:text-red-300">
                      {contactError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="min-h-[44px] px-5 py-2.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Send Message
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Manifesto Footer */}
      <footer className="relative z-10 mt-auto border-t border-line landing-bar-scrim py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-line">
            <div className="space-y-3">
              <VisionStackLogo size="md" />
              <p className="text-xs text-muted leading-relaxed max-w-xs">
                Every connection starts with a tap. Smart digital experiences for modern businesses.
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-ink">Product</p>
              <div className="flex flex-col space-y-2 text-muted">
                <a href="#features" className="hover:text-ink">Features</a>
                <a href="#solutions" className="hover:text-ink">Solutions</a>
                <a href="#pricing" className="hover:text-ink">Pricing</a>
                <a href="#contact" className="hover:text-ink">Contact</a>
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
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-ink">Live Examples &amp; Legal</p>
              <div className="flex flex-col space-y-2 text-muted">
                <Link to="/r/the-grand-cafe" className="hover:text-ink">
                  Guest Hub Demo
                </Link>
                <Link to="/r/the-grand-cafe?view=menu" className="hover:text-ink">
                  Digital Menu Demo
                </Link>
                <button
                  type="button"
                  onClick={() => setLegalDialog('privacy')}
                  className="text-left hover:text-ink cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setLegalDialog('terms')}
                  className="text-left hover:text-ink cursor-pointer"
                >
                  Terms of Service
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted">
            <span>© {new Date().getFullYear()} visionstack</span>
            <span className="font-mono text-[11px]">https://visionstack.ai.studio</span>
          </div>
        </div>
      </footer>

      {/* Privacy / Terms Dialog (No backdrop-blur over WebGL) */}
      {legalDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          onClick={() => setLegalDialog(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-dialog-title"
            className="bg-surface border border-line rounded-[var(--radius-card)] max-w-md w-full p-6 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 id="legal-dialog-title" className="font-heading text-base font-bold text-ink">
                {legalDialog === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDialog(null)}
                className="p-1.5 rounded-[var(--radius-input)] text-muted hover:text-ink hover:bg-surface-hover cursor-pointer"
                aria-label="Close legal dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              {legalDialog === 'privacy'
                ? 'VisionStack records anonymous guest tap counts, link clicks, table requests, and order events solely to power each restaurant’s own analytics and floor service consoles. Theme preferences are saved locally in your browser.'
                : 'VisionStack accounts require age 18+ verification. Restaurant owners are responsible for keeping menu pricing, UPI merchant details, and published external links accurate for their guests.'}
            </p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalDialog(null)}
                className="min-h-[38px] px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

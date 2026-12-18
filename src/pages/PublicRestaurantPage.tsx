import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, UtensilsCrossed } from 'lucide-react';
import { RestaurantHubView } from '../components/RestaurantHubView';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { getPublicDemoFallback } from '../lib/demoData';
import {
  getPublicRestaurantBySlug,
  recordLinkClick,
  recordPageView,
} from '../lib/firestoreService';
import { slugify } from '../lib/validation';
import type { RestaurantBundle, RestaurantLink, TrafficSource } from '../types';

export function PublicRestaurantPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const { firebaseUser, isAdmin } = useAuth();
  const [bundle, setBundle] = useState<RestaurantBundle | null>(() =>
    getPublicDemoFallback(slugify(slug))
  );
  const [loading, setLoading] = useState<boolean>(() => !getPublicDemoFallback(slugify(slug)));
  const trackedRef = useRef<string | null>(null);

  const rawSource = (searchParams.get('src') || '').toLowerCase();
  const source: TrafficSource =
    rawSource === 'nfc' ? 'nfc' : rawSource === 'qr' ? 'qr' : 'direct';
  const cardCode = (searchParams.get('card') || '').trim().slice(0, 40);
  const explicitTable = (searchParams.get('table') || '').trim().slice(0, 20);
  const initialView = (searchParams.get('view') || '').toLowerCase() === 'menu' ? 'menu' : 'hub';

  useEffect(() => {
    let active = true;
    const demoSeed = getPublicDemoFallback(slugify(slug));
    if (demoSeed) {
      setBundle(demoSeed);
      setLoading(false);
    } else {
      setLoading(true);
    }

    getPublicRestaurantBySlug(slug)
      .then((result) => {
        if (!active) return;
        setBundle(result);
        setLoading(false);

        if (
          result &&
          result.restaurant.isActive &&
          !result.isDemoFallback &&
          trackedRef.current !== `${result.restaurant.id}:${source}:${cardCode}`
        ) {
          trackedRef.current = `${result.restaurant.id}:${source}:${cardCode}`;
          void recordPageView(result.restaurant.id, source, cardCode || undefined);
        }
      })
      .catch(() => {
        if (!active) return;
        setBundle((prev) => prev ?? null);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, source, cardCode]);

  const handleLinkClick = (link: RestaurantLink) => {
    if (!bundle || bundle.isDemoFallback) return;
    void recordLinkClick(bundle.restaurant.id, {
      linkId: link.id,
      linkType: link.type,
      linkTitle: link.title,
      source,
      cardCode: cardCode || undefined,
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4 animate-pulse">
          <div className="h-52 rounded-[var(--radius-card)] bg-surface border border-line" />
          <div className="h-7 w-48 rounded-[var(--radius-input)] bg-surface" />
          <div className="h-4 w-72 rounded bg-surface" />
          <div className="space-y-3 pt-4">
            <div className="h-16 rounded-[var(--radius-card)] bg-surface" />
            <div className="h-16 rounded-[var(--radius-card)] bg-surface" />
            <div className="h-16 rounded-[var(--radius-card)] bg-surface" />
          </div>
        </div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-line rounded-[var(--radius-card)] p-8 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-[var(--radius-button)] bg-accent/15 text-accent flex items-center justify-center mx-auto mb-4">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold text-ink">Restaurant page not found</h1>
          <p className="text-sm text-muted mt-2 mb-6 leading-relaxed">
            No active digital hub matches <span className="font-mono text-xs text-accent">/r/{slug}</span>.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/r/the-grand-cafe"
              className="px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover transition-colors"
            >
              View demo page
            </Link>
            <Link
              to="/"
              className="px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-sm font-medium text-ink hover:bg-surface-hover transition-colors"
            >
              Back home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!bundle.restaurant.isActive) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-line rounded-[var(--radius-card)] p-8 text-center shadow-2xl">
          <h1 className="text-xl font-semibold text-ink">{bundle.restaurant.name}</h1>
          <p className="text-sm text-muted mt-2 mb-6 leading-relaxed">
            This restaurant hub is currently paused by its owner or administrator. Please check back soon.
          </p>
          <Link
            to="/"
            className="inline-flex px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-sm font-medium text-ink hover:bg-surface-hover"
          >
            Return to VisionStack
          </Link>
        </div>
      </div>
    );
  }

  const canReturnToDashboard = Boolean(
    firebaseUser &&
      (bundle.restaurant.ownerId === firebaseUser.uid || isAdmin)
  );

  return (
    <>
      {canReturnToDashboard && (
        <div className="no-print sticky top-0 z-40 bg-surface/95 backdrop-blur-md text-ink px-4 py-2 flex items-center justify-between gap-3 text-xs border-b border-line">
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-accent transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0 text-accent" />
              <span>Owner Console</span>
            </Link>
            <Link
              to="/waiter"
              className="font-medium text-muted hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              Waiter Console
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="font-medium text-accent hover:underline transition-colors whitespace-nowrap shrink-0"
              >
                Super Admin
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="font-mono text-muted truncate max-w-[120px] sm:max-w-xs">
              /r/{bundle.restaurant.slug}
            </span>
            <ThemeToggle compact />
          </div>
        </div>
      )}
      <RestaurantHubView
        restaurant={bundle.restaurant}
        links={bundle.links}
        categories={bundle.categories}
        menuItems={bundle.menuItems}
        paymentMethod={bundle.paymentMethod}
        cardCode={cardCode}
        explicitTable={explicitTable}
        initialView={initialView}
        onLinkClick={handleLinkClick}
      />
    </>
  );
}

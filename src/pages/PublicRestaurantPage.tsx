import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, UtensilsCrossed } from 'lucide-react';
import { RestaurantHubView } from '../components/RestaurantHubView';
import { useAuth } from '../context/AuthContext';
import {
  getPublicRestaurantBySlug,
  recordLinkClick,
  recordPageView,
} from '../lib/firestoreService';
import type { RestaurantBundle, RestaurantLink, TrafficSource } from '../types';

export function PublicRestaurantPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const { firebaseUser, isAdmin } = useAuth();
  const [bundle, setBundle] = useState<RestaurantBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const trackedRef = useRef<string | null>(null);

  const rawSource = (searchParams.get('src') || '').toLowerCase();
  const source: TrafficSource =
    rawSource === 'nfc' ? 'nfc' : rawSource === 'qr' ? 'qr' : 'direct';
  const cardCode = (searchParams.get('card') || '').trim().slice(0, 40);
  const explicitTable = (searchParams.get('table') || '').trim().slice(0, 20);
  const initialView = (searchParams.get('view') || '').toLowerCase() === 'menu' ? 'menu' : 'hub';

  useEffect(() => {
    let active = true;
    setLoading(true);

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
        setBundle(null);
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
      <div className="min-h-screen bg-[#FFF8F0] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4 animate-pulse">
          <div className="h-52 rounded-2xl bg-[#E6CCB2]" />
          <div className="h-7 w-48 rounded-lg bg-[#E6CCB2]" />
          <div className="h-4 w-72 rounded bg-[#E6CCB2]" />
          <div className="space-y-3 pt-4">
            <div className="h-16 rounded-2xl bg-[#E6CCB2]" />
            <div className="h-16 rounded-2xl bg-[#E6CCB2]" />
            <div className="h-16 rounded-2xl bg-[#E6CCB2]" />
          </div>
        </div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="min-h-screen bg-[#FFF8F0] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#E6CCB2] border border-[#7F5539]/25 rounded-2xl p-8 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-[#7F5539]/15 text-[#7F5539] flex items-center justify-center mx-auto mb-4">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold text-[#432818]">Restaurant page not found</h1>
          <p className="text-sm text-[#6C4832] mt-2 mb-6 leading-relaxed">
            No active digital hub matches <span className="font-mono text-xs text-[#7F5539]">/r/{slug}</span>.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/r/the-grand-cafe"
              className="px-4 py-2 rounded-xl bg-[#7F5539] text-white text-sm font-semibold hover:bg-[#6A452E] transition-colors"
            >
              View demo page
            </Link>
            <Link
              to="/"
              className="px-4 py-2 rounded-xl border border-[#7F5539]/30 bg-[#FFF8F0] text-sm font-medium text-[#432818] hover:bg-[#F5E8DA] transition-colors"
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
      <div className="min-h-screen bg-[#FFF8F0] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#E6CCB2] border border-[#7F5539]/25 rounded-2xl p-8 text-center shadow-2xl">
          <h1 className="text-xl font-semibold text-[#432818]">{bundle.restaurant.name}</h1>
          <p className="text-sm text-[#6C4832] mt-2 mb-6 leading-relaxed">
            This restaurant hub is currently paused by its owner or administrator. Please check back soon.
          </p>
          <Link
            to="/"
            className="inline-flex px-4 py-2 rounded-xl border border-[#7F5539]/30 bg-[#FFF8F0] text-sm font-medium text-[#432818] hover:bg-[#F5E8DA]"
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
        <div className="no-print sticky top-0 z-40 bg-[#E6CCB2]/95 backdrop-blur-md text-[#432818] px-4 py-2 flex items-center justify-between gap-3 text-xs border-b border-[#7F5539]/25">
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 font-semibold text-[#432818] hover:text-[#7F5539] transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0 text-[#7F5539]" />
              <span>Owner Console</span>
            </Link>
            <Link
              to="/waiter"
              className="font-medium text-[#6C4832] hover:text-[#432818] transition-colors whitespace-nowrap shrink-0"
            >
              Waiter Console
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="font-medium text-[#7F5539] hover:text-[#6A452E] transition-colors whitespace-nowrap shrink-0"
              >
                Super Admin
              </Link>
            )}
          </div>
          <span className="font-mono text-[#6C4832] truncate max-w-[140px] sm:max-w-xs shrink-0">
            /r/{bundle.restaurant.slug}
          </span>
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

import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  BellRing,
  Check,
  Clock,
  ExternalLink,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  LogOut,
  Mail,
  Menu,
  Nfc,
  Palette,
  Plus,
  QrCode,
  Settings,
  Shield,
  Smartphone,
  Store,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import { VisionStackLogo } from '../components/VisionStackLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  acknowledgePaymentReminder,
  createRestaurantWithStarterData,
  getDiningTables,
  getMenuCategories,
  getMenuItems,
  getNfcCards,
  getOwnerPaymentReminders,
  getOwnerRestaurants,
  getPaymentMethod,
  getRestaurantAnalytics,
  getRestaurantLinks,
  getRestaurantMembers,
  getRestaurantStaffAssignments,
  getSubscription,
  getWaiterAssignedRestaurants,
  subscribeDirectPayments,
  subscribeTableOrders,
  subscribeTableReservations,
  subscribeWaiterCalls,
} from '../lib/supabaseService';
import { ADMIN_EMAIL } from '../lib/supabase';
import { PLAN_CATALOG } from '../lib/demoData';
import { slugify } from '../lib/validation';
import type {
  DiningTable,
  DirectPayment,
  LinkClickEvent,
  MenuCategory,
  MenuItem,
  NfcCard,
  PageViewEvent,
  PaymentMethod,
  PaymentReminder,
  Restaurant,
  RestaurantLink,
  RestaurantMember,
  StaffAssignment,
  Subscription,
  SubscriptionPlan,
  TableOrder,
  TableReservation,
  WaiterCall,
} from '../types';
import { RestaurantHubView } from '../components/RestaurantHubView';

const DashboardOverview = lazy(() =>
  import('./dashboard/DashboardOverview').then((m) => ({ default: m.DashboardOverview })),
);
const RestaurantProfileTab = lazy(() =>
  import('./dashboard/RestaurantProfileTab').then((m) => ({ default: m.RestaurantProfileTab })),
);
const ManageLinksTab = lazy(() =>
  import('./dashboard/ManageLinksTab').then((m) => ({ default: m.ManageLinksTab })),
);
const DigitalMenuTab = lazy(() =>
  import('./dashboard/DigitalMenuTab').then((m) => ({ default: m.DigitalMenuTab })),
);
const PaymentQrTab = lazy(() =>
  import('./dashboard/PaymentQrTab').then((m) => ({ default: m.PaymentQrTab })),
);
const AppearanceTab = lazy(() =>
  import('./dashboard/AppearanceTab').then((m) => ({ default: m.AppearanceTab })),
);
const NfcQrTab = lazy(() =>
  import('./dashboard/NfcQrTab').then((m) => ({ default: m.NfcQrTab })),
);
const TableManagementTab = lazy(() =>
  import('./dashboard/TableManagementTab').then((m) => ({ default: m.TableManagementTab })),
);
const OrdersServiceTab = lazy(() =>
  import('./dashboard/OrdersServiceTab').then((m) => ({ default: m.OrdersServiceTab })),
);
const AnalyticsTab = lazy(() =>
  import('./dashboard/AnalyticsTab').then((m) => ({ default: m.AnalyticsTab })),
);
const SettingsTab = lazy(() =>
  import('./dashboard/SettingsTab').then((m) => ({ default: m.SettingsTab })),
);

type TabKey =
  | 'overview'
  | 'orders'
  | 'profile'
  | 'links'
  | 'menu'
  | 'payment'
  | 'appearance'
  | 'tables'
  | 'nfc'
  | 'analytics'
  | 'settings';

const NAV_ITEMS: { key: TabKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'orders', label: 'Live Orders & Waiter', icon: BellRing },
  { key: 'profile', label: 'My Restaurant Page', icon: Store },
  { key: 'links', label: 'Manage Links', icon: Link2 },
  { key: 'menu', label: 'Digital Menu', icon: UtensilsCrossed },
  { key: 'payment', label: 'Payment QR', icon: QrCode },
  { key: 'appearance', label: 'Appearance & Branding', icon: Palette },
  { key: 'tables', label: 'Table Management', icon: LayoutGrid },
  { key: 'nfc', label: 'NFC & QR Management', icon: Nfc },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'settings', label: 'Settings', icon: Settings },
];

const PREVIEW_TABS: TabKey[] = ['profile', 'links', 'menu', 'payment', 'appearance'];

export function DashboardPage() {
  const { firebaseUser, profile, isAdmin, authReady, logout } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const planParamRaw = searchParams.get('plan');
  const requestedPlanFromUrl: SubscriptionPlan | null =
    planParamRaw === 'enterprise' ||
    planParamRaw === 'pro' ||
    planParamRaw === 'starter'
      ? planParamRaw
      : null;

  const [tab, setTab] = useState<TabKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [links, setLinks] = useState<RestaurantLink[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [nfcCards, setNfcCards] = useState<NfcCard[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [pageViews, setPageViews] = useState<PageViewEvent[]>([]);
  const [linkClicks, setLinkClicks] = useState<LinkClickEvent[]>([]);
  const [members, setMembers] = useState<RestaurantMember[]>([]);
  const [staffAssignments, setStaffAssignments] = useState<StaffAssignment[]>([]);
  const [hasWaiterAssignment, setHasWaiterAssignment] = useState(false);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);
  const [waiterCalls, setWaiterCalls] = useState<WaiterCall[]>([]);
  const [tableOrders, setTableOrders] = useState<TableOrder[]>([]);
  const [directPayments, setDirectPayments] = useState<DirectPayment[]>([]);
  const [reservations, setReservations] = useState<TableReservation[]>([]);
  const [ackingId, setAckingId] = useState<string | null>(null);

  // Create restaurant modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<{
    name: string;
    slug: string;
    cuisineType: string;
    address: string;
    phone: string;
    seedDemoMenu: boolean;
    requestedPlan: SubscriptionPlan;
    requestNote: string;
    acceptedTerms: boolean;
  }>({
    name: '',
    slug: '',
    cuisineType: 'Cafe & Bistro',
    address: '',
    phone: '',
    seedDemoMenu: true,
    requestedPlan: requestedPlanFromUrl ?? 'starter',
    requestNote: '',
    acceptedTerms: false,
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const activeRestaurant = restaurants.find((r) => r.id === activeId) ?? null;

  const loadRestaurants = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingList(true);
    try {
      const list = await getOwnerRestaurants(firebaseUser.uid);
      setRestaurants(list);
      if (list.length > 0) {
        setActiveId((prev) => (list.some((r) => r.id === prev) ? prev : list[0].id));
        setHasWaiterAssignment(false);
      } else {
        setActiveId('');
        if (firebaseUser.email) {
          const waiterRes = await getWaiterAssignedRestaurants({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName || firebaseUser.email,
          }).catch(() => ({ restaurants: [] as Restaurant[], assignments: [] as StaffAssignment[] }));
          setHasWaiterAssignment(waiterRes.restaurants.length > 0);
        }
      }
    } catch {
      toast.error('Could not load your restaurants.');
    } finally {
      setLoadingList(false);
    }
  }, [firebaseUser, toast]);

  useEffect(() => {
    if (authReady && firebaseUser) {
      void loadRestaurants();
    }
  }, [authReady, firebaseUser, loadRestaurants]);

  useEffect(() => {
    if (!requestedPlanFromUrl || loadingList) return;
    if (restaurants.length === 0) {
      setCreateForm((p) => ({ ...p, requestedPlan: requestedPlanFromUrl }));
      setCreateOpen(true);
    } else if (requestedPlanFromUrl === 'enterprise') {
      setTab('settings');
    }
    setSearchParams({}, { replace: true });
  }, [requestedPlanFromUrl, loadingList, restaurants.length, setSearchParams]);

  const loadRestaurantData = useCallback(
    async (restaurantId: string) => {
      if (!restaurantId) return;
      setLoadingDetail(true);
      try {
        const [
          nextLinks,
          nextCats,
          nextItems,
          nextPay,
          nextCards,
          nextTables,
          analytics,
          nextMembers,
          nextSub,
          nextAssignments,
        ] = await Promise.all([
          getRestaurantLinks(restaurantId),
          getMenuCategories(restaurantId),
          getMenuItems(restaurantId),
          getPaymentMethod(restaurantId),
          getNfcCards(restaurantId),
          getDiningTables(restaurantId),
          getRestaurantAnalytics(restaurantId),
          getRestaurantMembers(restaurantId),
          getSubscription(restaurantId),
          firebaseUser
            ? getRestaurantStaffAssignments(restaurantId, firebaseUser.uid).catch(
                () => [] as StaffAssignment[]
              )
            : Promise.resolve([] as StaffAssignment[]),
        ]);
        setLinks(nextLinks);
        setCategories(nextCats);
        setMenuItems(nextItems);
        setPaymentMethod(nextPay);
        setNfcCards(nextCards);
        setTables(nextTables);
        setPageViews(analytics.pageViews);
        setLinkClicks(analytics.linkClicks);
        setMembers(nextMembers);
        setSubscription(nextSub);
        setStaffAssignments(nextAssignments);

        if (firebaseUser) {
          getOwnerPaymentReminders(firebaseUser.uid)
            .then((all) => setReminders(all))
            .catch(() => setReminders([]));
        }
      } catch {
        toast.error('Could not load restaurant details.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [firebaseUser, toast]
  );

  useEffect(() => {
    if (activeId) {
      void loadRestaurantData(activeId);
    }
  }, [activeId, loadRestaurantData]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !activeId) {
      setWaiterCalls([]);
      setTableOrders([]);
      setDirectPayments([]);
      setReservations([]);
      return;
    }

    const unsubCalls = subscribeWaiterCalls(activeId, setWaiterCalls);
    const unsubOrders = subscribeTableOrders(activeId, setTableOrders);
    const unsubPayments = subscribeDirectPayments(activeId, setDirectPayments);
    const unsubReservations = subscribeTableReservations(activeId, setReservations);

    return () => {
      unsubCalls();
      unsubOrders();
      unsubPayments();
      unsubReservations();
    };
  }, [authReady, firebaseUser, activeId]);

  const refreshAnalytics = useCallback(async () => {
    if (!activeId) return;
    const analytics = await getRestaurantAnalytics(activeId);
    setPageViews(analytics.pageViews);
    setLinkClicks(analytics.linkClicks);
  }, [activeId]);

  const refreshLiveService = useCallback(async () => {
    if (!activeId) return;
    const [nextTables, analytics] = await Promise.all([
      getDiningTables(activeId),
      getRestaurantAnalytics(activeId),
    ]);
    setTables(nextTables);
    setPageViews(analytics.pageViews);
    setLinkClicks(analytics.linkClicks);
  }, [activeId]);

  const handleRestaurantUpdateLocal = (next: Restaurant) => {
    setRestaurants((prev) => prev.map((r) => (r.id === next.id ? next : r)));
  };

  const handleRestaurantDeleted = (deletedId: string) => {
    const remaining = restaurants.filter((r) => r.id !== deletedId);
    setRestaurants(remaining);
    setActiveId(remaining[0]?.id ?? '');
    setTab('overview');
  };

  const handleCreateRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.email) return;
    setCreateError(null);

    const name = createForm.name.trim();
    const slug = slugify(createForm.slug || name);
    if (!name) {
      setCreateError('Restaurant name is required.');
      return;
    }
    if (slug.length < 2) {
      setCreateError('URL slug must be at least 2 characters.');
      return;
    }
    if (!createForm.acceptedTerms) {
      setCreateError('Please accept the Terms & Conditions and Privacy Policy to create your venue hub.');
      return;
    }

    setCreating(true);
    try {
      const created = await createRestaurantWithStarterData({
        ownerId: firebaseUser.uid,
        ownerEmail: firebaseUser.email,
        ownerName: profile?.displayName || firebaseUser.displayName || firebaseUser.email,
        name,
        slug,
        cuisineType: createForm.cuisineType,
        address: createForm.address,
        phone: createForm.phone,
        seedDemoMenu: createForm.seedDemoMenu,
        requestedPlan: createForm.requestedPlan,
        requestNote: createForm.requestNote,
      });
      setRestaurants((prev) => [created, ...prev]);
      setActiveId(created.id);
      setCreateOpen(false);
      setCreateForm({
        name: '',
        slug: '',
        cuisineType: 'Cafe & Bistro',
        address: '',
        phone: '',
        seedDemoMenu: true,
        requestedPlan: 'starter',
        requestNote: '',
        acceptedTerms: false,
      });
      toast.success(
        `"${created.name}" created (Pending Admin Approval). Configure your hub while we verify your plan.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create restaurant.';
      setCreateError(msg);
    } finally {
      setCreating(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <p className="text-sm text-muted">Loading workspace...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (!loadingList && restaurants.length === 0 && hasWaiterAssignment) {
    return <Navigate to="/waiter" replace />;
  }

  const showSidePreview = Boolean(activeRestaurant && PREVIEW_TABS.includes(tab));

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Owner Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-surface border-r border-line flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Row */}
          <div className="h-16 px-5 border-b border-line flex items-center justify-between shrink-0">
            <Link
              to="/"
              className="inline-flex items-center"
            >
              <VisionStackLogo size="sm" />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 text-muted hover:text-ink"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Restaurant Switcher */}
          <div className="p-4 border-b border-line shrink-0">
            <label className="block text-[11px] font-medium text-muted mb-1.5">
              Active restaurant
            </label>
            <div className="flex items-center gap-1.5">
              <select
                value={activeId}
                onChange={(e) => setActiveId(e.target.value)}
                disabled={restaurants.length === 0}
                className="flex-1 min-w-0 px-2.5 py-2 text-xs font-medium rounded-[var(--radius-input)] border border-line bg-canvas text-ink focus:outline-none focus:border-accent truncate"
              >
                {restaurants.length === 0 ? (
                  <option value="">No restaurant yet</option>
                ) : (
                  restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="p-2 rounded-[var(--radius-input)] border border-line bg-canvas text-muted hover:text-accent hover:border-accent shrink-0 cursor-pointer"
                title="Create new restaurant"
                aria-label="Create new restaurant"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              const attentionCount =
                item.key === 'orders'
                  ? waiterCalls.filter((c) => c.status !== 'resolved').length +
                    tableOrders.filter((o) => o.status === 'pending' || o.status === 'preparing')
                      .length +
                    directPayments.filter((p) => p.status === 'submitted').length +
                    reservations.filter((r) => r.status === 'pending').length
                  : 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTab(item.key);
                    setSidebarOpen(false);
                  }}
                  disabled={!activeRestaurant}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-button)] text-[13px] font-medium transition-colors text-left whitespace-nowrap disabled:opacity-40 cursor-pointer ${
                    active
                      ? 'bg-accent/15 text-accent font-semibold'
                      : 'text-muted hover:bg-surface-hover hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {attentionCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                        active
                          ? 'bg-accent text-accent-fg'
                          : 'bg-accent/20 text-accent'
                      }`}
                    >
                      {attentionCount}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="pt-3 mt-3 border-t border-line space-y-0.5">
              <Link
                to="/waiter"
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-button)] text-[13px] font-medium text-muted hover:bg-surface-hover hover:text-ink transition-colors whitespace-nowrap"
              >
                <BellRing className="w-4 h-4 text-accent shrink-0" />
                <span>Waiter Console</span>
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-button)] text-[13px] font-medium text-muted hover:bg-surface-hover hover:text-ink transition-colors whitespace-nowrap"
                >
                  <Shield className="w-4 h-4 text-accent shrink-0" />
                  <span>Super Admin</span>
                </Link>
              )}
            </div>
          </nav>
        </div>

        {/* Account Footer */}
        <div className="p-4 border-t border-line shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">
                {profile?.displayName || firebaseUser.displayName || 'Owner'}
              </p>
              <p className="text-[11px] text-muted truncate">{firebaseUser.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="p-2 rounded-[var(--radius-input)] text-muted hover:text-ink hover:bg-surface-hover shrink-0 cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-surface/95 backdrop-blur-md border-b border-line px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center -ml-2 rounded-lg text-ink hover:bg-surface-hover shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-muted min-w-0">
              <span className="hidden md:inline whitespace-nowrap shrink-0">Owner</span>
              <span className="hidden md:inline shrink-0 text-muted/60">/</span>
              <span className="hidden sm:inline truncate max-w-[140px] lg:max-w-[200px]">
                {activeRestaurant?.name || 'Workspace'}
              </span>
              {activeRestaurant && <span className="hidden sm:inline shrink-0 text-muted/60">/</span>}
              <span className="font-semibold text-ink truncate">
                {NAV_ITEMS.find((n) => n.key === tab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle compact />
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-3 rounded-[var(--radius-input)] border border-line bg-canvas text-xs font-semibold text-ink hover:border-accent whitespace-nowrap shrink-0"
                title="Open Super Admin Console"
                aria-label="Open Super Admin Console"
              >
                <Shield className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="hidden sm:inline">Super Admin</span>
              </Link>
            )}
            {activeRestaurant && (
              <>
                <Link
                  to="/waiter"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-3 rounded-[var(--radius-input)] border border-line bg-canvas text-xs font-semibold text-ink hover:border-accent whitespace-nowrap shrink-0"
                  title="Switch to the simplified floor view built for waiters"
                  aria-label="Waiter View"
                >
                  <BellRing className="w-3.5 h-3.5 text-accent shrink-0" />
                  <span className="hidden sm:inline">Waiter View</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="xl:hidden inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-3 rounded-[var(--radius-input)] border border-line bg-canvas text-xs font-medium text-ink hover:border-accent whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label="Preview mobile hub"
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Preview</span>
                </button>
                <Link
                  to={`/r/${encodeURIComponent(activeRestaurant.slug)}`}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 rounded-[var(--radius-input)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover whitespace-nowrap shrink-0"
                >
                  <span className="hidden md:inline max-w-[140px] truncate">/r/{activeRestaurant.slug}</span>
                  <span className="md:hidden">Live</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </Link>
              </>
            )}
          </div>
        </header>

        {/* Body + Optional Live Mobile Preview */}
        <main className="flex-1 px-3.5 pt-4 pb-24 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {loadingList ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-8 w-56 rounded-xl bg-surface" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="h-28 rounded-xl bg-surface" />
                <div className="h-28 rounded-xl bg-surface" />
                <div className="h-28 rounded-xl bg-surface" />
                <div className="h-28 rounded-xl bg-surface" />
              </div>
            </div>
          ) : !activeRestaurant ? (
            <div className="max-w-lg mx-auto mt-12 bg-surface border border-line rounded-[var(--radius-card)] p-8 text-center">
              <div className="w-12 h-12 rounded-[var(--radius-button)] bg-accent/15 text-accent flex items-center justify-center mx-auto mb-4">
                <Store className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-bold text-ink">
                Create your first restaurant hub
              </h1>
              <p className="text-sm text-muted mt-2 leading-relaxed">
                Launch a mobile-first page connected to your NFC cards and QR stands. We can pre-fill
                realistic menu dishes and default hospitality links so you can customize right away.
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create restaurant page</span>
              </button>
            </div>
          ) : (
            <div className={showSidePreview ? 'flex gap-8 items-start' : ''}>
              <div className="flex-1 min-w-0">
                {loadingDetail ? (
                  <div className="space-y-4 animate-pulse">
                    <div className="h-8 w-48 rounded-xl bg-surface" />
                    <div className="h-64 rounded-xl bg-surface" />
                  </div>
                ) : (
                  <>
                    {(() => {
                      const activeUnreadReminders = reminders.filter(
                        (rem) =>
                          rem.restaurantId === activeRestaurant.id && rem.status === 'unread'
                      );
                      const today = new Date().toISOString().slice(0, 10);
                      const isOverdueSub =
                        subscription?.status === 'past_due' ||
                        (subscription?.status !== 'canceled' &&
                          Boolean(subscription?.dueDate) &&
                          (subscription?.dueDate ?? '') < today);

                      if (activeUnreadReminders.length === 0 && !isOverdueSub) return null;

                      const latest = activeUnreadReminders[0];
                      const supportEmail = latest?.adminEmail || ADMIN_EMAIL;

                      return (
                        <div className="mb-6 rounded-[var(--radius-button)] bg-amber-700/12 dark:bg-amber-500/15 border border-amber-700/35 dark:border-amber-400/35 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-amber-700/15 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                              <AlertTriangle className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink">
                                Payment Reminder ·{' '}
                                <span className="font-mono tabular-nums text-accent">
                                  ₹{(latest?.amountDue ?? subscription?.monthlyPrice ?? PLAN_CATALOG.starter.price).toLocaleString('en-IN')}
                                </span>
                                {(latest?.dueDate || subscription?.dueDate) && (
                                  <span className="font-normal text-amber-900 dark:text-amber-200">
                                    {' '}
                                    (due {latest?.dueDate || subscription?.dueDate})
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-amber-900/90 dark:text-amber-200/90 mt-1 leading-relaxed">
                                {latest?.message ||
                                  `Your VisionStack subscription for ${activeRestaurant.name} is past due. Please contact billing to keep your NFC & QR hub active.`}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 sm:pt-0.5">
                            <a
                              href={`mailto:${encodeURIComponent(
                                supportEmail
                              )}?subject=${encodeURIComponent(
                                `Payment Follow-up: ${activeRestaurant.name}`
                              )}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-input)] bg-canvas border border-amber-700/35 dark:border-amber-400/35 text-xs font-medium text-ink hover:border-accent whitespace-nowrap"
                            >
                              <Mail className="w-3.5 h-3.5 text-accent" />
                              <span>Contact Billing</span>
                            </a>
                            {latest && (
                              <button
                                type="button"
                                disabled={ackingId === latest.id}
                                onClick={async () => {
                                  setAckingId(latest.id);
                                  try {
                                    await acknowledgePaymentReminder(latest.id);
                                    setReminders((prev) =>
                                      prev.map((x) =>
                                        x.id === latest.id
                                          ? { ...x, status: 'acknowledged' }
                                          : x
                                      )
                                    );
                                    toast.success('Reminder acknowledged. Admin has been notified.');
                                  } catch {
                                    toast.error('Could not acknowledge reminder.');
                                  } finally {
                                    setAckingId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-input)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>
                                  {ackingId === latest.id ? 'Saving...' : 'Acknowledge'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                    {subscription &&
                      (subscription.status === 'pending_approval' ||
                        (subscription.requestedPlan &&
                          subscription.requestedPlan !== subscription.plan)) && (
                        <div className="mb-6 rounded-[var(--radius-button)] bg-surface border border-accent/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center shrink-0 mt-0.5">
                              <Clock className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink">
                                {subscription.status === 'pending_approval'
                                  ? `Plan Approval Pending · Requested: ${
                                      PLAN_CATALOG[subscription.requestedPlan ?? subscription.plan].name
                                    } (₹${PLAN_CATALOG[
                                      subscription.requestedPlan ?? subscription.plan
                                    ].price.toLocaleString('en-IN')}/mo)`
                                  : `Upgrade Request Pending · ${
                                      PLAN_CATALOG[subscription.requestedPlan!].name
                                    } (₹${PLAN_CATALOG[subscription.requestedPlan!].price.toLocaleString(
                                      'en-IN'
                                    )}/mo)`}
                              </p>
                              <p className="text-xs text-muted mt-1 leading-relaxed">
                                {subscription.status === 'pending_approval'
                                  ? 'Your workspace is in setup mode. Public hub access and requested plan quotas will activate once approved by the Super Admin.'
                                  : `Your hub remains active on ${PLAN_CATALOG[subscription.plan].name} while the Super Admin reviews your ${
                                      PLAN_CATALOG[subscription.requestedPlan!].name
                                    } upgrade request.`}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTab('settings')}
                            className="px-3.5 py-2 rounded-[var(--radius-input)] border border-line bg-canvas text-xs font-semibold text-ink hover:border-accent whitespace-nowrap self-start sm:self-center cursor-pointer"
                          >
                            Plan Settings
                          </button>
                        </div>
                      )}
                    <Suspense
                      fallback={
                        <div className="space-y-4 animate-pulse">
                          <div className="h-32 rounded-[var(--radius-card)] bg-surface border border-line" />
                          <div className="h-48 rounded-[var(--radius-card)] bg-surface border border-line" />
                        </div>
                      }
                    >
                      {tab === 'overview' && (
                        <DashboardOverview
                          restaurant={activeRestaurant}
                          links={links}
                          nfcCards={nfcCards}
                          pageViews={pageViews}
                          linkClicks={linkClicks}
                          tableOrders={tableOrders}
                          directPayments={directPayments}
                          onNavigateTab={(t) => setTab(t as TabKey)}
                        />
                      )}
                      {tab === 'orders' && (
                        <OrdersServiceTab
                          restaurant={activeRestaurant}
                          waiterCalls={waiterCalls}
                          tableOrders={tableOrders}
                          directPayments={directPayments}
                          reservations={reservations}
                        />
                      )}
                      {tab === 'profile' && (
                        <RestaurantProfileTab
                          restaurant={activeRestaurant}
                          onRestaurantChange={handleRestaurantUpdateLocal}
                        />
                      )}
                      {tab === 'links' && (
                        <ManageLinksTab
                          restaurant={activeRestaurant}
                          links={links}
                          paymentMethod={paymentMethod}
                          onLinksChange={setLinks}
                          onPaymentChange={setPaymentMethod}
                          onOpenPaymentTab={() => setTab('payment')}
                        />
                      )}
                      {tab === 'menu' && (
                        <DigitalMenuTab
                          restaurant={activeRestaurant}
                          categories={categories}
                          menuItems={menuItems}
                          onRestaurantChange={handleRestaurantUpdateLocal}
                          onCategoriesChange={setCategories}
                          onMenuItemsChange={setMenuItems}
                        />
                      )}
                      {tab === 'payment' && (
                        <PaymentQrTab
                          restaurant={activeRestaurant}
                          paymentMethod={paymentMethod}
                          onPaymentChange={setPaymentMethod}
                        />
                      )}
                      {tab === 'appearance' && (
                        <AppearanceTab
                          restaurant={activeRestaurant}
                          onDraftChange={handleRestaurantUpdateLocal}
                          onSaved={handleRestaurantUpdateLocal}
                        />
                      )}
                      {tab === 'tables' && (
                        <TableManagementTab
                          restaurant={activeRestaurant}
                          tables={tables}
                          nfcCards={nfcCards}
                          pageViews={pageViews}
                          linkClicks={linkClicks}
                          onTablesChange={setTables}
                          onRefreshLive={refreshLiveService}
                        />
                      )}
                      {tab === 'nfc' && (
                        <NfcQrTab
                          restaurant={activeRestaurant}
                          nfcCards={nfcCards}
                          pageViews={pageViews}
                          subscription={subscription}
                          onCardsChange={setNfcCards}
                        />
                      )}
                      {tab === 'analytics' && (
                        <AnalyticsTab
                          pageViews={pageViews}
                          linkClicks={linkClicks}
                          nfcCards={nfcCards}
                          tableOrders={tableOrders}
                          directPayments={directPayments}
                          currencySymbol={activeRestaurant.currencySymbol}
                          onRefresh={refreshAnalytics}
                        />
                      )}
                      {tab === 'settings' && (
                        <SettingsTab
                          key={activeRestaurant.id}
                          restaurant={activeRestaurant}
                          subscription={subscription}
                          members={members}
                          staffAssignments={staffAssignments}
                          onStaffAssignmentsChange={setStaffAssignments}
                          onSubscriptionChange={setSubscription}
                          onRestaurantChange={handleRestaurantUpdateLocal}
                          onRestaurantDeleted={handleRestaurantDeleted}
                        />
                      )}
                    </Suspense>
                  </>
                )}
              </div>

              {/* Sticky Live Mobile Preview (Desktop xl+) */}
              {showSidePreview && (
                <aside className="hidden xl:flex flex-col items-center w-[340px] shrink-0 sticky top-24">
                  <p className="text-xs font-medium text-muted mb-3">
                    Live mobile preview · /r/{activeRestaurant.slug}
                  </p>
                  <div className="w-[330px] h-[660px] rounded-[40px] border-[8px] border-charcoal dark:border-[#0B1813] bg-canvas shadow-2xl overflow-hidden flex flex-col">
                    <div className="h-5 bg-surface border-b border-line flex items-center justify-center shrink-0">
                      <div className="w-16 h-1.5 rounded-full bg-accent/40" />
                    </div>
                    <div className="flex-1 overflow-y-auto no-scrollbar">
                      <RestaurantHubView
                        restaurant={activeRestaurant}
                        links={links}
                        categories={categories}
                        menuItems={menuItems}
                        paymentMethod={paymentMethod}
                        compactPreview
                      />
                    </div>
                  </div>
                </aside>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Owner Quick Nav */}
      {activeRestaurant && (
        <nav
          aria-label="Owner quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line px-1.5 pt-1.5 pb-safe grid grid-cols-5 gap-1"
        >
          {(
            [
              { key: 'overview', label: 'Home', icon: LayoutDashboard, badge: 0 },
              {
                key: 'orders',
                label: 'Orders',
                icon: BellRing,
                badge:
                  waiterCalls.filter((c) => c.status !== 'resolved').length +
                  tableOrders.filter((o) => o.status === 'pending' || o.status === 'preparing')
                    .length +
                  directPayments.filter((p) => p.status === 'submitted').length,
              },
              { key: 'menu', label: 'Menu', icon: UtensilsCrossed, badge: 0 },
              { key: 'tables', label: 'Tables', icon: LayoutGrid, badge: 0 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-[var(--radius-button)] px-1 transition-colors cursor-pointer ${
                  active ? 'text-accent bg-accent/15 font-semibold' : 'text-muted'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-700 text-white text-[9px] font-mono font-bold flex items-center justify-center leading-none tabular-nums">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] leading-none whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-[var(--radius-button)] px-1 transition-colors cursor-pointer ${
              !['overview', 'orders', 'menu', 'tables'].includes(tab)
                ? 'text-accent bg-accent/15 font-semibold'
                : 'text-muted'
            }`}
          >
            <Menu className="w-4 h-4 shrink-0" />
            <span className="text-[10px] leading-none whitespace-nowrap">More</span>
          </button>
        </nav>
      )}

      {/* Mobile Preview Drawer Modal */}
      {previewOpen && activeRestaurant && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px] xl:hidden"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="relative w-full max-w-[360px] h-[84dvh] max-h-[680px] rounded-[34px] border-[6px] border-charcoal dark:border-[#0B1813] bg-canvas overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2 bg-surface text-ink flex items-center justify-between text-xs shrink-0 border-b border-line">
              <span className="font-mono truncate">/r/{activeRestaurant.slug}</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 text-muted hover:text-ink"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <RestaurantHubView
                restaurant={activeRestaurant}
                links={links}
                categories={categories}
                menuItems={menuItems}
                paymentMethod={paymentMethod}
                compactPreview
              />
            </div>
          </div>
        </div>
      )}

      {/* Create Restaurant Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-surface text-ink border border-line rounded-t-3xl sm:rounded-[var(--radius-card)] max-w-md w-full p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[92dvh] overflow-y-auto shadow-2xl">
            <div className="w-10 h-1 bg-line rounded-full mx-auto mb-3 sm:hidden" />
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-ink">Create restaurant hub</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted hover:text-ink"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRestaurant} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  Restaurant name
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={createForm.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setCreateForm((p) => ({
                      ...p,
                      name,
                      slug: p.slug === slugify(p.name) ? slugify(name) : p.slug,
                    }));
                  }}
                  placeholder="The Grand Cafe"
                  className="w-full px-3 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/70 focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  Unique public URL
                </label>
                <div className="flex items-center rounded-[var(--radius-input)] border border-line bg-canvas focus-within:border-accent overflow-hidden">
                  <span className="px-2.5 py-2 bg-surface-alt border-r border-line text-xs font-mono text-muted">
                    /r/
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={createForm.slug}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, slug: e.target.value.toLowerCase() }))
                    }
                    placeholder="the-grand-cafe"
                    className="flex-1 px-2.5 py-2 text-sm font-mono bg-transparent text-ink placeholder:text-muted/70 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-ink mb-1.5">
                    Cuisine type
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={createForm.cuisineType}
                    onChange={(e) => setCreateForm((p) => ({ ...p, cuisineType: e.target.value }))}
                    placeholder="Bistro & Cafe"
                    className="w-full px-3 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/70 focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink mb-1.5">
                    Phone (optional)
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={createForm.phone}
                    onChange={(e) => setCreateForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98200 12345"
                    className="w-full px-3 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/70 focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  Address (optional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={createForm.address}
                  onChange={(e) => setCreateForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="214 Bandra West, Mumbai"
                  className="w-full px-3 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/70 focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  Requested plan (requires admin approval)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(['starter', 'pro', 'enterprise'] as const).map((planKey) => {
                    const spec = PLAN_CATALOG[planKey];
                    const selected = createForm.requestedPlan === planKey;
                    return (
                      <button
                        key={planKey}
                        type="button"
                        onClick={() => setCreateForm((p) => ({ ...p, requestedPlan: planKey }))}
                        className={`p-3 rounded-[var(--radius-input)] border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-accent bg-accent/10'
                            : 'border-line bg-canvas hover:bg-surface-hover'
                        }`}
                      >
                        <p className="text-xs font-bold text-ink">{spec.name}</p>
                        <p className="font-mono text-xs text-accent font-semibold mt-0.5">
                          ₹{spec.price.toLocaleString('en-IN')}/mo
                        </p>
                        <p className="text-[11px] text-muted mt-0.5">
                          Up to {spec.nfcCardLimit} slots · NFC cards billed separately
                        </p>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-muted mt-1.5">
                  Your hub starts in Pending Approval and activates once approved by the platform administrator. Physical NFC cards are priced separately.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  Approval / payment note (optional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={createForm.requestNote}
                  onChange={(e) => setCreateForm((p) => ({ ...p, requestNote: e.target.value }))}
                  placeholder="e.g. Paid via UPI ref #..., 2 locations"
                  className="w-full px-3 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/70 focus:outline-none focus:border-accent"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-muted pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createForm.seedDemoMenu}
                  onChange={(e) => setCreateForm((p) => ({ ...p, seedDemoMenu: e.target.checked }))}
                  className="rounded border-line bg-canvas mt-0.5 accent-accent"
                />
                <span>
                  Pre-populate with sample menu categories, dish photos, default hospitality links,
                  and 2 starter NFC/QR cards (recommended for quick setup).
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={createForm.acceptedTerms}
                  onChange={(e) => setCreateForm((p) => ({ ...p, acceptedTerms: e.target.checked }))}
                  className="rounded border-line bg-canvas mt-0.5 accent-accent shrink-0"
                />
                <span>
                  I agree to the{' '}
                  <Link to="/terms" className="text-accent font-semibold hover:underline">
                    Terms &amp; Conditions
                  </Link>
                  ,{' '}
                  <Link to="/privacy" className="text-accent font-semibold hover:underline">
                    Privacy Policy
                  </Link>
                  , and{' '}
                  <Link to="/refund-policy" className="text-accent font-semibold hover:underline">
                    Refund Policy
                  </Link>
                  .
                </span>
              </label>

              {createError && <p className="text-xs text-red-700 dark:text-red-400 font-medium">{createError}</p>}

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-sm font-medium text-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create restaurant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

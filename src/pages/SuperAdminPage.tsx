import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  LogOut,
  RefreshCw,
  Search,
  ShieldAlert,
  Store,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { VisionStackLogo } from '../components/VisionStackLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import {
  adminApproveSubscriptionRequest,
  adminRejectPlanRequest,
  adminUpdateSubscription,
  createPaymentReminder,
  getAdminAlertSettings,
  getAdminPaymentReminders,
  getAdminPlatformSnapshot,
  logPlatformActivity,
  resolvePaymentReminder,
  saveAdminAlertSettings,
  updateRestaurant,
} from '../lib/firestoreService';
import { ADMIN_EMAIL } from '../lib/firebase';
import { PLAN_CATALOG } from '../lib/demoData';
import {
  buildDefaultReminderMessage,
  isSubscriptionOverdue,
  PaymentRemindersPanel,
} from '../components/admin/PaymentRemindersPanel';
import { SuperAdminAnalytics } from '../components/admin/SuperAdminAnalytics';
import type {
  AdminAlertSettings,
  AdminClickEvent,
  AdminRevenueEvent,
  AdminScanEvent,
  AdminVenueStats,
  PaymentReminder,
  PlatformActivity,
  ReminderChannel,
  Restaurant,
  Subscription,
  SubscriptionPlan,
  SubscriptionStatus,
  UserProfile,
} from '../types';

export function SuperAdminPage() {
  const { firebaseUser, isAdmin, authReady, logout } = useAuth();
  const toast = useToast();

  const [section, setSection] = useState<
    'analytics' | 'restaurants' | 'reminders' | 'users' | 'activity'
  >('restaurants');
  const [analyticsDays, setAnalyticsDays] = useState<7 | 14 | 30>(14);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending_approval' | 'active' | 'paused' | 'past_due'
  >('all');
  const [loading, setLoading] = useState(true);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [activities, setActivities] = useState<PlatformActivity[]>([]);
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);
  const [alertSettings, setAlertSettings] = useState<AdminAlertSettings>({
    adminEmail: ADMIN_EMAIL,
    adminWhatsApp: '',
    autoRemindOnPastDue: true,
  });
  const [statsByRestaurant, setStatsByRestaurant] = useState<Record<string, AdminVenueStats>>({});
  const [scanEvents, setScanEvents] = useState<AdminScanEvent[]>([]);
  const [clickEvents, setClickEvents] = useState<AdminClickEvent[]>([]);
  const [revenueEvents, setRevenueEvents] = useState<AdminRevenueEvent[]>([]);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    try {
      const [snap, nextReminders, nextSettings] = await Promise.all([
        getAdminPlatformSnapshot(),
        getAdminPaymentReminders(),
        getAdminAlertSettings(),
      ]);
      setRestaurants(snap.restaurants);
      setUsers(snap.users);
      setSubscriptions(snap.subscriptions);
      setActivities(snap.activities);
      setStatsByRestaurant(snap.statsByRestaurant);
      setScanEvents(snap.scanEvents);
      setClickEvents(snap.clickEvents);
      setRevenueEvents(snap.revenueEvents);
      setReminders(nextReminders);
      setAlertSettings(nextSettings);
    } catch {
      toast.error('Failed to load platform admin snapshot.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (authReady && firebaseUser && isAdmin) {
      void loadSnapshot();
    }
  }, [authReady, firebaseUser, isAdmin, loadSnapshot]);

  const subMap = useMemo(
    () => Object.fromEntries(subscriptions.map((s) => [s.restaurantId, s])),
    [subscriptions]
  );

  const totals = useMemo(() => {
    const activeCount = restaurants.filter((r) => r.isActive).length;
    const totalViews = Object.values(statsByRestaurant).reduce((sum, s) => sum + s.views, 0);
    const totalClicks = Object.values(statsByRestaurant).reduce((sum, s) => sum + s.clicks, 0);
    const totalDiningRevenue = Object.values(statsByRestaurant).reduce(
      (sum, s) => sum + s.diningRevenue,
      0
    );
    const mrr = subscriptions
      .filter((s) => s.status === 'active')
      .reduce((sum, s) => sum + s.monthlyPrice, 0);
    return { activeCount, totalViews, totalClicks, totalDiningRevenue, mrr };
  }, [restaurants, statsByRestaurant, subscriptions]);

  const overdueRestaurants = useMemo(
    () => restaurants.filter((r) => isSubscriptionOverdue(subMap[r.id])),
    [restaurants, subMap]
  );

  const pendingApprovalItems = useMemo(
    () =>
      restaurants
        .map((r) => ({ restaurant: r, sub: subMap[r.id] }))
        .filter(
          ({ sub }) =>
            Boolean(sub) &&
            (sub!.status === 'pending_approval' ||
              (Boolean(sub!.requestedPlan) && sub!.requestedPlan !== sub!.plan))
        ),
    [restaurants, subMap]
  );

  const filteredRestaurants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return restaurants.filter((r) => {
      const sub = subMap[r.id];
      if (
        statusFilter === 'pending_approval' &&
        !(
          sub?.status === 'pending_approval' ||
          (sub?.requestedPlan && sub.requestedPlan !== sub.plan)
        )
      ) {
        return false;
      }
      if (statusFilter === 'active' && !r.isActive) return false;
      if (statusFilter === 'paused' && r.isActive) return false;
      if (statusFilter === 'past_due' && !isSubscriptionOverdue(sub)) return false;
      if (q) {
        const hay = `${r.name} ${r.slug} ${r.ownerEmail || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [restaurants, search, statusFilter, subMap]);

  const toggleRestaurantActive = async (r: Restaurant) => {
    const next = !r.isActive;
    try {
      await updateRestaurant(r.id, { isActive: next }, r.slug, r.ownerId);
      setRestaurants((prev) => prev.map((x) => (x.id === r.id ? { ...x, isActive: next } : x)));
      if (firebaseUser?.email) {
        void logPlatformActivity({
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email,
          action: next ? 'Activated restaurant page' : 'Deactivated restaurant page',
          targetName: r.name,
          restaurantId: r.id,
        });
      }
      toast.success(next ? `Activated ${r.name}.` : `Paused ${r.name}.`);
    } catch {
      toast.error('Failed to update restaurant status.');
    }
  };

  const handleSendReminder = async (params: {
    restaurant: Restaurant;
    subscription: Subscription | undefined;
    channel: ReminderChannel;
    message: string;
  }) => {
    if (!firebaseUser?.email) return;
    try {
      const created = await createPaymentReminder({
        restaurantId: params.restaurant.id,
        restaurantName: params.restaurant.name,
        ownerId: params.restaurant.ownerId,
        ownerEmail: params.restaurant.contactEmail || params.restaurant.ownerEmail || '',
        ownerPhone: params.restaurant.whatsappNumber || params.restaurant.phone || '',
        adminEmail: alertSettings.adminEmail || ADMIN_EMAIL,
        amountDue: params.subscription?.monthlyPrice ?? PLAN_CATALOG.starter.price,
        dueDate: params.subscription?.dueDate || '',
        channel: params.channel,
        audience: 'both',
        message: params.message,
        status: 'unread',
        sentByUid: firebaseUser.uid,
        sentByEmail: firebaseUser.email,
      });
      setReminders((prev) => [created, ...prev]);
      void logPlatformActivity({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email,
        action: `Sent ${params.channel === 'in_app' ? 'in-app' : params.channel} payment reminder`,
        targetName: params.restaurant.name,
        restaurantId: params.restaurant.id,
      });
      toast.success(
        params.channel === 'in_app'
          ? `Reminder posted to ${params.restaurant.name}'s dashboard.`
          : `Logged reminder & opened ${params.channel === 'email' ? 'email' : 'WhatsApp'} draft.`
      );
    } catch {
      toast.error('Could not save payment reminder.');
    }
  };

  const handleSendAllOverdue = async () => {
    if (!firebaseUser?.email || overdueRestaurants.length === 0) return;
    let count = 0;
    for (const r of overdueRestaurants) {
      const sub = subMap[r.id];
      try {
        const created = await createPaymentReminder({
          restaurantId: r.id,
          restaurantName: r.name,
          ownerId: r.ownerId,
          ownerEmail: r.contactEmail || r.ownerEmail || '',
          ownerPhone: r.whatsappNumber || r.phone || '',
          adminEmail: alertSettings.adminEmail || ADMIN_EMAIL,
          amountDue: sub?.monthlyPrice ?? PLAN_CATALOG.starter.price,
          dueDate: sub?.dueDate || '',
          channel: 'in_app',
          audience: 'both',
          message: buildDefaultReminderMessage(r, sub),
          status: 'unread',
          sentByUid: firebaseUser.uid,
          sentByEmail: firebaseUser.email,
        });
        setReminders((prev) => [created, ...prev]);
        count += 1;
      } catch {
        // continue with remaining overdue accounts
      }
    }
    if (count > 0) {
      toast.success(`Posted late-payment reminders to ${count} overdue restaurant${count > 1 ? 's' : ''}.`);
    } else {
      toast.error('Could not send reminders.');
    }
  };

  const handleSaveAlertSettings = async (next: AdminAlertSettings) => {
    try {
      await saveAdminAlertSettings(next);
      setAlertSettings(next);
      toast.success('Admin alert settings saved.');
    } catch {
      toast.error('Could not save alert settings.');
    }
  };

  const handleResolveReminder = async (reminderId: string) => {
    try {
      await resolvePaymentReminder(reminderId);
      setReminders((prev) =>
        prev.map((r) => (r.id === reminderId ? { ...r, status: 'resolved' } : r))
      );
      toast.success('Reminder marked as paid & resolved.');
    } catch {
      toast.error('Could not resolve reminder.');
    }
  };

  const handlePlanChange = async (
    restaurant: Restaurant,
    plan: SubscriptionPlan,
    status: SubscriptionStatus,
    dueDate?: string
  ) => {
    const prevStatus = subMap[restaurant.id]?.status;
    const effectiveDueDate = dueDate !== undefined ? dueDate : subMap[restaurant.id]?.dueDate;
    const shouldClearRequest = status === 'active';
    try {
      await adminUpdateSubscription(
        restaurant.id,
        plan,
        status,
        effectiveDueDate,
        shouldClearRequest
      );
      const spec = PLAN_CATALOG[plan];
      const nextSub: Subscription = {
        restaurantId: restaurant.id,
        ownerId: restaurant.ownerId,
        plan,
        requestedPlan: shouldClearRequest ? undefined : subMap[restaurant.id]?.requestedPlan,
        requestNote: shouldClearRequest ? undefined : subMap[restaurant.id]?.requestNote,
        status,
        nfcCardLimit: spec.nfcCardLimit,
        monthlyPrice: spec.price,
        dueDate: effectiveDueDate || '',
      };
      setSubscriptions((prev) =>
        prev.map((s) => (s.restaurantId === restaurant.id ? { ...s, ...nextSub } : s))
      );
      if (firebaseUser?.email) {
        void logPlatformActivity({
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email,
          action: `Updated plan to ${plan} (${status})`,
          targetName: restaurant.name,
          restaurantId: restaurant.id,
        });

        if (
          status === 'past_due' &&
          prevStatus !== 'past_due' &&
          alertSettings.autoRemindOnPastDue
        ) {
          await handleSendReminder({
            restaurant,
            subscription: nextSub,
            channel: 'in_app',
            message: buildDefaultReminderMessage(restaurant, nextSub),
          });
          return;
        }
      }
      toast.success(`Updated subscription for ${restaurant.name}.`);
    } catch {
      toast.error('Could not update subscription.');
    }
  };

  const handleApproveRequest = async (
    restaurant: Restaurant,
    approvedPlan: SubscriptionPlan
  ) => {
    try {
      await adminApproveSubscriptionRequest({
        restaurantId: restaurant.id,
        slug: restaurant.slug,
        approvedPlan,
      });
      const spec = PLAN_CATALOG[approvedPlan];
      setSubscriptions((prev) =>
        prev.map((s) =>
          s.restaurantId === restaurant.id
            ? {
                ...s,
                plan: approvedPlan,
                status: 'active',
                nfcCardLimit: spec.nfcCardLimit,
                monthlyPrice: spec.price,
                requestedPlan: undefined,
                requestNote: undefined,
                requestedAt: undefined,
              }
            : s
        )
      );
      setRestaurants((prev) =>
        prev.map((x) => (x.id === restaurant.id ? { ...x, isActive: true } : x))
      );
      if (firebaseUser?.email) {
        void logPlatformActivity({
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email,
          action: `Approved ${approvedPlan} plan & activated hub`,
          targetName: restaurant.name,
          restaurantId: restaurant.id,
        });
      }
      toast.success(
        `Approved ${PLAN_CATALOG[approvedPlan].name} plan and activated ${restaurant.name}.`
      );
    } catch {
      toast.error('Could not approve plan request.');
    }
  };

  const handleRejectRequest = async (restaurant: Restaurant) => {
    try {
      await adminRejectPlanRequest(restaurant.id);
      setSubscriptions((prev) =>
        prev.map((s) =>
          s.restaurantId === restaurant.id
            ? { ...s, requestedPlan: undefined, requestNote: undefined, requestedAt: undefined }
            : s
        )
      );
      if (firebaseUser?.email) {
        void logPlatformActivity({
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email,
          action: 'Declined plan upgrade request',
          targetName: restaurant.name,
          restaurantId: restaurant.id,
        });
      }
      toast.success(`Cleared plan request for ${restaurant.name}.`);
    } catch {
      toast.error('Could not dismiss plan request.');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <p className="text-sm text-muted">Verifying administrator access...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login?role=admin" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-line rounded-[var(--radius-card)] p-7 text-center">
          <div className="w-12 h-12 rounded-[var(--radius-button)] bg-red-700/12 dark:bg-red-500/15 border border-red-700/30 dark:border-red-500/35 text-red-800 dark:text-red-300 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-ink">Super Admin access required</h1>
          <p className="text-xs sm:text-sm text-muted mt-2 mb-5 leading-relaxed">
            You are signed in as <span className="font-mono font-semibold text-ink">{firebaseUser.email}</span>.
            Super Admin access is restricted to the authorized platform administrator account.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              to="/dashboard"
              className="inline-flex px-4 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
            >
              Owner Dashboard
            </Link>
            <Link
              to="/waiter"
              className="inline-flex px-4 py-2 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-semibold text-ink hover:border-accent whitespace-nowrap"
            >
              Waiter Console
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-surface/95 backdrop-blur-md text-ink border-b border-line px-3.5 sm:px-6 lg:px-10 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            aria-label="VisionStack Home"
          >
            <VisionStackLogo size="sm" />
          </Link>
          <span className="hidden sm:inline text-xs font-medium text-muted border-l border-line pl-2.5">
            Admin Console
          </span>
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-muted">
          {(
            [
              ['restaurants', 'Restaurants'],
              ['analytics', 'Analytics'],
              ['reminders', 'Reminders'],
              ['users', 'Accounts'],
              ['activity', 'Activity'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === key ? 'text-accent font-semibold' : 'hover:text-ink'
              }`}
            >
              <span>{label}</span>
              {key === 'reminders' && overdueRestaurants.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded-md bg-red-700 dark:bg-red-600 text-white leading-none tabular-nums">
                  {overdueRestaurants.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ThemeToggle compact />
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2.5 sm:px-3 rounded-[var(--radius-input)] border border-line bg-canvas text-xs font-medium text-ink hover:border-accent whitespace-nowrap shrink-0"
            title="Owner Dashboard"
            aria-label="Owner Dashboard"
          >
            <Store className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="hidden sm:inline">Owner</span>
          </Link>
          <Link
            to="/waiter"
            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2.5 sm:px-3 rounded-[var(--radius-input)] border border-line bg-canvas text-xs font-medium text-ink hover:border-accent whitespace-nowrap shrink-0"
            title="Waiter Console"
            aria-label="Waiter Console"
          >
            <BellRing className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="hidden sm:inline">Waiter</span>
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[var(--radius-input)] text-muted hover:text-ink hover:bg-surface-hover shrink-0 cursor-pointer"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-10 pt-5 pb-24 sm:py-8 lg:pb-10 space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Super Admin Console
            </h1>
            <p className="text-sm text-muted mt-0.5">
              Monitor registered venues, activate/deactivate pages, and manage subscription plans.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-input)] border border-line bg-surface text-xs font-medium text-ink hover:border-accent self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-accent ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Overdue Payment Alert Banner */}
        {overdueRestaurants.length > 0 && section !== 'reminders' && (
          <div className="rounded-[var(--radius-card)] bg-red-700/10 dark:bg-red-500/15 border border-red-700/30 dark:border-red-500/35 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-red-900 dark:text-red-200">
              <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5 sm:mt-0" />
              <p className="text-xs sm:text-sm font-medium">
                {overdueRestaurants.length} restaurant
                {overdueRestaurants.length > 1 ? 's have' : ' has'} an overdue payment (
                {overdueRestaurants
                  .slice(0, 3)
                  .map((r) => r.name)
                  .join(', ')}
                {overdueRestaurants.length > 3 ? ` +${overdueRestaurants.length - 3} more` : ''}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSection('reminders')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-input)] bg-red-700 dark:bg-red-600 text-white text-xs font-medium hover:bg-red-800 dark:hover:bg-red-700 self-start sm:self-auto whitespace-nowrap cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Send Reminders</span>
            </button>
          </div>
        )}

        {/* Platform KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {[
            { label: 'Restaurants', value: restaurants.length },
            { label: 'Active Hubs', value: totals.activeCount },
            { label: 'Total Scans', value: totals.totalViews.toLocaleString('en-IN') },
            { label: 'Active MRR', value: `₹${totals.mrr.toLocaleString('en-IN')}` },
            {
              label: 'Dining Volume',
              value: `₹${Math.round(totals.totalDiningRevenue).toLocaleString('en-IN')}`,
            },
            {
              label: 'Overdue Billing',
              value: overdueRestaurants.length,
              alert: overdueRestaurants.length > 0,
            },
          ].map((k) => (
            <div
              key={k.label}
              className={`border rounded-[var(--radius-card)] p-4 sm:p-5 ${
                k.alert
                  ? 'border-red-700/35 dark:border-red-500/40 bg-red-700/10 dark:bg-red-500/15'
                  : 'bg-surface border-line'
              }`}
            >
              <p className="text-[11px] sm:text-xs font-medium text-muted truncate">{k.label}</p>
              <p
                className={`mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums truncate ${
                  k.alert ? 'text-red-800 dark:text-red-300' : 'text-ink'
                }`}
              >
                {k.value}
              </p>
            </div>
          ))}
        </div>


        {section === 'analytics' && (
          <SuperAdminAnalytics
            restaurants={restaurants}
            subscriptions={subscriptions}
            statsByRestaurant={statsByRestaurant}
            scanEvents={scanEvents}
            clickEvents={clickEvents}
            revenueEvents={revenueEvents}
            days={analyticsDays}
            onDaysChange={setAnalyticsDays}
            mode="full"
          />
        )}

        {section === 'reminders' && (
          <PaymentRemindersPanel
            restaurants={restaurants}
            subMap={subMap}
            reminders={reminders}
            alertSettings={alertSettings}
            onSaveSettings={handleSaveAlertSettings}
            onSendReminder={handleSendReminder}
            onSendAllOverdue={handleSendAllOverdue}
            onResolveReminder={handleResolveReminder}
          />
        )}

        {section === 'restaurants' && (
          <div className="space-y-6">
            <SuperAdminAnalytics
              restaurants={restaurants}
              subscriptions={subscriptions}
              statsByRestaurant={statsByRestaurant}
              scanEvents={scanEvents}
              clickEvents={clickEvents}
              revenueEvents={revenueEvents}
              days={analyticsDays}
              onDaysChange={setAnalyticsDays}
              mode="summary"
              onOpenFull={() => setSection('analytics')}
            />

            {pendingApprovalItems.length > 0 && (
              <div className="bg-surface border border-accent/40 rounded-[var(--radius-card)] overflow-hidden">
                <div className="px-5 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-accent/10">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-accent shrink-0" />
                    <div>
                      <h2 className="text-sm font-bold text-ink">
                        Pending Plan Approvals ({pendingApprovalItems.length})
                      </h2>
                      <p className="text-xs text-muted">
                        New hubs and Enterprise requests remain inactive until you approve them.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="divide-y divide-line">
                  {pendingApprovalItems.map(({ restaurant: r, sub }) => {
                    const reqPlan: SubscriptionPlan =
                      sub?.requestedPlan === 'enterprise'
                        ? 'enterprise'
                        : sub?.requestedPlan === 'pro'
                        ? 'pro'
                        : 'starter';
                    const reqSpec = PLAN_CATALOG[reqPlan];
                    return (
                      <div
                        key={r.id}
                        className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-sm text-ink">{r.name}</p>
                            <span className="font-mono text-xs text-muted">/r/{r.slug}</span>
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-accent/15 text-accent border border-accent/35">
                              Requested: {reqSpec.name} (₹{reqSpec.price.toLocaleString('en-IN')}/mo)
                            </span>
                          </div>
                          <p className="text-xs text-muted">
                            Owner: {r.ownerEmail || r.ownerId} · Current status:{' '}
                            <span className="font-medium text-ink capitalize">
                              {(sub?.status ?? 'pending_approval').replace('_', ' ')}
                            </span>
                          </p>
                          {sub?.requestNote && (
                            <p className="text-xs text-ink bg-canvas border border-line rounded-[var(--radius-input)] px-3 py-1.5 mt-1.5 inline-block">
                              Note: {sub.requestNote}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleApproveRequest(r, reqPlan)}
                            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve {reqSpec.name} &amp; Activate</span>
                          </button>
                          {reqPlan !== 'starter' && sub?.status === 'pending_approval' && (
                            <button
                              type="button"
                              onClick={() => void handleApproveRequest(r, 'starter')}
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-semibold text-ink hover:bg-surface-hover cursor-pointer whitespace-nowrap"
                            >
                              <span>Approve Starter Instead</span>
                            </button>
                          )}
                          {sub?.status !== 'pending_approval' && (
                            <button
                              type="button"
                              onClick={() => void handleRejectRequest(r)}
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[var(--radius-button)] border border-line bg-canvas text-xs font-medium text-muted hover:text-ink cursor-pointer whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Dismiss</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
            <div className="p-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search restaurant, slug, or owner..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-[var(--radius-input)] border border-line bg-canvas text-ink placeholder:text-muted/70 focus:outline-none focus:border-accent"
                />
              </div>
              <div className="inline-flex flex-wrap items-center p-1 bg-canvas border border-line rounded-[var(--radius-input)] self-start">
                {(
                  [
                    ['all', 'All'],
                    [
                      'pending_approval',
                      `Pending (${pendingApprovalItems.length})`,
                    ],
                    ['active', 'Active'],
                    ['paused', 'Paused'],
                    ['past_due', 'Past due'],
                  ] as const
                ).map(([s, label]) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                      statusFilter === s
                        ? 'bg-accent text-accent-fg font-semibold'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredRestaurants.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted">
                {loading ? 'Loading restaurants...' : 'No restaurants match this filter.'}
              </div>
            ) : (
              <>
                {/* Mobile Restaurant Cards */}
                <div className="md:hidden divide-y divide-line">
                  {filteredRestaurants.map((r) => {
                    const sub = subMap[r.id];
                    const stats = statsByRestaurant[r.id] || {
                      views: 0,
                      clicks: 0,
                      cards: 0,
                      nfcScans: 0,
                      qrScans: 0,
                      directViews: 0,
                      orderRevenue: 0,
                      directPayRevenue: 0,
                      diningRevenue: 0,
                      orderCount: 0,
                    };
                    const overdue = isSubscriptionOverdue(sub);
                    return (
                      <div key={r.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-ink truncate">{r.name}</p>
                            <Link
                              to={`/r/${encodeURIComponent(r.slug)}`}
                              className="inline-flex items-center gap-1 text-xs font-mono text-accent hover:underline"
                            >
                              <span className="truncate max-w-[180px]">/r/{r.slug}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </Link>
                            <p className="text-[11px] text-muted truncate mt-0.5">
                              {r.ownerEmail || r.ownerId}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void toggleRestaurantActive(r)}
                            className={`min-h-[38px] px-3 rounded-[var(--radius-input)] text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              r.isActive
                                ? 'border-accent/40 text-accent bg-accent/12 hover:bg-accent/20'
                                : 'border-line text-muted bg-canvas hover:bg-surface-hover'
                            }`}
                          >
                            {r.isActive ? 'Active · Pause' : 'Paused · Activate'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs bg-canvas border border-line rounded-[var(--radius-button)] p-2.5">
                          <div>
                            <span className="text-[11px] text-muted block">Scans / Clicks</span>
                            <span className="font-mono tabular-nums font-semibold text-ink">
                              {stats.views} / {stats.clicks}
                            </span>
                            <span className="text-[11px] text-muted/80"> · {stats.cards} cards</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[11px] text-muted block">Dining Volume</span>
                            <span className="font-mono tabular-nums font-semibold text-ink">
                              ₹{Math.round(stats.diningRevenue).toLocaleString('en-IN')}
                            </span>
                            <span className="text-[11px] text-muted/80"> · {stats.orderCount} orders</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-medium text-muted mb-1">
                              Plan
                            </label>
                            <select
                              value={sub?.plan ?? 'starter'}
                              onChange={(e) =>
                                void handlePlanChange(
                                  r,
                                  e.target.value as SubscriptionPlan,
                                  sub?.status ?? 'trial'
                                )
                              }
                              className="w-full min-h-[38px] px-2 py-1 text-xs rounded-[var(--radius-input)] border border-line bg-canvas text-ink capitalize"
                            >
                              <option value="starter">
                                Starter (₹{PLAN_CATALOG.starter.price.toLocaleString('en-IN')})
                              </option>
                              <option value="pro">
                                Pro (₹{PLAN_CATALOG.pro.price.toLocaleString('en-IN')})
                              </option>
                              <option value="enterprise">
                                Enterprise (₹{PLAN_CATALOG.enterprise.price.toLocaleString('en-IN')})
                              </option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-medium text-muted mb-1">
                              Billing
                            </label>
                            <select
                              value={sub?.status ?? 'trial'}
                              onChange={(e) =>
                                void handlePlanChange(
                                  r,
                                  sub?.plan ?? 'starter',
                                  e.target.value as SubscriptionStatus
                                )
                              }
                              className={`w-full min-h-[38px] px-2 py-1 text-xs rounded-[var(--radius-input)] border bg-canvas capitalize ${
                                overdue
                                  ? 'border-red-700/50 dark:border-red-500/50 text-red-800 dark:text-red-300 font-medium'
                                  : 'border-line text-ink'
                              }`}
                            >
                              <option value="pending_approval">Pending approval</option>
                              <option value="trial">Trial</option>
                              <option value="active">Active</option>
                              <option value="past_due">Past due</option>
                              <option value="canceled">Canceled</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-muted mb-1">
                            Due Date
                          </label>
                          <input
                            type="date"
                            value={sub?.dueDate || ''}
                            onChange={(e) =>
                              void handlePlanChange(
                                r,
                                sub?.plan ?? 'starter',
                                sub?.status ?? 'trial',
                                e.target.value
                              )
                            }
                            className={`w-full min-h-[38px] px-2.5 py-1 text-xs font-mono rounded-[var(--radius-input)] border bg-canvas ${
                              overdue
                                ? 'border-red-700/50 dark:border-red-500/50 text-red-800 dark:text-red-300'
                                : 'border-line text-ink'
                            }`}
                            aria-label={`Due date for ${r.name}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop & Tablet Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-canvas border-b border-line text-xs text-muted">
                      <tr>
                        <th className="text-left font-medium px-5 py-3">Restaurant</th>
                        <th className="text-left font-medium px-5 py-3">Owner</th>
                        <th className="text-right font-medium px-5 py-3">Scans / Clicks</th>
                        <th className="text-right font-medium px-5 py-3">Dining Rev</th>
                        <th className="text-left font-medium px-5 py-3">Plan</th>
                        <th className="text-left font-medium px-5 py-3">Billing</th>
                        <th className="text-left font-medium px-5 py-3">Due Date</th>
                        <th className="text-right font-medium px-5 py-3">Page Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredRestaurants.map((r) => {
                        const sub = subMap[r.id];
                        const stats = statsByRestaurant[r.id] || {
                          views: 0,
                          clicks: 0,
                          cards: 0,
                          nfcScans: 0,
                          qrScans: 0,
                          directViews: 0,
                          orderRevenue: 0,
                          directPayRevenue: 0,
                          diningRevenue: 0,
                          orderCount: 0,
                        };
                        const overdue = isSubscriptionOverdue(sub);
                        return (
                          <tr key={r.id} className="hover:bg-surface-hover/60">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-ink">{r.name}</p>
                              <Link
                                to={`/r/${encodeURIComponent(r.slug)}`}
                                className="inline-flex items-center gap-1 text-xs font-mono text-accent hover:underline"
                              >
                                <span>/r/{r.slug}</span>
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            </td>
                            <td className="px-5 py-3.5 text-xs text-muted">
                              {r.ownerEmail || r.ownerId}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono tabular-nums text-xs">
                              <span className="text-ink font-medium">{stats.views}</span>
                              <span className="text-muted/60"> / </span>
                              <span className="text-muted">{stats.clicks}</span>
                              <p className="text-[11px] text-muted/80">{stats.cards} cards</p>
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono tabular-nums text-xs">
                              <span className="text-ink font-medium">
                                ₹{Math.round(stats.diningRevenue).toLocaleString('en-IN')}
                              </span>
                              <p className="text-[11px] text-muted/80">{stats.orderCount} orders</p>
                            </td>
                            <td className="px-5 py-3.5">
                              <select
                                value={sub?.plan ?? 'starter'}
                                onChange={(e) =>
                                  void handlePlanChange(
                                    r,
                                    e.target.value as SubscriptionPlan,
                                    sub?.status ?? 'trial'
                                  )
                                }
                                className="px-2 py-1 text-xs rounded-[var(--radius-input)] border border-line bg-canvas text-ink capitalize"
                              >
                                <option value="starter">
                                  Starter (₹{PLAN_CATALOG.starter.price.toLocaleString('en-IN')})
                                </option>
                                <option value="pro">
                                  Pro (₹{PLAN_CATALOG.pro.price.toLocaleString('en-IN')})
                                </option>
                                <option value="enterprise">
                                  Enterprise (₹{PLAN_CATALOG.enterprise.price.toLocaleString('en-IN')})
                                </option>
                              </select>
                            </td>
                            <td className="px-5 py-3.5">
                              <select
                                value={sub?.status ?? 'trial'}
                                onChange={(e) =>
                                  void handlePlanChange(
                                    r,
                                    sub?.plan ?? 'starter',
                                    e.target.value as SubscriptionStatus
                                  )
                                }
                                className={`px-2 py-1 text-xs rounded-[var(--radius-input)] border bg-canvas capitalize ${
                                  overdue
                                    ? 'border-red-700/50 dark:border-red-500/50 text-red-800 dark:text-red-300 font-medium'
                                    : 'border-line text-ink'
                                }`}
                              >
                                <option value="pending_approval">Pending approval</option>
                                <option value="trial">Trial</option>
                                <option value="active">Active</option>
                                <option value="past_due">Past due</option>
                                <option value="canceled">Canceled</option>
                              </select>
                            </td>
                            <td className="px-5 py-3.5">
                              <input
                                type="date"
                                value={sub?.dueDate || ''}
                                onChange={(e) =>
                                  void handlePlanChange(
                                    r,
                                    sub?.plan ?? 'starter',
                                    sub?.status ?? 'trial',
                                    e.target.value
                                  )
                                }
                                className={`px-2 py-1 text-xs font-mono rounded-[var(--radius-input)] border bg-canvas ${
                                  overdue
                                    ? 'border-red-700/50 dark:border-red-500/50 text-red-800 dark:text-red-300'
                                    : 'border-line text-ink'
                                }`}
                                aria-label={`Due date for ${r.name}`}
                              />
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => void toggleRestaurantActive(r)}
                                className={`px-3 py-1 rounded-[var(--radius-input)] text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                                  r.isActive
                                    ? 'border-accent/40 text-accent bg-accent/12 hover:bg-accent/20'
                                    : 'border-line text-muted bg-canvas hover:bg-surface-hover'
                                }`}
                              >
                                {r.isActive ? 'Active · Pause' : 'Paused · Activate'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            </div>
          </div>
        )}

        {section === 'users' && (
          <div className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
            <div className="md:hidden divide-y divide-line">
              {users.map((u) => {
                const count = restaurants.filter((r) => r.ownerId === u.uid).length;
                return (
                  <div key={u.uid} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-ink truncate">{u.displayName}</p>
                      <p className="text-xs text-muted truncate mt-0.5">{u.email}</p>
                      <p className="text-[11px] capitalize text-muted/80 mt-1">{u.role}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-base font-bold text-ink">{count}</p>
                      <p className="text-[11px] text-muted">venues</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-canvas border-b border-line text-xs text-muted">
                  <tr>
                    <th className="text-left font-medium px-5 py-3">Name</th>
                    <th className="text-left font-medium px-5 py-3">Email</th>
                    <th className="text-left font-medium px-5 py-3">Role</th>
                    <th className="text-right font-medium px-5 py-3">Restaurants</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {users.map((u) => {
                    const count = restaurants.filter((r) => r.ownerId === u.uid).length;
                    return (
                      <tr key={u.uid} className="hover:bg-surface-hover/60">
                        <td className="px-5 py-3 font-medium text-ink">{u.displayName}</td>
                        <td className="px-5 py-3 text-muted">{u.email}</td>
                        <td className="px-5 py-3 text-xs capitalize text-muted">{u.role}</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-ink">{count}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'activity' && (
          <div className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
            {activities.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted">
                No platform activity logged yet.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-line">
                  {activities.map((a) => (
                    <div key={a.id} className="p-4 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-sm text-ink">{a.action}</p>
                        <span className="text-[11px] font-mono tabular-nums text-muted shrink-0">
                          {a.createdAt ? a.createdAt.toLocaleDateString() : '—'}
                        </span>
                      </div>
                      <p className="text-xs text-muted">{a.targetName}</p>
                      <p className="text-[11px] text-muted/80 truncate">{a.actorEmail}</p>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-canvas border-b border-line text-xs text-muted">
                      <tr>
                        <th className="text-left font-medium px-5 py-3">Action</th>
                        <th className="text-left font-medium px-5 py-3">Target</th>
                        <th className="text-left font-medium px-5 py-3">Actor</th>
                        <th className="text-right font-medium px-5 py-3">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {activities.map((a) => (
                        <tr key={a.id} className="hover:bg-surface-hover/60">
                          <td className="px-5 py-3 font-medium text-ink">{a.action}</td>
                          <td className="px-5 py-3 text-muted">{a.targetName}</td>
                          <td className="px-5 py-3 text-xs text-muted/85">{a.actorEmail}</td>
                          <td className="px-5 py-3 text-right text-xs font-mono tabular-nums text-muted whitespace-nowrap">
                            {a.createdAt ? a.createdAt.toLocaleString() : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* Mobile / Tablet Bottom Super Admin Navigation */}
      <nav
        aria-label="Admin navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-md border-t border-line px-1.5 pt-1.5 pb-safe grid grid-cols-5 gap-1"
      >
        {(
          [
            ['restaurants', 'Venues', 0],
            ['analytics', 'Charts', 0],
            ['reminders', 'Alerts', overdueRestaurants.length],
            ['users', 'Users', 0],
            ['activity', 'Logs', 0],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            className={`relative min-h-[44px] flex items-center justify-center gap-1 rounded-[var(--radius-button)] text-xs font-semibold transition-colors cursor-pointer ${
              section === key ? 'bg-accent text-accent-fg' : 'text-muted'
            }`}
          >
            <span>{label}</span>
            {count > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-full bg-red-700 dark:bg-red-600 text-white leading-none tabular-nums">
                {count}
              </span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}

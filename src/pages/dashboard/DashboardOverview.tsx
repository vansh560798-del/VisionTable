import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BellRing,
  ExternalLink,
  Eye,
  LayoutGrid,
  MousePointerClick,
  Nfc,
  QrCode,
  Star,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import type {
  DirectPayment,
  LinkClickEvent,
  NfcCard,
  PageViewEvent,
  Restaurant,
  RestaurantLink,
  TableOrder,
} from '../../types';
import { formatCurrency, getDateKeyDaysAgo, normalizeCurrencySymbol } from '../../lib/validation';
import { calculateRestaurantRevenue } from '../../lib/revenue';
import { useTheme } from '../../context/ThemeContext';

interface DashboardOverviewProps {
  restaurant: Restaurant;
  links: RestaurantLink[];
  nfcCards: NfcCard[];
  pageViews: PageViewEvent[];
  linkClicks: LinkClickEvent[];
  tableOrders: TableOrder[];
  directPayments: DirectPayment[];
  onNavigateTab: (tab: string) => void;
}

export function DashboardOverview({
  restaurant,
  links,
  nfcCards,
  pageViews,
  linkClicks,
  tableOrders,
  directPayments,
  onNavigateTab,
}: DashboardOverviewProps) {
  const { isDark } = useTheme();
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);
  const revenueSummary = useMemo(
    () => calculateRestaurantRevenue(tableOrders, directPayments),
    [tableOrders, directPayments]
  );

  const chartColors = useMemo(
    () =>
      isDark
        ? {
            grid: '#365347',
            tick: '#C5D1C8',
            primary: '#B6C99B',
            secondary: '#F4F0E6',
            tooltipBg: '#142B24',
            tooltipBorder: '#365347',
            tooltipText: '#F4F0E6',
          }
        : {
            grid: '#E6E1D5',
            tick: '#52645A',
            primary: '#142B24',
            secondary: '#52645A',
            tooltipBg: '#FFFFFF',
            tooltipBorder: '#E6E1D5',
            tooltipText: '#26312C',
          },
    [isDark]
  );

  const stats = useMemo(() => {
    const totalViews = pageViews.length;
    const totalClicks = linkClicks.length;
    const menuClicks = linkClicks.filter((c) => c.linkType === 'menu').length;
    const reviewClicks = linkClicks.filter((c) => c.linkType === 'google_reviews').length;
    const nfcTraffic = pageViews.filter((v) => v.source === 'nfc').length;
    const qrTraffic = pageViews.filter((v) => v.source === 'qr').length;
    const directTraffic = pageViews.filter((v) => v.source === 'direct').length;

    const clickMap = new Map<string, { title: string; type: string; count: number }>();
    linkClicks.forEach((c) => {
      const prev = clickMap.get(c.linkId) || { title: c.linkTitle, type: c.linkType, count: 0 };
      prev.count += 1;
      clickMap.set(c.linkId, prev);
    });
    const topLinks = [...clickMap.values()].sort((a, b) => b.count - a.count).slice(0, 5);

    const last14Days = Array.from({ length: 14 }, (_, i) => {
      const key = getDateKeyDaysAgo(13 - i);
      const label = key.slice(5);
      return {
        date: label,
        views: pageViews.filter((v) => v.dateKey === key).length,
        clicks: linkClicks.filter((c) => c.dateKey === key).length,
      };
    });

    const recentActivity = [
      ...pageViews.slice(0, 8).map((v) => ({
        id: `v-${v.id}`,
        kind: 'Page view',
        detail: v.cardCode ? `via ${v.source.toUpperCase()} · ${v.cardCode}` : `via ${v.source}`,
        time: v.createdAt,
      })),
      ...linkClicks.slice(0, 8).map((c) => ({
        id: `c-${c.id}`,
        kind: 'Link click',
        detail: c.linkTitle,
        time: c.createdAt,
      })),
    ]
      .sort((a, b) => (b.time?.getTime() ?? 0) - (a.time?.getTime() ?? 0))
      .slice(0, 8);

    return {
      totalViews,
      totalClicks,
      menuClicks,
      reviewClicks,
      nfcTraffic,
      qrTraffic,
      directTraffic,
      topLinks,
      last14Days,
      recentActivity,
    };
  }, [pageViews, linkClicks]);

  const publicPath = `/r/${encodeURIComponent(restaurant.slug)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Overview</h1>
          <p className="text-sm text-muted mt-0.5">
            {restaurant.name} · {restaurant.isActive ? 'Published' : 'Paused'} ·{' '}
            <span className="font-mono text-xs">/r/{restaurant.slug}</span>
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to={publicPath}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-button)] border border-line bg-surface text-sm font-medium text-ink hover:border-accent transition-colors whitespace-nowrap"
          >
            <span>Open live page</span>
            <ExternalLink className="w-3.5 h-3.5 text-muted" />
          </Link>
          <button
            type="button"
            onClick={() => onNavigateTab('nfc')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>Download QR</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-surface border border-line rounded-[var(--radius-card)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-muted text-xs font-medium">
            <span className="truncate">Total Page Views</span>
            <Eye className="w-4 h-4 text-accent shrink-0" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-ink">
            {stats.totalViews}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-muted tabular-nums truncate">
            {stats.nfcTraffic} NFC · {stats.qrTraffic} QR · {stats.directTraffic} direct
          </p>
        </div>

        <div className="bg-surface border border-line rounded-[var(--radius-card)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-muted text-xs font-medium">
            <span className="truncate">Total Link Clicks</span>
            <MousePointerClick className="w-4 h-4 text-accent shrink-0" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-ink">
            {stats.totalClicks}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-muted tabular-nums truncate">
            {stats.totalViews > 0
              ? `${Math.round((stats.totalClicks / stats.totalViews) * 100)}% engagement rate`
              : `${links.filter((l) => l.enabled).length} active links`}
          </p>
        </div>

        <div className="bg-surface border border-line rounded-[var(--radius-card)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-muted text-xs font-medium">
            <span className="truncate">Menu Opens</span>
            <UtensilsCrossed className="w-4 h-4 text-accent shrink-0" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-ink">
            {stats.menuClicks}
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('menu')}
            className="mt-1 text-[11px] sm:text-xs text-accent font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
          >
            <span>Edit digital menu</span>
            <ArrowUpRight className="w-3 h-3 shrink-0" />
          </button>
        </div>

        <div className="bg-surface border border-line rounded-[var(--radius-card)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-muted text-xs font-medium">
            <span className="truncate">Review Clicks</span>
            <Star className="w-4 h-4 text-accent shrink-0" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-ink">
            {stats.reviewClicks}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-muted tabular-nums truncate">
            {nfcCards.length} tracked cards configured
          </p>
        </div>
      </div>

      {/* Revenue & Billing Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        <div className="bg-surface border border-accent/45 rounded-[var(--radius-card)] p-4 sm:p-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Collected Revenue</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-accent">
              {formatCurrency(revenueSummary.collectedRevenue, currency)}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-muted tabular-nums truncate">
              {revenueSummary.paidOrdersCount} paid orders ·{' '}
              {formatCurrency(revenueSummary.standaloneVerifiedPaymentsRevenue, currency)} verified direct UPI
            </p>
          </div>
          <div className="w-10 h-10 rounded-[var(--radius-button)] bg-accent/15 text-accent flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-surface border border-line rounded-[var(--radius-card)] p-4 sm:p-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Unpaid &amp; Pending Bills</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-ink">
              {formatCurrency(revenueSummary.unpaidOrdersTotal, currency)}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-muted tabular-nums truncate">
              {revenueSummary.unpaidOrdersCount} unpaid orders · {revenueSummary.pendingVerificationsCount} UPI to verify
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-[var(--radius-button)] bg-accent/15 border border-accent/30 text-accent text-xs font-semibold hover:bg-accent/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Update paid status</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Operations Shortcuts */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          {
            tab: 'orders',
            title: 'Live Orders & Waiter',
            desc: 'Dispatch kitchen & calls',
            icon: BellRing,
          },
          {
            tab: 'tables',
            title: 'Table Management',
            desc: 'Table status & QR codes',
            icon: LayoutGrid,
          },
          {
            tab: 'menu',
            title: 'Menu & Pricing',
            desc: 'Dishes, photos & ₹ prices',
            icon: UtensilsCrossed,
          },
          {
            tab: 'payment',
            title: 'UPI Payment QR',
            desc: 'Direct bill collection',
            icon: QrCode,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.tab}
              type="button"
              onClick={() => onNavigateTab(item.tab)}
              className="bg-surface border border-line rounded-[var(--radius-card)] p-3.5 sm:p-4 text-left hover:border-accent transition-colors flex items-center justify-between gap-2.5 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink truncate">{item.title}</p>
                <p className="text-[11px] text-muted truncate mt-0.5">{item.desc}</p>
              </div>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[var(--radius-input)] bg-accent/15 text-accent flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Chart + Traffic Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-surface border border-line rounded-[var(--radius-card)] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-ink">14-day traffic</h2>
              <p className="text-xs text-muted">Live page views and link clicks</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              Full analytics
            </button>
          </div>
          <div className="h-56 sm:h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={stats.last14Days} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColors.primary} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={chartColors.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: chartColors.tick }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: chartColors.tick }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: `1px solid ${chartColors.tooltipBorder}`,
                    backgroundColor: chartColors.tooltipBg,
                    color: chartColors.tooltipText,
                    fontSize: 12,
                  }}
                  itemStyle={{ color: chartColors.tooltipText }}
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  name="Page Views"
                  stroke={chartColors.primary}
                  strokeWidth={2}
                  fill="url(#viewsGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="clicks"
                  name="Link Clicks"
                  stroke={chartColors.secondary}
                  strokeWidth={1.75}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-surface border border-line rounded-[var(--radius-card)] p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Most clicked links</h2>
            <p className="text-xs text-muted mt-0.5">Top customer destinations</p>
            {stats.topLinks.length === 0 ? (
              <div className="mt-8 text-center py-6 border border-dashed border-line rounded-[var(--radius-button)] bg-canvas/70">
                <p className="text-xs text-muted">
                  No clicks recorded yet. Open your live page and tap a card to test live tracking.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {stats.topLinks.map((item) => (
                  <li key={item.title} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-ink font-medium">{item.title}</span>
                    <span className="font-mono tabular-nums text-xs text-accent shrink-0">
                      {item.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-line flex items-center justify-between text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Nfc className="w-3.5 h-3.5 text-accent" />
              NFC: <strong className="text-ink font-mono tabular-nums">{stats.nfcTraffic}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-muted" />
              QR: <strong className="text-ink font-mono tabular-nums">{stats.qrTraffic}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Recent activity</h2>
          <span className="text-xs text-muted">Latest real guest events</span>
        </div>
        {stats.recentActivity.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">
            Activity appears here in real time when guests tap your NFC cards or open{' '}
            <Link to={publicPath} className="text-accent font-semibold hover:underline">
              /r/{restaurant.slug}
            </Link>
            .
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-line">
              {stats.recentActivity.map((act) => (
                <div key={act.id} className="px-4 py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{act.kind}</p>
                    <p className="text-muted truncate mt-0.5">{act.detail}</p>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-muted shrink-0 whitespace-nowrap">
                    {act.time
                      ? act.time.toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Just now'}
                  </span>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-canvas border-b border-line text-xs text-muted">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Event</th>
                    <th className="text-left font-medium px-5 py-2.5">Details</th>
                    <th className="text-right font-medium px-5 py-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {stats.recentActivity.map((act) => (
                    <tr key={act.id} className="hover:bg-surface-hover/60">
                      <td className="px-5 py-2.5 font-medium text-ink whitespace-nowrap">
                        {act.kind}
                      </td>
                      <td className="px-5 py-2.5 text-muted">{act.detail}</td>
                      <td className="px-5 py-2.5 text-right text-xs font-mono tabular-nums text-muted whitespace-nowrap">
                        {act.time
                          ? act.time.toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Just now'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

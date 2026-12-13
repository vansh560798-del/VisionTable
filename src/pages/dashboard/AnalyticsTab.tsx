import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import type {
  DirectPayment,
  LinkClickEvent,
  NfcCard,
  PageViewEvent,
  TableOrder,
} from '../../types';
import { formatCurrency, getDateKeyDaysAgo, normalizeCurrencySymbol } from '../../lib/validation';
import { calculateRestaurantRevenue } from '../../lib/revenue';
import { useTheme } from '../../context/ThemeContext';

interface AnalyticsTabProps {
  pageViews: PageViewEvent[];
  linkClicks: LinkClickEvent[];
  nfcCards: NfcCard[];
  tableOrders: TableOrder[];
  directPayments: DirectPayment[];
  currencySymbol?: string;
  onRefresh: () => Promise<void>;
}

export function AnalyticsTab({
  pageViews,
  linkClicks,
  nfcCards,
  tableOrders,
  directPayments,
  currencySymbol,
  onRefresh,
}: AnalyticsTabProps) {
  const { isDark } = useTheme();
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [refreshing, setRefreshing] = useState(false);
  const currency = normalizeCurrencySymbol(currencySymbol);

  const chartColors = useMemo(
    () =>
      isDark
        ? {
            grid: '#365347',
            tick: '#C5D1C8',
            label: '#F4F0E6',
            primary: '#B6C99B',
            secondary: '#F4F0E6',
            tooltipBg: '#142B24',
            tooltipBorder: '#365347',
            tooltipText: '#F4F0E6',
            pieStroke: '#244638',
            sources: ['#B6C99B', '#F4F0E6', '#6D8C7D'],
          }
        : {
            grid: '#E6E1D5',
            tick: '#52645A',
            label: '#26312C',
            primary: '#142B24',
            secondary: '#52645A',
            tooltipBg: '#FFFFFF',
            tooltipBorder: '#E6E1D5',
            tooltipText: '#26312C',
            pieStroke: '#FFFFFF',
            sources: ['#142B24', '#52645A', '#B6C99B'],
          },
    [isDark]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const data = useMemo(() => {
    const cutoff = getDateKeyDaysAgo(days - 1);
    const views = pageViews.filter((v) => v.dateKey >= cutoff);
    const clicks = linkClicks.filter((c) => c.dateKey >= cutoff);
    const toLocalDateKey = (d?: Date) => {
      if (!d) return '';
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
    };
    const windowOrders = tableOrders.filter(
      (o) => !o.createdAt || toLocalDateKey(o.createdAt) >= cutoff
    );
    const windowPayments = directPayments.filter(
      (p) => !p.createdAt || toLocalDateKey(p.createdAt) >= cutoff
    );
    const revenueSummary = calculateRestaurantRevenue(windowOrders, windowPayments);

    const uniqueVisitors = new Set(views.map((v) => v.visitorId)).size;
    const menuViews = clicks.filter((c) => c.linkType === 'menu').length;
    const reviewClicks = clicks.filter((c) => c.linkType === 'google_reviews').length;
    const paymentViews = clicks.filter((c) => c.linkType === 'pay_online').length;

    const series = Array.from({ length: days }, (_, i) => {
      const key = getDateKeyDaysAgo(days - 1 - i);
      return {
        date: key.slice(5),
        views: views.filter((v) => v.dateKey === key).length,
        clicks: clicks.filter((c) => c.dateKey === key).length,
      };
    });

    const linkMap = new Map<string, { title: string; clicks: number }>();
    clicks.forEach((c) => {
      const prev = linkMap.get(c.linkTitle) || { title: c.linkTitle, clicks: 0 };
      prev.clicks += 1;
      linkMap.set(c.linkTitle, prev);
    });
    const topLinks = [...linkMap.values()].sort((a, b) => b.clicks - a.clicks).slice(0, 7);

    const sourceBreakdown = [
      { name: 'NFC Tap', value: views.filter((v) => v.source === 'nfc').length },
      { name: 'QR Scan', value: views.filter((v) => v.source === 'qr').length },
      { name: 'Direct URL', value: views.filter((v) => v.source === 'direct').length },
    ];

    const cardRows = nfcCards
      .map((card) => {
        const cardViews = views.filter((v) => v.cardCode === card.code).length;
        const cardClicks = clicks.filter((c) => c.cardCode === card.code).length;
        return {
          id: card.id,
          label: card.label,
          code: card.code,
          sourceType: card.sourceType,
          locationTag: card.locationTag || '—',
          views: cardViews,
          clicks: cardClicks,
        };
      })
      .sort((a, b) => b.views - a.views);

    return {
      totalViews: views.length,
      totalClicks: clicks.length,
      uniqueVisitors,
      menuViews,
      reviewClicks,
      paymentViews,
      revenueSummary,
      series,
      topLinks,
      sourceBreakdown,
      cardRows,
    };
  }, [pageViews, linkClicks, nfcCards, tableOrders, directPayments, days]);

  const hasSourceData = data.sourceBreakdown.some((s) => s.value > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Analytics</h1>
          <p className="text-sm text-muted mt-0.5">
            Privacy-first traffic and link performance for the last {days} days.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-1 bg-surface border border-line rounded-[var(--radius-input)]">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  days === d ? 'bg-accent text-accent-fg font-semibold' : 'text-muted hover:text-ink'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="p-2 rounded-[var(--radius-input)] border border-line bg-surface text-muted hover:text-ink hover:border-accent cursor-pointer"
            aria-label="Refresh analytics"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Revenue & Traffic KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-surface border border-accent/45 rounded-[var(--radius-card)] p-4">
          <p className="text-[11px] font-medium text-muted truncate">Collected Revenue ({days}D)</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-accent">
            {formatCurrency(data.revenueSummary.collectedRevenue, currency)}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-[var(--radius-card)] p-4">
          <p className="text-[11px] font-medium text-muted truncate">Unpaid Bills ({days}D)</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-ink">
            {formatCurrency(data.revenueSummary.unpaidOrdersTotal, currency)}
          </p>
        </div>
        {[
          { label: 'Unique Visitors', value: data.uniqueVisitors },
          { label: 'Page Views', value: data.totalViews },
          { label: 'Link Clicks', value: data.totalClicks },
          { label: 'Menu Views', value: data.menuViews },
          { label: 'Review Clicks', value: data.reviewClicks },
          { label: 'Payment QR', value: data.paymentViews },
        ].map((metric) => (
          <div key={metric.label} className="bg-surface border border-line rounded-[var(--radius-card)] p-4">
            <p className="text-[11px] font-medium text-muted truncate">{metric.label}</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-ink">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Daily Trend */}
      <div className="bg-surface border border-line rounded-[var(--radius-card)] p-6">
        <h2 className="text-base font-semibold text-ink mb-1">Daily views & clicks</h2>
        <p className="text-xs text-muted mb-5">Comparing guest arrivals against link interactions</p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.series} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="analyticsViews" x1="0" y1="0" x2="0" y2="1">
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
              <Area type="monotone" dataKey="views" name="Page Views" stroke={chartColors.primary} strokeWidth={2} fill="url(#analyticsViews)" />
              <Area type="monotone" dataKey="clicks" name="Link Clicks" stroke={chartColors.secondary} strokeWidth={1.75} fill="transparent" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Popular Links Bar Chart + Source Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface border border-line rounded-[var(--radius-card)] p-6">
          <h2 className="text-base font-semibold text-ink mb-1">Most popular links</h2>
          <p className="text-xs text-muted mb-4">Clicks by action card</p>
          {data.topLinks.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-muted border border-dashed border-line rounded-[var(--radius-button)] bg-canvas/70">
              No link clicks logged in this date range yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topLinks} layout="vertical" margin={{ top: 0, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: chartColors.tick }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="title" width={130} tick={{ fontSize: 11, fill: chartColors.label }} axisLine={false} tickLine={false} />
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
                  <Bar dataKey="clicks" name="Clicks" fill={chartColors.primary} radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-surface border border-line rounded-[var(--radius-card)] p-6">
          <h2 className="text-base font-semibold text-ink mb-1">Traffic by source</h2>
          <p className="text-xs text-muted mb-4">NFC card taps vs. QR scans vs. direct links</p>
          {!hasSourceData ? (
            <div className="h-56 flex items-center justify-center text-xs text-muted border border-dashed border-line rounded-[var(--radius-button)] bg-canvas/70">
              No page views logged in this date range yet.
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.sourceBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={2}
                      stroke={chartColors.pieStroke}
                    >
                      {data.sourceBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={chartColors.sources[idx]} />
                      ))}
                    </Pie>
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
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center gap-5 text-xs text-muted mt-1">
                {data.sourceBreakdown.map((s, idx) => (
                  <div key={s.name} className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs"
                      style={{ backgroundColor: chartColors.sources[idx] }}
                    />
                    <span>
                      {s.name}: <strong className="font-mono tabular-nums text-ink">{s.value}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Per-Card Attribution Table */}
      <div className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <h2 className="text-base font-semibold text-ink">Traffic by NFC card / QR stand</h2>
        </div>
        {data.cardRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            Add cards in NFC & QR Management to compare individual table performance.
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-line">
              {data.cardRows.map((row) => (
                <div key={row.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">{row.label}</p>
                    <p className="text-xs text-muted mt-0.5 truncate">
                      <span className="font-mono uppercase">{row.sourceType}</span> · {row.locationTag} ·{' '}
                      <span className="font-mono">{row.code}</span>
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <p className="text-xs font-semibold text-ink">{row.views} views</p>
                    <p className="text-[11px] text-muted">{row.clicks} clicks</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-canvas border-b border-line text-xs text-muted">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Card</th>
                    <th className="text-left font-medium px-5 py-2.5">Zone</th>
                    <th className="text-left font-medium px-5 py-2.5">Type</th>
                    <th className="text-right font-medium px-5 py-2.5">Views</th>
                    <th className="text-right font-medium px-5 py-2.5">Clicks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.cardRows.map((row) => (
                    <tr key={row.id} className="hover:bg-surface-hover/60">
                      <td className="px-5 py-2.5 font-medium text-ink">
                        {row.label} <span className="text-xs font-mono text-muted">({row.code})</span>
                      </td>
                      <td className="px-5 py-2.5 text-muted">{row.locationTag}</td>
                      <td className="px-5 py-2.5 text-xs font-mono uppercase text-muted">{row.sourceType}</td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums text-ink">{row.views}</td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums text-accent">{row.clicks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="flex items-start gap-2.5 text-xs text-muted px-1">
        <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <p>
          Privacy-first tracking: VisionStack stores only anonymous daily session identifiers, device
          category, and card codes—no customer names, emails, cookies, or personal IP addresses.
        </p>
      </div>
    </div>
  );
}

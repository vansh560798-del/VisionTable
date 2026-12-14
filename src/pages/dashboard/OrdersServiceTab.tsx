import { useMemo, useState } from 'react';
import {
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Phone,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  DirectPayment,
  Restaurant,
  TableOrder,
  TableOrderStatus,
  TableReservation,
  TableReservationStatus,
  WaiterCall,
} from '../../types';
import {
  deleteWaiterCall,
  updateDirectPaymentStatus,
  updateTableOrder,
  updateTableReservation,
  updateWaiterCallStatus,
} from '../../lib/firestoreService';
import { formatCurrency, normalizeCurrencySymbol } from '../../lib/validation';
import { calculateRestaurantRevenue } from '../../lib/revenue';
import { useToast } from '../../context/ToastContext';

interface OrdersServiceTabProps {
  restaurant: Restaurant;
  waiterCalls: WaiterCall[];
  tableOrders: TableOrder[];
  directPayments: DirectPayment[];
  reservations?: TableReservation[];
}

type ServiceFilter = 'all' | 'calls' | 'orders' | 'reservations' | 'payments';

const RESERVATION_STATUS_META: Record<
  TableReservationStatus,
  { label: string; styleClass: string }
> = {
  pending: {
    label: 'Pending',
    styleClass: 'bg-amber-700/12 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-700/30 dark:border-amber-400/35',
  },
  confirmed: {
    label: 'Confirmed',
    styleClass: 'bg-accent/15 text-accent border-accent/35',
  },
  seated: {
    label: 'Seated',
    styleClass: 'bg-surface-alt text-ink border-line',
  },
  completed: {
    label: 'Completed',
    styleClass: 'bg-canvas text-muted border-line',
  },
  canceled: {
    label: 'Canceled',
    styleClass: 'bg-red-700/12 dark:bg-red-500/15 text-red-800 dark:text-red-300 border-red-700/30 dark:border-red-400/35',
  },
};

const ORDER_STATUS_META: Record<
  TableOrderStatus,
  { label: string; styleClass: string }
> = {
  pending: {
    label: 'New Order',
    styleClass: 'bg-amber-700/12 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-700/30 dark:border-amber-400/35',
  },
  preparing: {
    label: 'Preparing',
    styleClass: 'bg-surface-alt text-ink border-line',
  },
  served: {
    label: 'Served',
    styleClass: 'bg-accent/15 text-accent border-accent/35',
  },
  completed: {
    label: 'Completed',
    styleClass: 'bg-canvas text-muted border-line',
  },
  canceled: {
    label: 'Canceled',
    styleClass: 'bg-red-700/12 dark:bg-red-500/15 text-red-800 dark:text-red-300 border-red-700/30 dark:border-red-400/35',
  },
};

function formatTimeAgo(date?: Date): string {
  if (!date) return 'Just now';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return date.toLocaleDateString();
}

export function OrdersServiceTab({
  restaurant,
  waiterCalls,
  tableOrders,
  directPayments,
  reservations = [],
}: OrdersServiceTabProps) {
  const toast = useToast();
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);

  const [sectionFilter, setSectionFilter] = useState<ServiceFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tableAssignDrafts, setTableAssignDrafts] = useState<Record<string, string>>({});

  const q = searchQuery.trim().toLowerCase();

  const filteredCalls = useMemo(() => {
    if (!q) return waiterCalls;
    return waiterCalls.filter((c) =>
      `${c.tableNumber} ${c.reason} ${c.note || ''}`.toLowerCase().includes(q)
    );
  }, [waiterCalls, q]);

  const filteredOrders = useMemo(() => {
    if (!q) return tableOrders;
    return tableOrders.filter((o) =>
      `${o.tableNumber} ${o.guestName || ''} ${o.notes || ''} ${o.items
        .map((i) => i.name)
        .join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [tableOrders, q]);

  const filteredPayments = useMemo(() => {
    if (!q) return directPayments;
    return directPayments.filter((p) =>
      `${p.tableNumber} ${p.referenceId || ''} ${p.note || ''} ${p.amount}`
        .toLowerCase()
        .includes(q)
    );
  }, [directPayments, q]);

  const filteredReservations = useMemo(() => {
    if (!q) return reservations;
    return reservations.filter((r) =>
      `${r.guestName} ${r.guestPhone} ${r.reservationDate} ${r.timeSlot} ${r.assignedTable || ''} ${r.notes || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [reservations, q]);

  const activeCallsCount = useMemo(
    () => waiterCalls.filter((c) => c.status !== 'resolved').length,
    [waiterCalls]
  );

  const openOrdersCount = useMemo(
    () =>
      tableOrders.filter((o) => o.status !== 'completed' && o.status !== 'canceled').length,
    [tableOrders]
  );

  const pendingPaymentsCount = useMemo(
    () => directPayments.filter((p) => p.status === 'submitted').length,
    [directPayments]
  );

  const openReservationsCount = useMemo(
    () =>
      reservations.filter((r) => r.status === 'pending' || r.status === 'confirmed').length,
    [reservations]
  );

  const revenueSummary = useMemo(
    () => calculateRestaurantRevenue(tableOrders, directPayments),
    [tableOrders, directPayments]
  );

  const handleCallStatus = async (callId: string, status: WaiterCall['status']) => {
    setBusyId(callId);
    try {
      await updateWaiterCallStatus(restaurant.id, callId, status);
      toast.success(
        status === 'acknowledged'
          ? 'Waiter call acknowledged.'
          : 'Waiter request marked resolved.'
      );
    } catch {
      toast.error('Could not update waiter call.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCall = async (callId: string) => {
    setBusyId(callId);
    try {
      await deleteWaiterCall(restaurant.id, callId);
    } catch {
      toast.error('Could not remove call entry.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOrderUpdate = async (
    orderId: string,
    patch: Parameters<typeof updateTableOrder>[2]
  ) => {
    setBusyId(orderId);
    try {
      await updateTableOrder(restaurant.id, orderId, patch);
      toast.success('Order updated.');
    } catch {
      toast.error('Could not update order.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePaymentAction = async (
    payment: DirectPayment,
    nextStatus: 'verified' | 'rejected'
  ) => {
    setBusyId(payment.id);
    try {
      await updateDirectPaymentStatus(restaurant.id, payment.id, nextStatus);
      if (nextStatus === 'verified' && payment.orderId) {
        await updateTableOrder(restaurant.id, payment.orderId, {
          paymentStatus: 'paid',
          paymentRef: payment.referenceId || undefined,
        });
      }
      toast.success(
        nextStatus === 'verified'
          ? `Verified ${formatCurrency(payment.amount, currency)} from Table #${payment.tableNumber}.`
          : 'Payment marked rejected.'
      );
    } catch {
      toast.error('Could not update payment status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReservationUpdate = async (
    reservationId: string,
    patch: Parameters<typeof updateTableReservation>[2]
  ) => {
    setBusyId(reservationId);
    try {
      await updateTableReservation(restaurant.id, reservationId, patch);
      toast.success('Reservation updated.');
    } catch {
      toast.error('Could not update reservation.');
    } finally {
      setBusyId(null);
    }
  };

  const showCalls = sectionFilter === 'all' || sectionFilter === 'calls';
  const showOrders = sectionFilter === 'all' || sectionFilter === 'orders';
  const showReservations = sectionFilter === 'all' || sectionFilter === 'reservations';
  const showPayments = sectionFilter === 'all' || sectionFilter === 'payments';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Live Orders &amp; Waiter Service
        </h1>
        <p className="text-sm text-muted mt-0.5">
          Real-time waiter requests, in-app dish orders, and direct guest payments for{' '}
          {restaurant.name}.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-line rounded-[var(--radius-card)] p-4">
          <div className="flex items-center justify-between text-muted text-xs font-medium">
            <span>Waiter Calls</span>
            <BellRing className="w-4 h-4 text-accent" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink mt-2">
            {activeCallsCount}
          </p>
          <p className="text-[11px] text-muted mt-1">Pending / Acknowledged</p>
        </div>

        <div className="bg-surface border border-line rounded-[var(--radius-card)] p-4">
          <div className="flex items-center justify-between text-muted text-xs font-medium">
            <span>Open Kitchen Orders</span>
            <ClipboardList className="w-4 h-4 text-accent" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink mt-2">
            {openOrdersCount}
          </p>
          <p className="text-[11px] text-muted mt-1">{tableOrders.length} total recorded</p>
        </div>

        <div className="bg-surface border border-line rounded-[var(--radius-card)] p-4">
          <div className="flex items-center justify-between text-muted text-xs font-medium">
            <span>Payments to Verify</span>
            <Clock className="w-4 h-4 text-accent" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink mt-2">
            {pendingPaymentsCount}
          </p>
          <p className="text-[11px] text-muted mt-1">Submitted by guests</p>
        </div>

        <div className="bg-surface border border-accent/45 rounded-[var(--radius-card)] p-4">
          <div className="flex items-center justify-between text-muted text-xs font-medium">
            <span>Collected Revenue</span>
            <Wallet className="w-4 h-4 text-accent" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-accent mt-2">
            {formatCurrency(revenueSummary.collectedRevenue, currency)}
          </p>
          <p className="text-[11px] text-muted mt-1 tabular-nums">
            {formatCurrency(revenueSummary.unpaidOrdersTotal, currency)} unpaid ·{' '}
            {revenueSummary.paidOrdersCount} paid orders
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-[var(--radius-button)] border border-line bg-surface overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All Live' },
              { id: 'calls', label: `Waiter Calls (${activeCallsCount})` },
              { id: 'orders', label: `Orders (${openOrdersCount})` },
              { id: 'reservations', label: `Reservations (${openReservationsCount})` },
              { id: 'payments', label: `Payments (${pendingPaymentsCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionFilter(tab.id)}
              className={`px-3 py-1.5 rounded-[var(--radius-input)] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                sectionFilter === tab.id
                  ? 'bg-accent text-accent-fg font-semibold'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter table, dish, UTR..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-[var(--radius-button)] border border-line bg-surface text-ink placeholder:text-muted/70 focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {/* Waiter Calls Section */}
      {showCalls && (
        <section className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-accent" />
              <h2 className="text-base font-semibold text-ink">
                Waiter Call Requests ({filteredCalls.length})
              </h2>
            </div>
          </div>

          {filteredCalls.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted">
              No waiter calls yet. Guests can tap &ldquo;Call Waiter&rdquo; from your menu or hub.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {filteredCalls.map((call) => {
                const isPending = call.status === 'pending';
                const isAcked = call.status === 'acknowledged';
                return (
                  <div
                    key={call.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isPending ? 'bg-accent/10' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="text-sm font-semibold text-ink">
                          Table #{call.tableNumber}
                        </span>
                        <span className="text-xs text-muted">· {call.reason}</span>
                        <span className="text-[11px] text-muted/80">
                          · {formatTimeAgo(call.createdAt)}
                        </span>
                      </div>
                      {call.note && (
                        <p className="text-xs text-muted">Note: {call.note}</p>
                      )}
                      <p className="text-[11px] font-medium text-muted">
                        Status:{' '}
                        <span
                          className={
                            isPending
                              ? 'text-amber-800 dark:text-amber-300 font-semibold'
                              : isAcked
                              ? 'text-ink font-semibold'
                              : 'text-accent font-semibold'
                          }
                        >
                          {call.status === 'pending'
                            ? 'Needs attention'
                            : call.status === 'acknowledged'
                            ? 'Staff on the way'
                            : 'Resolved'}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {call.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === call.id}
                          onClick={() => void handleCallStatus(call.id, 'acknowledged')}
                          className="px-3 py-1.5 rounded-[var(--radius-input)] border border-line bg-canvas text-xs font-medium text-ink hover:border-accent disabled:opacity-50 cursor-pointer"
                        >
                          Acknowledge
                        </button>
                      )}
                      {call.status !== 'resolved' && (
                        <button
                          type="button"
                          disabled={busyId === call.id}
                          onClick={() => void handleCallStatus(call.id, 'resolved')}
                          className="px-3 py-1.5 rounded-[var(--radius-input)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Resolve</span>
                        </button>
                      )}
                      {call.status === 'resolved' && (
                        <button
                          type="button"
                          disabled={busyId === call.id}
                          onClick={() => void handleDeleteCall(call.id)}
                          className="p-1.5 rounded-lg text-muted hover:text-red-700 dark:hover:text-red-300 hover:bg-red-700/12 cursor-pointer"
                          aria-label="Delete resolved waiter call"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Table Orders Section */}
      {showOrders && (
        <section className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-accent" />
              <h2 className="text-base font-semibold text-ink">
                In-App Table Orders ({filteredOrders.length})
              </h2>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted">
              No dish orders placed yet. Orders sent by guests from the menu will appear here live.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {filteredOrders.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.pending;
                return (
                  <div key={order.id} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="text-sm font-semibold text-ink">
                            Table #{order.tableNumber}
                          </span>
                          {order.guestName && (
                            <span className="text-xs text-muted">· {order.guestName}</span>
                          )}
                          <span className="text-[11px] text-muted/80">
                            · {formatTimeAgo(order.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-muted mt-1">
                          {order.items.map((item) => `${item.quantity}× ${item.name}`).join(' · ')}
                        </p>
                        {order.notes && (
                          <p className="text-xs text-amber-900 dark:text-amber-300 mt-1 font-medium">
                            Kitchen note: {order.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 sm:text-right shrink-0">
                        <div>
                          <p className="text-sm font-bold font-mono tabular-nums text-ink">
                            {formatCurrency(order.totalAmount, currency)}
                          </p>
                          <p className="text-[11px] text-muted">
                            {order.paymentStatus === 'paid'
                              ? 'Paid'
                              : order.paymentStatus === 'payment_sent'
                              ? 'Payment sent'
                              : 'Pay later'}
                            {order.paymentRef ? ` · ${order.paymentRef}` : ''}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${statusMeta.styleClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          ['pending', 'preparing', 'served', 'completed', 'canceled'] as const
                        ).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={busyId === order.id || order.status === st}
                            onClick={() => void handleOrderUpdate(order.id, { status: st })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer disabled:cursor-default ${
                              order.status === st
                                ? 'bg-accent text-accent-fg border-accent font-semibold'
                                : 'border-line bg-canvas text-muted hover:text-ink'
                            }`}
                          >
                            {ORDER_STATUS_META[st].label}
                          </button>
                        ))}
                      </div>

                      {order.status !== 'canceled' &&
                        (order.paymentStatus !== 'paid' ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() =>
                                void handleOrderUpdate(order.id, {
                                  paymentStatus: 'paid',
                                  paymentMethod: 'upi',
                                })
                              }
                              className="px-3 py-1.5 rounded-[var(--radius-input)] bg-accent text-accent-fg text-[11px] font-semibold hover:bg-accent-hover disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Mark Paid (UPI)</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() =>
                                void handleOrderUpdate(order.id, {
                                  paymentStatus: 'paid',
                                  paymentMethod: 'cash',
                                })
                              }
                              className="px-3 py-1.5 rounded-[var(--radius-input)] border border-accent/45 text-accent bg-accent/10 text-[11px] font-medium hover:bg-accent/20 disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Mark Paid (Cash)</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-1 rounded-lg bg-accent/15 border border-accent/35 text-accent text-[11px] font-semibold">
                              Paid{order.paymentMethod && order.paymentMethod !== 'none' ? ` · ${order.paymentMethod.toUpperCase()}` : ''}
                            </span>
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() =>
                                void handleOrderUpdate(order.id, {
                                  paymentStatus: 'unpaid',
                                  paymentMethod: 'none',
                                })
                              }
                              className="px-2.5 py-1 rounded-lg border border-line bg-canvas text-muted text-[11px] font-medium hover:text-ink disabled:opacity-50 cursor-pointer"
                            >
                              Mark Unpaid
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Direct In-App Payments Section */}
      {showPayments && (
        <section className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-accent" />
              <h2 className="text-base font-semibold text-ink">
                Direct In-App Payments ({filteredPayments.length})
              </h2>
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted">
              No direct payments submitted yet. Guests can send any bill amount directly in the app.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {filteredPayments.map((payment) => (
                <div
                  key={payment.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    payment.status === 'submitted' ? 'bg-accent/10' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-sm font-bold font-mono tabular-nums text-ink">
                        {formatCurrency(payment.amount, currency)}
                      </span>
                      <span className="text-xs font-medium text-ink">
                        · Table #{payment.tableNumber}
                      </span>
                      <span className="text-xs text-muted uppercase">
                        · {payment.method.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] text-muted/80">
                        · {formatTimeAgo(payment.createdAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                      {payment.referenceId && (
                        <span className="font-mono">UTR/Ref: {payment.referenceId}</span>
                      )}
                      {payment.orderId && (
                        <span className="font-mono text-muted/80">
                          Order #{payment.orderId.slice(0, 8)}
                        </span>
                      )}
                      {payment.note && <span>{payment.note}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {payment.status === 'submitted' ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === payment.id}
                          onClick={() => void handlePaymentAction(payment, 'verified')}
                          className="px-3 py-1.5 rounded-[var(--radius-input)] bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Verify Payment</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === payment.id}
                          onClick={() => void handlePaymentAction(payment, 'rejected')}
                          className="px-2.5 py-1.5 rounded-[var(--radius-input)] border border-line bg-canvas text-xs font-medium text-muted hover:text-ink disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    ) : (
                      <span
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                          payment.status === 'verified'
                            ? 'bg-accent/15 text-accent border-accent/35'
                            : 'bg-red-700/12 dark:bg-red-500/15 text-red-800 dark:text-red-300 border-red-700/30 dark:border-red-400/35'
                        }`}
                      >
                        {payment.status === 'verified' ? 'Verified' : 'Rejected'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {/* Table Reservations Section */}
      {showReservations && (
        <section className="bg-surface border border-line rounded-[var(--radius-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-accent" />
              <h2 className="text-base font-semibold text-ink">
                Table Reservations ({filteredReservations.length})
              </h2>
            </div>
          </div>

          {filteredReservations.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted">
              No table reservations yet. Bookings made on your public landing page appear here live.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {filteredReservations.map((res) => {
                const statusMeta =
                  RESERVATION_STATUS_META[res.status] ?? RESERVATION_STATUS_META.pending;
                const isTerminal = res.status === 'completed' || res.status === 'canceled';
                const draftTable =
                  tableAssignDrafts[res.id] !== undefined
                    ? tableAssignDrafts[res.id]
                    : res.assignedTable || '';
                return (
                  <div key={res.id} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="text-sm font-semibold text-ink">
                            {res.guestName}
                          </span>
                          <span className="text-xs font-mono text-ink tabular-nums">
                            · {res.reservationDate} at {res.timeSlot}
                          </span>
                          <span className="text-xs text-muted tabular-nums">
                            · {res.partySize} {res.partySize === 1 ? 'guest' : 'guests'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Phone className="w-3 h-3" />
                            {res.guestPhone}
                          </span>
                          {res.seatingPreference && res.seatingPreference !== 'any' && (
                            <span className="capitalize">· {res.seatingPreference} seating</span>
                          )}
                          {res.assignedTable && (
                            <span className="font-semibold text-ink">
                              · Assigned Table #{res.assignedTable}
                            </span>
                          )}
                        </div>
                        {res.notes && (
                          <p className="text-xs text-amber-900 dark:text-amber-300 font-medium">
                            Guest note: {res.notes}
                          </p>
                        )}
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium self-start shrink-0 ${statusMeta.styleClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    {!isTerminal && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(['pending', 'confirmed', 'seated', 'completed', 'canceled'] as const).map(
                            (st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={busyId === res.id || res.status === st}
                                onClick={() =>
                                  void handleReservationUpdate(res.id, { status: st })
                                }
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer disabled:cursor-default ${
                                  res.status === st
                                    ? 'bg-accent text-accent-fg border-accent font-semibold'
                                    : 'border-line bg-canvas text-muted hover:text-ink'
                                }`}
                              >
                                {RESERVATION_STATUS_META[st].label}
                              </button>
                            )
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={20}
                            value={draftTable}
                            onChange={(e) =>
                              setTableAssignDrafts((p) => ({ ...p, [res.id]: e.target.value }))
                            }
                            placeholder="Table #"
                            aria-label={`Assign table for ${res.guestName}`}
                            className="w-20 px-2.5 py-1 text-xs rounded-lg border border-line bg-canvas text-ink"
                          />
                          <button
                            type="button"
                            disabled={busyId === res.id || !draftTable.trim()}
                            onClick={() =>
                              void handleReservationUpdate(res.id, {
                                assignedTable: draftTable.trim(),
                                status: res.status === 'pending' ? 'confirmed' : res.status,
                              })
                            }
                            className="px-2.5 py-1 rounded-lg border border-line bg-canvas text-[11px] font-semibold text-ink hover:border-accent disabled:opacity-50 cursor-pointer"
                          >
                            Assign
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

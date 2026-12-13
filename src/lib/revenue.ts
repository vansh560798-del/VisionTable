import type { DirectPayment, TableOrder } from '../types';

export interface RestaurantRevenueSummary {
  collectedRevenue: number;
  paidOrdersRevenue: number;
  standaloneVerifiedPaymentsRevenue: number;
  unpaidOrdersTotal: number;
  paidOrdersCount: number;
  unpaidOrdersCount: number;
  pendingVerificationsCount: number;
  pendingVerificationsTotal: number;
}

export function calculateRestaurantRevenue(
  tableOrders: TableOrder[],
  directPayments: DirectPayment[]
): RestaurantRevenueSummary {
  const activeOrders = tableOrders.filter((o) => o.status !== 'canceled');
  const paidOrders = activeOrders.filter((o) => o.paymentStatus === 'paid');
  const unpaidOrders = activeOrders.filter((o) => o.paymentStatus !== 'paid');

  const paidOrderIds = new Set(paidOrders.map((o) => o.id));

  const paidOrdersRevenue = paidOrders.reduce(
    (sum, o) => sum + (Number(o.totalAmount) || 0),
    0
  );
  const unpaidOrdersTotal = unpaidOrders.reduce(
    (sum, o) => sum + (Number(o.totalAmount) || 0),
    0
  );

  // Count verified direct payments not already represented by a paid order to avoid double-counting
  const standaloneVerifiedPayments = directPayments.filter(
    (p) => p.status === 'verified' && (!p.orderId || !paidOrderIds.has(p.orderId))
  );
  const standaloneVerifiedPaymentsRevenue = standaloneVerifiedPayments.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0
  );

  const pendingVerifications = directPayments.filter((p) => p.status === 'submitted');
  const pendingVerificationsTotal = pendingVerifications.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0
  );

  return {
    collectedRevenue: paidOrdersRevenue + standaloneVerifiedPaymentsRevenue,
    paidOrdersRevenue,
    standaloneVerifiedPaymentsRevenue,
    unpaidOrdersTotal,
    paidOrdersCount: paidOrders.length,
    unpaidOrdersCount: unpaidOrders.length,
    pendingVerificationsCount: pendingVerifications.length,
    pendingVerificationsTotal,
  };
}

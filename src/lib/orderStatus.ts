export type OrderStatus = 'Submitted' | 'Preparing' | 'Out for Delivery' | 'Delivered';

export const ORDER_STATUS_STEPS: OrderStatus[] = [
  'Submitted',
  'Preparing',
  'Out for Delivery',
  'Delivered',
];

export function normalizeOrderStatus(raw: string): OrderStatus {
  if (raw === 'Preparing') return 'Preparing';
  if (raw === 'Out for Delivery') return 'Out for Delivery';
  if (raw === 'Delivered') return 'Delivered';
  return 'Submitted';
}

export function getNextOrderStatus(raw: string): OrderStatus | null {
  const current = normalizeOrderStatus(raw);
  if (current === 'Submitted') return 'Preparing';
  if (current === 'Preparing') return 'Out for Delivery';
  if (current === 'Out for Delivery') return 'Delivered';
  return null;
}

export function getStatusDefaultNote(status: OrderStatus, pickupNote?: string): string {
  if (status === 'Submitted') {
    return pickupNote
      ? `Order logged for studio confirmation (${pickupNote}).`
      : 'Order received by Gelato Lab kitchen.';
  }
  if (status === 'Preparing') {
    return pickupNote
      ? `Hand-packing ceramic cups in insulated sleeves (${pickupNote}).`
      : 'Hand-packing ceramic cups with dry-ice insulation.';
  }
  if (status === 'Out for Delivery') {
    return 'Chilled courier en route at -14°C.';
  }
  return 'Delivered fresh — temper 5 minutes before scooping.';
}

export function toTimestampMs(createdAt: unknown): number {
  if (!createdAt) return Number.MAX_SAFE_INTEGER;
  if (typeof createdAt === 'number') return createdAt;
  if (createdAt instanceof Date) return createdAt.getTime();
  if (typeof createdAt === 'string') {
    const parsed = Date.parse(createdAt);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (
    typeof createdAt === 'object' &&
    createdAt !== null &&
    'toMillis' in createdAt &&
    typeof (createdAt as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (createdAt as { toMillis: () => number }).toMillis();
  }
  if (
    typeof createdAt === 'object' &&
    createdAt !== null &&
    'seconds' in createdAt &&
    typeof (createdAt as { seconds: unknown }).seconds === 'number'
  ) {
    return (createdAt as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function formatUpdateTime(createdAt: unknown): string {
  if (!createdAt) return 'Just now';
  const ms = toTimestampMs(createdAt);
  if (!ms || ms === Number.MAX_SAFE_INTEGER) return 'Just now';
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

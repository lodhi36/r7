export type SharedOrderStatus = 'NEW' | 'ACCEPTED' | 'READY' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED';

export function toCanonicalOrderStatus(rawStatus: any): SharedOrderStatus {
  const s = String(rawStatus || '').toUpperCase().trim();
  if (!s) return 'NEW';
  if (s.includes('CANCEL') || s.includes('DECLIN') || s === 'NO_RESPONSE' || s === 'TIMEOUT' || s === 'EXPIRED' || s === 'REJECTED') {
    return 'CANCELLED';
  }
  if (s === 'DELIVERED' || s === 'COMPLETED' || s === 'SERVICE_COMPLETED' || s === 'DELIVERED_SUCCESSFULLY') {
    return 'DELIVERED';
  }
  if (s === 'PICKED_UP' || s === 'FOOD_PICKED_UP' || s === 'OUT_FOR_DELIVERY' || s === 'IN_TRANSIT' || s === 'STARTED' || s === 'SERVICE_STARTED' || s === 'REACHED_CUSTOMER' || s === 'ARRIVED_AT_DROP') {
    return 'PICKED_UP';
  }
  if (s === 'READY' || s === 'FOOD_READY' || s === 'READY_FOR_PICKUP' || s === 'ORDER_READY') {
    return 'READY';
  }
  if (s === 'ACCEPTED' || s === 'PREPARING' || s === 'PACKING' || s === 'RESTAURANT_ACCEPTED' || s === 'PROVIDER_ACCEPTED' || s === 'RIDER_ASSIGNED' || s === 'REACHED_RESTAURANT' || s === 'PROVIDER_ARRIVED') {
    return 'ACCEPTED';
  }
  return 'NEW';
}

export type CanonicalOrderStage =
  | 'assigned'
  | 'going_to_store'
  | 'reached_store'
  | 'picked_up'
  | 'going_to_customer'
  | 'reached_customer'
  | 'delivered'
  | 'cancelled';

export const CANONICAL_STAGE_RANKS: Record<CanonicalOrderStage, number> = {
  assigned: 1,
  going_to_store: 2,
  reached_store: 3,
  picked_up: 4,
  going_to_customer: 5,
  reached_customer: 6,
  delivered: 7,
  cancelled: 99,
};

const VALID_STAGES = new Set<string>(Object.keys(CANONICAL_STAGE_RANKS));

/**
 * Derive the single canonical backend stage from a booking/order object.
 * Never invents a stage locally; reads backend `orderStage` first, then legacy status fields.
 */
export function resolveBackendStage(order: any): CanonicalOrderStage {
  if (!order) return 'assigned';

  const st = String(order.status || '').toUpperCase().trim();
  const rst = String(order.riderStatus || '').toUpperCase().trim();
  const dst = String(order.deliveryStatus || '').toUpperCase().trim();
  const cst = String(order.cancellationStatus || '').toUpperCase().trim();
  const rawStage = String(order.orderStage || '').toLowerCase().trim();

  if (
    rawStage === 'cancelled' ||
    st.includes('CANCEL') ||
    st.includes('DECLIN') ||
    st === 'NO_RESPONSE' ||
    st === 'TIMEOUT' ||
    rst === 'CANCELLED' ||
    dst === 'CANCELLED' ||
    cst === 'CANCELLED'
  ) {
    return 'cancelled';
  }

  if (
    rawStage === 'delivered' ||
    st === 'COMPLETED' ||
    st === 'DELIVERED' ||
    st === 'SERVICE_COMPLETED' ||
    rst === 'DELIVERED' ||
    rst === 'COMPLETED' ||
    dst === 'DELIVERED'
  ) {
    return 'delivered';
  }

  // Prefer explicit backend orderStage when present and valid
  let fromOrderStage: CanonicalOrderStage | null = null;
  if (rawStage && rawStage !== 'none' && VALID_STAGES.has(rawStage)) {
    fromOrderStage = rawStage as CanonicalOrderStage;
  }

  // Also check legacy fields so forward-only rank never regresses if status is ahead of orderStage
  let fromLegacy: CanonicalOrderStage = 'going_to_store';
  const combined = [rst, dst, st];
  if (
    combined.some(
      (v) =>
        v === 'REACHED_CUSTOMER' ||
        v === 'ARRIVED_AT_DROP' ||
        v === 'ARRIVED_AT_CUSTOMER' ||
        v === 'AT_CUSTOMER' ||
        v === 'AT_DROP'
    )
  ) {
    fromLegacy = 'reached_customer';
  } else if (
    combined.some(
      (v) =>
        v === 'OUT_FOR_DELIVERY' ||
        v === 'GOING_TO_CUSTOMER' ||
        v === 'STARTED' ||
        v === 'SERVICE_STARTED'
    )
  ) {
    fromLegacy = 'going_to_customer';
  } else if (
    combined.some((v) => v === 'PICKED_UP' || v === 'FOOD_PICKED_UP')
  ) {
    fromLegacy = 'picked_up';
  } else if (
    order.riderReachedStore === true ||
    combined.some(
      (v) =>
        v === 'REACHED_RESTAURANT' ||
        v === 'REACHED_STORE' ||
        v === 'RIDER_AT_RESTAURANT' ||
        v === 'ARRIVED_AT_STORE' ||
        v === 'PROVIDER_ARRIVED' ||
        v === 'REACHED_PICKUP' ||
        v === 'AT_PICKUP' ||
        v === 'AT_STORE'
    )
  ) {
    fromLegacy = 'reached_store';
  } else if (
    combined.some(
      (v) =>
        v === 'ACCEPTED' ||
        v === 'RESTAURANT_ACCEPTED' ||
        v === 'PREPARING' ||
        v === 'FOOD_PREPARING' ||
        v === 'FOOD_READY' ||
        v === 'READY_FOR_PICKUP' ||
        v === 'ORDER_READY' ||
        v === 'READY' ||
        v === 'GOING_TO_STORE' ||
        v === 'PROVIDER_ACCEPTED'
    )
  ) {
    fromLegacy = 'going_to_store';
  }

  if (fromOrderStage) {
    return CANONICAL_STAGE_RANKS[fromOrderStage] >= CANONICAL_STAGE_RANKS[fromLegacy]
      ? fromOrderStage
      : fromLegacy;
  }
  return fromLegacy;
}

/**
 * Forward-only stage transition helper.
 * Returns `next` only if it is terminal (`cancelled`) or strictly >= `current` rank.
 */
export function pickForwardStage(
  current: CanonicalOrderStage,
  incoming: CanonicalOrderStage
): CanonicalOrderStage {
  if (incoming === 'cancelled') return 'cancelled';
  if (current === 'cancelled' || current === 'delivered') return current;
  return CANONICAL_STAGE_RANKS[incoming] >= CANONICAL_STAGE_RANKS[current]
    ? incoming
    : current;
}

/**
 * Map a canonical stage back to the legacy status string expected by existing UI/APIs.
 */
export function stageToLegacyStatus(stage: CanonicalOrderStage): string {
  switch (stage) {
    case 'reached_store':
      return 'REACHED_RESTAURANT';
    case 'picked_up':
    case 'going_to_customer':
      return 'OUT_FOR_DELIVERY';
    case 'reached_customer':
      return 'REACHED_CUSTOMER';
    case 'delivered':
      return 'COMPLETED';
    case 'cancelled':
      return 'CANCELLED';
    case 'going_to_store':
    case 'assigned':
    default:
      return 'ACCEPTED';
  }
}

export function generateStageRequestId(stage: string): string {
  return `req_${stage}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Resolve ONLY the Delivery Partner's delivery fee / earning.
 * Never returns product price (`price`, `totalAmount`, `subtotal`) as rider earning.
 */
export function resolveRiderDeliveryEarning(order: any): number {
  if (!order) return 0;
  const fbRider = Number(order.financialBreakdown?.riderFare || 0);
  const fbComp = Number(order.financialBreakdown?.riderArrivalCompensation || 0);
  if (Number.isFinite(fbRider) && Number.isFinite(fbComp) && fbRider + fbComp > 0) {
    return fbRider + fbComp;
  }
  const candidates = [
    order.netEarning,
    order.riderEarning,
    order.riderEarnings,
    order.riderEarnedAmount,
    order.deliveryFee,
    order.deliveryCharge,
    order.estimatedEarning,
    order.estimatedEarnings,
    order.totalTripPay,
    order.fare,
    order.totalAmount,
  ];
  for (const c of candidates) {
    const num = Number(c);
    if (Number.isFinite(num) && num > 0) return num;
  }
  return 0;
}

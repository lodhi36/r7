const firstValidTimestamp = (...values: any[]): number | null => {
  for (const value of values) {
    if (!value) continue;
    const timestamp = new Date(value).getTime();
    if (Number.isFinite(timestamp)) return timestamp;
  }
  return null;
};

const formatClock = (timestamp: number | null): string =>
  timestamp === null
    ? '—'
    : new Date(timestamp).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

const formatMinutes = (start: number | null, end: number | null): string => {
  if (start === null || end === null || end < start) return '—';
  return `${((end - start) / 60000).toFixed(1)} min`;
};

export const getOrderTimingSummary = (order: any) => {
  const stages = order?.stageTimestamps || {};
  const assignedAt = firstValidTimestamp(order?.assignedAt, order?.riderAssignedAt, stages.assignedAt);
  const arrivedAt = firstValidTimestamp(
    order?.arrivedAtStoreAt,
    stages.arrivedAtStoreAt,
    stages.reachedStoreAt,
    order?.riderReachedAt,
    order?.riderReachedStoreAt,
  );
  const pickedUpAt = firstValidTimestamp(order?.pickedUpAt, stages.pickedUpAt, order?.riderPickedUpAt);
  const deliveredAt = firstValidTimestamp(order?.deliveredAt, stages.deliveredAt, order?.completedAt);

  return {
    pickupDuration: formatMinutes(assignedAt, pickedUpAt),
    deliveryDuration: formatMinutes(pickedUpAt, deliveredAt),
    totalDuration: formatMinutes(assignedAt, deliveredAt),
    arrivedAt: formatClock(arrivedAt),
    pickedUpAt: formatClock(pickedUpAt),
    deliveredAt: formatClock(deliveredAt),
  };
};

import { Alert, AppState, AppStateStatus } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import api from './api';

const LOW_BATTERY_THRESHOLD = 0.20; // 20%
const CHECK_INTERVAL_MS = 3 * 60 * 1000; // Every 3 minutes

class BatteryMonitorService {
  private timer: ReturnType<typeof setInterval> | null = null;
  private appStateSub: any = null;
  private lastLowBatteryNotifiedAt = 0;
  private lastSentLevel: number | null = null;
  private lastSentCharging: boolean | null = null;

  start(options: {
    riderId: string;
    hasActiveOrder: () => boolean;
    onForcedOffline: () => void;
  }) {
    this.stop();

    const checkAndSync = async (force = false) => {
      try {
        if (!options.riderId) return;
        const [level, isCharging] = await Promise.all([
          DeviceInfo.getBatteryLevel(),
          DeviceInfo.isBatteryCharging(),
        ]);
        if (typeof level !== 'number' || level < 0) return;

        const pct = Math.round(level * 100);
        const changedSignificantly =
          force ||
          this.lastSentCharging !== isCharging ||
          this.lastSentLevel === null ||
          Math.abs(this.lastSentLevel - pct) >= 5;

        const isLowNotCharging = level <= LOW_BATTERY_THRESHOLD && !isCharging;
        if (!changedSignificantly && !isLowNotCharging) return;

        this.lastSentLevel = pct;
        this.lastSentCharging = isCharging;

        const activeOrder = options.hasActiveOrder();
        const res = await api
          .post('/profile/battery-status', {
            riderId: options.riderId,
            batteryLevel: pct,
            isCharging,
            hasActiveOrder: activeOrder,
          })
          .catch(() => null);

        if (isLowNotCharging) {
          if (!activeOrder) {
            options.onForcedOffline();
          }
          const now = Date.now();
          if (now - this.lastLowBatteryNotifiedAt > 10 * 60 * 1000) {
            this.lastLowBatteryNotifiedAt = now;
            Alert.alert(
              'Low Battery (<= 20%) 🔋',
              activeOrder
                ? 'Your battery is at or below 20%. Your active order will continue normally, but new delivery requests are paused until you charge and manually go Online.'
                : 'Your battery is at or below 20% and not charging. You have been set Offline for new requests. Please charge your phone and manually go Online.'
            );
          }
        }
        return res?.data;
      } catch (_) {}
    };

    checkAndSync(true);
    this.timer = setInterval(() => checkAndSync(false), CHECK_INTERVAL_MS);

    this.appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        checkAndSync(true);
      }
    });
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.appStateSub?.remove) {
      this.appStateSub.remove();
      this.appStateSub = null;
    }
  }
}

export default new BatteryMonitorService();

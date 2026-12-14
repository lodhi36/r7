import {
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  getInitialNotification,
  registerDeviceForRemoteMessages,
} from '@react-native-firebase/messaging';
import notifee, { AndroidImportance, AndroidCategory, EventType, AuthorizationStatus } from '@notifee/react-native';
import { Platform, PermissionsAndroid, Alert, Linking, AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from './api';
import SoundService, { AlertToneKey } from './SoundService';

const PENDING_NOTIF_NAV_KEY = 'pending_notification_nav_data';
const SUPPLIER_LOOP_NOTIF_ID = 'supplier_incoming_order_alarm';

class PushNotificationService {
  private seenEventIds: Set<string> = new Set();
  private channelsReady: boolean = false;

  public markEventSeen(eventId?: string | null): boolean {
    if (!eventId) return false;
    const key = String(eventId);
    if (this.seenEventIds.has(key)) return true;
    this.seenEventIds.add(key);
    if (this.seenEventIds.size > 150) {
      const oldest = this.seenEventIds.values().next().value;
      if (oldest) this.seenEventIds.delete(oldest);
    }
    return false;
  }

  public mapEventToAudioSpec(rawData: any): {
    soundKey: AlertToneKey;
    channelId: string;
    androidSound: string;
    isSupplierLoop: boolean;
    shouldStopLoop: boolean;
    isUrgentRequest: boolean;
  } {
    const data = rawData?.data || rawData || {};
    const eventType = String(data.event_type || data.type || data.statusKey || '').toUpperCase();
    const soundKeyRaw = String(data.sound_key || data.soundKey || data.sound || '').toLowerCase();
    const role = String(data.role || '').toLowerCase();
    const shouldStopLoop = String(data.stopLoop || '') === 'true';

    if (
      soundKeyRaw === 'supplier_loop' ||
      String(data.loop || '') === 'true' ||
      (role === 'supplier' && (eventType === 'NEW_ORDER' || eventType === 'ORDER_PLACED'))
    ) {
      return {
        soundKey: 'supplier',
        channelId: 'supplier_alert_channel_v2',
        androidSound: 'supplier_new_order_tone',
        isSupplierLoop: true,
        shouldStopLoop: false,
        isUrgentRequest: true,
      };
    }

    if (
      soundKeyRaw === 'cancel' ||
      soundKeyRaw === 'order_cancel_tone' ||
      eventType === 'ORDER_CANCELLED' ||
      eventType === 'ORDER_REJECTED'
    ) {
      return {
        soundKey: 'cancel',
        channelId: 'supplier_cancel_channel_v1',
        androidSound: 'order_cancel_tone',
        isSupplierLoop: false,
        shouldStopLoop: role === 'supplier' || shouldStopLoop,
        isUrgentRequest: false,
      };
    }

    if (
      soundKeyRaw === 'delivery' ||
      soundKeyRaw === 'delivery_request_tone' ||
      eventType === 'DELIVERY_REQUEST' ||
      (eventType === 'ORDER_READY' && role === 'rider')
    ) {
      return {
        soundKey: 'delivery',
        channelId: 'delivery_request_channel_v1',
        androidSound: 'delivery_request_tone',
        isSupplierLoop: false,
        shouldStopLoop: false,
        isUrgentRequest: true,
      };
    }

    if (
      soundKeyRaw === 'rider_arrived' ||
      soundKeyRaw === 'rider_arrived_tone' ||
      eventType === 'RIDER_REACHED_STORE' ||
      eventType === 'RIDER_REACHED_CUSTOMER' ||
      eventType === 'NEAR_CUSTOMER' ||
      eventType === 'REACHED_CUSTOMER'
    ) {
      return {
        soundKey: 'rider_arrived',
        channelId: 'rider_arrived_channel_v1',
        androidSound: 'rider_arrived_tone',
        isSupplierLoop: false,
        shouldStopLoop: false,
        isUrgentRequest: false,
      };
    }

    if (
      soundKeyRaw === 'confirm' ||
      soundKeyRaw === 'order_confirm_tone' ||
      eventType === 'ORDER_PLACED' ||
      eventType === 'ORDER_ACCEPTED' ||
      eventType === 'RIDER_ASSIGNED' ||
      eventType === 'ORDER_COMPLETED' ||
      eventType === 'ORDER_DELIVERED'
    ) {
      return {
        soundKey: 'confirm',
        channelId: 'order_confirm_channel_v1',
        androidSound: 'order_confirm_tone',
        isSupplierLoop: false,
        shouldStopLoop: shouldStopLoop || (role === 'supplier' && eventType === 'ORDER_ACCEPTED'),
        isUrgentRequest: false,
      };
    }

    return {
      soundKey: 'order_update',
      channelId: 'order_update_channel_v1',
      androidSound: 'order_update_tone',
      isSupplierLoop: false,
      shouldStopLoop,
      isUrgentRequest: false,
    };
  }

  public async ensureChannels(): Promise<void> {
    if (Platform.OS !== 'android' || this.channelsReady) return;
    try {
      await Promise.all([
        notifee.createChannel({
          id: 'delivery_request_channel_v1',
          name: 'Delivery Request Alerts',
          importance: AndroidImportance.HIGH,
          bypassDnd: true,
          vibration: true,
          vibrationPattern: [300, 500],
          sound: 'delivery_request_tone',
        }),
        notifee.createChannel({
          id: 'supplier_alert_channel_v2',
          name: 'Store Incoming Order Alarm',
          importance: AndroidImportance.HIGH,
          bypassDnd: true,
          vibration: true,
          vibrationPattern: [400, 600],
          sound: 'supplier_new_order_tone',
        }),
        notifee.createChannel({
          id: 'order_confirm_channel_v1',
          name: 'Order Confirmation Alerts',
          importance: AndroidImportance.HIGH,
          bypassDnd: true,
          vibration: true,
          vibrationPattern: [200, 300],
          sound: 'order_confirm_tone',
        }),
        notifee.createChannel({
          id: 'order_update_channel_v1',
          name: 'Order Status Alerts',
          importance: AndroidImportance.HIGH,
          bypassDnd: true,
          vibration: true,
          vibrationPattern: [200, 300],
          sound: 'order_update_tone',
        }),
        notifee.createChannel({
          id: 'rider_arrived_channel_v1',
          name: 'Arrival Alerts',
          importance: AndroidImportance.HIGH,
          bypassDnd: true,
          vibration: true,
          vibrationPattern: [250, 350],
          sound: 'rider_arrived_tone',
        }),
        notifee.createChannel({
          id: 'order_updates_channel_v1',
          name: 'Order Status Updates',
          importance: AndroidImportance.HIGH,
          bypassDnd: true,
          vibration: true,
          vibrationPattern: [200, 300],
          sound: 'default',
        }),
        notifee.createChannel({
          id: 'whats_ringtone_channel_v1',
          name: 'Notifications with Sound',
          importance: AndroidImportance.HIGH,
          bypassDnd: true,
          vibration: true,
          vibrationPattern: [300, 500],
          sound: 'whats_ringtone',
        }),
        notifee.createChannel({
          id: 'supplier_cancel_channel_v1',
          name: 'Order Cancellation Alerts',
          importance: AndroidImportance.HIGH,
          bypassDnd: true,
          vibration: true,
          vibrationPattern: [300, 500],
          sound: 'order_cancel_tone',
        }),
        notifee.createChannel({
          id: 'delivery_status_channel_v1',
          name: 'Delivery Partner Online Status',
          importance: AndroidImportance.LOW,
          vibration: false,
        }),
      ]);
      this.channelsReady = true;
    } catch (e) {
      console.log('[FCM] ensureChannels notice:', e);
    }
  }

  public async startSupplierLoopAlert(data: any = {}, title?: string, body?: string): Promise<void> {
    try {
      SoundService.playIncomingOrderAlert('supplier');
    } catch (_) {}
    if (Platform.OS !== 'android') return;
    try {
      await this.ensureChannels();
      await this.savePendingNavigationData(data);
      const bId = String(data?.orderId || data?.bookingId || data?.rideId || '').slice(-6);
      await notifee.displayNotification({
        id: SUPPLIER_LOOP_NOTIF_ID,
        title: title || '🛍️ New Order Received!',
        body: body || (bId ? `Order #${bId} waiting for Accept/Reject!` : 'Tap to Accept or Reject incoming order.'),
        data: {
          ...(data || {}),
          role: 'supplier',
          sound_key: 'supplier_loop',
        },
        android: {
          channelId: 'supplier_alert_channel_v2',
          importance: AndroidImportance.HIGH,
          sound: 'supplier_new_order_tone',
          asForegroundService: true,
          ongoing: true,
          autoCancel: false,
          category: AndroidCategory.CALL,
          fullScreenAction: {
            id: 'default',
            launchActivity: 'default',
          },
          pressAction: {
            id: 'default',
            launchActivity: 'default',
          },
          actions: [
            {
              title: 'Open Store & Respond',
              pressAction: { id: 'default', launchActivity: 'default' },
            },
          ],
        },
      });
    } catch (e) {
      console.log('[FCM] startSupplierLoopAlert notice:', e);
    }
  }

  public async stopSupplierLoopAlert(): Promise<void> {
    try {
      SoundService.stopIncomingOrderAlert();
    } catch (_) {}
    if (Platform.OS !== 'android') return;
    try {
      await notifee.cancelNotification(SUPPLIER_LOOP_NOTIF_ID);
      await notifee.stopForegroundService();
    } catch (_) {}
  }

  public async checkPermissionStatus(): Promise<boolean> {
    try {
      const settings = await notifee.getNotificationSettings();
      return settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
    } catch (_) {
      return false;
    }
  }

  async requestUserPermission(promptIfDenied = false): Promise<boolean> {
    try {
      if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
        const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
        if (res === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN || res === PermissionsAndroid.RESULTS.DENIED) {
          if (promptIfDenied) {
            Alert.alert(
              'Notification Permission Required',
              'Please turn ON Notification permission to receive real-time order updates and alerts.',
              [
                { text: 'Later', style: 'cancel' },
                { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
              ]
            );
          }
          return false;
        }
      }
      const settings = await notifee.requestPermission();
      const granted = settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
      if (!granted && promptIfDenied) {
        Alert.alert(
          'Notification Permission Disabled',
          'Please allow Notifications in Settings so you do not miss important order updates.',
          [
            { text: 'Later', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
          ]
        );
      }
      return granted;
    } catch (_) {
      return false;
    }
  }

  async savePendingNavigationData(data: any): Promise<void> {
    try {
      if (data) {
        await AsyncStorage.setItem(PENDING_NOTIF_NAV_KEY, JSON.stringify(data));
      }
    } catch (_) {}
  }

  async showRiderOnlineNotification(isSearching = true): Promise<void> {
    if (Platform.OS !== 'android') return;
    try {
      await this.ensureChannels();
      await notifee.displayNotification({
        id: 'rider_online_status',
        title: 'You are now Online',
        body: isSearching
          ? 'Searching for Nearby Orders. Please stay Online and accept delivery requests.'
          : 'You are Online and ready for deliveries.',
        data: {
          type: 'RIDER_ONLINE_STATUS',
          role: 'rider',
          targetScreen: 'DeliveryRiderHome',
          targetTab: 'feed',
        },
        android: {
          channelId: 'delivery_status_channel_v1',
          ongoing: true,
          autoCancel: false,
          onlyAlertOnce: true,
          pressAction: { id: 'default' },
        },
      });
    } catch (e) {
      console.log('[FCM] showRiderOnlineNotification error:', e);
    }
  }

  async hideRiderOnlineNotification(): Promise<void> {
    try {
      await notifee.cancelNotification('rider_online_status');
    } catch (_) {}
  }

  async getFCMToken() {
    try {
      await this.requestUserPermission(false).catch(() => false);
      await this.ensureChannels();
      const msg = getMessaging();
      await registerDeviceForRemoteMessages(msg).catch(() => {});
      const token = await getToken(msg);
      console.log('[FCM] Device token:', token ? token.slice(0, 20) + '...' : 'empty');
      if (token) {
        await AsyncStorage.setItem('fcmToken', token).catch(() => {});
        await this.syncTokenWithBackend(token);
      }
      return token;
    } catch (err) {
      console.log('[FCM] getFCMToken error:', err);
      return null;
    }
  }

  async syncTokenWithBackend(token: string, attempt = 1): Promise<void> {
    try {
      const storedToken =
        (await AsyncStorage.getItem('userToken')) ||
        (await AsyncStorage.getItem('customerToken')) ||
        (await AsyncStorage.getItem('supplierToken')) ||
        (await AsyncStorage.getItem('deliveryToken')) ||
        (await AsyncStorage.getItem('riderToken'));
      const headers = storedToken ? { Authorization: `Bearer ${storedToken}` } : undefined;
      const res = await api.post('/auth/update-fcm-token', { pushToken: token }, headers ? { headers } : undefined);
      console.log('[FCM] Token synced with backend:', res.data);
    } catch (error: any) {
      console.log(`[FCM] Sync failed (attempt ${attempt}):`, error?.response?.status || error?.message);
      if (attempt < 3) {
        setTimeout(() => {
          this.syncTokenWithBackend(token, attempt + 1);
        }, 5000);
      }
    }
  }

  setupListeners(navigation: any) {
    this.ensureChannels();

    // Check pending background tap / fullScreenAction stored by Notifee or FCM background handler
    const consumePendingNav = () => {
      AsyncStorage.getItem(PENDING_NOTIF_NAV_KEY)
        .then((raw) => {
          if (raw) {
            AsyncStorage.removeItem(PENDING_NOTIF_NAV_KEY).catch(() => {});
            try {
              const parsed = JSON.parse(raw);
              this.handleNotificationInteraction({ data: parsed }, navigation);
            } catch (_) {}
          }
        })
        .catch(() => {});
    };
    consumePendingNav();

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        consumePendingNav();
      }
    });

    // Check Notifee cold boot notification tap
    notifee.getInitialNotification().then(initialNotification => {
      if (initialNotification) {
        console.log('Notifee initial notification opened app:', initialNotification);
        this.handleNotificationInteraction(initialNotification.notification, navigation);
      }
    });

    const unsubscribeNotifee = notifee.onForegroundEvent(({ type, detail }) => {
      switch (type) {
        case EventType.DISMISSED:
          console.log('User dismissed notification', detail.notification);
          break;
        case EventType.PRESS:
          console.log('User pressed notification', detail.notification);
          this.handleNotificationInteraction(detail.notification, navigation);
          break;
      }
    });

    const msg = getMessaging();
    const unsubscribeTokenRefresh = onTokenRefresh(msg, (token: string) => {
      if (token) {
        AsyncStorage.setItem('fcmToken', token).catch(() => {});
        this.syncTokenWithBackend(token);
      }
    });

    const unsubscribeOnMessage = onMessage(msg, async (remoteMessage: any) => {
      await this.displayLocalNotification(remoteMessage);
    });

    const unsubscribeOpenedApp = onNotificationOpenedApp(msg, (remoteMessage: any) => {
      if (remoteMessage) {
        this.handleNotificationInteraction(remoteMessage, navigation);
      }
    });

    getInitialNotification(msg)
      .then((remoteMessage: any) => {
        if (remoteMessage) {
          this.handleNotificationInteraction(remoteMessage, navigation);
        }
      })
      .catch(() => {});

    return () => {
      appStateSub.remove();
      unsubscribeNotifee();
      unsubscribeTokenRefresh();
      unsubscribeOnMessage();
      unsubscribeOpenedApp();
    };
  }

  handleNotificationInteraction(remoteMessage: any, navigation: any) {
    if (!navigation) return;
    const data = remoteMessage?.data || remoteMessage || {};

    // Mark notification as read in backend if notificationId is present
    if (data.notificationId && !String(data.notificationId).startsWith('admin_')) {
      api.put(`/notifications/${data.notificationId}/read`).catch(() => {});
    }

    if (data.type === 'INCOMING_CALL' || data.type === 'CALL' || data.callerId || data.callType) {
      const callerId = data.callerId || data.senderId || data.userId;
      const callType = data.callType || (data.type === 'VOICE_CALL' ? 'voice' : 'video');
      navigation.navigate('ChatRoom', {
        chatId: data.chatId,
        receiverId: callerId,
        userId: callerId,
        autoStartCall: true,
        callType: callType,
        isIncomingCall: true,
      });
      return;
    }

    if (data.type === 'CHAT' && (data.senderId || data.chatId)) {
      navigation.navigate('ChatRoom', {
        chatId: data.chatId,
        receiverId: data.senderId,
        userId: data.senderId,
      });
      return;
    }

    if (data.type === 'RIDER_ONLINE_STATUS' || data.targetScreen === 'DeliveryRiderHome' || data.targetScreen === 'DeliveryRiderHomeScreen') {
      navigation.navigate('DeliveryRiderHomeScreen', { initialTab: 'feed', ts: Date.now() });
      return;
    }

    const targetOrderId = data.orderId || data.bookingId || data.rideId;
    const targetRole = String(data.role || '').toLowerCase();
    if (targetOrderId) {
      if (targetRole === 'supplier' || targetRole === 'seller_partner' || data.type === 'NEW_ORDER') {
        navigation.navigate('RiderHomeScreen', { openOrderId: String(targetOrderId), ts: Date.now() });
      } else if (targetRole === 'rider' || targetRole === 'delivery' || targetRole === 'delivery_partner' || data.type === 'DELIVERY_REQUEST') {
        navigation.navigate('DeliveryRiderHomeScreen', { initialTab: 'feed', openOrderId: String(targetOrderId), ts: Date.now() });
      } else {
        navigation.navigate('SingleOrderStatus', { bookingId: String(targetOrderId), orderId: String(targetOrderId) });
      }
      return;
    }

    navigation.navigate('Notifications');
  }

  async displayLocalNotification(remoteMessage: any) {
    try {
      if (!remoteMessage) return;
      const { notification, data } = remoteMessage;

      if (data?.type === 'INCOMING_CALL' || data?.callType || data?.callerId) {
        return;
      }

      const audioSpec = this.mapEventToAudioSpec(data);

      if (audioSpec.shouldStopLoop) {
        await this.stopSupplierLoopAlert();
      }

      if (this.markEventSeen(data?.eventId)) {
        return;
      }

      const isForegroundActive = AppState.currentState === 'active';

      if (audioSpec.isSupplierLoop) {
        await this.startSupplierLoopAlert(
          data,
          notification?.title || data?.title || '🛍️ New Order Received!',
          notification?.body || data?.body || 'Open app and tap Accept or Reject.'
        );
        return;
      }

      // Foreground playback: play dedicated 2-3s crisp alert (or looping delivery ringtone) once cleanly
      if (isForegroundActive) {
        if (audioSpec.soundKey === 'delivery') {
          SoundService.playIncomingOrderAlert('delivery');
        } else {
          SoundService.playEventTune(audioSpec.soundKey, {
            stopActiveLoop: audioSpec.shouldStopLoop,
          });
        }
      }

      await this.ensureChannels();

      const channelId = audioSpec.channelId || 'order_update_channel_v1';
      const sound = audioSpec.androidSound || 'order_update_tone';
      const isUrgentRequest = audioSpec.isUrgentRequest || data?.fullScreen === 'true';

      if (isUrgentRequest) {
        await this.savePendingNavigationData(data);
      }

      await notifee.displayNotification({
        id: data?.eventId ? String(data.eventId) : undefined,
        title: notification?.title || data?.title || 'Ride Hub Update',
        body: notification?.body || data?.body || '',
        data: data || {},
        android: {
          channelId: isForegroundActive ? 'order_updates_channel_v1' : channelId,
          importance: AndroidImportance.HIGH,
          ...(isForegroundActive ? { sound: undefined } : { sound }),
          ...(isUrgentRequest ? {
            category: AndroidCategory.CALL,
            fullScreenAction: {
              id: 'default',
              launchActivity: 'default',
            },
          } : {}),
          pressAction: {
            id: 'default',
            launchActivity: 'default',
          },
        },
      });
    } catch (err) {
      console.log('Error displaying local notification:', err);
    }
  }
}

export default new PushNotificationService();


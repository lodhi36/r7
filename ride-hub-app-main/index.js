/**
 * @format
 */
import 'react-native-gesture-handler';
import { AppRegistry, LogBox } from 'react-native';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import notifee, { EventType } from '@notifee/react-native';
import PushNotificationService from './src/services/PushNotificationService';
import SoundService from './src/services/SoundService';
import App from './App';

// Register persistent Notifee foreground service for non-stop supplier order ringtone in background/killed state
notifee.registerForegroundService(() => {
  return new Promise(() => {
    try {
      SoundService.playIncomingOrderAlert('supplier');
    } catch (_) {}
  });
});

setBackgroundMessageHandler(getMessaging(), async remoteMessage => {
  const audioSpec = PushNotificationService.mapEventToAudioSpec(remoteMessage?.data || {});
  if (audioSpec.shouldStopLoop) {
    await PushNotificationService.stopSupplierLoopAlert();
  }
  // Display Notifee notification / start supplier foreground loop service for data-only or supplier loop payloads
  if (!remoteMessage?.notification || audioSpec.isSupplierLoop) {
    await PushNotificationService.displayLocalNotification(remoteMessage);
  }
});

notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.PRESS && detail?.notification?.data) {
    await PushNotificationService.savePendingNavigationData(detail.notification.data);
  }
});

import { name as appName } from './app.json';

// Ignore promise rejection yellow/red boxes in developer mode
LogBox.ignoreLogs([
  'Possible Unhandled Promise Rejection',
  'Unhandled promise rejection',
]);

// Intercept and handle all promise rejections globally
try {
  const tracking = require('promise/setimmediate/rejection-tracking');
  tracking.enable({
    allRejections: true,
    onUnhandled: (id, error) => {
      console.warn('[Global Unhandled Promise Rejection Caught]:', error);
    },
    onHandled: () => {},
  });
} catch (e) {
  console.log('Global promise rejection tracking registration failed:', e.message);
}

AppRegistry.registerComponent(appName, () => App);

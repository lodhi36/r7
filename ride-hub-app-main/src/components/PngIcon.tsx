import React from 'react';
import { Image } from 'react-native';
import Svg, { Path, Circle, Line } from 'react-native-svg';

const ICON_MAP: Record<string, any> = {
  // Map controls
  'add': require('../assets/icons/zoom_in.png'),
  'remove': require('../assets/icons/zoom_out.png'),
  'location': require('../assets/icons/locate_me.png'),
  'navigate-sharp': require('../assets/icons/recenter.png'),
  'scan-outline': require('../assets/icons/route.png'),
  'play-circle-outline': require('../assets/icons/simulate.png'),

  // General controls
  'arrow-back': require('../assets/icons/arrow_back.png'),
  'arrow-forward': require('../assets/icons/arrow_forward.png'),
  'checkmark': require('../assets/icons/checkmark.png'),
  'close': require('../assets/icons/close.png'),
  'person': require('../assets/icons/person.png'),
  'settings': require('../assets/icons/settings.png'),
  'search': require('../assets/icons/search.png'),
  'search-outline': require('../assets/icons/search.png'),
  'home': require('../assets/icons/home.png'),
  'home-outline': require('../assets/icons/home.png'),
  'wallet': require('../assets/icons/wallet.png'),
  'wallet-outline': require('../assets/icons/wallet.png'),
  'clipboard-outline': require('../assets/icons/clipboard.png'),
  'chevron-forward': require('../assets/icons/chevron_right.png'),
  'chevron-down': require('../assets/icons/chevron_down.png'),
  'notifications-outline': require('../assets/icons/notifications.png'),
  'notifications-off-outline': require('../assets/icons/notifications.png'),
  'notifications-off': require('../assets/icons/notifications.png'),
  'notifications': require('../assets/icons/notifications.png'),
  'briefcase': require('../assets/icons/briefcase.png'),
  'briefcase-outline': require('../assets/icons/briefcase.png'),
  'card': require('../assets/icons/card.png'),
  'card-outline': require('../assets/icons/card.png'),
  'card-account-details-outline': require('../assets/icons/card.png'),
  'cash-outline': require('../assets/icons/cash.png'),
  'cash-check': require('../assets/icons/cash.png'),
  'cash-remove': require('../assets/icons/cash.png'),
  'currency-inr': require('../assets/icons/rupee.png'),
  'clipboard-text-outline': require('../assets/icons/clipboard.png'),
  'clock-outline': require('../assets/icons/clock.png'),
  'time-outline': require('../assets/icons/clock.png'),
  'close-circle': require('../assets/icons/close.png'),
  'close-circle-outline': require('../assets/icons/close.png'),
  'chatbubble': require('../assets/icons/chatbubble.png'),
  'call': require('../assets/icons/call.png'),
  'camera': require('../assets/icons/camera.png'),
  'camera-off-outline': require('../assets/icons/camera.png'),
  'videocam': require('../assets/icons/camera.png'),
  'mic': require('../assets/icons/mic.png'),
  'speaker': require('../assets/icons/speaker.png'),
  'moped': require('../assets/icons/motorbike.png'),
  'motorbike': require('../assets/icons/motorbike.png'),
  'bike': require('../banner/bike.png'),
  'scooter': require('../banner/bike.png'),
  'shield-check': require('../assets/icons/shield.png'),
  'shield-checkmark': require('../assets/icons/shield.png'),
  'shield-checkmark-outline': require('../assets/icons/shield.png'),
  'star-outline': require('../assets/icons/star.png'),
  'star': require('../assets/icons/star.png'),
  'chart-bar': require('../assets/icons/chart.png'),
  'bank-outline': require('../assets/icons/bank.png'),
  'headset': require('../assets/icons/headset.png'),
  'headset-outline': require('../assets/icons/headset.png'),
  'filter-variant': require('../assets/icons/filter.png'),
  'filter': require('../assets/icons/filter.png'),
  'gift': require('../assets/icons/gift.png'),
  'gift-outline': require('../assets/icons/gift.png'),
  'calculator': require('../assets/icons/calculator.png'),
  'calendar-check': require('../assets/icons/calendar.png'),
  'pencil': require('../assets/icons/pencil.png'),
  'people': require('../assets/icons/people.png'),
  'people-outline': require('../assets/icons/people.png'),
  'alert-circle-outline': require('../assets/icons/info.png'),
  'information-circle': require('../assets/icons/info.png'),
  'info': require('../assets/icons/info.png'),
  'info-outline': require('../assets/icons/info.png'),
  'navigation': require('../assets/icons/recenter.png'),
  'direction': require('../assets/icons/recenter.png'),
  'help-circle-outline': require('../assets/icons/info.png'),
  'lock-closed': require('../assets/icons/lock.png'),
  'log-out-outline': require('../assets/icons/logout.png'),
  'qr-code-outline': require('../assets/icons/qr_code.png'),
  'radio-button-on': require('../assets/icons/radio.png'),
  'radio-outline': require('../assets/icons/radio.png'),
  'receipt-outline': require('../assets/icons/receipt.png'),
  'snow-outline': require('../assets/icons/snow.png'),
  
  // Extra backups & standard aliases
  'locate': require('../assets/icons/locate_me.png'),
  'time': require('../assets/icons/clock.png'),
  'layers': require('../assets/icons/route.png'),
  'compass': require('../assets/icons/recenter.png'),
  'business': require('../assets/icons/briefcase.png'),
  'bicycle': require('../assets/icons/motorbike.png'),
  'chatbubble-ellipses': require('../assets/icons/chatbubble.png'),
  'restaurant': require('../assets/icons/briefcase.png'),
  'timer-outline': require('../assets/icons/clock.png'),
  'warning': require('../assets/icons/info.png'),
  'alert-circle': require('../assets/icons/info.png'),
  'print': require('../assets/icons/clipboard.png'),
  'document-text': require('../assets/icons/clipboard.png'),
  'bookmark': require('../assets/icons/star.png'),
  'pricetag': require('../assets/icons/gift.png'),
  'pricetag-outline': require('../assets/icons/gift.png'),
  'call-outline': require('../assets/icons/call.png'),
  'cube': require('../assets/icons/briefcase.png'),
  'cube-outline': require('../assets/icons/briefcase.png'),
  'key': require('../assets/icons/lock.png'),
  'moon': require('../assets/icons/snow.png'),
  'trash-outline': require('../assets/icons/close.png'),
  'trash': require('../assets/icons/close.png'),
  'checkmark-done': require('../assets/icons/checkmark.png'),
  'checkmark-circle': require('../assets/icons/checkmark.png'),
  'checkmark-circle-outline': require('../assets/icons/checkmark.png'),
  'person-circle': require('../assets/icons/person.png'),
  'person-circle-outline': require('../assets/icons/person.png'),
  'person-outline': require('../assets/icons/person.png'),
  'business-outline': require('../assets/icons/briefcase.png'),
  'storefront': require('../assets/icons/briefcase.png'),
  'storefront-outline': require('../assets/icons/briefcase.png'),
  'refresh': require('../assets/icons/recenter.png'),
  'refresh-outline': require('../assets/icons/recenter.png'),
  'location-outline': require('../assets/icons/locate_me.png'),
  'calendar-outline': require('../assets/icons/calendar.png'),
  'calendar': require('../assets/icons/calendar.png'),
  'flash': require('../assets/icons/star.png'),
  'flash-outline': require('../assets/icons/star.png'),
  'images': require('../assets/icons/camera.png'),
  'images-outline': require('../assets/icons/camera.png'),
  'image': require('../assets/icons/camera.png'),
  'image-outline': require('../assets/icons/camera.png'),
  'heart': require('../assets/icons/heart_filled.png'),
  'heart-outline': require('../assets/icons/best_wishlist.png'),
  'share-social': require('../assets/icons/best_share.png'),
  'share-social-outline': require('../assets/icons/best_share.png'),
  'share': require('../assets/icons/best_share.png'),
  'share-outline': require('../assets/icons/best_share.png'),
  'cart': require('../assets/icons/best_cart.png'),
  'cart-outline': require('../assets/icons/best_cart.png'),
  'keyboard-arrow-down': require('../assets/icons/chevron_down.png'),
  'location-pin': require('../assets/icons/locate_me.png'),
  'location-sharp': require('../assets/icons/locate_me.png'),
  'map-marker-radius': require('../assets/icons/locate_me.png'),
  'map-outline': require('../assets/icons/route.png'),
  'navigate-outline': require('../assets/icons/recenter.png'),
  'restaurant-outline': require('../assets/icons/briefcase.png'),
  'lock-closed-outline': require('../assets/icons/lock.png'),
  'information-circle-outline': require('../assets/icons/info.png'),
  'receipt': require('../assets/icons/receipt.png'),

  // Missing mapped icons that were falling back to dummy settings.png
  'send': require('../assets/icons/arrow_forward.png'),
  'check-circle': require('../assets/icons/checkmark.png'),
  'create': require('../assets/icons/pencil.png'),
  'mail': require('../assets/icons/contact.png'),
  'globe': require('../assets/icons/route.png'),
  'log-out': require('../assets/icons/logout.png'),
  'bag-handle-outline': require('../assets/icons/best_cart.png'),
  'navigate-circle': require('../assets/icons/recenter.png'),
  'chatbubble-outline': require('../assets/icons/chatbubble.png'),
  'menu': require('../assets/icons/menu.png'),
  'help': require('../assets/icons/help.png'),
  'security': require('../assets/icons/security.png'),
  'privacy': require('../assets/icons/privacy.png'),
  'terms': require('../assets/icons/terms.png'),
  'faq': require('../assets/icons/faq.png'),
  'report': require('../assets/icons/report.png'),
  'bill-invoice': require('../assets/icons/bill_invoice_icon.png'),
  'bill-printer': require('../assets/icons/bill_printer_icon.png'),
  'bill-share': require('../assets/icons/bill_share_icon.png'),
  'help-support': require('../assets/icons/help_support_icon.png'),
  'help-cannot-deliver': require('../assets/icons/help_cannot_deliver_icon.png'),
  'help-store-late': require('../assets/icons/help_store_late_icon.png'),
  'help-otp-lock': require('../assets/icons/help_otp_lock_icon.png'),
  'help-store-closed': require('../assets/icons/help_store_closed_icon.png'),
  'help-map-find': require('../assets/icons/help_map_find_icon.png'),
  'help-call-customer': require('../assets/icons/help_call_customer_icon.png'),
  'help-cancel-order': require('../assets/icons/help_cancel_order_icon.png'),
  'help-health-sos': require('../assets/icons/help_health_sos_icon.png'),
  'bicycle-outline': require('../banner/bike.png'),
  'medkit-outline': require('../assets/icons/help_health_sos_icon.png'),
  'warning-outline': require('../assets/icons/help_cannot_deliver_icon.png'),
  'checkmark-done-outline': require('../assets/icons/checkmark.png'),
};

const FULL_COLOR_ICON_NAMES = new Set([
  'bill-invoice',
  'bill-printer',
  'bill-share',
  'help-support',
  'help-cannot-deliver',
  'help-store-late',
  'help-otp-lock',
  'help-store-closed',
  'help-map-find',
  'help-call-customer',
  'help-cancel-order',
  'help-health-sos',
  'medkit-outline',
  'warning-outline',
]);

interface PngIconProps {
  name: string;
  size?: number;
  color?: string;
  style?: any;
}

export const PngIcon = ({ name, size = 24, color = '#000', style }: PngIconProps) => {
  if (name === 'eye' || name === 'eye-outline') {
    return (
      <Svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={style}
      >
        <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <Circle cx="12" cy="12" r={3} />
      </Svg>
    );
  }
  if (name === 'eye-off' || name === 'eye-off-outline') {
    return (
      <Svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={style}
      >
        <Path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <Line x1="1" y1="1" x2="23" y2="23" />
      </Svg>
    );
  }
  const source = ICON_MAP[name] || require('../assets/icons/settings.png');
  const isFullColor = FULL_COLOR_ICON_NAMES.has(name);
  return (
    <Image 
      source={source} 
      style={[{ width: size, height: size }, !isFullColor && { tintColor: color }, style]} 
      resizeMode="contain"
    />
  );
};

export default PngIcon;

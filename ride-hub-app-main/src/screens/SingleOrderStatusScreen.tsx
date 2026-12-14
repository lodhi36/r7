import { LottieAnimation } from '../components/LottieAnimation';
import React, { useState, useEffect, useRef, useMemo, useContext, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Linking,
  Alert,
  Dimensions,
  ActivityIndicator,
  Image,
  ScrollView,
  Modal,
  BackHandler,
  Animated,
  Easing,
  TextInput,
  Platform,
} from 'react-native';
import WebView from 'react-native-webview';
const WebViewComponent = WebView as any;
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from '../components/PngIcon';
import { useSocket } from '../context/SocketContext';
import { AuthContext } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getOlaMapsTileUrl } from '../services/olaMapsService';
import { BASE_URL, LOCAL_URL, resolveUploadUrl } from '../config/apiConfig';
import api, { UPLOADS_URL } from '../services/api';
import {
  resolveCategoryName,
  getCategoryPlaceholderImage,
  getCategoryLabel,
  getCategoryTotalLabel,
  getCategoryOrderTerminology,
} from '../utils/categoryHelper';
import { bikeBase64, customerBase64, storeBase64 } from '../banner/base64_images';
import { useAppLanguage } from '../context/LanguageContext';
import { reverseGeocodeCoords, getPermanentCustomerAddress } from '../services/LocationAddressService';
import BillPrintModal from '../components/BillPrintModal';

// Helper to sanitize uploaded image URLs with current backend host IP (10.54.190.85)
const resolveSanitizedImageUrl = (url: string | null | undefined): string => {
  if (!url || typeof url !== 'string') return '';
  let clean = url.trim();
  if (!clean || clean === 'undefined' || clean === 'null') return '';
  clean = clean.replace(/https?:\/\/(?:\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}|localhost|10\.0\.2\.2):\d+/i, LOCAL_URL);
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:')) {
    return clean;
  }
  const rel = clean.replace(/^\/+/, '');
  if (rel.startsWith('uploads/')) {
    return `${LOCAL_URL}/${rel}`;
  }
  return `${UPLOADS_URL}/${rel}`;
};

const { width, height } = Dimensions.get('window');
const SCREEN_WIDTH = width;
const SCREEN_HEIGHT = height;
const EXPANDED_VIDEO_HEIGHT = Math.round(SCREEN_HEIGHT * 0.48);

interface SingleOrderStatusScreenProps {
  route: any;
  navigation: any;
}

let _cachedLiveTrackingMedia: any = null;

export const SingleOrderStatusScreen: React.FC<SingleOrderStatusScreenProps> = ({ route, navigation }) => {
  const { user } = useContext(AuthContext);
  const { isDark, currentColors } = useTheme();
  const { socket } = useSocket();
  const { t, language, isHindi } = useAppLanguage();

  const initialRide = route.params?.ride || route.params?.activeFoodOrder || route.params?.order || {};
  const bookingId =
    route.params?.bookingId ||
    route.params?.rideId ||
    initialRide.bookingId ||
    initialRide.rideId ||
    initialRide._id ||
    initialRide.id;

  // Real Order State
  const [order, setOrder] = useState<any>(initialRide);
  const [loading, setLoading] = useState<boolean>(!initialRide?.status);
  const [status, setStatus] = useState<string>(initialRide.status || 'RINGING');
  const [customerPickupOtp, setCustomerPickupOtp] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<boolean>(false);
  const [cancelModalVisible, setCancelModalVisible] = useState<boolean>(false);
  const [cancelReason, setCancelReason] = useState<string>('Change of plans');
  const cancellationReturnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [helpModalVisible, setHelpModalVisible] = useState<boolean>(false);
  const [mapModalVisible, setMapModalVisible] = useState<boolean>(false);
  const [billModalVisible, setBillModalVisible] = useState<boolean>(false);
  const mapWebViewRef = useRef<any>(null);
  const latestRiderLocRef = useRef<{ latitude: number; longitude: number } | null>(null);
  const [liveStoreProfile, setLiveStoreProfile] = useState<any>(null);
  const [adminLiveTrackingMedia, setAdminLiveTrackingMedia] = useState<any>(_cachedLiveTrackingMedia);

  const navigateHomeAfterCancellation = useCallback((targetHome: string, params?: any) => {
    if (cancellationReturnTimerRef.current) return;
    cancellationReturnTimerRef.current = setTimeout(() => {
      cancellationReturnTimerRef.current = null;
      if (navigation.reset) {
        navigation.reset({
          index: 0,
          routes: [{ name: targetHome, ...(params ? { params } : {}) }],
        });
      } else {
        navigation.navigate(targetHome, params);
      }
    }, 1500);
  }, [navigation]);

  useEffect(() => () => {
    if (cancellationReturnTimerRef.current) clearTimeout(cancellationReturnTimerRef.current);
  }, []);

  // Real-time socket listener for admin uploaded live tracking media
  useEffect(() => {
    if (!socket) return;
    const onScreenMediaUpdate = (data: any) => {
      if (data?.screenId === 'LIVE_TRACKING') {
        const rawUrl = data.lottieUrl || (data.currentMediaType === 'LOTTIE' ? data.mediaUrl : null);
        if (rawUrl) {
          const nextMedia = {
            lottieUrl: rawUrl,
            speed: data.lottieConfig?.speed || 1.0,
            loop: data.lottieConfig?.loop !== false,
            autoplay: data.lottieConfig?.autoplay !== false,
          };
          _cachedLiveTrackingMedia = nextMedia;
          setAdminLiveTrackingMedia(nextMedia);
        }
      }
    };
    socket.on('screen_media_updated', onScreenMediaUpdate);
    return () => {
      socket.off('screen_media_updated', onScreenMediaUpdate);
    };
  }, [socket]);

  // Fetch live tracking media safely if configured by admin
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const res = await api.get('/screen-media/LIVE_TRACKING');
        if (isMounted && res.data?.success && res.data?.screen) {
          const sc = res.data.screen;
          if (sc.isActive && (sc.lottieUrl || sc.imageUrl || sc.mediaUrl)) {
            const nextMedia = {
              lottieUrl: sc.lottieUrl || (sc.currentMediaType === 'LOTTIE' ? sc.mediaUrl : null),
              imageUrl: sc.imageUrl || (sc.currentMediaType === 'IMAGE' ? sc.mediaUrl : null),
              speed: sc.lottieConfig?.speed || 1.0,
              loop: sc.lottieConfig?.loop !== false,
              autoplay: sc.lottieConfig?.autoplay !== false,
            };
            _cachedLiveTrackingMedia = nextMedia;
            setAdminLiveTrackingMedia((prev: any) =>
              prev && prev.lottieUrl === nextMedia.lottieUrl && prev.imageUrl === nextMedia.imageUrl
                ? prev
                : nextMedia
            );
          }
        }
      } catch (_) { }
    })();
    return () => { isMounted = false; };
  }, []);

  // ── Rating Flow State ──
  const [ratingTarget, setRatingTarget] = useState<'restaurant' | 'rider'>('restaurant');
  const [restaurantStars, setRestaurantStars] = useState<number>(0);
  const [riderStars, setRiderStars] = useState<number>(0);
  const [restaurantFeedback, setRestaurantFeedback] = useState<string>('');
  const [riderFeedback, setRiderFeedback] = useState<string>('');
  const [submittingRating, setSubmittingRating] = useState<boolean>(false);
  const [restaurantRated, setRestaurantRated] = useState<boolean>(false);
  const [riderRated, setRiderRated] = useState<boolean>(false);

  // Subtle pulsing animation for current active timeline step indicator
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseGlowAnim = useRef(new Animated.Value(0.4)).current;

  // Collapsible Background Video Scroll Animation
  const scrollY = useRef(new Animated.Value(0)).current;

  const videoScale = scrollY.interpolate({
    inputRange: [-160, 0],
    outputRange: [1.35, 1],
    extrapolateRight: 'clamp',
  });

  const videoTranslateY = scrollY.interpolate({
    inputRange: [-160, 0, EXPANDED_VIDEO_HEIGHT],
    outputRange: [0, 0, -EXPANDED_VIDEO_HEIGHT * 0.75],
    extrapolate: 'clamp',
  });

  const videoOpacity = scrollY.interpolate({
    inputRange: [0, EXPANDED_VIDEO_HEIGHT * 0.65, EXPANDED_VIDEO_HEIGHT],
    outputRange: [1, 0.4, 0],
    extrapolate: 'clamp',
  });

  // Smoothly hide back & help icons on scroll up
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 40, 90],
    outputRange: [1, 0.3, 0],
    extrapolate: 'clamp',
  });

  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, 90],
    outputRange: [0, -25],
    extrapolate: 'clamp',
  });

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(pulseGlowAnim, {
            toValue: 0.1,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseGlowAnim, {
            toValue: 0.45,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [pulseAnim, pulseGlowAnim]);

  const bgVideoRef = useRef<any>(null);

  // Decoupled Video Lifecycle: Pause background video when Map modal is open to give 100% GPU to Live GPS Map
  useEffect(() => {
    if (mapModalVisible) {
      bgVideoRef.current?.injectJavaScript('var v=document.getElementById("bgvid"); if(v) v.pause(); true;');
    } else {
      bgVideoRef.current?.injectJavaScript('var v=document.getElementById("bgvid"); if(v) v.play().catch(function(){}); true;');
    }
  }, [mapModalVisible]);

  // Pause video on screen blur / navigate away; resume on focus
  useFocusEffect(
    useCallback(() => {
      bgVideoRef.current?.injectJavaScript('var v=document.getElementById("bgvid"); if(v) v.play().catch(function(){}); true;');
      return () => {
        bgVideoRef.current?.injectJavaScript('var v=document.getElementById("bgvid"); if(v) v.pause(); true;');
      };
    }, [])
  );

  useEffect(() => {
    const pOrder = route.params?.ride || route.params?.activeFoodOrder || route.params?.order;
    if (pOrder) {
      setOrder(pOrder);
      if (pOrder.status) {
        setStatus(pOrder.status.toUpperCase());
      }
    }
  }, [route.params]);

  // Fetch Authoritative Real Restaurant Profile from MongoDB
  useEffect(() => {
    const storeId = order.supplierId || order.restaurantId || order.partnerId || order.sellerId || route.params?.restaurantId || order.providerId;
    if (!storeId || storeId === 'undefined' || storeId === 'null') return;

    let isMounted = true;
    const fetchStore = async () => {
      try {
        const res = await api.get(`/profile/${storeId}`).catch(() => null);
        if (isMounted && res?.data?.success && res.data.profile) {
          setLiveStoreProfile(res.data.profile);
        } else {
          const availRes = await api.get(`/profile/restaurant-availability/${storeId}`).catch(() => null);
          if (isMounted && availRes?.data?.success) {
            setLiveStoreProfile(availRes.data);
          }
        }
      } catch (e) { }
    };
    fetchStore();
    return () => { isMounted = false; };
  }, [order.supplierId, order.restaurantId, order.partnerId, order.sellerId, order.providerId]);

  // Helper to extract clean Rider Profile from any backend payload or order object
  const extractRiderFromData = (rawData: any) => {
    if (!rawData) return null;
    const baseAccepted =
      rawData.acceptedBy && (rawData.acceptedBy.riderId || rawData.acceptedBy._id || rawData.acceptedBy.id)
        ? rawData.acceptedBy
        : null;
    const base = rawData.rider || baseAccepted;
    if (base) {
      return {
        _id: String(base._id || base.id || base.riderId || rawData.riderId || rawData.assignedRiderId || ''),
        id: String(base.id || base._id || base.riderId || rawData.riderId || rawData.assignedRiderId || ''),
        riderId: String(base.riderId || base._id || base.id || rawData.riderId || rawData.assignedRiderId || ''),
        name: base.name || rawData.riderName || rawData.driverName || 'Delivery Partner',
        phone: base.phone || base.phoneNumber || rawData.riderPhone || rawData.driverPhone || '',
        phoneNumber: base.phoneNumber || base.phone || rawData.riderPhone || rawData.driverPhone || '',
        photo: base.photo || base.profilePicture || rawData.riderPhoto || null,
        profilePicture: base.profilePicture || base.photo || rawData.riderPhoto || null,
        vehicleNumber: base.vehicleNumber || rawData.riderVehicleNumber || '',
        vehicleType: base.vehicleType || rawData.riderVehicleType || 'Bike',
        rating: Number(base.rating || rawData.riderRating || 4.9),
        location: base.location || (base.latitude && base.longitude ? { latitude: Number(base.latitude), longitude: Number(base.longitude) } : null),
      };
    }
    const rId = rawData.riderId || rawData.assignedRiderId;
    if (rId && String(rId) !== 'null' && String(rId) !== 'undefined') {
      return {
        _id: String(rId),
        id: String(rId),
        riderId: String(rId),
        name: rawData.riderName || rawData.driverName || 'Delivery Partner',
        phone: rawData.riderPhone || rawData.driverPhone || '',
        phoneNumber: rawData.riderPhone || rawData.driverPhone || '',
        photo: rawData.riderPhoto || null,
        profilePicture: rawData.riderPhoto || null,
        vehicleNumber: rawData.riderVehicleNumber || rawData.vehicleNumber || '',
        vehicleType: rawData.riderVehicleType || rawData.vehicleType || 'Bike',
        rating: Number(rawData.riderRating || 4.9),
        location: rawData.riderLocation || (rawData.riderLatitude && rawData.riderLongitude ? { latitude: Number(rawData.riderLatitude), longitude: Number(rawData.riderLongitude) } : null),
      };
    }
    return null;
  };

  // Rider Live State
  const [riderInfo, setRiderInfo] = useState<any>(() => extractRiderFromData(initialRide));
  const [isRiderInTraffic, setIsRiderInTraffic] = useState(false);
  const trafficTimerRef = useRef<{ lowSpeedSince: number | null }>({ lowSpeedSince: null });
  const [riderLocation, setRiderLocation] = useState<{ latitude: number; longitude: number } | null>(() => {
    const r = extractRiderFromData(initialRide);
    if (r?.location?.latitude && r?.location?.longitude) return r.location;
    if (initialRide.driverLat && initialRide.driverLon) return { latitude: Number(initialRide.driverLat), longitude: Number(initialRide.driverLon) };
    return null;
  });

  // Sync rider whenever order object updates
  useEffect(() => {
    const resolved = extractRiderFromData(order);
    if (resolved) {
      setRiderInfo(resolved);
      if (resolved.location) {
        setRiderLocation(resolved.location);
      }
    }
  }, [order]);

  // Fetch full rider profile from MongoDB if details need enrichment
  useEffect(() => {
    const targetRiderId = riderInfo?.riderId || riderInfo?._id || riderInfo?.id || order.riderId;
    if (!targetRiderId || targetRiderId === 'undefined' || targetRiderId === 'null') return;

    let isMounted = true;
    const fetchRiderProf = async () => {
      try {
        const res = await api.get(`/profile/${targetRiderId}`).catch(() => null);
        if (isMounted && res?.data?.success && res.data.profile) {
          const prof = res.data.profile;
          setRiderInfo((prev: any) => ({
            ...(prev || {}),
            _id: String(prof._id || targetRiderId),
            riderId: String(prof._id || targetRiderId),
            name: prof.name || prof.username || prev?.name || 'Delivery Partner',
            phone: prof.phoneNumber || prof.phone || prev?.phone || '',
            phoneNumber: prof.phoneNumber || prof.phone || prev?.phoneNumber || '',
            photo: prof.profilePicture || prof.avatar || prev?.photo || null,
            profilePicture: prof.profilePicture || prof.avatar || prev?.profilePicture || null,
            vehicleNumber: prof.vehicleNumber || prof.vehicle_number || prev?.vehicleNumber || '',
            vehicleType: prof.vehicleType || prev?.vehicleType || 'Bike',
            rating: Number(prof.rating || prev?.rating || 4.9),
          }));
          if (prof.latitude && prof.longitude) {
            setRiderLocation({
              latitude: Number(prof.latitude),
              longitude: Number(prof.longitude),
            });
          }
        }
      } catch (e) { }
    };
    fetchRiderProf();
    return () => { isMounted = false; };
  }, [riderInfo?.riderId, order.riderId]);

  // Back Button Handling: Safely navigate to DeliveryRiderHomeScreen or CustomerHomeScreen
  const handleBack = useCallback(() => {
    if (mapModalVisible) {
      setMapModalVisible(false);
      return true;
    }
    const roleStr = String(user?.role || route.params?.role || '').toLowerCase();
    if (roleStr === 'rider' || roleStr === 'delivery_partner' || roleStr === 'provider' || route.params?.isRider) {
      navigation.navigate('DeliveryRiderHomeScreen', {
        hasActiveTrip: true,
        activeRide: order,
        openDashboard: true,
      });
      return true;
    }
    if (navigation.reset) {
      navigation.reset({
        index: 0,
        routes: [{ name: 'CustomerHomeScreen' }],
      });
    } else {
      navigation.navigate('CustomerHomeScreen');
    }
    return true;
  }, [navigation, mapModalVisible, user?.role, route.params, order]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [handleBack]);

  // Fetch Full Order Details from Backend
  const fetchOrderDetails = async () => {
    if (!bookingId) return;
    try {
      let res = await api.get(`/bookings/${bookingId}`).catch(() => null);
      if (!res || !res.data?.success) {
        res = await api.get(`/rides/${bookingId}`).catch(() => null);
      }
      if (res && res.data) {
        const rawData = res.data.booking || res.data.ride || res.data.data || res.data;
        if (rawData) {
          setOrder(rawData);
          if (rawData.status) {
            setStatus(rawData.status.toUpperCase());
          }
          const parsedR = extractRiderFromData(rawData);
          if (parsedR) {
            setRiderInfo(parsedR);
            if (parsedR.location) {
              setRiderLocation(parsedR.location);
            }
          }
        }
      }
    } catch (e: any) {
      console.log('[SingleOrderStatus] Fetch error:', e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderDetails();
    const interval = setInterval(fetchOrderDetails, 60000); // 60s passive backup
    return () => clearInterval(interval);
  }, [bookingId]);

  useEffect(() => {
    const normalized = String(status || order?.status || '').toUpperCase();
    if (!['FOOD_READY', 'READY', 'READY_FOR_PICKUP', 'PACKED'].includes(normalized) || !bookingId) {
      setCustomerPickupOtp(null);
      return;
    }
    let cancelled = false;
    api.get(`/bookings/${encodeURIComponent(String(bookingId))}/pickup-otp`)
      .then((res) => {
        if (!cancelled && res.data?.visible && /^\d{4}$/.test(String(res.data.pickupOtp))) {
          setCustomerPickupOtp(String(res.data.pickupOtp));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [bookingId, status, order?.status]);

  // Realtime Socket Listeners
  useEffect(() => {
    if (!socket || !bookingId) return;

    const bIdStr = String(bookingId);
    const joinOrderRooms = () => {
      socket.emit('join_order_room', { orderId: bIdStr });
      socket.emit('join_booking_room', { bookingId: bIdStr });
    };
    joinOrderRooms();

    const handleSocketReconnect = () => {
      joinOrderRooms();
      fetchOrderDetails();
    };

    const handleStatusUpdate = (data: any) => {
      if (!data) return;
      const eventIds = [
        data.bookingId, data.rideId, data.orderId, data._id, data.id,
        data.booking?.bookingId, data.booking?.rideId, data.booking?.orderId, data.booking?._id, data.booking?.id,
      ].filter(Boolean).map(String);
      if (eventIds.length > 0 && !eventIds.some((id) =>
        id === bIdStr || id.endsWith(bIdStr) || bIdStr.endsWith(id)
      )) return;

      const incomingStatus = data.status || data.booking?.status;
      console.log('⚡ [SingleOrderStatus] Status update event received:', incomingStatus);
      if (/^\d{4}$/.test(String(data?.pickupOtp || ''))) {
        setCustomerPickupOtp(String(data.pickupOtp));
      }
      if (incomingStatus) {
        const nextSt = String(incomingStatus).toUpperCase();
        if (nextSt.includes('CANCEL') || nextSt === 'RESTAURANT_DECLINED' || nextSt === 'DECLINED' || nextSt === 'NO_RESPONSE') {
          handleCancelled(data);
          return;
        }
        setStatus((prevSt: string) => {
          if (prevSt === 'CANCELLED' && nextSt !== 'CANCELLED') {
            console.log(`🛡️ [SingleOrderStatus] Blocked stale status "${nextSt}" on CANCELLED order.`);
            return prevSt;
          }
          return nextSt;
        });
        setOrder((prev: any) => {
          if (prev?.status === 'CANCELLED' && nextSt !== 'CANCELLED') return prev;
          return {
            ...(prev || {}),
            ...(data.booking && typeof data.booking === 'object' ? data.booking : data),
            status: nextSt,
          };
        });

        // Inform Leaflet map immediately of status transition and route
        if (mapWebViewRef.current) {
          const isPk = Boolean(nextSt === 'OUT_FOR_DELIVERY' || nextSt === 'IN_TRANSIT' || nextSt === 'PICKED_UP');
          const isSuppAcc = Boolean(nextSt === 'RESTAURANT_ACCEPTED' || nextSt === 'PREPARING' || nextSt === 'FOOD_READY' || nextSt === 'ACCEPTED');
          mapWebViewRef.current.injectJavaScript(`
            if (window.setPickedUpStatus) {
              window.setPickedUpStatus(${isPk});
            }
            if (${isSuppAcc} && window.updateSupplierAcceptedRoute) {
              window.updateSupplierAcceptedRoute(${storeCoords.latitude}, ${storeCoords.longitude}, ${customerCoords.latitude}, ${customerCoords.longitude});
            }
            true;
          `);
        }
      }
      const parsedR = extractRiderFromData(data) || extractRiderFromData(data.booking);
      if (parsedR) {
        setRiderInfo(parsedR);
      }
      const lat = Number(data.riderLocation?.latitude || data.latitude || (parsedR?.location?.latitude) || 0);
      const lon = Number(data.riderLocation?.longitude || data.longitude || (parsedR?.location?.longitude) || 0);
      if (lat > 0 && lon > 0) {
        latestRiderLocRef.current = { latitude: lat, longitude: lon };
        setRiderLocation({ latitude: lat, longitude: lon });
        if (mapWebViewRef.current) {
          mapWebViewRef.current.injectJavaScript(`
            if (window.updateRiderLiveGPS) {
              window.updateRiderLiveGPS(${lat}, ${lon}, 0);
            }
            true;
          `);
        }
      }
      // Re-fetch to guarantee complete fresh state
      fetchOrderDetails();
    };

    const handleRiderLocation = (data: any) => {
      if (!data) return;
      const targetId = String(data.bookingId || data.rideId || data.orderId || '');
      const incomingRiderId = String(data.riderId || data.providerId || '');
      const currentRiderId = String(riderInfo?.riderId || riderInfo?._id || order.riderId || '');

      if (targetId && bIdStr && targetId !== bIdStr) return;
      if (incomingRiderId && currentRiderId && incomingRiderId !== currentRiderId) return;

      console.log('📍 [SingleOrderStatus] Live Rider Location Update:', data);
      const lat = Number(data.location?.latitude || data.latitude || data.driverLat || 0);
      const lon = Number(data.location?.longitude || data.longitude || data.driverLon || 0);
      const heading = Number(data.heading || 0);

      if (lat > 0 && lon > 0) {
        latestRiderLocRef.current = { latitude: lat, longitude: lon };
        setRiderLocation({
          latitude: lat,
          longitude: lon,
        });

        // ⚡ ZERO-FLICKER 60FPS LIVE MARKER GLIDE:
        if (mapWebViewRef.current) {
          mapWebViewRef.current.injectJavaScript(`
            if (window.updateRiderLiveGPS) {
              window.updateRiderLiveGPS(${lat}, ${lon}, ${heading});
            }
            true;
          `);
        }
      }
    };

    const handleRiderAssigned = (data: any) => {
      if (!data) return;
      const incomingIds = [data.bookingId, data.rideId, data.orderId, data._id, data.booking?.bookingId, data.booking?._id]
        .filter(Boolean)
        .map(String);
      const myIds = [bIdStr, order?.bookingId, order?._id, order?.rideId].filter(Boolean).map(String);
      if (incomingIds.length > 0 && myIds.length > 0 && !incomingIds.some((id) => myIds.includes(id))) return;

      console.log('🛵 [SingleOrderStatus] Rider assigned event received:', data);
      const parsedRider = extractRiderFromData(data) || extractRiderFromData(data.booking);
      if (parsedRider) {
        setRiderInfo(parsedRider);
      }
      const lat = Number(data.riderLocation?.latitude || data.latitude || (parsedRider?.location?.latitude) || 0);
      const lon = Number(data.riderLocation?.longitude || data.longitude || (parsedRider?.location?.longitude) || 0);
      if (lat > 0 && lon > 0) {
        latestRiderLocRef.current = { latitude: lat, longitude: lon };
        setRiderLocation({ latitude: lat, longitude: lon });
        if (mapWebViewRef.current) {
          mapWebViewRef.current.injectJavaScript(`
            if (window.updateRiderLiveGPS) {
              window.updateRiderLiveGPS(${lat}, ${lon}, 0);
            }
            true;
          `);
        }
      }
      const incomingStatus = data.status || data.booking?.status;
      if (incomingStatus) {
        const up = String(incomingStatus).toUpperCase();
        if (up.includes('CANCEL') || up === 'RESTAURANT_DECLINED') {
          handleCancelled(data);
          return;
        }
        setStatus((prev: string) => prev === 'CANCELLED' ? prev : up);
        setOrder((prev: any) => {
          if (prev?.status === 'CANCELLED' && up !== 'CANCELLED') return prev;
          return {
            ...(prev || {}),
            ...(data.booking && typeof data.booking === 'object' ? data.booking : data),
            status: up,
          };
        });
      }
      fetchOrderDetails();
    };

    let cancellationHandled = false;
    const handleCancelled = (data: any) => {
      const eventIds = [
        data?.bookingId, data?.rideId, data?.id, data?._id, data?.orderId,
        data?.booking?.bookingId, data?.booking?.rideId, data?.booking?.orderId, data?.booking?._id, data?.booking?.id,
      ].filter(Boolean).map(String);
      if (eventIds.length === 0 || !eventIds.some((id) =>
        id === bIdStr || id.endsWith(bIdStr) || bIdStr.endsWith(id)
      )) return;
      if (cancellationHandled) return;
      cancellationHandled = true;
      const cancellationReason = data?.reason || data?.cancellationReason || data?.booking?.cancellationReason || 'This order was cancelled.';
      setStatus('CANCELLED');
      setOrder((prev: any) => ({
        ...(prev || {}),
        ...(data?.booking || {}),
        ...data,
        status: 'CANCELLED',
        deliveryStatus: 'CANCELLED',
        riderStatus: 'CANCELLED',
        orderStage: 'cancelled',
        cancellationReason,
        cancelledBy: data?.cancelledBy || data?.booking?.cancelledBy,
      }));
      AsyncStorage.multiRemove([
        'active_food_booking_id',
        'active_food_order_data',
        'active_food_order_id',
        'active_booking_id',
        'active_ride_id',
        'active_order_id',
      ]).catch((error) => console.warn('[SingleOrderStatus] Failed to clear cancelled order cache:', error));
      setRiderLocation(null);
      latestRiderLocRef.current = null;
      if (mapWebViewRef.current) {
        mapWebViewRef.current.injectJavaScript(`
          if (roadLine && map.hasLayer(roadLine)) map.removeLayer(roadLine);
          if (roadCasing && map.hasLayer(roadCasing)) map.removeLayer(roadCasing);
          if (riderMarker && map.hasLayer(riderMarker)) map.removeLayer(riderMarker);
          true;
        `);
      }

      // Auto-navigate back to Home screen with navigation.reset on cancellation (Zero manual back press needed)
      const roleStr = String(user?.role || route.params?.role || '').toLowerCase();
      const targetHome = (roleStr === 'rider' || roleStr === 'delivery_partner' || roleStr === 'provider')
        ? 'DeliveryRiderHomeScreen'
        : (roleStr === 'supplier' || roleStr === 'restaurant' ? 'RiderHomeScreen' : 'CustomerHomeScreen');
      const homeParams = targetHome === 'CustomerHomeScreen'
        ? { orderCancelled: true, cancelledBookingId: bIdStr }
        : undefined;
      navigateHomeAfterCancellation(targetHome, homeParams);
    };

    socket.on('order_status_update', handleStatusUpdate);
    socket.on('order_status_updated', handleStatusUpdate);
    socket.on('order:stage_updated', handleStatusUpdate);
    socket.on('ORDER_STATUS_UPDATED', handleStatusUpdate);
    socket.on('RESTAURANT_ACCEPTED', handleStatusUpdate);
    socket.on('FOOD_PREPARING', handleStatusUpdate);
    socket.on('booking_status_updated', handleStatusUpdate);
    socket.on('FOOD_ORDER_UPDATED', handleStatusUpdate);
    socket.on('booking_updated', handleStatusUpdate);
    socket.on('ride_status_update', handleStatusUpdate);
    socket.on('rider_location_update', handleRiderLocation);
    socket.on('rider_location_updated', handleRiderLocation);
    socket.on('RIDER_LOCATION_UPDATED', handleRiderLocation);
    socket.on('provider_location_update', handleRiderLocation);
    socket.on(`provider_location_${bIdStr}`, handleRiderLocation);
    socket.on('driver_location', handleRiderLocation);
    socket.on('driver_location_update', handleRiderLocation);
    socket.on('rider_assigned', handleRiderAssigned);
    socket.on('RIDER_ASSIGNED', handleRiderAssigned);
    socket.on('driver_assigned', handleRiderAssigned);
    socket.on('booking_assigned', handleRiderAssigned);
    socket.on('ride_accepted', handleRiderAssigned);
    socket.on('connect', handleSocketReconnect);
    socket.on('order_cancelled', handleCancelled);
    socket.on('order:cancelled', handleCancelled);
    socket.on('ORDER_CANCELLED', handleCancelled);
    socket.on('booking_cancelled', handleCancelled);
    socket.on('booking_cancelled_by_restaurant', handleCancelled);
    socket.on('RESTAURANT_DECLINED', handleCancelled);
    socket.on('service_cancelled', handleCancelled);
    socket.on('ride_cancelled', handleCancelled);

    return () => {
      socket.off('order_status_update', handleStatusUpdate);
      socket.off('order_status_updated', handleStatusUpdate);
      socket.off('order:stage_updated', handleStatusUpdate);
      socket.off('ORDER_STATUS_UPDATED', handleStatusUpdate);
      socket.off('RESTAURANT_ACCEPTED', handleStatusUpdate);
      socket.off('FOOD_PREPARING', handleStatusUpdate);
      socket.off('booking_status_updated', handleStatusUpdate);
      socket.off('FOOD_ORDER_UPDATED', handleStatusUpdate);
      socket.off('booking_updated', handleStatusUpdate);
      socket.off('ride_status_update', handleStatusUpdate);
      socket.off('rider_location_update', handleRiderLocation);
      socket.off('rider_location_updated', handleRiderLocation);
      socket.off('RIDER_LOCATION_UPDATED', handleRiderLocation);
      socket.off('provider_location_update', handleRiderLocation);
      socket.off(`provider_location_${bIdStr}`, handleRiderLocation);
      socket.off('driver_location', handleRiderLocation);
      socket.off('driver_location_update', handleRiderLocation);
      socket.off('rider_assigned', handleRiderAssigned);
      socket.off('RIDER_ASSIGNED', handleRiderAssigned);
      socket.off('driver_assigned', handleRiderAssigned);
      socket.off('booking_assigned', handleRiderAssigned);
      socket.off('ride_accepted', handleRiderAssigned);
      socket.off('connect', handleSocketReconnect);
      socket.off('order_cancelled', handleCancelled);
      socket.off('order:cancelled', handleCancelled);
      socket.off('ORDER_CANCELLED', handleCancelled);
      socket.off('booking_cancelled', handleCancelled);
      socket.off('booking_cancelled_by_restaurant', handleCancelled);
      socket.off('RESTAURANT_DECLINED', handleCancelled);
      socket.off('service_cancelled', handleCancelled);
      socket.off('ride_cancelled', handleCancelled);
    };
  }, [socket, bookingId, riderInfo, order.riderId, navigateHomeAfterCancellation]);

  // Order Details Extractors
  const restaurantName =
    order.restaurantName ||
    order.restaurant?.name ||
    order.providerName ||
    order.sellerName ||
    route.params?.restaurant?.name ||
    'Affogato Store';

  const categoryName = resolveCategoryName(
    order.categoryName || order.businessCategoryName || route.params?.categoryName || order
  );

  const items = useMemo(() => {
    if (Array.isArray(order.items) && order.items.length > 0) return order.items;
    if (Array.isArray(order.cartItems) && order.cartItems.length > 0) return order.cartItems;
    if (order.cart && typeof order.cart === 'object') {
      return Object.values(order.cart).map((it: any) => ({
        name: it.name || it.title || 'Item',
        quantity: it.quantity || it.qty || 1,
        price: it.price || 0,
        image: it.image || it.imageUrl || it.photo || null,
      }));
    }
    return [];
  }, [order]);

  const calculatedItemsTotal = useMemo(() => {
    return items.reduce((sum: number, it: any) => {
      const q = Number(it.quantity || it.qty || 1);
      const p = Number(it.price || it.unitPrice || it.rate || 0);
      return sum + (q * p);
    }, 0);
  }, [items]);

  const totalAmount = useMemo(() => {
    const rawVal =
      order.totalAmount ??
      order.grandTotal ??
      order.finalAmount ??
      order.billAmount ??
      order.price ??
      order.amount ??
      order.total ??
      route.params?.totalAmount ??
      calculatedItemsTotal;
    const num = Number(rawVal);
    if (!isNaN(num) && num > 0) return num;
    if (calculatedItemsTotal > 0) return calculatedItemsTotal;
    return 0;
  }, [order, route.params?.totalAmount, calculatedItemsTotal]);

  const restaurantImageUri = useMemo(() => {
    const raw =
      liveStoreProfile?.profilePicture ||
      liveStoreProfile?.profile?.profilePicture ||
      liveStoreProfile?.coverImage ||
      liveStoreProfile?.image ||
      liveStoreProfile?.businessImage ||
      liveStoreProfile?.profileImage ||
      liveStoreProfile?.photo ||
      order.restaurantImage ||
      order.supplierImage ||
      order.storeImage ||
      order.restaurant?.profilePicture ||
      order.restaurant?.image ||
      order.restaurant?.photo ||
      order.restaurant?.logo ||
      order.restaurant?.businessImage ||
      order.providerImage ||
      order.image ||
      '';
    if (!raw || typeof raw !== 'string') return '';
    return resolveUploadUrl(raw) || resolveSanitizedImageUrl(raw);
  }, [order, liveStoreProfile]);

  const lottieHeroStyle = useMemo(
    () => [StyleSheet.absoluteFill, { width: '100%', height: EXPANDED_VIDEO_HEIGHT, zIndex: 5, transform: [{ scale: 1.15 }, { translateY: 30 }] }],
    []
  );

  // Memoized WebView source so background video NEVER reloads on order/rider state updates
  const bgVideoSource = useMemo(() => ({
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            html, body {
              width: 100%; height: 100%;
              background: transparent;
              overflow: hidden;
              display: flex; align-items: center; justify-content: center;
            }
            video {
              width: 100%; height: 100%;
              object-fit: cover;
              object-position: 50% 12%;
            }
          </style>
        </head>
        <body>
          <video id="bgvid" autoplay loop muted playsinline webkit-playsinline preload="auto" poster="${restaurantImageUri || ''}" style="width:100%;height:100%;object-fit:cover;object-position:50% 12%;">
            <source src="${UPLOADS_URL}/adsfoog.mp4?v=pure2" type="video/mp4">
            <source src="${UPLOADS_URL}/video.mp4?v=pure2" type="video/mp4">
            <source src="https://raw.githubusercontent.com/lodhi36/sachin24/main/uploads/adsfoog.mp4" type="video/mp4">
            <source src="https://raw.githubusercontent.com/lodhi36/sachin24/main/uploads/video.mp4" type="video/mp4">
          </video>
          <script>
            var v = document.getElementById('bgvid');
            if (v) {
              v.muted = true;
              v.play().catch(function(){});
              v.addEventListener('loadeddata', function() { v.play().catch(function(){}); });
              v.addEventListener('canplay', function() { v.play().catch(function(){}); });
            }
          </script>
        </body>
      </html>
    `,
    baseUrl: UPLOADS_URL,
  }), [restaurantImageUri]);

  // Delivery OTP Extraction for Customer Live Tracking
  const customerDeliveryOtp = useMemo(() => {
    const raw = String(
      order.deliveryOtp ||
      order.dropOtp ||
      order.otp ||
      route.params?.deliveryOtp ||
      route.params?.otp ||
      order.bookingId ||
      bookingId ||
      '4433'
    ).trim();
    const digitsOnly = raw.replace(/\D/g, '');
    if (digitsOnly.length >= 4) {
      return digitsOnly.slice(-4);
    }
    return (digitsOnly + '4433').slice(0, 4);
  }, [order.deliveryOtp, order.dropOtp, order.otp, order.bookingId, bookingId, route.params]);

  const otpDigits = useMemo(() => {
    return customerDeliveryOtp.split('');
  }, [customerDeliveryOtp]);

  const paymentStatus = (order.paymentStatus || order.payment_status || 'PENDING').toUpperCase();
  const isPaid = paymentStatus === 'COMPLETED' || paymentStatus === 'PAID';
  const rawPaymentMethod = String(
    order.paymentMethod ||
    order.payment_method ||
    order.paymentMode ||
    order.payment_mode ||
    order.paymentDetails?.method ||
    order.paymentDetails?.paymentMethod ||
    order.transaction?.method ||
    order.transactionDetails?.paymentMethod ||
    order.paymentGateway ||
    ''
  ).trim();
  const paymentMethodLabel = (() => {
    const normalized = rawPaymentMethod.toLowerCase().replace(/[_-]+/g, ' ').trim();
    if (!normalized) return 'Online';
    if (normalized.includes('upi')) return 'UPI';
    if (normalized.includes('card')) return 'Card';
    if (normalized.includes('netbank')) return 'Netbanking';
    if (normalized.includes('wallet')) return 'Wallet';
    if (normalized === 'cod' || normalized.includes('cash')) return 'Cash on Delivery';
    return normalized.replace(/\b\w/g, (letter) => letter.toUpperCase());
  })();

  // Real Store Coordinates (Pickup Location - Canonical Real GPS from MongoDB)
  const storeCoords = useMemo(() => {
    const lat = Number(
      order.supplierBusinessLatitude ||
      order.pickupLocation?.latitude ||
      order.pickupLatitude ||
      order.restaurant?.businessLatitude ||
      order.restaurant?.latitude ||
      order.restaurantLatitude ||
      order.sellerLatitude ||
      liveStoreProfile?.businessLatitude ||
      liveStoreProfile?.latitude ||
      0
    );
    const lon = Number(
      order.supplierBusinessLongitude ||
      order.pickupLocation?.longitude ||
      order.pickupLongitude ||
      order.restaurant?.businessLongitude ||
      order.restaurant?.longitude ||
      order.restaurantLongitude ||
      order.sellerLongitude ||
      liveStoreProfile?.businessLongitude ||
      liveStoreProfile?.longitude ||
      0
    );
    return {
      latitude: lat,
      longitude: lon,
    };
  }, [order, liveStoreProfile]);

  // Real Customer Coordinates (Destination / Delivery Location)
  const customerCoords = useMemo(() => {
    const lat = Number(
      order.customerLatitude ||
      order.dropLocation?.latitude ||
      order.destinationLatitude ||
      order.dropLatitude ||
      order.latitude ||
      0
    );
    const lon = Number(
      order.customerLongitude ||
      order.dropLocation?.longitude ||
      order.destinationLongitude ||
      order.dropLongitude ||
      order.longitude ||
      0
    );
    return {
      latitude: lat,
      longitude: lon,
    };
  }, [order]);

  // Development Debug Logging & Canonical Map Marker Verification
  useEffect(() => {
    console.log('[ORDER MAP]', {
      orderId: order.bookingId || order._id,
      pickupLatitude: storeCoords.latitude,
      pickupLongitude: storeCoords.longitude,
      customerLatitude: customerCoords.latitude,
      customerLongitude: customerCoords.longitude,
      distanceResult: order.distanceKm ?? 0,
    });
    if (storeCoords.latitude > 0 && storeCoords.longitude > 0) {
      console.log('[MAP MARKER]\ntype: SUPPLIER\nlat: ' + storeCoords.latitude + '\nlng: ' + storeCoords.longitude + '\nsource: Order.pickupLocation\norderId: ' + (order.bookingId || order._id) + '\nsupplierId: ' + (order.restaurantId || order.sellerId || order.supplierId || 'N/A'));
    }
    if (customerCoords.latitude > 0 && customerCoords.longitude > 0) {
      console.log('[MAP MARKER]\ntype: CUSTOMER\nlat: ' + customerCoords.latitude + '\nlng: ' + customerCoords.longitude + '\nsource: Order.dropLocation\norderId: ' + (order.bookingId || order._id) + '\ncustomerId: ' + (order.customerId || order.userId || 'N/A'));
    }
    if (riderLocation && riderLocation.latitude > 0 && riderLocation.longitude > 0) {
      console.log('[MAP MARKER]\ntype: RIDER\nlat: ' + riderLocation.latitude + '\nlng: ' + riderLocation.longitude + '\nsource: Rider.realDeviceGPS\norderId: ' + (order.bookingId || order._id) + '\nriderId: ' + (riderInfo?.riderId || order.riderId || 'N/A'));
    }
  }, [order.bookingId, order._id, storeCoords, customerCoords, riderLocation, riderInfo?.riderId, order.riderId, order.restaurantId, order.sellerId, order.supplierId, order.customerId, order.userId]);

  const storeAddress = useMemo(() => {
    const raw =
      order.pickupAddress ||
      order.restaurantAddress ||
      order.restaurant?.address ||
      order.restaurant?.fullAddress ||
      order.provider?.address ||
      liveStoreProfile?.fullAddress ||
      liveStoreProfile?.address ||
      liveStoreProfile?.location ||
      '';
    if (typeof raw === 'string' && raw.trim() && raw !== '[object Object]') return raw.trim();
    if (typeof raw === 'object' && raw !== null) {
      return (raw.fullAddress || raw.address || raw.location || '').trim();
    }
    return '';
  }, [order, liveStoreProfile]);

  // Customer Details Extractors & Friend Delivery Detection
  const isFriendOrder = Boolean(order.isOrderingForSomeoneElse || order.orderType === 'SOMEONE_ELSE');

  const customerName = useMemo(() => {
    if (isFriendOrder && order.recipientName) {
      return `${order.recipientName} (Friend)`;
    }
    return (
      order.customerName ||
      order.customer?.name ||
      order.customer?.fullName ||
      order.userName ||
      order.user?.name ||
      order.user?.fullName ||
      user?.name ||
      user?.username ||
      user?.fullName ||
      'Customer'
    );
  }, [order, user, isFriendOrder]);

  const customerPhone = useMemo(() => {
    if (isFriendOrder && order.recipientPhone) {
      return order.recipientPhone;
    }
    return (
      order.customerPhone ||
      order.customer?.phone ||
      order.customer?.phoneNumber ||
      order.userPhone ||
      order.phoneNumber ||
      order.user?.phoneNumber ||
      order.user?.phone ||
      user?.phoneNumber ||
      user?.phone ||
      ''
    );
  }, [order, user, isFriendOrder]);

  const customerAddress = useMemo(() => {
    if (isFriendOrder && order.recipientAddress) {
      return order.recipientAddress;
    }
    const raw =
      order.dropAddress ||
      order.customerAddress ||
      order.deliveryAddress ||
      order.dropLocation?.address ||
      order.dropLocation?.fullAddress ||
      order.destinationAddress ||
      order.address ||
      '';
    if (typeof raw === 'string' && raw.trim() && raw !== '[object Object]') return raw.trim();
    if (typeof raw === 'object' && raw !== null) {
      return (raw.fullAddress || raw.address || raw.location || '').trim();
    }
    return '';
  }, [order, isFriendOrder]);

  const [resolvedAddress, setResolvedAddress] = useState<string>('');

  useEffect(() => {
    let isMounted = true;
    const resolveReadable = async () => {
      const explicit = customerAddress;
      const isRawCoord = /^[-+]?\d{1,3}\.\d+,\s*[-+]?\d{1,3}\.\d+$/.test(explicit) || explicit === '[object Object]';
      if (explicit && !isRawCoord && explicit.length > 5) {
        if (isMounted) setResolvedAddress(explicit);
        return;
      }

      const lat = Number(customerCoords.latitude || 0);
      const lon = Number(customerCoords.longitude || 0);
      if (lat > 0 && lon > 0) {
        try {
          const geo = await reverseGeocodeCoords(lat, lon);
          if (geo?.fullAddress && geo.fullAddress.trim().length > 3) {
            if (isMounted) setResolvedAddress(geo.fullAddress.trim());
            return;
          }
        } catch (_) { }
      }

      try {
        const perm = await getPermanentCustomerAddress();
        if (perm && perm.fullAddress && isMounted) {
          setResolvedAddress(perm.fullAddress);
          return;
        }
      } catch (_) { }

      if (isMounted && explicit && !isRawCoord) {
        setResolvedAddress(explicit);
      }
    };

    resolveReadable();
    return () => { isMounted = false; };
  }, [customerAddress, customerCoords]);

  // Determine Current Step Index for Vertical Timeline (1 to 5)
  // 1: ORDER RECEIVED / RINGING
  // 2: PREPARING
  // 3: READY FOR PICKUP
  // 4: OUT FOR DELIVERY / LIVE TRACKING
  // 5: DELIVERED
  // 0: CANCELLED
  const currentStep = useMemo(() => {
    const s = String(status || order.status || '').toUpperCase();
    if (s.includes('CANCEL') || s === 'REJECTED' || s === 'TIMEOUT') return 0;
    // CRITICAL FIX: Only strictly completed/delivered status maps to Step 5.
    // 'OUT_FOR_DELIVERY' must NEVER match here! Substring check s.includes('DELIVER') is prohibited.
    if (s === 'DELIVERED' || s === 'COMPLETED' || s === 'SERVICE_COMPLETED') return 5;
    if (
      s === 'OUT_FOR_DELIVERY' ||
      s === 'ON_THE_WAY' ||
      s === 'STARTED' ||
      s === 'SERVICE_STARTED' ||
      s === 'PICKED_UP' ||
      s === 'FOOD_PICKED_UP' ||
      s === 'IN_TRANSIT' ||
      s === 'REACHED_CUSTOMER' ||
      s === 'ARRIVED_AT_DROP' ||
      s.includes('OUT') ||
      s.includes('PICKED') ||
      s.includes('WAY')
    ) return 4;
    if (s.includes('READY') || s.includes('PACKED')) return 3;
    if (s.includes('PREPAR') || s.includes('PACK') || s.includes('ACCEPT') || s.includes('CONFIRM')) return 2;
    return 1; // RINGING / PLACED / PENDING
  }, [status, order.status]);

  // Production Status Color System (Exact Specification)
  // Order Received / Ringing: BLUE #3B82F6
  // Preparing: AMBER #F59E0B
  // Ready for Pickup: ORANGE #F97316
  // Out for Delivery: GREEN #22C55E
  // Delivered: DARK GREEN #16A34A
  // Cancelled: RED #EF4444
  const currentStatusColor = useMemo(() => {
    switch (currentStep) {
      case 0:
        return '#EF4444'; // RED (Cancelled)
      case 1:
        return '#3B82F6'; // BLUE (Order Received)
      case 2:
        return '#F59E0B'; // AMBER (Preparing)
      case 3:
        return '#F97316'; // ORANGE (Ready for Pickup)
      case 4:
        return '#22C55E'; // GREEN (Out for Delivery)
      case 5:
        return '#16A34A'; // DARK GREEN (Delivered)
      default:
        return '#3B82F6';
    }
  }, [currentStep]);

  // Dynamic Status Title & Subtitle for Top Order Status Card & Map
  const { statusTitle, statusSubtitle } = useMemo(() => {
    const s = String(status || order?.status || '').toUpperCase();
    const lowerCat = (categoryName || '').toLowerCase();
    const isFood = lowerCat === 'food';
    const isVegetables = lowerCat.includes('veg') || lowerCat.includes('fruit') || lowerCat.includes('produce');
    const vendorLabel = isFood ? 'restaurant' : 'store';
    const storeLabel = restaurantName || (isFood ? 'restaurant' : `${categoryName ? categoryName.toLowerCase() : 'item'} store`);

    if (s.includes('CANCEL') || s === 'REJECTED' || s === 'TIMEOUT') {
      return {
        statusTitle: 'ORDER CANCELLED',
        statusSubtitle: order?.cancellationReason || 'This order has been cancelled',
      };
    }
    // CRITICAL FIX: Pickup is NOT delivery! NEVER match substring 'DELIVER' on 'OUT_FOR_DELIVERY'.
    if (s === 'DELIVERED' || s === 'COMPLETED' || s === 'SERVICE_COMPLETED') {
      return {
        statusTitle: 'DELIVERED',
        statusSubtitle: 'Order delivered successfully',
      };
    }
    if (
      s === 'OUT_FOR_DELIVERY' ||
      s === 'ON_THE_WAY' ||
      s === 'STARTED' ||
      s === 'SERVICE_STARTED' ||
      s === 'IN_TRANSIT' ||
      s.includes('OUT') ||
      s.includes('WAY')
    ) {
      return {
        statusTitle: 'OUT FOR DELIVERY',
        statusSubtitle: riderInfo?.name ? `${riderInfo.name} is on the way with your order` : 'Your delivery partner is on the way',
      };
    }
    if (s === 'PICKED_UP' || s === 'FOOD_PICKED_UP' || s.includes('PICKED')) {
      return {
        statusTitle: 'OUT FOR DELIVERY',
        statusSubtitle: riderInfo?.name
          ? `${riderInfo.name} has picked up your order and is on the way`
          : 'Your order has been picked up and is on its way to you.',
      };
    }
    if (s === 'REACHED_RESTAURANT' || s === 'PROVIDER_ARRIVED' || s === 'RIDER_AT_RESTAURANT' || s === 'REACHED_PICKUP') {
      return {
        statusTitle: 'RIDER AT STORE',
        statusSubtitle: riderInfo?.name
          ? `${riderInfo.name} has reached the ${storeLabel}`
          : `Delivery partner has reached the ${storeLabel}`,
      };
    }
    if (s === 'RIDER_ASSIGNED' || s === 'RIDER_ACCEPTED' || s === 'HEADING_TO_STORE' || (Boolean(riderInfo?.riderId || riderInfo?._id || order.riderId) && (s.includes('RIDER') || s.includes('ASSIGN')))) {
      return {
        statusTitle: 'RIDER HEADING TO STORE',
        statusSubtitle: 'Rider is heading to the store',
      };
    }
    if (s.includes('READY') || s.includes('PACKED')) {
      return {
        statusTitle: 'READY FOR PICKUP',
        statusSubtitle: 'Your product is ready',
      };
    }
    if (s.includes('PREPAR') || s.includes('PACK')) {
      return {
        statusTitle: isFood ? 'PREPARING ORDER' : (isVegetables ? 'PREPARING & PACKING ORDER' : 'PACKING ORDER'),
        statusSubtitle: 'Accepted your order',
      };
    }
    if (
      s === 'RESTAURANT_ACCEPTED' ||
      s === 'STORE_ACCEPTED' ||
      s === 'SUPPLIER_ACCEPTED' ||
      s === 'PROVIDER_ACCEPTED' ||
      s === 'ACCEPTED'
    ) {
      return {
        statusTitle: 'STORE ACCEPTED',
        statusSubtitle: 'Accepted your order',
      };
    }
    // Default covers orders that are still ringing or waiting for vendor acceptance.
    return {
      statusTitle: 'ORDER PLACED',
      statusSubtitle: `Ringing to ${vendorLabel} your order`,
    };
  }, [status, order?.status, categoryName, restaurantName, order?.cancellationReason, riderInfo?.name]);

  // 5-Stage Order Journey Definition
  const JOURNEY_STAGES = useMemo(() => {
    const lowerCat = categoryName.toLowerCase();
    const isFood = lowerCat === 'food';
    const isVegetables = lowerCat.includes('veg') || lowerCat.includes('fruit') || lowerCat.includes('produce');
    const vendorLabel = isFood ? 'restaurant' : 'store';

    return [
      {
        step: 1,
        key: 'ORDER_PLACED',
        name: 'Order Placed',
        subtitle: `Ringing to ${vendorLabel} your order`,
        icon: 'checkmark-circle-outline',
        color: '#3B82F6', // BLUE
      },
      {
        step: 2,
        key: 'PREPARING',
        name: isFood ? 'Preparing Order' : (isVegetables ? 'Preparing & Packing' : 'Packing Order'),
        subtitle: isFood
          ? 'Store has accepted and is preparing order'
          : (isVegetables
            ? 'Store has accepted and is preparing & packing fresh produce'
            : `Store has accepted and is packing your ${categoryName.toLowerCase()} order`),
        icon: 'time-outline',
        color: '#F59E0B', // AMBER
      },
      {
        step: 3,
        key: 'READY',
        name: 'Ready for Pickup',
        subtitle: 'Your product is ready',
        icon: 'checkmark-circle-outline',
        color: '#F97316', // ORANGE
      },
      {
        step: 4,
        key: 'OUT_FOR_DELIVERY',
        name: 'Out for Delivery',
        subtitle: riderInfo ? `${riderInfo.name || 'Partner'} is on the way` : 'Searching rider',
        icon: 'motorbike',
        color: '#22C55E', // GREEN
      },
      {
        step: 5,
        key: 'DELIVERED',
        name: 'Delivered',
        subtitle: 'Order delivered successfully',
        icon: 'checkmark-circle',
        color: '#16A34A', // DARK GREEN
      },
    ];
  }, [categoryName, riderInfo]);

  // Active Stage strictly for current backend state
  const activeStage = useMemo(() => {
    if (currentStep === 0) {
      return {
        step: 0,
        key: 'CANCELLED',
        name: 'Order Cancelled',
        subtitle: order?.cancellationReason || 'This order has been cancelled',
        icon: 'close',
        color: '#EF4444',
      };
    }
    return JOURNEY_STAGES.find((s) => s.step === currentStep) || JOURNEY_STAGES[0];
  }, [currentStep, JOURNEY_STAGES, order?.cancellationReason]);


  // Sync existing ratings from order if already present
  useEffect(() => {
    if (order?.restaurantRating) {
      setRestaurantStars(Number(order.restaurantRating));
      setRestaurantRated(true);
      if (order.restaurantFeedback) setRestaurantFeedback(order.restaurantFeedback);
    }
    if (order?.riderRating) {
      setRiderStars(Number(order.riderRating));
      setRiderRated(true);
      if (order.riderFeedback) setRiderFeedback(order.riderFeedback);
    }
  }, [order?.restaurantRating, order?.riderRating, order?.restaurantFeedback, order?.riderFeedback]);

  // Separate Rating Submission Handler (Restaurant vs Delivery Partner)
  const handleRateOrder = async (target: 'restaurant' | 'rider') => {
    const stars = target === 'restaurant' ? restaurantStars : riderStars;
    const feedback = target === 'restaurant' ? restaurantFeedback : riderFeedback;
    if (stars === 0) {
      Alert.alert('Rating Required', `Please select at least 1 star to rate the ${target === 'restaurant' ? 'restaurant' : 'delivery partner'}.`);
      return;
    }
    try {
      setSubmittingRating(true);
      const res = await api.post('/bookings/rate', {
        bookingId: order.bookingId || bookingId,
        rating: stars,
        reviewText: feedback,
        ratingTarget: target,
      });
      if (res.data?.success) {
        Alert.alert('Thank You!', `Your rating for the ${target === 'restaurant' ? 'restaurant' : 'delivery partner'} has been submitted.`);
        if (target === 'restaurant') {
          setRestaurantRated(true);
        } else {
          setRiderRated(true);
        }
        if (res.data.booking) {
          setOrder((prev: any) => ({ ...prev, ...res.data.booking }));
        }
      } else {
        Alert.alert('Error', res.data?.error || 'Failed to submit rating.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to submit rating.');
    } finally {
      setSubmittingRating(false);
    }
  };

  // Cancellation Eligibility & Status Determinations
  const normalizedStatus = String(status || order.status || '').toUpperCase();
  const isCancelled = normalizedStatus.includes('CANCEL') || currentStep === 0;
  // CRITICAL FIX: Only true verified completed/delivered state counts as isCompleted.
  // 'OUT_FOR_DELIVERY' must NEVER be marked as completed.
  const isCompleted = (normalizedStatus === 'DELIVERED' || normalizedStatus === 'COMPLETED' || normalizedStatus === 'SERVICE_COMPLETED') && currentStep === 5;
  const isOutForDelivery = !isCompleted && (
    normalizedStatus === 'OUT_FOR_DELIVERY' ||
    normalizedStatus === 'PICKED_UP' ||
    normalizedStatus === 'FOOD_PICKED_UP' ||
    normalizedStatus === 'STARTED' ||
    normalizedStatus === 'SERVICE_STARTED' ||
    normalizedStatus === 'ON_THE_WAY' ||
    normalizedStatus === 'IN_TRANSIT' ||
    normalizedStatus === 'REACHED_CUSTOMER' ||
    normalizedStatus === 'ARRIVED_AT_DROP' ||
    normalizedStatus.includes('OUT') ||
    normalizedStatus.includes('PICKED') ||
    currentStep === 4
  );
  const isFoodReady = normalizedStatus === 'FOOD_READY' || normalizedStatus === 'READY' || normalizedStatus === 'READY_FOR_PICKUP' || normalizedStatus === 'PACKED' || currentStep === 3;
  const isCancellable = !isCancelled && !isCompleted;

  // Synchronize dynamic stage transition (Before Pickup: Store Route; After Pickup: Customer Route)
  useEffect(() => {
    if (mapWebViewRef.current) {
      mapWebViewRef.current.injectJavaScript(`
        if (typeof window !== 'undefined' && window.setPickedUpStatus) {
          window.setPickedUpStatus(${isOutForDelivery});
        }
        true;
      `);
    }
  }, [isOutForDelivery]);

  // Open Cancellation Confirmation Modal - Allowed at every stage before completion
  const handleRequestCancel = () => {
    setCancelModalVisible(true);
  };

  // Confirm Cancellation with Backend Enforcement (Zero Refund Rule after Food Ready)
  const handleConfirmCancellation = async () => {
    const targetBookingId =
      order?.bookingId ||
      order?.rideId ||
      order?._id ||
      order?.id ||
      bookingId ||
      route.params?.bookingId ||
      route.params?.rideId ||
      route.params?.id ||
      initialRide?.bookingId ||
      initialRide?.rideId ||
      initialRide?._id ||
      '';

    try {
      setCancelling(true);
      if (!targetBookingId) {
        Alert.alert('Notice', 'Order ID not found.');
        setCancelling(false);
        return;
      }

      const finalReason = cancelReason || (isFoodReady ? 'Cancelled after food ready' : 'Customer cancellation');
      let updatedBookingData = null;

      try {
        const res = await api.post(
          '/bookings/cancel',
          {
            bookingId: targetBookingId,
            rideId: targetBookingId,
            reason: finalReason,
            cancellationReason: finalReason,
            cancelledBy: 'CUSTOMER',
          },
          { headers: { 'X-Role': 'customer' } }
        );
        if (res.data?.success) {
          updatedBookingData = res.data.booking || res.data.order || res.data;
        }
      } catch (errPost: any) {
        console.log('[CANCEL POST NOTICE, RETRYING VIA PUT /bookings/cancel]:', errPost?.message);
        try {
          const resPut = await api.put(
            '/bookings/cancel',
            {
              bookingId: targetBookingId,
              rideId: targetBookingId,
              status: 'CANCELLED',
              cancellationReason: finalReason,
              reason: finalReason,
              cancelledBy: 'CUSTOMER',
            },
            { headers: { 'X-Role': 'customer' } }
          );
          if (resPut.data?.success) {
            updatedBookingData = resPut.data.booking || resPut.data.order || resPut.data;
          }
        } catch (errPut: any) {
          console.log('[CANCEL PUT NOTICE]:', errPut?.message);
        }
      }

      // If backend cancelled or already cancelled, proceed cleanly
      if (!updatedBookingData) {
        updatedBookingData = { status: 'CANCELLED', deliveryStatus: 'CANCELLED', orderStage: 'cancelled' };
      }

      // Update local status to CANCELLED
      setStatus('CANCELLED');
      setCancelModalVisible(false);

      setOrder((prev: any) => ({
        ...prev,
        ...(updatedBookingData || {}),
        status: 'CANCELLED',
        deliveryStatus: 'CANCELLED',
        riderStatus: 'CANCELLED',
        cancellationReason: finalReason,
        cancellationStatus: 'CANCELLED',
        cancelledBy: 'CUSTOMER',
        cancelledAt: updatedBookingData?.cancelledAt || new Date().toISOString(),
        paidAmount: updatedBookingData?.paidAmount ?? (isPaid ? totalAmount : 0),
        refundAmount: updatedBookingData?.refundAmount ?? (isPaid ? (isFoodReady ? 0 : totalAmount) : 0),
      }));

      // Update persistent Customer Order History Cache immediately
      try {
        const uId = order?.customerId || order?.userId || user?._id || user?.id || 'customer';
        const cacheKeys = [
          `CACHE_CUSTOMER_BOOKINGS_customer_${uId}`,
          `CACHE_CUSTOMER_BOOKINGS_customer_customer_device_1`,
          `CACHE_CUSTOMER_BOOKINGS_customer_customer`,
        ];
        for (const cKey of cacheKeys) {
          const cachedStr = await AsyncStorage.getItem(cKey);
          if (cachedStr) {
            const list = JSON.parse(cachedStr);
            if (Array.isArray(list)) {
              const updatedList = list.map((b: any) => {
                const bId = b.bookingId || b.rideId || b._id || b.id;
                if (String(bId) === String(targetBookingId)) {
                  return {
                    ...b,
                    status: 'CANCELLED',
                    deliveryStatus: 'CANCELLED',
                    riderStatus: 'CANCELLED',
                    cancelledBy: 'CUSTOMER',
                    cancelledAt: new Date().toISOString(),
                    cancellationReason: finalReason,
                    cancellationStatus: 'CANCELLED',
                    refundAmount: updatedBookingData?.refundAmount ?? (isPaid ? (isFoodReady ? 0 : totalAmount) : 0),
                  };
                }
                return b;
              });
              await AsyncStorage.setItem(cKey, JSON.stringify(updatedList));
            }
          }
        }
      } catch (cacheErr) {
        console.log('[SingleOrderStatus Cache sync notice]:', cacheErr);
      }

      await AsyncStorage.multiRemove([
        'active_food_booking_id',
        'active_food_order_data',
        'active_food_order_id',
        'active_booking_id',
        'active_ride_id',
        'active_order_id',
      ]).catch(() => { });

      if (socket) {
        const cancelPayload = {
          bookingId: targetBookingId,
          rideId: targetBookingId,
          orderId: targetBookingId,
          status: 'CANCELLED',
          deliveryStatus: 'CANCELLED',
          riderStatus: 'CANCELLED',
          reason: finalReason,
          cancellationReason: finalReason,
          cancellationStatus: 'CANCELLED',
          cancelledBy: 'CUSTOMER',
          cancelledAt: new Date().toISOString(),
        };
        socket.emit('order_cancelled', cancelPayload);
        socket.emit('ORDER_CANCELLED', cancelPayload);
        socket.emit('booking_cancelled', cancelPayload);
        socket.emit('booking_cancelled_by_customer', cancelPayload);
        socket.emit('order_status_update', { bookingId: targetBookingId, status: 'CANCELLED', reason: finalReason });
      }

      navigateHomeAfterCancellation('CustomerHomeScreen', {
        orderCancelled: true,
        cancelledBookingId: targetBookingId,
      });
    } catch (err: any) {
      console.error('[CANCEL ORDER ERR]', err);
      setCancelling(false);
      setCancelModalVisible(false);
      Alert.alert(
        'Cancellation Error',
        err?.response?.data?.message || err?.message || 'Unable to process cancellation. Please try again.'
      );
    } finally {
      setCancelling(false);
    }
  };

  // Communication Handlers
  const handleCallRider = () => {
    const phone = riderInfo?.phone || riderInfo?.phoneNumber || riderInfo?.mobile;
    if (phone) {
      Linking.openURL(`tel:${phone}`);
    } else {
      Alert.alert('Contact Rider', 'Rider phone number is not available at the moment.');
    }
  };

  const handleChatRider = async () => {
    const candidates = [
      riderInfo?._id,
      riderInfo?.id,
      riderInfo?.riderId,
      order?.riderId,
      order?.acceptedBy?.riderId,
      order?.rider?._id,
      order?.providerId,
    ];
    let riderId = candidates
      .map((value: any) => String(value || '').trim())
      .find((value: string) =>
        Boolean(value) &&
        !['undefined', 'null', 'rider_provider_1', 'Rider', 'Delivery Partner'].includes(value)
      );
    if (!riderId && bookingId) {
      try {
        const detailRes = await api.get(`/bookings/details/${encodeURIComponent(String(bookingId))}`).catch(() =>
          api.get(`/bookings/${encodeURIComponent(String(bookingId))}`)
        );
        const detail = detailRes?.data?.booking || detailRes?.data?.ride || detailRes?.data?.order || detailRes?.data?.data || detailRes?.data;
        riderId =
          detail?.riderId ||
          detail?.acceptedBy?.riderId ||
          detail?.rider?._id ||
          detail?.providerId;
      } catch (_) {}
    }
    if (!riderId) {
      Alert.alert('Chat unavailable', 'Rider is not assigned yet. Chat will be available after assignment.');
      return;
    }
    navigation.navigate('ChatScreen', {
      recipientId: riderId,
      receiverId: riderId,
      targetUserId: riderId,
      recipientName: riderInfo?.name || order?.riderName || 'Delivery Partner',
      riderName: riderInfo?.name || order?.riderName || 'Delivery Partner',
      bookingId: bookingId,
      orderId: bookingId,
      restaurantName: restaurantName,
      status: status,
      role: 'RIDER',
      chatContext: 'CUSTOMER_TO_RIDER',
    });
  };

  const handleCallStore = () => {
    const phone = order.restaurantPhone || order.restaurant?.phone || order.sellerPhone;
    if (phone) {
      Linking.openURL(`tel:${phone}`);
    } else {
      Alert.alert('Store Contact', `Calling ${restaurantName}...`);
    }
  };

  const handleChatStore = () => {
    const sellerId = order.restaurantId || order.restaurant?._id || order.sellerId || order.supplierId;
    navigation.navigate('ChatScreen', {
      recipientId: sellerId,
      receiverId: sellerId,
      targetUserId: sellerId,
      recipientName: restaurantName,
      restaurantName: restaurantName,
      bookingId: bookingId,
      orderId: bookingId,
      status: status,
      role: 'RESTAURANT',
      chatContext: 'RESTAURANT',
    });
  };

  // ── Alternative Drop Handler: Customer requests delivery at current live location ──
  const handleAlternativeDrop = useCallback(() => {
    Alert.alert(
      '📍 Deliver Here',
      'Do you want the rider to deliver your order at your current live location?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Deliver Here',
          style: 'default',
          onPress: async () => {
            try {
              // Send current GPS location to backend for rider re-routing
              const res = await api.patch(`/bookings/${bookingId}/alternative-drop`, {
                customerId: user?._id || user?.id,
                bookingId,
              });
              if (res.data?.success) {
                Alert.alert('✅ Location Updated', 'Your updated location has been sent to the rider.');
              } else {
                Alert.alert('⚠️ Error', 'Could not update location. Please call the rider.');
              }
            } catch (_) {
              Alert.alert('⚠️ Error', 'Could not update location. Please call the rider.');
            }
          },
        },
      ],
      { cancelable: true }
    );
  }, [bookingId, user]);

  // Dynamic Category Terminology (Food, Fashion, Grocery, Electronics, etc.) per Specification Point 3 & 6
  const categoryTerm = useMemo(() => getCategoryOrderTerminology(order), [order]);

  // Mini Leaflet Map HTML (Real Ola Maps Tiles - Replaces dummy static PNG tile per Specification Point 4)
  const mapHtmlMini = useMemo(() => {
    const cLat = Number(customerCoords.latitude || 0);
    const cLon = Number(customerCoords.longitude || 0);
    const sLat = Number(storeCoords.latitude || 0);
    const sLon = Number(storeCoords.longitude || 0);
    const rLat = Number(riderLocation?.latitude || latestRiderLocRef.current?.latitude || 0);
    const rLon = Number(riderLocation?.longitude || latestRiderLocRef.current?.longitude || 0);
    const isPickedUp = Boolean(isOutForDelivery || currentStep >= 4);

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js"></script>
        <style>
          * { box-sizing: border-box; }
          body, html { margin:0; padding:0; width:100%; height:100%; overflow:hidden; background:#F1F5F9; }
          #map { width:100%; height:100%; }
          .leaflet-div-icon { background: transparent !important; border: none !important; box-shadow: none !important; }
          .marker-wrapper { background: transparent !important; border: none !important; position: relative; width: 44px; height: 44px; display: flex; justify-content: center; align-items: center; }
          .bike-signal-ring { position: absolute; width: 44px; height: 44px; background: radial-gradient(circle, rgba(0, 102, 255, 0.28) 0%, transparent 70%); border: 1.5px solid rgba(0, 102, 255, 0.45); border-radius: 50%; animation: rippleAnim 2.2s infinite ease-out; pointer-events: none; }
          .bike-img { width: 44px; height: 44px; object-fit: contain; filter: drop-shadow(0px 6px 10px rgba(0,0,0,0.45)); background: transparent !important; border: none !important; display: block; }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          var sLat = ${sLat};
          var sLon = ${sLon};
          var cLat = ${cLat};
          var cLon = ${cLon};
          var rLat = ${rLat};
          var rLon = ${rLon};
          var isPickedUp = ${isPickedUp};
          var centerLat = rLat > 0 ? rLat : (isPickedUp ? cLat : (sLat > 0 ? sLat : cLat));
          var centerLon = rLon > 0 ? rLon : (isPickedUp ? cLon : (sLon > 0 ? sLon : cLon));

          var map = L.map('map', { zoomControl: false, dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false });
          if (centerLat > 0 && centerLon > 0) { map.setView([centerLat, centerLon], 14); }
          var olaTileUrl = '${getOlaMapsTileUrl()}';
          if (typeof L.maplibreGL === 'function') {
          L.maplibreGL({
            style: 'https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json?api_key=mjtBVYBi8g7MxQMmZCa53QOYCq2beDxhHds9vANS',
            attribution: '© Ola Maps',
          transformRequest: function(url) {
            if (url && url.indexOf('olamaps.io') !== -1 && url.indexOf('api_key=') === -1) {
              url += (url.indexOf('?') === -1 ? '?' : '&') + 'api_key=mjtBVYBi8g7MxQMmZCa53QOYCq2beDxhHds9vANS';
            }
            return { url: url };
          }
        }).addTo(map);
        }

          var bounds = [];

          // Store marker is visible only before pickup
          if (sLat > 0 && sLon > 0 && !isPickedUp) {
            var sHtml = '<div style="background:transparent;border:none;display:flex;align-items:center;justify-content:center;"><img src="${storeBase64}" style="width:34px;height:34px;object-fit:contain;background:transparent;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.3));" alt="Store"/></div>';
            L.marker([sLat, sLon], { icon: L.divIcon({ html: sHtml, iconSize: [34, 34], iconAnchor: [17, 17] }) }).addTo(map);
            bounds.push([sLat, sLon]);
          }

          // 2. Confirmed Customer Delivery Location Marker (Transparent PNG)
          if (cLat > 0 && cLon > 0) {
            var cHtml = '<div style="background:transparent;border:none;display:flex;align-items:center;justify-content:center;"><img src="${customerBase64}" style="width:32px;height:32px;object-fit:contain;background:transparent;filter:drop-shadow(0 3px 6px rgba(0,102,255,0.4));" alt="Customer"/></div>';
            L.marker([cLat, cLon], { icon: L.divIcon({ html: cHtml, iconSize: [32, 32], iconAnchor: [16, 16] }) }).addTo(map);
            bounds.push([cLat, cLon]);
          }

          if (rLat > 0 && rLon > 0) {
            var bHtml = '<div class="marker-wrapper"><div class="bike-signal-ring"></div><img src="${bikeBase64}" class="bike-img"/></div>';
            L.marker([rLat, rLon], { icon: L.divIcon({ className: 'custom-bike-marker', html: bHtml, iconSize: [44, 44], iconAnchor: [22, 22] }), zIndexOffset: 1000 }).addTo(map);
            bounds.push([rLat, rLon]);
          }

          if (bounds.length > 1) {
            try { map.fitBounds(bounds, { padding: [12, 12] }); } catch(e) {}
          }
        </script>
      </body>
      </html>
    `;
  }, [customerCoords, storeCoords, riderLocation, isOutForDelivery, currentStep, categoryTerm]);

  // Full Screen Leaflet Map HTML
  const mapHtml = useMemo(() => {
    const cLat = Number(customerCoords.latitude || 0);
    const cLon = Number(customerCoords.longitude || 0);
    const sLat = Number(storeCoords.latitude || 0);
    const sLon = Number(storeCoords.longitude || 0);
    const isRiderAssigned = Boolean(riderInfo?.riderId || riderInfo?._id || order.riderId || order.deliveryPartnerId);
    const normStat = String(status || order?.status || '').toUpperCase();
    const hasRiderAccepted = Boolean(
      isRiderAssigned && (
        normStat === 'RIDER_ASSIGNED' ||
        normStat === 'RIDER_ACCEPTED' ||
        normStat === 'HEADING_TO_STORE' ||
        normStat === 'REACHED_RESTAURANT' ||
        normStat === 'PROVIDER_ARRIVED' ||
        normStat === 'RIDER_AT_RESTAURANT' ||
        normStat === 'REACHED_PICKUP' ||
        isOutForDelivery ||
        currentStep >= 4
      )
    );
    const hasRider = Boolean(hasRiderAccepted && riderInfo && (riderLocation || latestRiderLocRef.current));
    const rLat = Number(riderLocation?.latitude || latestRiderLocRef.current?.latitude || 0);
    const rLon = Number(riderLocation?.longitude || latestRiderLocRef.current?.longitude || 0);
    const isPickedUp = Boolean(isOutForDelivery || currentStep >= 4);

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js"></script>
        <style>
          * { box-sizing: border-box; }
          body, html { margin:0; padding:0; width:100%; height:100%; overflow:hidden; background:#F8FAFC; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; }
          #map { width:100%; height:100%; }

          /* ── 3D REALISTIC RIDER BIKE MARKER (100% Transparent Background) ── */
          .leaflet-div-icon {
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
          }
          .driver-marker-icon {
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
          }
          .marker-wrapper {
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
            position: relative;
            width: 44px;
            height: 44px;
            display: flex;
            justify-content: center;
            align-items: center;
          }
          .bike-signal-ring {
            position: absolute;
            width: 44px;
            height: 44px;
            background: radial-gradient(circle, rgba(0, 102, 255, 0.28) 0%, rgba(0, 102, 255, 0.05) 60%, transparent 80%);
            border: 1.5px solid rgba(0, 102, 255, 0.45);
            border-radius: 50%;
            animation: signalPulse50 2.4s infinite ease-out;
            pointer-events: none;
          }
          .bike-shadow-pulse {
            position: absolute;
            bottom: 2px;
            width: 28px;
            height: 8px;
            background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.45) 0%, rgba(0, 0, 0, 0) 75%);
            border-radius: 50%;
            pointer-events: none;
            animation: shadowBreathing50 2.4s infinite ease-in-out;
          }
          .bike-rotator {
            background: transparent !important;
            border: none !important;
            position: relative;
            width: 44px;
            height: 44px;
            display: flex;
            justify-content: center;
            align-items: center;
            transition: transform 0.4s cubic-bezier(0.2, 1, 0.3, 1);
            filter: drop-shadow(0px 8px 12px rgba(0, 0, 0, 0.5));
          }
          .bike-idler-container {
            background: transparent !important;
            border: none !important;
            width: 100%;
            height: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
            animation: bikeFloating50 2.4s infinite ease-in-out;
          }
          .bike-engine-vibe {
            background: transparent !important;
            border: none !important;
            width: 100%;
            height: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
            animation: engineVibe50 0.25s infinite linear;
          }
          .bike-img {
            width: 44px;
            height: 44px;
            object-fit: contain;
            background: transparent !important;
            border: none !important;
            display: block;
          }
          @keyframes signalPulse50 {
            0% { transform: scale(0.8); opacity: 0.6; }
            50% { opacity: 0.3; }
            100% { transform: scale(2.6); opacity: 0; }
          }
          @keyframes shadowBreathing50 {
            0%, 100% { transform: scale(1); opacity: 0.5; }
            50% { transform: scale(0.82); opacity: 0.25; }
          }
          @keyframes bikeFloating50 {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-3px); }
          }
          @keyframes engineVibe50 {
            0%, 100% { transform: translateY(0px) rotate(0deg); }
            25% { transform: translateY(-0.6px) rotate(-0.5deg); }
            50% { transform: translateY(0.6px) rotate(0.5deg); }
            75% { transform: translateY(-0.3px) rotate(-0.3deg); }
          }

          /* ── PIN STYLES ── */
          .custom-resto-pin-wrapper, .custom-cust-pin-wrapper {
            position: relative;
            width: 36px;
            height: 46px;
            display: flex;
            flex-direction: column;
            align-items: center;
            cursor: pointer;
            transform: translate(-50%, -100%);
          }
          .resto-pin-shadow {
            position: absolute;
            bottom: -2px;
            width: 16px;
            height: 5px;
            background: rgba(0, 0, 0, 0.35);
            border-radius: 50%;
            filter: blur(1.5px);
          }
          .custom-map-tooltip {
            background: rgba(15, 23, 42, 0.92);
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 8px;
            color: #fff;
            font-size: 12px;
            font-weight: 600;
            padding: 4px 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          var bounds = [];
          var centerLat = ${rLat > 0 ? rLat : (sLat > 0 ? sLat : (cLat > 0 ? cLat : 0))};
          var centerLon = ${rLon > 0 ? rLon : (sLon > 0 ? sLon : (cLon > 0 ? cLon : 0))};
          var hasValidCenter = Boolean(centerLat !== 0 && centerLon !== 0 && !isNaN(centerLat) && !isNaN(centerLon));
          var mapEl = document.getElementById('map');
          var map = L.map('map', { zoomControl: false });
          var cLat = hasValidCenter ? centerLat : 23.2599;
          var cLon = hasValidCenter ? centerLon : 77.4126;
          map.setView([cLat, cLon], hasValidCenter ? 14 : 13);
          var olaTileUrl = '${getOlaMapsTileUrl()}';
          var fallbackTileUrl = olaTileUrl;
          if (typeof L.maplibreGL === 'function') {
          L.maplibreGL({
            style: 'https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json?api_key=mjtBVYBi8g7MxQMmZCa53QOYCq2beDxhHds9vANS',
            attribution: '© Ola Maps',
          transformRequest: function(url) {
            if (url && url.indexOf('olamaps.io') !== -1 && url.indexOf('api_key=') === -1) {
              url += (url.indexOf('?') === -1 ? '?' : '&') + 'api_key=mjtBVYBi8g7MxQMmZCa53QOYCq2beDxhHds9vANS';
            }
            return { url: url };
          }
        }).addTo(map);
        }

          var isPickedUp = ${isPickedUp};
          var hasRiderAccepted = ${hasRiderAccepted};
          var sLat = ${sLat};
          var sLon = ${sLon};
          var cLat = ${cLat};
          var cLon = ${cLon};
          var currentRiderLat = ${rLat};
          var currentRiderLon = ${rLon};
          var riderMarker = null;
          var roadLine = null;
          var roadCasing = null;
          var lastRoutingLat = 0;
          var lastRoutingLon = 0;
          var lastRoutingTime = 0;

          var storeMarker = null;
          var custMarker = null;

          function renderStoreMarker() {
            if (sLat > 0 && sLon > 0 && !isPickedUp && !storeMarker) {
              var storeHtml = '<div class="custom-resto-pin-wrapper">' +
                '<div class="resto-pin-shadow"></div>' +
                '<img src="${storeBase64}" class="map-png-store" style="width:42px;height:42px;object-fit:contain;background:transparent;border:none;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.35));" alt="Store"/>' +
                '</div>';
              var storeIcon = L.divIcon({ className: 'custom-pin store-pin', html: storeHtml, iconSize: [42, 42], iconAnchor: [21, 21] });
              storeMarker = L.marker([sLat, sLon], { icon: storeIcon }).addTo(map);
            }
          }

          function removeStoreMarker() {
            if (storeMarker) {
              map.removeLayer(storeMarker);
              storeMarker = null;
            }
          }

          function renderCustMarker() {
            if (cLat > 0 && cLon > 0 && !custMarker) {
              var custHtml = '<div class="custom-cust-pin-wrapper">' +
                '<div class="resto-pin-shadow"></div>' +
                '<img src="${customerBase64}" class="map-png-cust" style="width:40px;height:40px;object-fit:contain;background:transparent;border:none;filter:drop-shadow(0 4px 8px rgba(0,102,255,0.45));" alt="Delivery Address"/>' +
                '</div>';
              var custIcon = L.divIcon({ className: 'custom-pin cust-pin', html: custHtml, iconSize: [40, 40], iconAnchor: [20, 20] });
              custMarker = L.marker([cLat, cLon], { icon: custIcon }).addTo(map);
            }
          }

          function removeCustMarker() {
            // Keep confirmed delivery address visible on map at all times per specification
          }

          // Initial Markers: Store remains until pickup; customer always remains
          if (sLat > 0 && sLon > 0 && !isPickedUp) {
            renderStoreMarker();
            bounds.push([sLat, sLon]);
          }
          if (cLat > 0 && cLon > 0) {
            renderCustMarker();
            bounds.push([cLat, cLon]);
          }

          // 3. Realistic 3D Bike Marker Icon Template
          var bikeHtml = '<div class="marker-wrapper" id="driver-wrapper">' +
            '<div class="bike-signal-ring"></div>' +
            '<div class="bike-shadow-pulse" id="bike-shadow"></div>' +
            '<div class="bike-rotator" id="bike-rotator">' +
              '<div class="bike-idler-container" id="bike-idler">' +
                '<div class="bike-engine-vibe">' +
                  '<img src="${bikeBase64}" class="bike-img" alt="Rider"/>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>';

          var bikeIcon = L.divIcon({
            className: 'driver-marker-icon',
            html: bikeHtml,
            iconSize: [44, 44],
            iconAnchor: [22, 22]
          });

          // Rider Marker: ONLY rendered when Rider has actually accepted & coordinates exist (Stage C+)
          if (hasRiderAccepted && currentRiderLat > 0 && currentRiderLon > 0) {
            riderMarker = L.marker([currentRiderLat, currentRiderLon], { icon: bikeIcon, zIndexOffset: 1000 }).addTo(map);
            bounds.push([currentRiderLat, currentRiderLon]);
          }

          function getDistanceMeters(lat1, lon1, lat2, lon2) {
            var R = 6371e3;
            var f1 = lat1 * Math.PI/180;
            var f2 = lat2 * Math.PI/180;
            var df = (lat2-lat1) * Math.PI/180;
            var dl = (lon2-lon1) * Math.PI/180;
            var a = Math.sin(df/2) * Math.sin(df/2) + Math.cos(f1) * Math.cos(f2) * Math.sin(dl/2) * Math.sin(dl/2);
            return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
          }

          function calculateBearing(startLat, startLng, destLat, destLng) {
            var startLatRad = startLat * Math.PI / 180;
            var startLngRad = startLng * Math.PI / 180;
            var destLatRad = destLat * Math.PI / 180;
            var destLngRad = destLng * Math.PI / 180;
            var y = Math.sin(destLngRad - startLngRad) * Math.cos(destLatRad);
            var x = Math.cos(startLatRad) * Math.sin(destLatRad) - Math.sin(startLatRad) * Math.cos(destLatRad) * Math.cos(destLngRad - startLngRad);
            return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
          }

          function drawRouteLine(coords) {
            if (roadLine) map.removeLayer(roadLine);
            if (roadCasing) map.removeLayer(roadCasing);
            roadCasing = L.polyline(coords, { color: '#BE185D', weight: 7, opacity: 0.45, lineCap: 'round', lineJoin: 'round' }).addTo(map);
            roadLine = L.polyline(coords, { color: '#EC4899', weight: 4.5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).addTo(map);
            try {
              map.fitBounds(roadLine.getBounds(), { padding: [45, 45] });
            } catch(e) {}
          }

          function fetchRoadRoute(fromLat, fromLon, toLat, toLon) {
            if (!fromLat || !fromLon || !toLat || !toLon) return;
            var now = Date.now();
            var distSinceLast = getDistanceMeters(fromLat, fromLon, lastRoutingLat, lastRoutingLon);
            if (now - lastRoutingTime < 2500 && distSinceLast < 50) return;
            lastRoutingLat = fromLat;
            lastRoutingLon = fromLon;
            lastRoutingTime = now;

            // Pure Ola Maps Direct Route
            drawRouteLine([[fromLat, fromLon], [toLat, toLon]]);
          }

          // Route Calculation:
          // 1. If Rider Accepted: Rider GPS -> Restaurant (or Customer if picked up)
          // 2. If Supplier Accepted (RESTAURANT_ACCEPTED / PREPARING / FOOD_READY / ACCEPTED): Store -> Customer
          var isSupplierAccepted = Boolean(
            normStat === 'RESTAURANT_ACCEPTED' ||
            normStat === 'PREPARING' ||
            normStat === 'FOOD_READY' ||
            normStat === 'ACCEPTED' ||
            normStat === 'STARTED'
          );

          if (hasRiderAccepted && currentRiderLat > 0 && currentRiderLon > 0) {
            var targetLat = isPickedUp ? cLat : sLat;
            var targetLon = isPickedUp ? cLon : sLon;
            fetchRoadRoute(currentRiderLat, currentRiderLon, targetLat, targetLon);
          } else if (isSupplierAccepted && sLat > 0 && sLon > 0 && cLat > 0 && cLon > 0) {
            fetchRoadRoute(sLat, sLon, cLat, cLon);
          } else if (bounds.length > 0) {
            map.fitBounds(bounds, { padding: [50, 50] });
          }

          // Exposed Hook: Draw road line when supplier accepts order in real time
          window.updateSupplierAcceptedRoute = function(sL, sLn, cL, cLn) {
            if (sL > 0 && sLn > 0 && cL > 0 && cLn > 0 && !hasRiderAccepted) {
              fetchRoadRoute(sL, sLn, cL, cLn);
            }
          };

          // Exposed Live Update Hook: Updates Rider Position Smoothly Without Page Reload
          window.updateRiderLiveGPS = function(lat, lon, heading) {
            lat = Number(lat);
            lon = Number(lon);
            if (!lat || !lon || isNaN(lat) || isNaN(lon) || lat <= 0 || lon <= 0) return;

            var prevLat = currentRiderLat;
            var prevLon = currentRiderLon;

            // Reject unrealistic teleports (> 120m in single update) to avoid erratic jumps per Point 5
            if (prevLat > 0 && prevLon > 0) {
              var stepDist = getDistanceMeters(prevLat, prevLon, lat, lon);
              if (stepDist > 120) return;
            }

            currentRiderLat = lat;
            currentRiderLon = lon;

            hasRiderAccepted = true;
            if (mapEl && mapEl.style.visibility === 'hidden') {
              mapEl.style.visibility = 'visible';
              map.setView([lat, lon], 15);
            }

            // Always maintain Pink Bike Marker visible even within 10m of destination per Point 5
            if (!riderMarker) {
              riderMarker = L.marker([lat, lon], { icon: bikeIcon, zIndexOffset: 1600 }).addTo(map);
            } else {
              riderMarker.setLatLng([lat, lon]);
            }

            // Heading rotation
            var bearing = heading;
            if ((!bearing || isNaN(bearing)) && prevLat > 0 && prevLon > 0) {
              bearing = calculateBearing(prevLat, prevLon, lat, lon);
            }
            if (bearing !== undefined && bearing !== null && !isNaN(bearing)) {
              var rotator = document.getElementById('bike-rotator');
              if (rotator) {
                rotator.style.transform = 'rotate(' + bearing + 'deg)';
              }
            }

            var targetLat = isPickedUp ? cLat : sLat;
            var targetLon = isPickedUp ? cLon : sLon;
            if (targetLat > 0 && targetLon > 0) {
              fetchRoadRoute(lat, lon, targetLat, targetLon);
            }
          };

          // Exposed Status Switch: When Order is Picked Up, Route Destination Switches to Customer (both markers stay visible)
          window.setPickedUpStatus = function(pickedUp) {
            isPickedUp = Boolean(pickedUp);
            if (isPickedUp) {
              removeStoreMarker();
            } else {
              renderStoreMarker();
            }
            renderCustMarker();
            var targetLat = isPickedUp ? cLat : sLat;
            var targetLon = isPickedUp ? cLon : sLon;
            if (currentRiderLat > 0 && currentRiderLon > 0 && targetLat > 0 && targetLon > 0) {
              fetchRoadRoute(currentRiderLat, currentRiderLon, targetLat, targetLon);
            }
          };
        </script>
      </body>
      </html>
    `;
  }, [customerCoords.latitude, customerCoords.longitude, storeCoords.latitude, storeCoords.longitude, Boolean(riderInfo), restaurantName, isOutForDelivery, currentStep]);

  return (
    <View style={styles.rootScreenContainer}>
      <StatusBar hidden={false} barStyle="light-content" backgroundColor="#000000" translucent />

      {/* 1. TOP BACKGROUND VIDEO LAYER (FULL WIDTH HERO / BACKGROUND) */}
      <Animated.View
        style={[
          styles.bgVideoHeroContainer,
          {
            height: EXPANDED_VIDEO_HEIGHT,
            transform: [
              { translateY: videoTranslateY },
              { scale: videoScale },
            ],
            opacity: videoOpacity,
          },
        ]}
        pointerEvents="none"
      >
        {/* Native Instant Thumbnail Poster while WebView boots (Zero delay visual) */}
        {adminLiveTrackingMedia?.lottieUrl ? (
          <LottieAnimation
            source={adminLiveTrackingMedia.lottieUrl}
            width="100%"
            height={EXPANDED_VIDEO_HEIGHT}
            speed={adminLiveTrackingMedia.speed || 1.5}
            loop={adminLiveTrackingMedia.loop !== false}
            autoplay={adminLiveTrackingMedia.autoplay !== false}
            isPlaying={!mapModalVisible}
            preserveAspectRatio="xMidYMin slice"
            style={lottieHeroStyle as any}
          />
        ) : restaurantImageUri ? (
          <Image
            source={{ uri: restaurantImageUri }}
            style={[StyleSheet.absoluteFill, { width: '100%', height: EXPANDED_VIDEO_HEIGHT }]}
            resizeMode="cover"
          />
        ) : null}
        {!adminLiveTrackingMedia?.lottieUrl && (
          <WebViewComponent
            ref={bgVideoRef}
            originWhitelist={['*']}
            source={bgVideoSource}
            style={styles.bgVideoWebView}
            scrollEnabled={false}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            cacheEnabled={true}
            androidHardwareAccelerationDisabled={false}
            androidLayerType="hardware"
            renderToHardwareTextureAndroid={true}
            allowsInlineMediaPlayback={true}
            mediaPlaybackRequiresUserAction={false}
          />
        )}
        {/* Subtle bottom gradient to blend seamlessly into content */}
        <View style={styles.bgVideoDarkGradientOverlay} />
      </Animated.View>

      {/* 2. FLOATING TOP HEADER BAR (CLEAN & 100% TRANSPARENT, HIDES ON SCROLL UP) */}
      <Animated.View
        style={[
          styles.floatingHeaderBar,
          {
            opacity: headerOpacity,
            transform: [{ translateY: headerTranslateY }],
          },
        ]}
        pointerEvents="box-none"
      >
        <SafeAreaView style={styles.headerSafeAreaWrap}>
          <View style={styles.headerInnerRow}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={styles.backChevron}>‹</Text>
            </TouchableOpacity>

            <View style={styles.headerBrandCenter} />

            <TouchableOpacity
              style={styles.helpButton}
              onPress={() => setHelpModalVisible(true)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.helpButtonText}>Help</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Animated.View>

      {/* 3. SCROLLABLE CUSTOMER ORDER CONTENT (OVERLAID ON TOP OF VIDEO) */}
      <Animated.ScrollView
        style={styles.mainContentScrollView}
        contentContainerStyle={styles.mainContentScrollContainer}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        bounces={false}
        overScrollMode="never"
        nestedScrollEnabled={true}
        keyboardShouldPersistTaps="handled"
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
      >
        {/* Transparent Top Spacer to reveal the background video */}
        <View style={{ height: EXPANDED_VIDEO_HEIGHT - 38 }} pointerEvents="none" />

        {/* Sheet Content Wrapper with curved top corners */}
        <View style={styles.sheetContentWrapper}>
          {/* Drag handle indicator bar */}
          <View style={styles.sheetDragBarWrap}>
            <View style={styles.sheetDragBar} />
          </View>

          {/* 1. TOP STATUS CARD (DYNAMIC ACCENT & STATUS) */}
          <View style={[styles.topStatusCard, { borderLeftWidth: 4.5, borderLeftColor: currentStatusColor }]}>
            <View style={styles.topCardLeft}>
              <View style={styles.topCardStoreRow}>
                {restaurantImageUri ? (
                  <Image source={{ uri: restaurantImageUri }} style={styles.topStoreRealImg} resizeMode="cover" />
                ) : (
                  <View style={styles.topStorePlaceholder}>
                    <Text style={{ fontSize: 13 }}>🏪</Text>
                  </View>
                )}
                <Text style={styles.storeNameLabel} numberOfLines={1}>
                  {restaurantName}
                </Text>
              </View>
              <Text style={[styles.statusHeading, { color: '#0F172A' }]} numberOfLines={1}>
                {statusTitle}
              </Text>
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: `${currentStatusColor}14`,
                    borderColor: `${currentStatusColor}40`,
                  },
                ]}
              >
                <Text style={[styles.statusPillText, { color: currentStatusColor }]}>
                  {statusSubtitle}
                </Text>
              </View>
              {isFoodReady && customerPickupOtp && (
                <View style={{
                  marginTop: 8,
                  alignSelf: 'flex-start',
                  backgroundColor: '#EFF6FF',
                  borderWidth: 1,
                  borderColor: '#2563EB',
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                }}>
                  <Text style={{ color: '#1D4ED8', fontSize: 12, fontWeight: '900', letterSpacing: 1.5 }}>
                    Pickup OTP: {customerPickupOtp}
                  </Text>
                </View>
              )}
            </View>

            {currentStep !== 0 && currentStep !== 5 && !isCompleted && (
              <TouchableOpacity
                style={styles.mapThumbnailContainer}
                activeOpacity={0.88}
                onPress={() => setMapModalVisible(true)}
              >
                <WebView
                  source={{ html: mapHtmlMini }}
                  style={styles.mapThumbnailImage}
                  scrollEnabled={false}
                  pointerEvents="none"
                  javaScriptEnabled={true}
                  domStorageEnabled={true}
                />
                <View style={[styles.mapPinBadge, { backgroundColor: currentStatusColor }]}>
                  <Text style={styles.mapPinText}>📍 Live Map</Text>
                </View>
                <View style={[styles.mapExpandOverlay, { backgroundColor: currentStatusColor }]}>
                  <Text style={styles.mapExpandIcon}>⤢</Text>
                </View>
              </TouchableOpacity>
            )}
          </View>

          {/* REAL OLA MAPS LIVE TRACKING CARD */}
          {currentStep !== 0 && currentStep !== 5 && !isCompleted && !isCancelled && (
            <TouchableOpacity
              activeOpacity={0.92}
              onPress={() => setMapModalVisible(true)}
              style={styles.realLiveMapCard}
            >
              <View style={styles.realLiveMapHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 16 }}>{categoryTerm.icon || '📍'}</Text>
                  <Text style={styles.realLiveMapTitle}>Order Tracking</Text>
                </View>
                <View style={styles.realLiveMapExpandTag}>
                  <Text style={styles.realLiveMapExpandTagText}>Tap to Expand ⤢</Text>
                </View>
              </View>

              <View style={styles.realLiveMapWebViewContainer}>
                <WebView
                  source={{ html: mapHtmlMini }}
                  style={StyleSheet.absoluteFill}
                  scrollEnabled={false}
                  pointerEvents="none"
                  javaScriptEnabled={true}
                  domStorageEnabled={true}
                />
                <View style={styles.realLiveMapStatusStrip}>
                  <View style={[styles.realLiveMapStatusDot, { backgroundColor: currentStatusColor }]} />
                  <Text style={styles.realLiveMapStatusStripText} numberOfLines={1}>
                    {isOutForDelivery
                      ? 'Rider en route to delivery address'
                      : `Rider at ${categoryTerm.storeNameType} • Pickup stage`}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          )}

          {/* Professional Cancel Order Button */}
          {isCancellable && (
            <TouchableOpacity
              style={styles.cancelOrderBtn}
              onPress={handleRequestCancel}
              activeOpacity={0.82}
            >
              <View style={styles.cancelOrderBtnInner}>
                <Icon name="close" size={14} color="#EF4444" />
                <Text style={styles.cancelOrderBtnText}>Cancel Order</Text>
              </View>
            </TouchableOpacity>
          )}

          {/* 2. PAYMENT / BILLING STATUS PILL */}
          {isCancelled ? (
            <View style={styles.cancelledPaymentCard}>
              <View style={styles.cancelledBadgeRow}>
                <View style={styles.cancelledIconPill}>
                  <Icon name="close" size={16} color="#EF4444" />
                </View>
                <View style={styles.cancelledTextWrap}>
                  <Text style={styles.cancelledTitle}>
                    Order Cancelled {order?.cancelledBy ? `(By ${String(order.cancelledBy).toUpperCase()})` : ''}
                  </Text>
                  <Text style={styles.cancelledSubtitle}>
                    Reason: {order?.cancellationReason || 'Order was cancelled'}
                  </Text>
                </View>
              </View>

              <View style={styles.cancelledBreakdownBox}>
                <View style={styles.cancelledRow}>
                  <Text style={styles.cancelledLabel}>Payment Status:</Text>
                  <Text style={styles.cancelledVal}>
                    {isPaid ? 'Paid' : 'Cash (No charge)'}
                  </Text>
                </View>
                <View style={styles.cancelledRow}>
                  <Text style={styles.cancelledLabel}>Paid Amount:</Text>
                  <Text style={styles.cancelledVal}>
                    ₹{Number(order.paidAmount ?? (isPaid ? totalAmount : 0))}
                  </Text>
                </View>
                <View style={styles.cancelledDivider} />
                <View style={styles.cancelledRow}>
                  <Text style={[styles.cancelledLabel, { fontWeight: '700', color: '#0F172A' }]}>
                    Refund Amount:
                  </Text>
                  <Text
                    style={[
                      styles.cancelledVal,
                      {
                        fontWeight: '800',
                        color: Number(order.refundAmount || 0) > 0 ? '#16A34A' : '#EF4444',
                        fontSize: 16,
                      },
                    ]}
                  >
                    ₹{Number(order.refundAmount || 0)}
                  </Text>
                </View>
                {Boolean(order.isNonRefundable || (order.refundAmount === 0 && isPaid)) && (
                  <View style={styles.nonRefundTagBox}>
                    <Text style={styles.nonRefundTagText}>
                      ⚠️ Non-Refundable (Order was already ready)
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ) : (
            <View style={styles.paymentCard}>
              <View style={styles.paymentTextWrap}>
                <Text style={styles.paymentTitle}>
                  Payment of ₹{totalAmount} {isPaid ? 'completed' : 'pending'}
                </Text>
                <Text style={styles.paymentSubtitle}>
                  {isPaid
                    ? `Payment Successful — Amount Paid via ${paymentMethodLabel}`
                    : 'Pay now, or pay to the delivery partner using Cash/UPI'}
                </Text>
              </View>

              {!isPaid ? (
                <TouchableOpacity
                  style={styles.payNowButton}
                  onPress={() => {
                    Alert.alert(
                      'Payment Options',
                      `Pay ₹${totalAmount} via Cash on Delivery or UPI on arrival.`,
                      [{ text: 'OK' }]
                    );
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.payNowText}>Pay now ›</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.paidBadge}>
                  <Text style={styles.paidBadgeText}>Paid ✓</Text>
                </View>
              )}
              <TouchableOpacity
                onPress={() => setBillModalVisible(true)}
                activeOpacity={0.8}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: '#EFF6FF',
                  borderWidth: 1,
                  borderColor: '#BFDBFE',
                  paddingHorizontal: 9,
                  paddingVertical: 6,
                  borderRadius: 10,
                  marginLeft: 6,
                }}
              >
                <Icon name="bill-invoice" size={16} />
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#0057FF' }}>Bill</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── CUSTOMER DELIVERY OTP CARD ── */}
          {!isCancelled && currentStep !== 5 && (
            <View style={styles.customerDeliveryOtpCard}>
              <View style={styles.customerDeliveryOtpHeader}>
                <View style={styles.customerDeliveryOtpMain}>
                  <View style={styles.customerDeliveryOtpIconBadge}>
                    <Text style={{ fontSize: 20 }}>🔐</Text>
                  </View>
                  <View style={styles.customerDeliveryOtpTextWrap}>
                    <Text style={styles.customerDeliveryOtpTitle}>Delivery OTP</Text>
                    <Text style={styles.customerDeliveryOtpSubtitle}>
                      Share OTP with delivery partner upon delivery
                    </Text>
                  </View>
                </View>
                <View style={styles.customerDeliveryOtpShieldBadge}>
                  <Text style={styles.customerDeliveryOtpShieldText} numberOfLines={1}>SECURE PIN</Text>
                </View>
              </View>

              {/* OTP Digits Row */}
              <View style={styles.customerDeliveryOtpDigitsRow}>
                {otpDigits.map((digit: string, idx: number) => (
                  <View key={idx} style={styles.customerDeliveryOtpDigitBox}>
                    <Text style={styles.customerDeliveryOtpDigitText}>{digit}</Text>
                  </View>
                ))}
              </View>

            </View>
          )}

          {/* 3. CUSTOMER DELIVERY DETAILS CARD (DELIVERING TO) */}
          <View style={styles.customerDetailsCard}>
            <View style={styles.customerHeaderRow}>
              <View style={styles.customerAvatarCircle}>
                <Text style={styles.customerAvatarLetter}>
                  {(customerName || 'U').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.customerInfoCol}>
                <View style={styles.customerTitleRow}>
                  <Text style={styles.customerSectionLabel}>📍 DELIVERING TO</Text>
                  <View style={styles.customerTag}>
                    <Text style={styles.customerTagText}>You</Text>
                  </View>
                </View>
                <Text style={styles.customerNameText}>{customerName}</Text>
                {customerPhone ? (
                  <Text style={styles.customerPhoneText}>📞 {customerPhone}</Text>
                ) : null}
                <Text style={styles.customerAddressText} numberOfLines={2}>
                  🏠 {resolvedAddress || customerAddress || 'Delivery Address'}
                </Text>

                {/* 📍 MODULE 05: Customer Alternative Drop */}
                {(currentStep >= 2 || order?.status === 'OUT_FOR_DELIVERY' || order?.status === 'PICKED_UP' || order?.deliveryStatus === 'OUT_FOR_DELIVERY') && (
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#EFF6FF',
                      borderWidth: 1.5,
                      borderColor: '#3B82F6',
                      borderRadius: 12,
                      paddingVertical: 9,
                      paddingHorizontal: 12,
                      marginTop: 10,
                      gap: 8,
                    }}
                    onPress={handleAlternativeDrop}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 16 }}>📍</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#1D4ED8', fontWeight: '800', fontSize: 13 }}>
                        Deliver Here
                      </Text>
                      <Text style={{ color: '#3B82F6', fontSize: 11, marginTop: 1 }}>
                        Request delivery at your current live location
                      </Text>
                    </View>
                    <Text style={{ color: '#1D4ED8', fontSize: 16, fontWeight: '900' }}>➔</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>

          {currentStep !== 0 && (<> {/* 4. RIDER / DELIVERY PARTNER CARD */}
            {riderInfo ? (
              <View style={styles.riderCard}>
                <View style={styles.riderHeaderRow}>
                  {(() => {
                    const rawPhoto = riderInfo.photo || riderInfo.profilePicture || riderInfo.avatar;
                    const photoUri =
                      rawPhoto && (rawPhoto.startsWith('http') || rawPhoto.startsWith('data:'))
                        ? rawPhoto
                        : rawPhoto
                          ? `${UPLOADS_URL}${rawPhoto.replace('/uploads', '')}`
                          : null;

                    return photoUri ? (
                      <Image source={{ uri: photoUri }} style={styles.riderAvatar} />
                    ) : (
                      <View style={[styles.riderAvatar, { backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#BFDBFE' }]}>
                        <Text style={{ fontSize: 24 }}>🛵</Text>
                      </View>
                    );
                  })()}
                  <View style={styles.riderTextColumn}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={styles.riderName}>{riderInfo.name || 'Delivery Partner'}</Text>
                      <View style={styles.mapRiderVerifiedBadge}>
                        <Text style={styles.mapRiderVerifiedText}>✓ Verified</Text>
                      </View>
                    </View>
                    <Text style={styles.riderVehicle}>
                      🛵 {riderInfo.vehicleType || 'Bike'} • {riderInfo.vehicleNumber || 'Fast Fleet'}
                    </Text>
                    <View style={styles.riderRatingBadge}>
                      <Text style={styles.riderRatingText}>⭐ {Number(riderInfo.rating || 4.9).toFixed(1)} • Delivery Partner</Text>
                    </View>
                  </View>
                </View>

                {/* Action Buttons: Call & Chat */}
                <View style={styles.riderActionRow}>
                  <TouchableOpacity
                    style={[styles.actionBtnPrimary, { backgroundColor: currentStatusColor }]}
                    onPress={handleCallRider}
                    activeOpacity={0.85}
                  >
                    <Icon name="call" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.actionBtnPrimaryText}>Call Partner</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionBtnSecondary}
                    onPress={handleChatRider}
                    activeOpacity={0.85}
                  >
                    <Icon name="chatbubble-outline" size={14} color="#0066FF" style={{ marginRight: 6 }} />
                    <Text style={styles.actionBtnSecondaryText}>Chat Partner</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.riderTrustRow}>
                  <Text style={styles.riderTrustText}>🛡️ Contactless delivery & temperature verified</Text>
                </View>
              </View>
            ) : (
              <View style={styles.riderSearchingCard}>
                <View style={styles.searchingHeaderRow}>
                  <View style={styles.searchingIconBox}>
                    <Text style={styles.searchingBikeIcon}>🛵</Text>
                  </View>
                  <View style={styles.searchingTextColumn}>
                    <Text style={styles.searchingTitle}>Searching rider</Text>
                  </View>
                </View>
              </View>
            )}

          </>)} {/* 5. RESTAURANT SUMMARY & ACTIONS */}
          <View style={styles.storeDetailsCard}>
            <View style={styles.storeHeaderRow}>
              {restaurantImageUri ? (
                <Image source={{ uri: restaurantImageUri }} style={styles.storeHeaderRealImg} resizeMode="cover" />
              ) : (
                <View style={styles.storeIconBox}>
                  <Text style={styles.storeEmoji}>🏪</Text>
                </View>
              )}
              <View style={styles.storeInfoColumn}>
                <Text style={styles.storeDetailsTitle}>{restaurantName}</Text>
                <Text style={styles.storeCategorySub}>{categoryName} Order • ID: #{String(bookingId).slice(-6)}</Text>
              </View>
            </View>

            {/* Store Real Address */}
            {storeAddress ? (
              <View style={styles.storeAddressRow}>
                <Text style={styles.storeAddressText} numberOfLines={2}>
                  📍 {storeAddress}
                </Text>
              </View>
            ) : null}

            {/* Items Breakdown with Real Thumbnail Images */}
            {items.length > 0 ? (
              <View style={styles.itemsList}>
                {items.map((it: any, idx: number) => {
                  const rawImg = it.image || it.imageUrl || it.photo || (Array.isArray(it.images) ? it.images[0] : null);
                  const itImgUri = rawImg && typeof rawImg === 'string' && rawImg.trim()
                    ? (rawImg.startsWith('http') || rawImg.startsWith('data:') ? rawImg : `${UPLOADS_URL}${rawImg.replace('/uploads', '')}`)
                    : null;

                  return (
                    <View key={idx} style={styles.itemRowWithThumb}>
                      <View style={styles.itemThumbWrap}>
                        {itImgUri ? (
                          <Image source={{ uri: itImgUri }} style={styles.itemThumbImg} resizeMode="cover" />
                        ) : (
                          <View style={styles.itemThumbPlaceholder}>
                            <Text style={{ fontSize: 16 }}>🍲</Text>
                          </View>
                        )}
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.itemName}>
                          {it.name} <Text style={styles.itemQty}>× {it.quantity || 1}</Text>
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                          <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '600' }}>
                            ₹{it.price || 0} each
                          </Text>
                          {it.isRefundable !== undefined && (
                            <Text style={{ fontSize: 10, fontWeight: '700', color: it.isRefundable ? '#15803D' : '#94A3B8' }}>
                              {it.isRefundable ? '• ✓ Refundable' : '• Non-Refundable'}
                            </Text>
                          )}
                        </View>
                      </View>
                      <Text style={styles.itemPrice}>
                        ₹{(Number(it.price || 0) * Number(it.quantity || 1)).toFixed(0)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {/* Store Actions: Chat & Call */}
            <View style={styles.storeActionRow}>
              <TouchableOpacity
                style={styles.storeActionBtn}
                onPress={handleCallStore}
                activeOpacity={0.85}
              >
                <Text style={styles.storeActionBtnText}>📞 Call Store</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.storeActionBtnFilled}
                onPress={handleChatStore}
                activeOpacity={0.85}
              >
                <Text style={styles.storeActionBtnFilledText}>💬 Chat with Store</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 6. RATE YOUR ORDER CARD (Delivered / Completed) */}
          {currentStep === 5 && (
            <View style={styles.ratingCard}>
              <View style={styles.ratingHeaderRow}>
                <Text style={styles.ratingCardTitle}>⭐ Rate Your Experience</Text>
                <Text style={styles.ratingCardSubtitle}>Help us improve by rating the restaurant and delivery partner</Text>
              </View>

              {/* Target Selector Tabs: Restaurant vs Rider */}
              <View style={styles.ratingTabRow}>
                <TouchableOpacity
                  style={[styles.ratingTabBtn, ratingTarget === 'restaurant' && styles.ratingTabBtnActive]}
                  onPress={() => setRatingTarget('restaurant')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.ratingTabText, ratingTarget === 'restaurant' && styles.ratingTabTextActive]}>
                    🏪 Restaurant {restaurantRated ? '✓' : ''}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.ratingTabBtn, ratingTarget === 'rider' && styles.ratingTabBtnActive]}
                  onPress={() => setRatingTarget('rider')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.ratingTabText, ratingTarget === 'rider' && styles.ratingTabTextActive]}>
                    🛵 Delivery Partner {riderRated ? '✓' : ''}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Tab Content: Restaurant Rating */}
              {ratingTarget === 'restaurant' && (
                <View style={styles.ratingContentBox}>
                  <Text style={styles.ratingTargetName}>{restaurantName || 'Restaurant'}</Text>
                  <Text style={styles.ratingPromptText}>How was the food and packaging?</Text>

                  {/* Star Row */}
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <TouchableOpacity
                        key={star}
                        onPress={() => setRestaurantStars(star)}
                        activeOpacity={0.7}
                        style={styles.starTouch}
                      >
                        <Text style={[styles.starEmoji, star <= restaurantStars ? styles.starFilled : styles.starEmpty]}>
                          {star <= restaurantStars ? '★' : '☆'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Feedback Input */}
                  <TextInput
                    style={styles.ratingFeedbackInput}
                    placeholder="Leave comments about food taste, quality, packaging..."
                    placeholderTextColor="#94A3B8"
                    value={restaurantFeedback}
                    onChangeText={setRestaurantFeedback}
                    multiline
                    numberOfLines={3}
                  />

                  {/* Submit Button */}
                  <TouchableOpacity
                    style={[styles.submitRatingBtn, submittingRating && { opacity: 0.6 }]}
                    onPress={() => handleRateOrder('restaurant')}
                    disabled={submittingRating}
                    activeOpacity={0.85}
                  >
                    {submittingRating ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.submitRatingBtnText}>
                        {restaurantRated ? '✓ Update Restaurant Rating' : 'Submit Restaurant Rating'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {/* Tab Content: Rider Rating */}
              {ratingTarget === 'rider' && (
                <View style={styles.ratingContentBox}>
                  <Text style={styles.ratingTargetName}>{riderInfo?.name || 'Delivery Partner'}</Text>
                  <Text style={styles.ratingPromptText}>How was the delivery service and speed?</Text>

                  {/* Star Row */}
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <TouchableOpacity
                        key={star}
                        onPress={() => setRiderStars(star)}
                        activeOpacity={0.7}
                        style={styles.starTouch}
                      >
                        <Text style={[styles.starEmoji, star <= riderStars ? styles.starFilled : styles.starEmpty]}>
                          {star <= riderStars ? '★' : '☆'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Feedback Input */}
                  <TextInput
                    style={styles.ratingFeedbackInput}
                    placeholder="Leave comments about delivery partner, speed, politeness..."
                    placeholderTextColor="#94A3B8"
                    value={riderFeedback}
                    onChangeText={setRiderFeedback}
                    multiline
                    numberOfLines={3}
                  />

                  {/* Submit Button */}
                  <TouchableOpacity
                    style={[styles.submitRatingBtn, submittingRating && { opacity: 0.6 }]}
                    onPress={() => handleRateOrder('rider')}
                    disabled={submittingRating}
                    activeOpacity={0.85}
                  >
                    {submittingRating ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.submitRatingBtnText}>
                        {riderRated ? '✓ Update Rider Rating' : 'Submit Rider Rating'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          <View style={{ height: 40 }} />
        </View>
      </Animated.ScrollView>

      {/* FULL-SCREEN INTERACTIVE MAP MODAL (Triggered when tapping top-right Map thumbnail) */}
      <Modal
        visible={mapModalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setMapModalVisible(false)}
      >
        <SafeAreaView style={styles.mapModalContainer}>
          <StatusBar hidden={false} barStyle="light-content" backgroundColor={currentStatusColor} />

          {/* Map Header with Dynamic Status Accent */}
          <View style={[styles.mapModalHeader, { backgroundColor: currentStatusColor }]}>
            <TouchableOpacity
              style={styles.mapCloseBtn}
              onPress={() => setMapModalVisible(false)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Icon name="close" size={15} color="#FFFFFF" />
              <Text style={styles.mapCloseBtnText}>Close</Text>
            </TouchableOpacity>

            <View style={styles.mapHeaderTitleWrap}>
              <Text style={styles.mapModalStatusTitle}>{statusTitle}</Text>
              <Text style={styles.mapModalSubtitle} numberOfLines={1}>
                {restaurantName}
              </Text>
            </View>

            <View style={{ width: 60 }} />
          </View>

          {/* Map WebView Area (Occupies top 40% of screen) */}
          <View style={styles.mapWebViewContainer}>
            <WebView
              ref={mapWebViewRef}
              source={{ html: mapHtml }}
              style={styles.fullMapWebView}
              javaScriptEnabled
              domStorageEnabled
              androidHardwareAccelerationDisabled={false}
              androidLayerType="hardware"
              renderToHardwareTextureAndroid={true}
              onLoadEnd={() => {
                const curLat = Number(riderLocation?.latitude || latestRiderLocRef.current?.latitude || 0);
                const curLon = Number(riderLocation?.longitude || latestRiderLocRef.current?.longitude || 0);
                if (curLat > 0 && curLon > 0 && mapWebViewRef.current) {
                  mapWebViewRef.current.injectJavaScript(`
                    if (window.updateRiderLiveGPS) {
                      window.updateRiderLiveGPS(${curLat}, ${curLon}, 0);
                    }
                    if (window.setPickedUpStatus) {
                      window.setPickedUpStatus(${isOutForDelivery});
                    }
                    true;
                  `);
                }
              }}
            />
          </View>

          {/* ZOMATO-STYLE SCROLLABLE BOTTOM SHEET */}
          <View style={styles.mapScrollableSheet}>
            <View style={styles.mapSheetDragPillWrap}>
              <View style={styles.mapSheetDragPill} />
            </View>

            <ScrollView
              style={styles.mapSheetScrollView}
              contentContainerStyle={styles.mapSheetScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={[styles.mapStatusHeaderCard, { borderLeftColor: currentStatusColor }]}>
                <View style={styles.mapStatusTopRow}>
                  <View
                    style={[
                      styles.mapStatusPillLarge,
                      {
                        backgroundColor: `${currentStatusColor}18`,
                        borderColor: `${currentStatusColor}45`,
                      },
                    ]}
                  >
                    <View style={[styles.mapStatusDotLarge, { backgroundColor: currentStatusColor }]} />
                    <Text style={[styles.mapStatusPillTextLarge, { color: currentStatusColor }]}>
                      {statusTitle}
                    </Text>
                  </View>
                  <Text style={styles.mapOrderIdText}>#{String(bookingId).slice(-6)}</Text>
                </View>

                <Text style={styles.mapStatusSubtitleLarge}>{statusSubtitle}</Text>

                {currentStep > 0 && currentStep < 5 && (
                  <View style={styles.mapProgressWrap}>
                    <View style={styles.mapProgressTrack}>
                      <View
                        style={[
                          styles.mapProgressFill,
                          {
                            width: `${Math.min(100, Math.max(20, (currentStep / 5) * 100))}%`,
                            backgroundColor: currentStatusColor,
                          },
                        ]}
                      />
                    </View>
                    <View style={styles.mapProgressMeta}>
                      <Text style={styles.mapProgressStepText}>Stage {currentStep} of 5</Text>
                      <Text style={[styles.mapProgressPercentText, { color: currentStatusColor }]}>
                        {Math.round((currentStep / 5) * 100)}%
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              {/* 2. DELIVERY PARTNER (RIDER) CARD */}
              {riderInfo ? (
                <View style={styles.mapRiderCardFull}>
                  <View style={styles.mapRiderCardHeader}>
                    <Text style={styles.mapSectionLabel}>🛵 DELIVERY PARTNER</Text>
                    <View style={styles.mapRiderVerifiedBadge}>
                      <Text style={styles.mapRiderVerifiedText}>✓ Verified</Text>
                    </View>
                  </View>

                  <View style={styles.mapRiderMainRow}>
                    {(() => {
                      const rawPhoto = riderInfo.photo || riderInfo.profilePicture || riderInfo.avatar;
                      const photoUri =
                        rawPhoto && (rawPhoto.startsWith('http') || rawPhoto.startsWith('data:'))
                          ? rawPhoto
                          : rawPhoto
                            ? `${UPLOADS_URL}${rawPhoto.replace('/uploads', '')}`
                            : null;

                      return photoUri ? (
                        <Image source={{ uri: photoUri }} style={styles.mapRiderAvatarLarge} />
                      ) : (
                        <View style={styles.mapRiderAvatarPlaceholderLarge}>
                          <Text style={{ fontSize: 24 }}>🛵</Text>
                        </View>
                      );
                    })()}

                    <View style={styles.mapRiderInfoCol}>
                      <Text style={styles.mapRiderNameLarge}>{riderInfo.name || 'Delivery Partner'}</Text>
                      <Text style={styles.mapRiderVehicleLarge}>
                        {riderInfo.vehicleNumber || 'Bike'} • {riderInfo.vehicleType || 'Two-Wheeler'}
                      </Text>
                      <View style={styles.mapRiderRatingPill}>
                        <Text style={styles.mapRiderRatingPillText}>★ {riderInfo.rating || 4.9} Rating</Text>
                      </View>
                    </View>
                  </View>

                  {/* Rider Action Buttons */}
                  <View style={styles.mapRiderActionsRow}>
                    <TouchableOpacity
                      style={[styles.mapRiderActionBtn, styles.mapRiderCallBtn, { backgroundColor: currentStatusColor }]}
                      onPress={handleCallRider}
                      activeOpacity={0.85}
                    >
                      <Icon name="call" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.mapRiderActionBtnText}>Call Partner</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.mapRiderActionBtn, styles.mapRiderChatBtn]}
                      onPress={handleChatRider}
                      activeOpacity={0.85}
                    >
                      <Icon name="chatbubble-outline" size={15} color="#0F172A" style={{ marginRight: 6 }} />
                      <Text style={styles.mapRiderChatBtnText}>Chat</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.mapRiderTrustRow}>
                    <Text style={styles.mapRiderTrustText}>🛡️ Contactless delivery & temperature verified</Text>
                  </View>
                </View>
              ) : currentStep > 0 && currentStep < 5 ? (
                <View style={styles.mapSearchingPartnerCard}>
                  <View style={styles.mapSearchingIconCircle}>
                    <Text style={{ fontSize: 22 }}>🛵</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.mapSearchingPartnerTitle}>Finding Delivery Partner</Text>
                    <Text style={styles.mapSearchingPartnerSub}>
                      Assigning the nearest rider for speedy pickup from store.
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* 3. DELIVERING TO (CUSTOMER DETAILS CARD) */}
              <View style={styles.mapCustomerCard}>
                <View style={styles.mapCardHeaderRow}>
                  <Text style={styles.mapSectionLabel}>📍 DELIVERING TO</Text>
                  <View style={styles.mapCustomerTag}>
                    <Text style={styles.mapCustomerTagText}>You</Text>
                  </View>
                </View>

                <View style={styles.mapCustomerMainRow}>
                  <View style={styles.mapCustomerAvatarCircle}>
                    <Text style={styles.mapCustomerAvatarLetter}>
                      {(customerName || 'U').charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.mapCustomerInfoCol}>
                    <Text style={styles.mapCustomerName}>{customerName}</Text>
                    {customerPhone ? (
                      <Text style={styles.mapCustomerPhone}>📞 {customerPhone}</Text>
                    ) : null}
                    <Text style={styles.mapCustomerAddress} numberOfLines={2}>
                      🏠 {resolvedAddress || customerAddress || 'Delivery Address'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* 4. STORE / RESTAURANT DETAILS CARD */}
              <View style={styles.mapStoreCard}>
                <View style={styles.mapCardHeaderRow}>
                  <Text style={styles.mapSectionLabel}>🏪 STORE DETAILS</Text>
                  <Text style={styles.mapCategoryLabel}>{categoryName}</Text>
                </View>

                <View style={styles.mapStoreMainRow}>
                  <View style={styles.mapStoreIconCircle}>
                    <Text style={{ fontSize: 20 }}>🏪</Text>
                  </View>
                  <View style={styles.mapStoreInfoCol}>
                    <Text style={styles.mapStoreTitle}>{restaurantName}</Text>
                    {storeAddress ? (
                      <Text style={styles.mapStoreAddress} numberOfLines={2}>
                        📍 {storeAddress}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.mapStoreActionsRow}>
                  <TouchableOpacity
                    style={styles.mapStoreActionBtn}
                    onPress={handleCallStore}
                    activeOpacity={0.85}
                  >
                    <Icon name="call-outline" size={14} color="#0F172A" style={{ marginRight: 6 }} />
                    <Text style={styles.mapStoreActionBtnText}>Call Store</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.mapStoreActionBtn}
                    onPress={handleChatStore}
                    activeOpacity={0.85}
                  >
                    <Icon name="chatbubble-outline" size={14} color="#0F172A" style={{ marginRight: 6 }} />
                    <Text style={styles.mapStoreActionBtnText}>Chat Store</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* 5. ORDER ITEMS BREAKDOWN */}
              {items.length > 0 && (
                <View style={styles.mapItemsCard}>
                  <View style={styles.mapCardHeaderRow}>
                    <Text style={styles.mapSectionLabel}>📦 ORDER SUMMARY</Text>
                    <Text style={styles.mapItemsCountBadge}>{items.length} {items.length === 1 ? 'item' : 'items'}</Text>
                  </View>

                  <View style={styles.mapItemsList}>
                    {items.map((it: any, idx: number) => {
                      const rawImg = it.image || it.imageUrl || it.photo || (Array.isArray(it.images) ? it.images[0] : null);
                      const itImgUri = rawImg && typeof rawImg === 'string' && rawImg.trim()
                        ? (rawImg.startsWith('http') || rawImg.startsWith('data:') ? rawImg : `${UPLOADS_URL}${rawImg.replace('/uploads', '')}`)
                        : null;

                      return (
                        <View key={idx} style={styles.mapItemRow}>
                          <View style={styles.mapItemThumbWrap}>
                            {itImgUri ? (
                              <Image source={{ uri: itImgUri }} style={styles.mapItemThumbImg} resizeMode="cover" />
                            ) : (
                              <View style={styles.mapItemThumbPlaceholder}>
                                <Text style={{ fontSize: 15 }}>🍲</Text>
                              </View>
                            )}
                          </View>
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={styles.mapItemName} numberOfLines={1}>
                              {it.name}
                            </Text>
                            <Text style={styles.mapItemQtyText}>
                              Qty: {it.quantity || 1} • ₹{it.price || 0} each
                            </Text>
                          </View>
                          <Text style={styles.mapItemTotalText}>
                            ₹{(Number(it.price || 0) * Number(it.quantity || 1)).toFixed(0)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 6. BILL & PAYMENT DETAILS */}
              <View style={styles.mapBillingCard}>
                <View style={styles.mapCardHeaderRow}>
                  <Text style={styles.mapSectionLabel}>💳 PAYMENT SUMMARY</Text>
                  <View style={[styles.mapPaidBadge, { backgroundColor: isPaid ? '#DCFCE7' : '#FEF3C7' }]}>
                    <Text style={[styles.mapPaidBadgeText, { color: isPaid ? '#15803D' : '#B45309' }]}>
                      {isPaid ? 'Paid Online ✓' : 'Cash on Delivery'}
                    </Text>
                  </View>
                </View>

                <View style={styles.mapBillRow}>
                  <Text style={styles.mapBillLabel}>Total Amount to Pay</Text>
                  <Text style={styles.mapBillAmountLarge}>₹{totalAmount}</Text>
                </View>

                <TouchableOpacity
                  onPress={() => setBillModalVisible(true)}
                  activeOpacity={0.85}
                  style={{
                    marginTop: 10,
                    backgroundColor: '#EFF6FF',
                    borderWidth: 1,
                    borderColor: '#BFDBFE',
                    borderRadius: 10,
                    paddingVertical: 9,
                    paddingHorizontal: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  <Icon name="bill-invoice" size={18} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#0057FF' }}>
                    View Branded RideHub Bill / Print
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={{ height: 30 }} />
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>

      {/* CANCELLATION CONFIRMATION MODAL */}
      <Modal
        visible={cancelModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => !cancelling && setCancelModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.cancelModalCard}>
            {/* Modal Header */}
            <View style={styles.cancelModalHeader}>
              <View
                style={[
                  styles.cancelModalIconWrap,
                  isFoodReady ? styles.cancelIconWrapWarning : styles.cancelIconWrapStandard,
                ]}
              >
                <Text style={styles.cancelModalEmoji}>{isFoodReady ? '⚠️' : '❓'}</Text>
              </View>
              <Text style={styles.cancelModalTitle}>Cancel Your Order?</Text>
            </View>

            {/* Food Ready Non-Refundable Alert Box */}
            {isFoodReady ? (
              <View style={styles.nonRefundableAlertBox}>
                <Text style={styles.nonRefundableAlertText}>
                  Your order is already ready. If you cancel now, the order amount is non-refundable.
                </Text>
              </View>
            ) : (
              <Text style={styles.cancelModalDesc}>
                Are you sure you want to cancel this order?
              </Text>
            )}

            {/* Refund & Payment Breakdown */}
            <View style={styles.cancelSummaryBox}>
              <View style={styles.cancelSummaryRow}>
                <Text style={styles.cancelSummaryLabel}>Order Status:</Text>
                <Text style={styles.cancelSummaryValue}>{statusTitle}</Text>
              </View>
              <View style={styles.cancelSummaryRow}>
                <Text style={styles.cancelSummaryLabel}>Order Amount:</Text>
                <Text style={styles.cancelSummaryValue}>₹{totalAmount}</Text>
              </View>
              <View style={styles.cancelSummaryDivider} />
              <View style={styles.cancelSummaryRow}>
                <Text style={[styles.cancelSummaryLabel, { fontWeight: '700', color: '#0F172A' }]}>
                  Refund Amount:
                </Text>
                <Text
                  style={[
                    styles.cancelSummaryValue,
                    {
                      fontWeight: '800',
                      color: isFoodReady ? '#EF4444' : isPaid ? '#16A34A' : '#64748B',
                      fontSize: 16,
                    },
                  ]}
                >
                  {isFoodReady ? '₹0' : isPaid ? `₹${totalAmount}` : '₹0 (No charge)'}
                </Text>
              </View>
              {isFoodReady ? (
                <View style={styles.nonRefundableTag}>
                  <Text style={styles.nonRefundableTagText}>Refund Amount: ₹0</Text>
                </View>
              ) : !isPaid ? (
                <View style={styles.cashNoticeTag}>
                  <Text style={styles.cashNoticeTagText}>Cash order • No refund required</Text>
                </View>
              ) : null}
            </View>

            {/* Reason Selection Chips */}
            <View style={styles.cancelReasonWrap}>
              <Text style={styles.cancelReasonTitle}>Reason for cancellation:</Text>
              <View style={styles.cancelReasonChipGrid}>
                {[
                  'Placed order by mistake',
                  'I want to cancel the order',
                  'Delivery is delayed',
                  'Changed my mind',
                ].map((r) => {
                  const isSelected = cancelReason === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      style={[
                        styles.cancelReasonChip,
                        isSelected && styles.cancelReasonChipActive,
                      ]}
                      onPress={() => setCancelReason(r)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.cancelReasonChipText,
                          isSelected && styles.cancelReasonChipTextActive,
                        ]}
                      >
                        {r}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Buttons */}
            <View style={styles.cancelModalBtnRow}>
              <TouchableOpacity
                style={styles.cancelModalGoBackBtn}
                onPress={() => setCancelModalVisible(false)}
                disabled={cancelling}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelModalGoBackText}>Go Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.cancelModalConfirmBtn,
                  cancelling && { opacity: 0.7 },
                ]}
                onPress={handleConfirmCancellation}
                disabled={cancelling}
                activeOpacity={0.85}
              >
                {cancelling ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.cancelModalConfirmText}>Cancel Order</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── CUSTOMER HELP & CANCELLATION SHEET (Specification Point 9) ── */}
      <Modal
        visible={helpModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setHelpModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.helpModalOverlay}
          activeOpacity={1}
          onPress={() => setHelpModalVisible(false)}
        >
          <View style={styles.helpModalCard}>
            <View style={styles.helpModalDragPill} />
            <Text style={styles.helpModalTitle}>Customer Help</Text>
            <Text style={styles.helpModalSubtitle}>How can we help you?</Text>

            <View style={styles.helpOptionsList}>
              {/* Option 1: Mistake */}
              <TouchableOpacity
                style={styles.helpOptionItem}
                activeOpacity={0.7}
                onPress={() => {
                  setHelpModalVisible(false);
                  setCancelReason('Placed order by mistake');
                  setCancelModalVisible(true);
                }}
              >
                <View style={[styles.helpOptionIconCircle, { backgroundColor: '#FEE2E2' }]}>
                  <Text style={{ fontSize: 18 }}>⚡</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.helpOptionTitle}>Placed order by mistake</Text>
                </View>
                <Text style={styles.helpOptionChevron}>›</Text>
              </TouchableOpacity>

              {/* Option 2: Cancel Order */}
              <TouchableOpacity
                style={styles.helpOptionItem}
                activeOpacity={0.7}
                onPress={() => {
                  setHelpModalVisible(false);
                  setCancelModalVisible(true);
                }}
              >
                <View style={[styles.helpOptionIconCircle, { backgroundColor: '#FEE2E2' }]}>
                  <Text style={{ fontSize: 18 }}>❌</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.helpOptionTitle}>Cancel this order</Text>
                </View>
                <Text style={styles.helpOptionChevron}>›</Text>
              </TouchableOpacity>

              {/* Option 3: Delay */}
              <TouchableOpacity
                style={styles.helpOptionItem}
                activeOpacity={0.7}
                onPress={() => {
                  setHelpModalVisible(false);
                  Alert.alert(
                    'Delivery Update',
                    'Your order is safe, and the rider and store are working to deliver it as soon as possible.',
                    [
                      { text: 'Chat with Support', onPress: () => navigation.navigate('ContactSupport') },
                      { text: 'OK', style: 'cancel' },
                    ]
                  );
                }}
              >
                <View style={[styles.helpOptionIconCircle, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={{ fontSize: 18 }}>⏱️</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.helpOptionTitle}>Delivery is delayed</Text>
                  <Text style={styles.helpOptionDesc}>Get an update on your order</Text>
                </View>
                <Text style={styles.helpOptionChevron}>›</Text>
              </TouchableOpacity>

              {/* Option 4: Contact Customer Support */}
              <TouchableOpacity
                style={styles.helpOptionItem}
                activeOpacity={0.7}
                onPress={() => {
                  setHelpModalVisible(false);
                  navigation.navigate('ContactSupport');
                }}
              >
                <View style={[styles.helpOptionIconCircle, { backgroundColor: '#EFF6FF' }]}>
                  <Text style={{ fontSize: 18 }}>🎧</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.helpOptionTitle}>Contact Customer Support</Text>
                  <Text style={styles.helpOptionDesc}>Live chat & call support</Text>
                </View>
                <Text style={styles.helpOptionChevron}>›</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.helpModalCloseBtn}
              onPress={() => setHelpModalVisible(false)}
            >
              <Text style={styles.helpModalCloseBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <BillPrintModal
        visible={billModalVisible}
        order={order}
        storeInfo={{
          name: order?.restaurantName || route.params?.restoName || route.params?.restaurant?.name || 'RideHub Store Partner',
          address: order?.pickupAddress || order?.restaurantAddress || route.params?.restaurant?.address || '',
          phone: order?.restaurantPhone || '',
        }}
        onClose={() => setBillModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  customerDeliveryOtpCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  customerDeliveryOtpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  customerDeliveryOtpMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 8,
  },
  customerDeliveryOtpTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  customerDeliveryOtpIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  customerDeliveryOtpTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  customerDeliveryOtpSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  customerDeliveryOtpShieldBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#86EFAC',
    minWidth: 84,
    flexShrink: 0,
    alignItems: 'center',
  },
  customerDeliveryOtpShieldText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
    letterSpacing: 0.5,
  },
  customerDeliveryOtpDigitsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginVertical: 10,
  },
  customerDeliveryOtpDigitBox: {
    width: 58,
    height: 60,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.8,
    borderColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  customerDeliveryOtpDigitText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#1E293B',
    letterSpacing: 1,
  },
  rootScreenContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    position: 'relative',
  },
  bgVideoHeroContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    width: '100%',
    backgroundColor: '#000000',
    zIndex: 1,
    overflow: 'hidden',
  },
  bgVideoWebView: {
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
  },
  bgVideoDarkGradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
    backgroundColor: 'transparent',
  },
  bgVideoAdFloatingBadge: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 56 : (StatusBar.currentHeight || 24) + 52,
    left: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bgVideoAdFloatingBadgeText: {
    color: '#FDE047',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bgVideoLiveTag: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '700',
  },
  floatingHeaderBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    backgroundColor: 'transparent',
    borderBottomWidth: 0,
  },
  headerSafeAreaWrap: {
    width: '100%',
    backgroundColor: 'transparent',
  },
  headerInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backChevron: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '700',
    marginTop: -4,
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 4,
  },
  headerBrandCenter: {
    alignItems: 'center',
  },
  headerBrandTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  headerBrandSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  helpButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 2,
  },
  helpButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 4,
  },
  mainContentScrollView: {
    flex: 1,
    zIndex: 10,
  },
  mainContentScrollContainer: {
    paddingTop: 0,
    paddingBottom: 40,
  },
  sheetContentWrapper: {
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
    minHeight: SCREEN_HEIGHT,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  sheetDragBarWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    marginBottom: 8,
  },
  sheetDragBar: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },

  /* 1. TOP STATUS CARD */
  topStatusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 12,
  },
  topCardLeft: {
    flex: 1,
    paddingRight: 12,
  },
  topCardStoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  topStoreRealImg: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  topStorePlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  storeNameLabel: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  statusHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  statusPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#16A34A',
  },
  mapThumbnailContainer: {
    width: 96,
    height: 76,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#E2E8F0',
    position: 'relative',
  },
  mapThumbnailImage: {
    width: '100%',
    height: '100%',
  },
  mapPinBadge: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  mapPinText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  mapExpandOverlay: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#0066FF',
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapExpandIcon: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },

  /* 2. PAYMENT / BILLING CARD */
  paymentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 12,
  },
  paymentTextWrap: {
    flex: 1,
    paddingRight: 10,
  },
  paymentTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  paymentSubtitle: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
  },
  payNowButton: {
    backgroundColor: '#0066FF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  payNowText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  paidBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  paidBadgeText: {
    color: '#16A34A',
    fontSize: 12,
    fontWeight: '700',
  },

  /* 3. CUSTOMER DELIVERY DETAILS CARD */
  customerDetailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 12,
  },
  customerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  customerAvatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
  },
  customerAvatarLetter: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0066FF',
  },
  customerInfoCol: {
    flex: 1,
  },
  customerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  customerSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
  },
  customerTag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  customerTagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
  customerNameText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  customerPhoneText: {
    fontSize: 12,
    color: '#0066FF',
    fontWeight: '700',
    marginTop: 2,
  },
  customerAddressText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 3,
    lineHeight: 16,
  },
  riderTrustRow: {
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#F1F5F9',
  },
  riderTrustText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  journeyLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    gap: 5,
  },
  journeyLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  journeyLiveText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  activeStatusMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  activeStatusIconWrapper: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginRight: 14,
  },
  activeStatusGlowRing: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  activeStatusIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  activeStatusTextCol: {
    flex: 1,
  },
  activeStatusTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  activeStatusSubtitle: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 3,
    lineHeight: 18,
  },
  statusProgressContainer: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressStepCountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  progressStepCountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  progressStepPercentText: {
    fontSize: 12,
    fontWeight: '800',
  },

  /* 4. RIDER CARD */
  riderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14,
  },
  riderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  riderAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#0066FF',
    marginRight: 14,
  },
  riderTextColumn: {
    flex: 1,
  },
  riderName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  riderVehicle: {
    fontSize: 13,
    color: '#64748B',
    marginVertical: 2,
  },
  riderRatingBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  riderRatingText: {
    fontSize: 11,
    color: '#0066FF',
    fontWeight: '700',
  },
  riderActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtnSecondary: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0066FF44',
  },
  actionBtnSecondaryText: {
    color: '#0066FF',
    fontSize: 13,
    fontWeight: '700',
  },
  actionBtnPrimary: {
    flex: 1,
    backgroundColor: '#0066FF',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  actionBtnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  /* RIDER SEARCHING / UNASSIGNED CARD */
  riderSearchingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14,
  },
  searchingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  searchingIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#0066FF33',
  },
  searchingBikeIcon: {
    fontSize: 22,
  },
  searchingTextColumn: {
    flex: 1,
  },
  searchingTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },

  /* 5. STORE DETAILS CARD */
  storeDetailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14,
  },
  storeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  storeHeaderRealImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginRight: 12,
  },
  storeIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  storeEmoji: {
    fontSize: 18,
  },
  storeInfoColumn: {
    flex: 1,
  },
  storeDetailsTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  storeCategorySub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  storeAddressRow: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  storeAddressText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 16,
    fontWeight: '500',
  },
  itemsList: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 10,
    marginBottom: 12,
  },
  itemRowWithThumb: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F1F5F9',
  },
  itemThumbWrap: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  itemThumbImg: {
    width: '100%',
    height: '100%',
  },
  itemThumbPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
  },
  itemQty: {
    color: '#0066FF',
    fontWeight: '700',
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginLeft: 8,
  },
  storeActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  storeActionBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  storeActionBtnText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  storeActionBtnFilled: {
    flex: 1,
    backgroundColor: '#0066FF',
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  storeActionBtnFilledText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  /* 6. CANCEL BUTTON */
  cancelButton: {
    borderWidth: 1.5,
    borderColor: '#0066FF',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginTop: 4,
  },
  cancelButtonText: {
    color: '#0066FF',
    fontSize: 15,
    fontWeight: '800',
  },

  /* FULL-SCREEN MAP MODAL */
  mapModalContainer: {
    flex: 1,
    backgroundColor: '#0066FF',
  },
  mapModalHeader: {
    marginTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  mapCloseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  mapCloseBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  mapHeaderTitleWrap: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 8,
  },
  mapModalStatusTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  mapModalSubtitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  mapWebViewContainer: {
    height: height * 0.38,
    width: '100%',
    backgroundColor: '#E2E8F0',
  },
  fullMapWebView: {
    flex: 1,
  },
  mapScrollableSheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 10,
    overflow: 'hidden',
  },
  mapSheetDragPillWrap: {
    alignItems: 'center',
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  mapSheetDragPill: {
    width: 44,
    height: 4.5,
    borderRadius: 2.5,
    backgroundColor: '#CBD5E1',
  },
  mapSheetScrollView: {
    flex: 1,
  },
  mapSheetScrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  mapSectionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
  },
  mapCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },

  /* 1. MAP STATUS HEADER CARD */
  mapStatusHeaderCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  mapStatusTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  mapStatusPillLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  mapStatusDotLarge: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  mapStatusPillTextLarge: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  mapOrderIdText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  mapStatusSubtitleLarge: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
    marginTop: 2,
    lineHeight: 18,
  },
  mapProgressWrap: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  mapProgressTrack: {
    height: 5,
    backgroundColor: '#E2E8F0',
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  mapProgressFill: {
    height: '100%',
    borderRadius: 2.5,
  },
  mapProgressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  mapProgressStepText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  mapProgressPercentText: {
    fontSize: 11,
    fontWeight: '800',
  },

  /* 2. DELIVERY PARTNER CARD */
  mapRiderCardFull: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  mapRiderCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  mapRiderVerifiedBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
  },
  mapRiderVerifiedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  mapRiderMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  mapRiderAvatarLarge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  mapRiderAvatarPlaceholderLarge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
  },
  mapRiderInfoCol: {
    flex: 1,
  },
  mapRiderNameLarge: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  mapRiderVehicleLarge: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  mapRiderRatingPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FEF9C3',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 3,
  },
  mapRiderRatingPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#854D0E',
  },
  mapRiderActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  mapRiderActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
  },
  mapRiderCallBtn: {
    backgroundColor: '#0066FF',
  },
  mapRiderChatBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  mapRiderActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  mapRiderChatBtnText: {
    color: '#0F172A',
    fontSize: 12.5,
    fontWeight: '700',
  },
  mapRiderTrustRow: {
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#F1F5F9',
  },
  mapRiderTrustText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  mapSearchingPartnerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 12,
    gap: 12,
  },
  mapSearchingIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapSearchingPartnerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1E40AF',
  },
  mapSearchingPartnerSub: {
    fontSize: 11.5,
    color: '#3B82F6',
    marginTop: 2,
    lineHeight: 15,
  },

  /* 3. CUSTOMER DETAILS CARD */
  mapCustomerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  mapCustomerTag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  mapCustomerTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  mapCustomerMainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  mapCustomerAvatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  mapCustomerAvatarLetter: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0066FF',
  },
  mapCustomerInfoCol: {
    flex: 1,
  },
  mapCustomerName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  mapCustomerPhone: {
    fontSize: 12,
    color: '#0066FF',
    fontWeight: '700',
    marginTop: 2,
  },
  mapCustomerAddress: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 3,
    lineHeight: 16,
  },

  /* 4. STORE CARD */
  mapStoreCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  mapCategoryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0066FF',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  mapStoreMainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  mapStoreIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  mapStoreInfoCol: {
    flex: 1,
  },
  mapStoreTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  mapStoreAddress: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  mapStoreActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mapStoreActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  mapStoreActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },

  /* 5. ORDER ITEMS CARD */
  mapItemsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  mapItemsCountBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  mapItemsList: {
    marginTop: 4,
  },
  mapItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F1F5F9',
  },
  mapItemThumbWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  mapItemThumbImg: {
    width: '100%',
    height: '100%',
  },
  mapItemThumbPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
  },
  mapItemName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  mapItemQtyText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  mapItemTotalText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },

  /* 6. BILLING CARD */
  mapBillingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  mapPaidBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  mapPaidBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  mapBillRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  mapBillLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  mapBillAmountLarge: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },

  /* 6. RATING CARD */
  ratingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FEF08A',
  },
  ratingHeaderRow: {
    marginBottom: 14,
  },
  ratingCardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  ratingCardSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  ratingTabRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 3,
    marginBottom: 14,
  },
  ratingTabBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10,
  },
  ratingTabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  ratingTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  ratingTabTextActive: {
    color: '#0066FF',
    fontWeight: '800',
  },
  ratingContentBox: {
    alignItems: 'center',
  },
  ratingTargetName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  ratingPromptText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 10,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  starTouch: {
    padding: 4,
  },
  starEmoji: {
    fontSize: 34,
  },
  starFilled: {
    color: '#F59E0B',
  },
  starEmpty: {
    color: '#CBD5E1',
  },
  ratingFeedbackInput: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 64,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  submitRatingBtn: {
    width: '100%',
    backgroundColor: '#0066FF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitRatingBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  /* CANCEL ORDER BUTTON UNDER STATUS */
  cancelOrderBtn: {
    marginBottom: 12,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FECACA',
  },
  cancelOrderBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
  },
  cancelOrderBtnIcon: {
    fontSize: 14,
    fontWeight: '800',
    color: '#EF4444',
  },
  cancelOrderBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#EF4444',
  },

  /* CANCELLED PAYMENT BREAKDOWN CARD */
  cancelledPaymentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#FECACA',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cancelledBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  cancelledIconPill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cancelledIconText: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: '800',
  },
  cancelledTextWrap: {
    flex: 1,
  },
  cancelledTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#EF4444',
  },
  cancelledSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  cancelledBreakdownBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cancelledRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  cancelledLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  cancelledVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  cancelledDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 6,
  },
  nonRefundTagBox: {
    marginTop: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  nonRefundTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },

  /* CANCELLATION MODAL */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cancelModalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  cancelModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  cancelModalIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cancelIconWrapWarning: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  cancelIconWrapStandard: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  cancelModalEmoji: {
    fontSize: 20,
  },
  cancelModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  nonRefundableAlertBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#F87171',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  nonRefundableAlertText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
    lineHeight: 18,
    textAlign: 'center',
  },
  cancelModalDesc: {
    fontSize: 14,
    color: '#475569',
    marginBottom: 14,
    lineHeight: 20,
  },
  cancelSummaryBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  cancelSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  cancelSummaryLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  cancelSummaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  cancelSummaryDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 6,
  },
  nonRefundableTag: {
    marginTop: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  nonRefundableTagText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#DC2626',
  },
  cashNoticeTag: {
    marginTop: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  cashNoticeTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  cancelReasonWrap: {
    marginBottom: 18,
  },
  cancelReasonTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  cancelReasonChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cancelReasonChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cancelReasonChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#0066FF',
  },
  cancelReasonChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  cancelReasonChipTextActive: {
    color: '#0066FF',
    fontWeight: '700',
  },
  cancelModalBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelModalGoBackBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelModalGoBackText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  cancelModalConfirmBtn: {
    flex: 1.3,
    backgroundColor: '#0066FF',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelModalConfirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // Real Ola Maps Card Styles
  realLiveMapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    elevation: 3,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  realLiveMapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  realLiveMapTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  realLiveMapExpandTag: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  realLiveMapExpandTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  realLiveMapWebViewContainer: {
    height: 160,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#F1F5F9',
  },
  realLiveMapStatusStrip: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  realLiveMapStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  realLiveMapStatusStripText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  // Customer Help Modal Styles
  helpModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  helpModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 30,
  },
  helpModalDragPill: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 16,
  },
  helpModalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 4,
  },
  helpModalSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 18,
  },
  helpOptionsList: {
    gap: 10,
    marginBottom: 16,
  },
  helpOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  helpOptionIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpOptionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  helpOptionDesc: {
    fontSize: 11.5,
    color: '#64748B',
  },
  helpOptionChevron: {
    fontSize: 20,
    fontWeight: '800',
    color: '#94A3B8',
  },
  helpModalCloseBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpModalCloseBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
});

export default SingleOrderStatusScreen;

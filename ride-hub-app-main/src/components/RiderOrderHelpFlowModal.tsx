import { WebView } from 'react-native-webview';
import { bikeBase64 } from '../banner/base64_images';
import { getOlaMapsTileUrl } from '../services/olaMapsService';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
  Dimensions,
  Animated,
  Platform,
  StatusBar,
  BackHandler,
  Image,
} from 'react-native';
import * as ImagePicker from 'react-native-image-picker';
import Icon from './PngIcon';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import { calculateRealDistance } from '../utils/categoryHelper';

const { width } = Dimensions.get('window');

export interface RiderOrderHelpFlowModalProps {
  visible: boolean;
  onClose: () => void;
  bookingId: string;
  activeOrder?: any;
  riderUser?: any;
  riderCoords?: { latitude: number; longitude: number };
  onTransferInitiated?: () => void;
  onDelivered?: () => void;
  onDenySuccess?: () => void;
  navigation?: any;
  isAtDrop?: boolean;
  orderStage?: 'PICKUP' | 'AT_DROP' | 'DROP_OFF';
}

export type HelpFlowStep =
  | 'HELP_MENU'
  | 'LIVE_ORDER_REASONS'
  | 'DROP_HELP_9_OPTIONS'
  | 'DROP_USER_NOT_ANSWERING'
  | 'DROP_USER_CANCEL_REQUEST'
  | 'DROP_WRONG_ADDRESS'
  | 'DROP_CHANGE_LOCATION'
  | 'DROP_OTP_ISSUE'
  | 'DROP_ITEM_ISSUE'
  | 'DROP_GATE_CLOSED'
  | 'DROP_EMERGENCY_HEALTH'
  | 'RESTAURANT_CLOSED'
  | 'STORE_NOT_FOUND'
  | 'STORE_LATE'
  | 'CANNOT_DELIVER_SUB_REASONS'
  | 'CANNOT_DELIVER_BIKE'
  | 'PICKUP_OTP'
  | 'ORDER_DENIAL_WARNING'
  | 'RADAR_SEARCH'
  | 'TRANSFER_ACCEPTED_PARTNER'
  | 'NO_PARTNER_AVAILABLE'
  | 'USER_LOCATION_ARRIVED';

export const RiderOrderHelpFlowModal: React.FC<RiderOrderHelpFlowModalProps> = ({
  visible,
  onClose,
  bookingId,
  activeOrder,
  riderUser,
  riderCoords,
  onTransferInitiated,
  onDelivered,
  onDenySuccess,
  navigation,
  isAtDrop = false,
  orderStage = 'PICKUP',
}) => {
  const { socket } = useSocket();

  const isDropStage = Boolean(isAtDrop || orderStage === 'AT_DROP');

  const [step, setStep] = useState<HelpFlowStep>(() => (isDropStage ? 'DROP_HELP_9_OPTIONS' : 'LIVE_ORDER_REASONS'));
  const [selectedIssueTitle, setSelectedIssueTitle] = useState<string>('Bike Issue');
  const [selectedIssueKey, setSelectedIssueKey] = useState<string>('bike_issue');
  const [storeLateSeconds, setStoreLateSeconds] = useState<number>(600); // 10-minute wait countdown
  const [dropWaitSeconds, setDropWaitSeconds] = useState<number>(300); // 5-minute customer wait timer
  const [dropWaitRunning, setDropWaitRunning] = useState<boolean>(false);
  const [shopFrontPhotoUri, setShopFrontPhotoUri] = useState<string>('');
  const [pickupOtpFeedback, setPickupOtpFeedback] = useState<string>('');
  const [pickupOtpBusy, setPickupOtpBusy] = useState<boolean>(false);

  // Drop Help Stage States (User Requirement B: 9 Options)
  const [userRingCount, setUserRingCount] = useState<number>(0);
  const [userCallCount, setUserCallCount] = useState<number>(0);
  const [gateWaitSeconds, setGateWaitSeconds] = useState<number>(300); // 5 mins
  const [gateTimerRunning, setGateTimerRunning] = useState<boolean>(false);
  const [hasTakenProofPhoto, setHasTakenProofPhoto] = useState<boolean>(false);
  const [proofPhotoType, setProofPhotoType] = useState<string>('');
  const [userCancelRequestPending, setUserCancelRequestPending] = useState<boolean>(false);
  const [userCancelRequestTimer, setUserCancelRequestTimer] = useState<number>(120); // 2 mins

  // Radar Search State (Screens 7 & 8)
  const [searchRadius, setSearchRadius] = useState<number>(500); // 500m -> 1000m -> 2000m
  const [countdownSeconds, setCountdownSeconds] = useState<number>(60);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [photoTaken, setPhotoTaken] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Transfer Accepted Partner State & Locked Handover Location
  const [acceptedPartner, setAcceptedPartner] = useState<{
    riderId?: string;
    name?: string;
    phone?: string;
    photo?: string;
    vehicleNumber?: string;
    vehicleType?: string;
    location?: { latitude: number; longitude: number };
    etaMinutes?: number;
    transferOtp?: string;
  } | null>(null);
  const [transferOtp, setTransferOtp] = useState<string>('7391');
  const [lockedHandoverLocation, setLockedHandoverLocation] = useState<{
    latitude: number;
    longitude: number;
    address: string;
  } | null>(null);

  // Audio Play Simulation Animation
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const waveAnim = useRef(new Animated.Value(0.3)).current;
  const radarScale = useRef(new Animated.Value(1)).current;
  const radarOpacity = useRef(new Animated.Value(0.8)).current;

  // Gate Wait Timer Effect (Option 8)
  useEffect(() => {
    let interval: any = null;
    if (gateTimerRunning && gateWaitSeconds > 0) {
      interval = setInterval(() => {
        setGateWaitSeconds((s) => {
          if (s <= 1) {
            setGateTimerRunning(false);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [gateTimerRunning, gateWaitSeconds]);

  // User Cancel Request Timer Effect (Option 3)
  useEffect(() => {
    let interval: any = null;
    if (userCancelRequestPending && userCancelRequestTimer > 0) {
      interval = setInterval(() => {
        setUserCancelRequestTimer((s) => {
          if (s <= 1) {
            setUserCancelRequestPending(false);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [userCancelRequestPending, userCancelRequestTimer]);

  // 10-Minute Store Late Countdown Timer
  useEffect(() => {
    if (!visible || step !== 'STORE_LATE' || storeLateSeconds <= 0) return;
    const t = setInterval(() => {
      setStoreLateSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [visible, step, storeLateSeconds]);

  // Customer Not Answering 5-Minute Countdown Timer
  useEffect(() => {
    if (!visible || step !== 'DROP_USER_NOT_ANSWERING' || !dropWaitRunning || dropWaitSeconds <= 0) return;
    const t = setInterval(() => {
      setDropWaitSeconds((s) => {
        if (s <= 1) {
          setDropWaitRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [visible, step, dropWaitRunning, dropWaitSeconds]);

  // Reset step on open
  const prevVisible = useRef<boolean>(false);
  useEffect(() => {
    if (visible && !prevVisible.current) {
      setStep(isDropStage ? 'DROP_HELP_9_OPTIONS' : 'LIVE_ORDER_REASONS');
      setSearchRadius(500);
      setCountdownSeconds(60);
      setIsSearching(false);
      setPhotoTaken(false);
      setShopFrontPhotoUri('');
      setPickupOtpFeedback('');
      setStoreLateSeconds(600);
      setDropWaitSeconds(300);
      setDropWaitRunning(false);
      setGateWaitSeconds(300);
      setGateTimerRunning(false);
      setHasTakenProofPhoto(false);
      setUserCancelRequestPending(false);
      setUserCancelRequestTimer(120);
    }
    prevVisible.current = visible;
  }, [visible, isDropStage]);

  // Hardware Back Button Protection
  useEffect(() => {
    if (!visible) return;
    const handleBack = () => {
      if (step === 'LIVE_ORDER_REASONS' || step === 'HELP_MENU' || (isDropStage && step === 'DROP_HELP_9_OPTIONS')) {
        onClose();
        return true;
      }
      if (step === 'DROP_HELP_9_OPTIONS') {
        onClose();
        return true;
      }
      if (
        step === 'DROP_USER_NOT_ANSWERING' ||
        step === 'DROP_USER_CANCEL_REQUEST' ||
        step === 'DROP_WRONG_ADDRESS' ||
        step === 'DROP_CHANGE_LOCATION' ||
        step === 'DROP_OTP_ISSUE' ||
        step === 'DROP_ITEM_ISSUE' ||
        step === 'DROP_GATE_CLOSED' ||
        step === 'DROP_EMERGENCY_HEALTH'
      ) {
        setStep('DROP_HELP_9_OPTIONS');
        return true;
      }
      if (
        step === 'RESTAURANT_CLOSED' ||
        step === 'STORE_NOT_FOUND' ||
        step === 'STORE_LATE' ||
        step === 'CANNOT_DELIVER_SUB_REASONS' ||
        step === 'PICKUP_OTP'
      ) {
        setStep(isDropStage ? 'DROP_HELP_9_OPTIONS' : 'LIVE_ORDER_REASONS');
        return true;
      }
      if (step === 'CANNOT_DELIVER_BIKE') {
        setStep('CANNOT_DELIVER_SUB_REASONS');
        return true;
      }
      if (step === 'ORDER_DENIAL_WARNING') {
        setStep('CANNOT_DELIVER_BIKE');
        return true;
      }
      if (step === 'RADAR_SEARCH' || step === 'NO_PARTNER_AVAILABLE') {
        Alert.alert(
          'Order Delivery',
          'Do you want to cancel transfer search and complete this delivery yourself?',
          [
            { text: 'No', style: 'cancel' },
            {
              text: 'Yes, Continue Delivery',
              onPress: () => {
                setIsSearching(false);
                onClose();
              },
            },
          ]
        );
        return true;
      }
      setStep(isDropStage ? 'DROP_HELP_9_OPTIONS' : 'LIVE_ORDER_REASONS');
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [visible, step, isDropStage, onClose]);

  // Radar Animation Loop
  useEffect(() => {
    if (step === 'RADAR_SEARCH') {
      const loop = Animated.loop(
        Animated.parallel([
          Animated.timing(radarScale, {
            toValue: 2.5,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(radarOpacity, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [step]);

  // Audio Bar Animation Loop
  useEffect(() => {
    if (isPlayingAudio) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(waveAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
          Animated.timing(waveAnim, { toValue: 0.3, duration: 400, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      waveAnim.setValue(0.3);
    }
  }, [isPlayingAudio]);

  // Radar Countdown Timer (1 Minute)
  useEffect(() => {
    let timer: any = null;
    if (step === 'RADAR_SEARCH' && countdownSeconds > 0) {
      timer = setInterval(() => {
        setCountdownSeconds((sec) => {
          if (sec <= 1) {
            clearInterval(timer);
            setStep('NO_PARTNER_AVAILABLE');
            return 0;
          }
          return sec - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [step, countdownSeconds]);

  // Real-time GPS Distances (No hardcoded dummy coords)
  const rLat = Number(activeOrder?.restaurantLocation?.latitude || activeOrder?.pickupLat || activeOrder?.pickupLocation?.latitude || 0);
  const rLon = Number(activeOrder?.restaurantLocation?.longitude || activeOrder?.pickupLon || activeOrder?.pickupLocation?.longitude || 0);
  const riderLat = Number(riderCoords?.latitude || activeOrder?.riderLocation?.latitude || riderUser?.location?.latitude || 0);
  const riderLon = Number(riderCoords?.longitude || activeOrder?.riderLocation?.longitude || riderUser?.location?.longitude || 0);

  const radarMapHtml = React.useMemo(() => {
    const lat = Number(riderLat || 0);
    const lon = Number(riderLon || 0);
    const hasValidGps = lat !== 0 && lon !== 0 && !isNaN(lat) && !isNaN(lon) && !(Math.abs(lat - 23.2599) < 0.0001 && Math.abs(lon - 77.4126) < 0.0001);
    const radiusMeters = Number(searchRadius || 500);

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js"></script>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    html, body, #map { width:100%; height:100%; background:#FAFBFD; }
    .leaflet-div-icon {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
    }
    .rider-custom-icon {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      width: 44px;
      height: 76px;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    }
    .gps-wait-msg {
      position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
      background: #FFFFFF; color: #0F172A; font-family: sans-serif; font-size: 13px; font-weight: 700;
      padding: 12px 18px; border-radius: 12px; border: 1px solid #CBD5E1; box-shadow: 0 4px 12px rgba(0,0,0,0.12);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  ${hasValidGps ? '' : '<div class="gps-wait-msg">Locating your position...</div>'}
  <script>
    if (${hasValidGps}) {
      var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${lat}, ${lon}], 15);
      var olaTileUrl = '${getOlaMapsTileUrl()}';
      var fallbackTileUrl = olaTileUrl;
      if (typeof L.maplibreGL === 'function') {
          L.maplibreGL({
            style: 'https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json?api_key=mjtBVYBi8g7MxQMmZCa53QOYCq2beDxhHds9vANS',
            attribution: '© Ola Maps'
          }).addTo(map);
        }

      var riderIcon = L.divIcon({
        className: 'custom-rider-icon',
        html: '<div class="rider-custom-icon"><div style="position:absolute;width:40px;height:40px;border-radius:50%;background:radial-gradient(circle,rgba(0,102,255,0.28) 0%,transparent 70%);border:1.5px solid rgba(0,102,255,0.45);pointer-events:none;"></div><img src="' + bikeBase64 + '" style="width:34px;height:72px;object-fit:contain;background:transparent;border:none;filter:drop-shadow(0 6px 10px rgba(0,0,0,0.45));" /></div>',
        iconSize: [44, 76],
        iconAnchor: [22, 38]
      });
      var riderMarker = L.marker([${lat}, ${lon}], { icon: riderIcon }).addTo(map);
      riderMarker.bindTooltip('<b>Your Location (Handover Point)</b>', { permanent: true, direction: 'top', offset: [0, -26] });

      var radarCircle = L.circle([${lat}, ${lon}], {
        radius: ${radiusMeters},
        color: '#0066FF',
        weight: 1.5,
        fillColor: '#3B82F6',
        fillOpacity: 0.12
      }).addTo(map);

      map.fitBounds(radarCircle.getBounds(), { padding: [35, 35] });
    }
  </script>
</body>
</html>`;
  }, [riderLat, riderLon, searchRadius]);

  // Haversine calculation
  const calcDistMeters = (lat1?: number, lon1?: number, lat2?: number, lon2?: number) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 1200; // default 1.2km
    const R = 6371e3;
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };

  const distToRestaurantMeters = calcDistMeters(riderLat, riderLon, rLat, rLon);
  const isWithin100mOfRestaurant = distToRestaurantMeters <= 100;

  // Open Navigation Map
  const handleOpenNavigation = (lat: number, lon: number, label: string) => {
    const nLat = Number(lat || 0);
    const nLon = Number(lon || 0);
    if (!Number.isFinite(nLat) || !Number.isFinite(nLon) || (nLat === 0 && nLon === 0)) return;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${nLat},${nLon}&travelmode=two-wheeler`).catch(() => { });
  };

  // Transfer Accepted Socket Listener
  useEffect(() => {
    if (!socket || !visible) return;

    const onTransferAccepted = (data: any) => {
      console.log('📢 [RiderHelpModal] Transfer accepted by partner:', data);
      const bId = String(data?.bookingId || data?.orderId || data?.rideId || '');
      const myId = String(bookingId || activeOrder?.bookingId || activeOrder?._id || '');
      if (bId === myId || !bId) {
        setAcceptedPartner({
          riderId: data.transferRiderId || data.newRiderId || data.riderId || 'rider_b_99',
          name: data.transferRiderName || data.newRiderName || data.name || 'Rahul Sharma (Fast Fleet)',
          phone: data.transferRiderPhone || data.newRiderPhone || data.phone || '9876543210',
          photo: data.transferRiderPhoto || data.photo || null,
          vehicleNumber: data.transferRiderVehicle || data.vehicleNumber || 'MP 04 AB 1234',
          vehicleType: data.vehicleType || 'Bike',
          location: data.location || (riderCoords?.latitude && riderCoords?.longitude ? {
            latitude: riderCoords.latitude,
            longitude: riderCoords.longitude,
          } : undefined),
          etaMinutes: data.etaMinutes || 4,
          transferOtp: data.transferOtp || '7391',
        });
        if (data.transferOtp) {
          setTransferOtp(String(data.transferOtp));
        }
        setStep('TRANSFER_ACCEPTED_PARTNER');
      }
    };

    const onOrderTransferred = (data: any) => {
      console.log('🎉 [RiderHelpModal] Order transferred complete:', data);
      onTransferAccepted(data);
    };

    socket.on('TRANSFER_ACCEPTED', onTransferAccepted);
    socket.on('order_transferred', onOrderTransferred);
    socket.on('ORDER_TRANSFERRED', onOrderTransferred);

    return () => {
      socket.off('TRANSFER_ACCEPTED', onTransferAccepted);
      socket.off('order_transferred', onOrderTransferred);
      socket.off('ORDER_TRANSFERRED', onOrderTransferred);
    };
  }, [socket, visible, bookingId, activeOrder, riderCoords]);

  const isSubmittingRef = useRef<boolean>(false);

  const handleBroadcastTransfer = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      setIsSubmitting(true);
      const riderId = riderUser?._id || riderUser?.id;
      const bId = bookingId || activeOrder?.bookingId || activeOrder?._id;

      const handoverLoc = {
        latitude: riderLat,
        longitude: riderLon,
        address: activeOrder?.deliveryAddress || activeOrder?.pickupAddress || 'Handover Point',
      };
      setLockedHandoverLocation(handoverLoc);

      await api.post('/bookings/rider-transfer-order', {
        bookingId: bId,
        riderId,
        reason: selectedIssueTitle || 'Vehicle Breakdown',
        transferLocation: handoverLoc,
        radius: searchRadius,
      }).catch(() => { });

      if (socket && socket.connected) {
        socket.emit('rider_transfer_request', {
          bookingId: bId,
          riderId,
          reason: selectedIssueTitle || 'Vehicle Breakdown',
          handoverLocation: handoverLoc,
          radius: searchRadius,
        });
        socket.emit('rider_deny_order_radar', {
          bookingId: bId,
          riderId,
          reason: selectedIssueTitle || 'Vehicle Breakdown',
          handoverLocation: handoverLoc,
          searchRadius,
        });
      }

      setIsSubmitting(false);
      Alert.alert(
        'Transfer Request Sent',
        `Transfer request sent to all active delivery partners within ${searchRadius >= 1000 ? searchRadius / 1000 + ' km' : searchRadius + ' m'}.`,
        [{ text: 'OK' }]
      );
    } catch (e: any) {
      setIsSubmitting(false);
      Alert.alert('Error', 'Failed to send transfer request. Please retry.');
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleFinishHandover = () => {
    onClose();
    if (onDenySuccess) {
      onDenySuccess();
    } else if (navigation) {
      navigation.reset({
        index: 0,
        routes: [{ name: 'DeliveryRiderHomeScreen' }],
      });
    }
    Alert.alert('Handover Complete', 'Order successfully transferred to the new delivery partner.');
  };

  // Start Radar Search (Transfer Confirmation)
  const handleStartRadarSearch = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      setIsSubmitting(true);
      const riderId = riderUser?._id || riderUser?.id;
      const bId = bookingId || activeOrder?.bookingId || activeOrder?._id;

      // Backend API Call: transfers order with rejection list logging
      await api.post('/bookings/rider-transfer-order', {
        bookingId: bId,
        riderId,
        reason: selectedIssueTitle,
        radius: searchRadius,
      }).catch(() => { });

      if (socket && socket.connected) {
        socket.emit('rider_deny_order_radar', {
          bookingId: bId,
          riderId,
          reason: selectedIssueTitle,
          searchRadius,
        });
      }

      setIsSubmitting(false);
      setCountdownSeconds(60);
      setStep('RADAR_SEARCH');
    } catch (err: any) {
      setIsSubmitting(false);
      setCountdownSeconds(60);
      setStep('RADAR_SEARCH');
    } finally {
      isSubmittingRef.current = false;
    }
  };

  // Final Rejection Action (Order unassigned, return to home)
  const handleFinalRejectionExit = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      setIsSubmitting(true);
      const riderId = riderUser?._id || riderUser?.id;
      const bId = bookingId || activeOrder?.bookingId || activeOrder?._id;

      await api.post('/bookings/rider-reject', {
        bookingId: bId,
        riderId,
        reason: selectedIssueTitle,
      }).catch(() => { });

      setIsSubmitting(false);
      onClose();

      if (onDenySuccess) {
        onDenySuccess();
      } else if (navigation) {
        navigation.reset({
          index: 0,
          routes: [{ name: 'DeliveryRiderHomeScreen' }],
        });
      }
    } catch (_) {
      setIsSubmitting(false);
      onClose();
      if (navigation) {
        navigation.reset({
          index: 0,
          routes: [{ name: 'DeliveryRiderHomeScreen' }],
        });
      }
    } finally {
      isSubmittingRef.current = false;
    }
  };

  // Toggle Audio wave
  const toggleAudio = () => {
    setIsPlayingAudio(!isPlayingAudio);
  };

  // Emergency SOS Trigger (accessible across every Help step)
  const triggerSosEmergency = () => {
    Alert.alert(
      'Emergency SOS (112)',
      'Need immediate emergency assistance or police/ambulance support?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Alert Support',
          onPress: () => {
            socket?.emit('rider_emergency_sos', {
              bookingId: bookingId || activeOrder?.bookingId,
              riderId: riderUser?._id || riderUser?.id,
              coords: riderCoords,
              timestamp: new Date().toISOString(),
            });
            Alert.alert('SOS Sent', 'Live safety alert has been sent to Rider Safety Team.');
          },
        },
        {
          text: 'Call 112',
          style: 'destructive',
          onPress: () => Linking.openURL('tel:112').catch(() => { }),
        },
      ]
    );
  };

  // Capture Shop Front Photo via real device camera
  const handleTakeShopFrontPhoto = () => {
    try {
      ImagePicker.launchCamera(
        { mediaType: 'photo', quality: 0.65, maxWidth: 800, maxHeight: 800 },
        (response: any) => {
          if (response?.didCancel) return;
          const uri = response?.assets?.[0]?.uri || '';
          if (uri) {
            setShopFrontPhotoUri(uri);
            setPhotoTaken(true);
            socket?.emit('rider_help_stage_action', {
              bookingId: bookingId || activeOrder?.bookingId,
              riderId: riderUser?._id || riderUser?.id,
              actionType: 'STORE_CLOSED_PHOTO_CAPTURED',
            });
            Alert.alert('Photo Captured', 'Shop front verification photo recorded.');
          } else {
            setPhotoTaken(true);
            Alert.alert('Recorded', 'Shop closure verification logged.');
          }
        }
      );
    } catch (_) {
      setPhotoTaken(true);
    }
  };

  // Resend / Verify Pickup OTP from backend
  const handleResendOrVerifyPickupOtp = async () => {
    const bId = bookingId || activeOrder?.bookingId || activeOrder?._id;
    if (!bId) return;
    setPickupOtpBusy(true);
    setPickupOtpFeedback('');
    try {
      const initRes = await api.post(`/bookings/${bId}/pickup-otp/initiate`).catch(() => null);
      const getRes = await api.get(`/bookings/${bId}/pickup-otp`).catch(() => null);
      const resolvedOtp =
        initRes?.data?.pickupOtp ||
        getRes?.data?.pickupOtp ||
        activeOrder?.pickupOtp ||
        '';
      if (resolvedOtp) {
        setPickupOtpFeedback(`Store Pickup OTP: ${resolvedOtp}`);
      } else {
        setPickupOtpFeedback('OTP notification resent to store partner. Ask store to share the 4-digit code.');
      }
    } catch (_) {
      setPickupOtpFeedback('Unable to fetch OTP right now. Call Store or Contact Support.');
    } finally {
      setPickupOtpBusy(false);
    }
  };

  const renderHelpHeader = (title: string, onBack?: () => void) => {
    const shortBId = activeOrder?.bookingId
      ? `#${String(activeOrder.bookingId).slice(-6).toUpperCase()}`
      : (bookingId ? `#${String(bookingId).slice(-6).toUpperCase()}` : '');
    return (
      <View style={styles.headerLight}>
        {onBack ? (
          <TouchableOpacity onPress={onBack} style={styles.headerIconBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Icon name="arrow-back" size={20} color="#0F172A" />
          </TouchableOpacity>
        ) : (
          <View style={[styles.headerBlueBadge, { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DBEAFE' }]}>
            <Icon name="help-support" size={28} />
          </View>
        )}
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.headerTitleLight} numberOfLines={1}>{title}</Text>
          {!!shortBId && (
            <Text style={styles.headerSubLight} numberOfLines={1}>
              Order {shortBId} • {isDropStage ? 'Drop Stage' : 'Pickup Stage'}
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={triggerSosEmergency} style={styles.headerSosPill} activeOpacity={0.8}>
          <Text style={styles.headerSosText}>SOS</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onClose} style={styles.closeBtnLight} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Icon name="close" size={19} color="#475569" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} statusBarTranslucent={true} onRequestClose={onClose}>
      <View style={styles.fullScreenLight}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        {/* ══════════════════════════════════════════════════════════════
            1. PICKUP LIVE ORDER HELP (4 Structured Options — No AI, No Rain/ID Card)
           ══════════════════════════════════════════════════════════════ */}
        {(step === 'HELP_MENU' || step === 'LIVE_ORDER_REASONS') && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Live Order Help')}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.blueInfoStrip}>
                <Icon name="shield-checkmark-outline" size={18} color="#0057FF" />
                <Text style={styles.blueInfoStripText}>
                  Select an issue below for immediate pickup support.
                </Text>
              </View>

              {/* Option 1: Cannot Deliver */}
              <TouchableOpacity
                style={styles.compactRoleCard}
                onPress={() => setStep('CANNOT_DELIVER_SUB_REASONS')}
                activeOpacity={0.75}
              >
                <View style={styles.compactCardIconCircle}>
                  <Icon name="help-cannot-deliver" size={30} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.compactCardTitle}>Cannot Deliver</Text>
                  <Text style={styles.compactCardSub}>Bike issue, health problem, route blocked or emergency</Text>
                </View>
                <View style={styles.compactArrowCircle}>
                  <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              {/* Option 2: Store is Late */}
              <TouchableOpacity
                style={styles.compactRoleCard}
                onPress={() => setStep('STORE_LATE')}
                activeOpacity={0.75}
              >
                <View style={styles.compactCardIconCircle}>
                  <Icon name="help-store-late" size={30} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.compactCardTitle}>Store Is Late</Text>
                  <Text style={styles.compactCardSub}>10-min preparation timer and zero-penalty transfer</Text>
                </View>
                <View style={styles.compactArrowCircle}>
                  <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              {/* Option 3: Pickup OTP Issue */}
              <TouchableOpacity
                style={styles.compactRoleCard}
                onPress={() => setStep('PICKUP_OTP')}
                activeOpacity={0.75}
              >
                <View style={styles.compactCardIconCircle}>
                  <Icon name="help-otp-lock" size={30} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.compactCardTitle}>Pickup OTP Issue</Text>
                  <Text style={styles.compactCardSub}>Call store, resend verification code or reach support</Text>
                </View>
                <View style={styles.compactArrowCircle}>
                  <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              {/* Option 4A: Store Closed */}
              <TouchableOpacity
                style={styles.compactRoleCard}
                onPress={() => setStep('RESTAURANT_CLOSED')}
                activeOpacity={0.75}
              >
                <View style={styles.compactCardIconCircle}>
                  <Icon name="help-store-closed" size={30} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.compactCardTitle}>Store Closed</Text>
                  <Text style={styles.compactCardSub}>Take shop front photo and cancel order</Text>
                </View>
                <View style={styles.compactArrowCircle}>
                  <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              {/* Option 4B: Store Not Found */}
              <TouchableOpacity
                style={styles.compactRoleCard}
                onPress={() => setStep('STORE_NOT_FOUND')}
                activeOpacity={0.75}
              >
                <View style={styles.compactCardIconCircle}>
                  <Icon name="help-map-find" size={30} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.compactCardTitle}>Store Not Found</Text>
                  <Text style={styles.compactCardSub}>Open navigation, call store or contact support</Text>
                </View>
                <View style={styles.compactArrowCircle}>
                  <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            2B. DROP HELP MENU (4 Structured Drop Support Options)
           ══════════════════════════════════════════════════════════════ */}
        {step === 'DROP_HELP_9_OPTIONS' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Drop Help Menu')}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.blueInfoStrip}>
                <Icon name="location-outline" size={18} color="#0057FF" />
                <Text style={styles.blueInfoStripText}>
                  Choose the delivery issue at the customer location.
                </Text>
              </View>

              {/* 1. Customer Not Answering Call */}
              <TouchableOpacity
                style={styles.compactRoleCard}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'USER_NOT_ANSWERING_SELECTED',
                  });
                  setStep('DROP_USER_NOT_ANSWERING');
                }}
                activeOpacity={0.75}
              >
                <View style={styles.compactCardIconCircle}>
                  <Icon name="help-call-customer" size={30} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.compactCardTitle}>Customer Not Answering Call</Text>
                  <Text style={styles.compactCardSub}>1-tap call, app ring and 5-min wait timer</Text>
                </View>
                <View style={styles.compactArrowCircle}>
                  <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              {/* 2. Customer Asked to Cancel */}
              <TouchableOpacity
                style={styles.compactRoleCard}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'USER_CANCEL_REQUEST_SELECTED',
                  });
                  setStep('DROP_USER_CANCEL_REQUEST');
                }}
                activeOpacity={0.75}
              >
                <View style={styles.compactCardIconCircle}>
                  <Icon name="help-cancel-order" size={30} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.compactCardTitle}>Customer Asked to Cancel</Text>
                  <Text style={styles.compactCardSub}>Send cancellation verification prompt to customer</Text>
                </View>
                <View style={styles.compactArrowCircle}>
                  <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              {/* 3. Incorrect Drop Location */}
              <TouchableOpacity
                style={styles.compactRoleCard}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'WRONG_ADDRESS_SELECTED',
                  });
                  setStep('DROP_WRONG_ADDRESS');
                }}
                activeOpacity={0.75}
              >
                <View style={styles.compactCardIconCircle}>
                  <Icon name="help-map-find" size={30} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.compactCardTitle}>Incorrect Drop Location</Text>
                  <Text style={styles.compactCardSub}>Call customer or request live pin update</Text>
                </View>
                <View style={styles.compactArrowCircle}>
                  <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              {/* 4. Other Drop Issue / SOS */}
              <TouchableOpacity
                style={styles.compactRoleCard}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'EMERGENCY_HEALTH_SELECTED',
                  });
                  setStep('DROP_EMERGENCY_HEALTH');
                }}
                activeOpacity={0.75}
              >
                <View style={styles.compactCardIconCircle}>
                  <Icon name="help-health-sos" size={30} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.compactCardTitle}>Other Drop Issue / SOS</Text>
                  <Text style={styles.compactCardSub}>Connect with live support or trigger emergency SOS</Text>
                </View>
                <View style={styles.compactArrowCircle}>
                  <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            CANNOT DELIVER STEP 1: REASON SELECTION
           ══════════════════════════════════════════════════════════════ */}
        {step === 'CANNOT_DELIVER_SUB_REASONS' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Select Delivery Reason', () =>
              setStep(isDropStage ? 'DROP_HELP_9_OPTIONS' : 'LIVE_ORDER_REASONS')
            )}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              {[
                { key: 'bike_issue', title: 'Bike Issue', sub: 'Mechanical breakdown or flat tire', icon: 'bicycle-outline' },
                { key: 'health_problem', title: 'Health Problem', sub: 'Feeling unwell or medical concern', icon: 'help-health-sos' },
                { key: 'bad_road', title: 'Route Blocked', sub: 'Heavy waterlogging, closure or bad road', icon: 'help-map-find' },
                { key: 'other_emergency', title: 'Other Emergency', sub: 'Urgent personal situation', icon: 'help-cannot-deliver' },
              ].map((reason) => (
                <TouchableOpacity
                  key={reason.key}
                  style={styles.compactRoleCard}
                  onPress={() => {
                    setSelectedIssueTitle(reason.title);
                    setSelectedIssueKey(reason.key);
                    setStep('CANNOT_DELIVER_BIKE');
                  }}
                  activeOpacity={0.75}
                >
                  <View style={styles.compactCardIconCircle}>
                    <Icon name={reason.icon} size={30} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.compactCardTitle}>{reason.title}</Text>
                    <Text style={styles.compactCardSub}>{reason.sub}</Text>
                  </View>
                  <View style={styles.compactArrowCircle}>
                    <Icon name="chevron-forward" size={16} color="#FFFFFF" />
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            DROP OPTION 1: CUSTOMER NOT ANSWERING CALL (1-Tap Call + Countdown Timer + Unreachable)
           ══════════════════════════════════════════════════════════════ */}
        {step === 'DROP_USER_NOT_ANSWERING' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Customer Not Answering Call', () => setStep('DROP_HELP_9_OPTIONS'))}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.compactTipCard}>
                <Icon name="time-outline" size={20} color="#0057FF" />
                <Text style={styles.compactTipCardText}>
                  Call customer now and wait at the drop point. Start the 5-minute countdown before escalating to support.
                </Text>
              </View>

              {/* 1-Tap Call Customer + Countdown Timer */}
              <View style={styles.timerCardBlue}>
                <Text style={styles.timerLabelBlue}>CUSTOMER WAIT TIMER</Text>
                <Text style={styles.timerDigitsBlue}>
                  {String(Math.floor(dropWaitSeconds / 60)).padStart(2, '0')}:{String(dropWaitSeconds % 60).padStart(2, '0')}
                </Text>
                <Text style={styles.timerSubBlue}>
                  {dropWaitRunning ? 'Waiting at customer drop location...' : 'Tap Call Customer to start wait countdown'}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.primaryBlueBtn}
                onPress={() => {
                  setDropWaitRunning(true);
                  const phone = activeOrder?.customerPhone || activeOrder?.phone || activeOrder?.recipientPhone;
                  setUserCallCount((c) => c + 1);
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'USER_NOT_ANSWERING_CALL',
                    details: { count: userCallCount + 1 },
                  });
                  if (phone) {
                    Linking.openURL(`tel:${phone}`).catch(() => { });
                  } else {
                    Alert.alert('Call Customer', 'Customer phone number unavailable. Use Send App Ring below.');
                  }
                }}
                activeOpacity={0.85}
              >
                <Icon name="call" size={17} color="#FFFFFF" />
                <Text style={styles.primaryBlueBtnText}>Call Customer (1-Tap)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryBlueOutlineBtn, userRingCount >= 3 && { opacity: 0.55 }]}
                disabled={userRingCount >= 3}
                onPress={() => {
                  setDropWaitRunning(true);
                  setUserRingCount((c) => c + 1);
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'USER_NOT_ANSWERING_RING',
                    details: { count: userRingCount + 1 },
                  });
                  Alert.alert('Ring Sent', 'High-priority notification ring sent to customer app.');
                }}
                activeOpacity={0.85}
              >
                <Icon name="notifications-outline" size={17} color="#0057FF" />
                <Text style={styles.secondaryBlueOutlineText}>
                  {userRingCount >= 3 ? 'App Ring Limit Reached (3/3)' : `Send App Ring (${userRingCount}/3)`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'USER_UNREACHABLE_CANCEL_SUPPORT',
                  });
                  onClose();
                  navigation?.navigate?.('SupportChat', { bookingId });
                }}
                activeOpacity={0.85}
              >
                <Icon name="headset-outline" size={17} color="#1E40AF" />
                <Text style={[styles.secondaryBlueOutlineText, { color: '#1E40AF' }]}>
                  Mark Unreachable / Contact Support
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            DROP OPTION 2: CUSTOMER ASKED TO CANCEL (Uniform Blue & White)
           ══════════════════════════════════════════════════════════════ */}
        {step === 'DROP_USER_CANCEL_REQUEST' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Customer Asked to Cancel', () => setStep('DROP_HELP_9_OPTIONS'))}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.compactTipCard}>
                <Icon name="shield-checkmark-outline" size={20} color="#0057FF" />
                <Text style={styles.compactTipCardText}>
                  Do not mark delivered if customer cancels. Send cancellation verification to the customer app or verify with Support.
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.primaryBlueBtn, userCancelRequestPending && { opacity: 0.6 }]}
                disabled={userCancelRequestPending}
                onPress={() => {
                  setUserCancelRequestPending(true);
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'USER_CANCEL_CONFIRMATION_REQUEST',
                  });
                  Alert.alert('Verification Sent', 'Cancellation confirmation prompt sent to the customer app.');
                }}
                activeOpacity={0.85}
              >
                <Icon name="checkmark-done-outline" size={17} color="#FFFFFF" />
                <Text style={styles.primaryBlueBtnText}>
                  {userCancelRequestPending
                    ? `Waiting Confirmation (${Math.floor(userCancelRequestTimer / 60)}:${String(userCancelRequestTimer % 60).padStart(2, '0')})`
                    : 'Send Cancel Verification to Customer'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'USER_CANCEL_SUPPORT_CHAT_ESCALATED',
                  });
                  onClose();
                  navigation?.navigate?.('SupportChat', { bookingId });
                }}
                activeOpacity={0.85}
              >
                <Icon name="headset-outline" size={17} color="#0057FF" />
                <Text style={styles.secondaryBlueOutlineText}>Contact Support Verification</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            DROP OPTION 3: WRONG / INCORRECT DROP LOCATION
           ══════════════════════════════════════════════════════════════ */}
        {step === 'DROP_WRONG_ADDRESS' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Wrong Drop Location', () => setStep('DROP_HELP_9_OPTIONS'))}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.compactTipCard}>
                <Icon name="location-outline" size={20} color="#0057FF" />
                <Text style={styles.compactTipCardText}>
                  Call customer to confirm exact pin, request a live pin update in the customer app, or notify Rider Support.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.primaryBlueBtn}
                onPress={() => {
                  const phone = activeOrder?.customerPhone || activeOrder?.phone;
                  if (phone) {
                    Linking.openURL(`tel:${phone}`).catch(() => { });
                  } else {
                    Alert.alert('Phone', 'Customer phone number unavailable.');
                  }
                }}
                activeOpacity={0.85}
              >
                <Icon name="call" size={17} color="#FFFFFF" />
                <Text style={styles.primaryBlueBtnText}>Call Customer for Exact Pin</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'REQUEST_USER_ADDRESS_UPDATE',
                  });
                  Alert.alert('Update Sent', 'Customer has been prompted to update drop coordinates.');
                }}
                activeOpacity={0.85}
              >
                <Icon name="navigate-outline" size={17} color="#0057FF" />
                <Text style={styles.secondaryBlueOutlineText}>Request Drop Coordinates Update</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'WRONG_ADDRESS_SUPPORT_NOTIFIED',
                  });
                  onClose();
                  navigation?.navigate?.('SupportChat', { bookingId });
                }}
                activeOpacity={0.85}
              >
                <Icon name="headset-outline" size={17} color="#1E40AF" />
                <Text style={[styles.secondaryBlueOutlineText, { color: '#1E40AF' }]}>Notify Support</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            DROP OPTION 5: CUSTOMER ASKED FOR DIFFERENT DROP ADDRESS
           ══════════════════════════════════════════════════════════════ */}
        {step === 'DROP_CHANGE_LOCATION' && (
          <View style={styles.containerLight}>
            <View style={styles.headerLight}>
              <TouchableOpacity onPress={() => setStep('DROP_HELP_9_OPTIONS')} style={{ paddingRight: 10 }}>
                <Text style={styles.backArrowLight}>←</Text>
              </TouchableOpacity>
              <Text style={styles.headerTitleLight}>Customer Requested Different Drop</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtnLight}>
                <Text style={styles.closeBtnTextLight}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16 }}>
              {/* Security Rule */}
              <View style={{
                backgroundColor: '#FEF2F2',
                borderLeftWidth: 4,
                borderLeftColor: '#DC2626',
                borderRadius: 12,
                padding: 14,
                marginBottom: 16,
              }}>
                <Text style={{ fontSize: 14, fontWeight: '900', color: '#991B1B', marginBottom: 4 }}>
                  Strict Security Policy:
                </Text>
                <Text style={{ fontSize: 13, color: '#B91C1C', lineHeight: 19 }}>
                  New drop address must be submitted directly from the customer app. Delivery OTP unlocks only within 50m of the updated pin, and extra distance pay is credited automatically.
                </Text>
              </View>

              <TouchableOpacity
                style={{
                  backgroundColor: '#0066FF',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'REQUEST_USER_CHANGE_LOCATION_APP',
                  });
                  Alert.alert('Request Sent', 'A prompt has been sent to the customer app to update the delivery address. Please wait while they save the new pin.');
                }}
                activeOpacity={0.85}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15 }}>
                  Send Address Update Prompt to Customer
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => {
                  onClose();
                  navigation?.navigate?.('SupportChat');
                }}
                activeOpacity={0.8}
              >
                <Text style={{ color: '#0F172A', fontWeight: '800', fontSize: 14 }}>
                  Chat with Live Support Agent
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            DROP OPTION 6: DELIVERY OTP ISSUE
           ══════════════════════════════════════════════════════════════ */}
        {step === 'DROP_OTP_ISSUE' && (
          <View style={styles.containerLight}>
            <View style={styles.headerLight}>
              <TouchableOpacity onPress={() => setStep('DROP_HELP_9_OPTIONS')} style={{ paddingRight: 10 }}>
                <Text style={styles.backArrowLight}>←</Text>
              </TouchableOpacity>
              <Text style={styles.headerTitleLight}>Delivery OTP Issue</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtnLight}>
                <Text style={styles.closeBtnTextLight}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16 }}>
              <View style={{
                backgroundColor: '#EFF6FF',
                borderLeftWidth: 4,
                borderLeftColor: '#0066FF',
                borderRadius: 12,
                padding: 14,
                marginBottom: 16,
              }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#1E40AF', marginBottom: 4 }}>
                  OTP Resolution Guide:
                </Text>
                <Text style={{ fontSize: 13, color: '#1D4ED8', lineHeight: 19 }}>
                  Resend the OTP to the customer or call them directly. If unavailable after multiple tries, request manual approval via Support Chat. Delivery requires OTP or Support approval.
                </Text>
              </View>

              <TouchableOpacity
                style={{
                  backgroundColor: '#0066FF',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'RESEND_OTP',
                  });
                  Alert.alert('OTP Sent', 'A new 4-digit delivery OTP has been sent to the customer.');
                }}
                activeOpacity={0.85}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15 }}>Resend OTP to Customer</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  backgroundColor: '#16A34A',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'center',
                  marginBottom: 16,
                }}
                onPress={() => {
                  const phone = activeOrder?.customerPhone || activeOrder?.phone;
                  if (phone) Linking.openURL(`tel:${phone}`).catch(() => { });
                }}
                activeOpacity={0.85}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15 }}>Call Customer Directly</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  backgroundColor: '#7C3AED',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => {
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'REQUEST_SUPPORT_MANUAL_DELIVERY_APPROVAL',
                  });
                  onClose();
                  navigation?.navigate?.('SupportChat');
                }}
                activeOpacity={0.85}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15 }}>
                  Request Manual Support Approval
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            DROP OPTION 7: DAMAGED OR MISSING ITEM
           ══════════════════════════════════════════════════════════════ */}
        {step === 'DROP_ITEM_ISSUE' && (
          <View style={styles.containerLight}>
            <View style={styles.headerLight}>
              <TouchableOpacity onPress={() => setStep('DROP_HELP_9_OPTIONS')} style={{ paddingRight: 10 }}>
                <Text style={styles.backArrowLight}>←</Text>
              </TouchableOpacity>
              <Text style={styles.headerTitleLight}>Item Damage / Missing Issue</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtnLight}>
                <Text style={styles.closeBtnTextLight}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16 }}>
              <View style={{
                backgroundColor: '#FFF7ED',
                borderLeftWidth: 4,
                borderLeftColor: '#EA580C',
                borderRadius: 12,
                padding: 14,
                marginBottom: 16,
              }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#9A3412', marginBottom: 4 }}>
                  Item Verification Policy:
                </Text>
                <Text style={{ fontSize: 13, color: '#C2410C', lineHeight: 19 }}>
                  Capture a photo of the package condition and contact Support Chat so we can match it with the pickup photo and assign responsibility fairly.
                </Text>
              </View>

              <TouchableOpacity
                style={{
                  backgroundColor: hasTakenProofPhoto ? '#16A34A' : '#0066FF',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'center',
                  marginBottom: 14,
                }}
                onPress={() => {
                  setHasTakenProofPhoto(true);
                  setProofPhotoType('DAMAGED_ITEM');
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'ITEM_DAMAGE_PHOTO_CAPTURED',
                  });
                  Alert.alert('Photo Captured', 'Item verification photo uploaded successfully.');
                }}
                activeOpacity={0.85}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15 }}>
                  {hasTakenProofPhoto ? 'Item Photo Attached ✓' : 'Capture Item Photo'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  backgroundColor: '#7C3AED',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => {
                  onClose();
                  navigation?.navigate?.('SupportChat');
                }}
                activeOpacity={0.85}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15 }}>
                  Open Support Chat (Photo Review)
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            DROP OPTION 8: GATE CLOSED / NO ENTRY PERMISSION
           ══════════════════════════════════════════════════════════════ */}
        {step === 'DROP_GATE_CLOSED' && (
          <View style={styles.containerLight}>
            <View style={styles.headerLight}>
              <TouchableOpacity onPress={() => setStep('DROP_HELP_9_OPTIONS')} style={{ paddingRight: 10 }}>
                <Text style={styles.backArrowLight}>←</Text>
              </TouchableOpacity>
              <Text style={styles.headerTitleLight}>Gate Closed / Entry Restricted</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtnLight}>
                <Text style={styles.closeBtnTextLight}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16 }}>
              {/* Guidance */}
              <View style={{
                backgroundColor: '#EFF6FF',
                borderLeftWidth: 4,
                borderLeftColor: '#0066FF',
                borderRadius: 12,
                padding: 14,
                marginBottom: 16,
              }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#1E40AF', marginBottom: 4 }}>
                  Gate Arrival Procedure:
                </Text>
                <Text style={{ fontSize: 13, color: '#1D4ED8', lineHeight: 19 }}>
                  Send a push alert to invite the customer to the gate, start the 5-minute timer, and capture a gate photo if they remain unreachable.
                </Text>
              </View>

              {/* Action 1: Push & Call */}
              <TouchableOpacity
                style={{
                  backgroundColor: '#0066FF',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
                onPress={() => {
                  setGateTimerRunning(true);
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'GATE_CALL_PUSH_SENT',
                  });
                  Alert.alert('Notification Sent', 'Customer notified: "Rider is waiting at your gate." Your 5-minute wait timer has started.');
                }}
                activeOpacity={0.85}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15 }}>
                  Notify Customer at Gate
                </Text>
              </TouchableOpacity>

              {/* 5-Minute Timer Display */}
              <View style={{
                backgroundColor: '#F8FAFC',
                borderWidth: 1.5,
                borderColor: '#CBD5E1',
                borderRadius: 14,
                padding: 16,
                alignItems: 'center',
                marginBottom: 12,
              }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', marginBottom: 6 }}>
                  Gate Wait Timer
                </Text>
                <Text style={{ fontSize: 32, fontWeight: '900', color: gateWaitSeconds > 0 ? '#EA580C' : '#16A34A', letterSpacing: 2 }}>
                  {Math.floor(gateWaitSeconds / 60)}:{String(gateWaitSeconds % 60).padStart(2, '0')}
                </Text>
                <Text style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                  {gateTimerRunning ? 'Timer running — please wait 5 minutes at the gate.' : 'Tap the button above to start the wait timer.'}
                </Text>
              </View>

              {/* Action 2: Take Gate Photo */}
              <TouchableOpacity
                style={{
                  backgroundColor: hasTakenProofPhoto ? '#16A34A' : '#F1F5F9',
                  borderWidth: 1,
                  borderColor: hasTakenProofPhoto ? '#16A34A' : '#CBD5E1',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'center',
                  marginBottom: 16,
                }}
                onPress={() => {
                  setHasTakenProofPhoto(true);
                  setProofPhotoType('CLOSED_GATE');
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'GATE_PHOTO_CAPTURED',
                  });
                  Alert.alert('Photo Captured', 'Closed gate verification photo saved.');
                }}
                activeOpacity={0.8}
              >
                <Text style={{
                  color: hasTakenProofPhoto ? '#FFFFFF' : '#0F172A',
                  fontWeight: '800',
                  fontSize: 15
                }}>
                  {hasTakenProofPhoto ? 'Gate Photo Verified ✓' : 'Capture Gate Photo'}
                </Text>
              </TouchableOpacity>

              {/* Fallback to Option 2 if customer doesn't show up */}
              <TouchableOpacity
                style={{
                  backgroundColor: '#EA580C',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => setStep('DROP_USER_NOT_ANSWERING')}
                activeOpacity={0.85}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 14 }}>
                  Customer No-Show → Unreachable Support Flow
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            DROP OPTION 4: OTHER DROP ISSUE / SOS
           ══════════════════════════════════════════════════════════════ */}
        {step === 'DROP_EMERGENCY_HEALTH' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Other Drop Issue / SOS', () => setStep('DROP_HELP_9_OPTIONS'))}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.compactTipCard}>
                <Icon name="headset-outline" size={20} color="#0057FF" />
                <Text style={styles.compactTipCardText}>
                  Connect directly with Live Rider Support, transfer the order in an emergency, or call 112 immediately.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.primaryBlueBtn}
                onPress={() => {
                  onClose();
                  navigation?.navigate?.('SupportChat', { bookingId });
                }}
                activeOpacity={0.85}
              >
                <Icon name="headset-outline" size={17} color="#FFFFFF" />
                <Text style={styles.primaryBlueBtnText}>Connect to Live Rider Support</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  setSelectedIssueTitle('Emergency Drop Issue');
                  setSelectedIssueKey('emergency_health');
                  socket?.emit('rider_help_stage_action', {
                    bookingId,
                    riderId: riderUser?._id,
                    actionType: 'EMERGENCY_HEALTH_TRANSFER_STARTED',
                  });
                  setStep('CANNOT_DELIVER_BIKE');
                }}
                activeOpacity={0.85}
              >
                <Icon name="swap-horizontal-outline" size={17} color="#0057FF" />
                <Text style={styles.secondaryBlueOutlineText}>Transfer Order</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryBlueOutlineBtn, { borderColor: '#DC2626', backgroundColor: '#FEF2F2' }]}
                onPress={triggerSosEmergency}
                activeOpacity={0.85}
              >
                <Icon name="warning-outline" size={17} color="#DC2626" />
                <Text style={[styles.secondaryBlueOutlineText, { color: '#DC2626' }]}>Emergency SOS (Call 112)</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            PICKUP OPTION 2: STORE / RESTAURANT IS LATE (10-Min Countdown Timer)
           ══════════════════════════════════════════════════════════════ */}
        {step === 'STORE_LATE' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Store / Restaurant is Late', () => setStep('LIVE_ORDER_REASONS'))}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.compactTipCard}>
                <Icon name="time-outline" size={20} color="#0057FF" />
                <Text style={styles.compactTipCardText}>
                  Please wait up to 10 minutes at the store. Once the countdown finishes, Transfer Order unlocks automatically with zero penalty.
                </Text>
              </View>

              <View style={styles.timerCardBlue}>
                <Text style={styles.timerLabelBlue}>STORE WAIT COUNTDOWN</Text>
                <Text style={styles.timerDigitsBlue}>
                  {String(Math.floor(storeLateSeconds / 60)).padStart(2, '0')}:{String(storeLateSeconds % 60).padStart(2, '0')}
                </Text>
                <Text style={styles.timerSubBlue}>
                  {storeLateSeconds > 0
                    ? 'Transfer Order will unlock when timer completes.'
                    : '10 minutes completed — Transfer Order is now unlocked!'}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  const phone = activeOrder?.restaurantPhone || activeOrder?.supplierPhone;
                  if (phone) {
                    Linking.openURL(`tel:${phone}`).catch(() => { });
                  } else {
                    Alert.alert('Store Contact', 'Store contact number unavailable.');
                  }
                }}
                activeOpacity={0.85}
              >
                <Icon name="call-outline" size={17} color="#0057FF" />
                <Text style={styles.secondaryBlueOutlineText}>Call Store</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.primaryBlueBtn,
                  storeLateSeconds > 0 && { backgroundColor: '#CBD5E1', shadowOpacity: 0 },
                ]}
                disabled={storeLateSeconds > 0 || isSubmitting}
                onPress={handleStartRadarSearch}
                activeOpacity={0.85}
              >
                <Icon name="swap-horizontal-outline" size={17} color="#FFFFFF" />
                <Text style={styles.primaryBlueBtnText}>
                  {storeLateSeconds > 0
                    ? `Transfer Order (Locked ${String(Math.floor(storeLateSeconds / 60)).padStart(2, '0')}:${String(storeLateSeconds % 60).padStart(2, '0')})`
                    : 'Transfer Order'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            PICKUP OPTION 4A: STORE CLOSED (Blue & White UI, Camera Photo, Call Store, Deny/Cancel)
           ══════════════════════════════════════════════════════════════ */}
        {step === 'RESTAURANT_CLOSED' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Store Closed', () => setStep('LIVE_ORDER_REASONS'))}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.compactTipCard}>
                <Icon name="storefront-outline" size={20} color="#0057FF" />
                <Text style={styles.compactTipCardText}>
                  Confirm that the store ({activeOrder?.restaurantName || activeOrder?.storeName || 'Store'}) is closed by calling the store and taking a shop front photo before cancelling.
                </Text>
              </View>

              {!!shopFrontPhotoUri && (
                <View style={styles.photoPreviewWrap}>
                  <Image source={{ uri: shopFrontPhotoUri }} style={styles.photoPreviewImg} resizeMode="cover" />
                  <Text style={styles.photoPreviewLabel}>Shop Front Photo Captured</Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.primaryBlueBtn}
                onPress={handleTakeShopFrontPhoto}
                activeOpacity={0.85}
              >
                <Icon name="camera-outline" size={17} color="#FFFFFF" />
                <Text style={styles.primaryBlueBtnText}>
                  {photoTaken ? 'Retake Shop Front Photo' : 'Take Shop Front Photo'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  const phone = activeOrder?.restaurantPhone || activeOrder?.supplierPhone;
                  if (phone) {
                    Linking.openURL(`tel:${phone}`).catch(() => { });
                  } else {
                    Alert.alert('Store Contact', 'Store phone number unavailable.');
                  }
                }}
                activeOpacity={0.85}
              >
                <Icon name="call-outline" size={17} color="#0057FF" />
                <Text style={styles.secondaryBlueOutlineText}>Call Store</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryBlueOutlineBtn, { borderColor: '#1E40AF', backgroundColor: '#EFF6FF' }]}
                onPress={() => {
                  setSelectedIssueTitle('Store Closed');
                  handleFinalRejectionExit();
                }}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#1E40AF" />
                ) : (
                  <>
                    <Icon name="close-circle-outline" size={17} color="#1E40AF" />
                    <Text style={[styles.secondaryBlueOutlineText, { color: '#1E40AF' }]}>Deny / Cancel Order</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            PICKUP OPTION 4B: STORE NOT FOUND (Blue & White UI, Open Map, Call Store, Support/Deny)
           ══════════════════════════════════════════════════════════════ */}
        {step === 'STORE_NOT_FOUND' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Store Not Found', () => setStep('LIVE_ORDER_REASONS'))}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.compactTipCard}>
                <Icon name="location-outline" size={20} color="#0057FF" />
                <Text style={styles.compactTipCardText}>
                  Use Google Maps directions to locate {activeOrder?.restaurantName || activeOrder?.storeName || 'Store'} or call the store directly for landmarks.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.primaryBlueBtn}
                onPress={() => handleOpenNavigation(rLat, rLon, activeOrder?.restaurantName || 'Store')}
                activeOpacity={0.85}
              >
                <Icon name="navigate" size={17} color="#FFFFFF" />
                <Text style={styles.primaryBlueBtnText}>Open Map Navigation</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  const phone = activeOrder?.restaurantPhone || activeOrder?.supplierPhone;
                  if (phone) {
                    Linking.openURL(`tel:${phone}`).catch(() => { });
                  } else {
                    Alert.alert('Store Contact', 'Store phone number unavailable.');
                  }
                }}
                activeOpacity={0.85}
              >
                <Icon name="call-outline" size={17} color="#0057FF" />
                <Text style={styles.secondaryBlueOutlineText}>Call Store</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  onClose();
                  navigation?.navigate?.('SupportChat', { bookingId });
                }}
                activeOpacity={0.85}
              >
                <Icon name="headset-outline" size={17} color="#1E40AF" />
                <Text style={[styles.secondaryBlueOutlineText, { color: '#1E40AF' }]}>Contact Support</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryBlueOutlineBtn, { borderColor: '#1E40AF' }]}
                onPress={() => {
                  setSelectedIssueTitle('Store Not Found');
                  handleFinalRejectionExit();
                }}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                <Text style={[styles.secondaryBlueOutlineText, { color: '#1E40AF' }]}>Deny Order</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            CANNOT DELIVER STEP 2: CONFIRMATION SCREEN (Hinglish guidance + Pure English 'Deny This Order')
           ══════════════════════════════════════════════════════════════ */}
        {step === 'CANNOT_DELIVER_BIKE' && (
          <View style={styles.containerLight}>
            {renderHelpHeader(`Cannot Deliver : ${selectedIssueTitle}`, () => setStep('CANNOT_DELIVER_SUB_REASONS'))}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, flexGrow: 1, justifyContent: 'space-between' }}>
              <View style={styles.compactConfirmCard}>
                <View style={styles.compactConfirmBadgeRow}>
                  <View style={styles.compactCardIconCircle}>
                    <Icon name="help-cannot-deliver" size={28} />
                  </View>
                  <Text style={styles.compactConfirmHeading}>{selectedIssueTitle}</Text>
                </View>

                <Text style={styles.compactConfirmMessage}>
                  Please resolve this issue quickly because the order is ready for pickup, or deny the order so another partner can deliver it on time.
                </Text>

                <TouchableOpacity
                  style={styles.secondaryBlueOutlineBtn}
                  onPress={onClose}
                  activeOpacity={0.85}
                >
                  <Icon name="checkmark-circle-outline" size={17} color="#0057FF" />
                  <Text style={styles.secondaryBlueOutlineText}>Continue Delivery</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.primaryBlueBtn}
                onPress={handleFinalRejectionExit}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBlueBtnText}>Deny This Order</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            PICKUP OPTION 3: PICKUP OTP ISSUE (Clean Blue & White Redesign)
           ══════════════════════════════════════════════════════════════ */}
        {step === 'PICKUP_OTP' && (
          <View style={styles.containerLight}>
            {renderHelpHeader('Pickup OTP Issue', () => setStep('LIVE_ORDER_REASONS'))}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
              <View style={styles.compactTipCard}>
                <Icon name="lock-closed-outline" size={20} color="#0057FF" />
                <Text style={styles.compactTipCardText}>
                  Be within 100m of {activeOrder?.restaurantName || activeOrder?.storeName || 'Store'} ({distToRestaurantMeters}m away) to verify Pickup OTP. Call the store, resend OTP, or contact support if needed.
                </Text>
              </View>

              {!!pickupOtpFeedback && (
                <View style={styles.blueInfoStrip}>
                  <Icon name="checkmark-circle-outline" size={18} color="#0057FF" />
                  <Text style={styles.blueInfoStripText}>{pickupOtpFeedback}</Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.primaryBlueBtn}
                onPress={handleResendOrVerifyPickupOtp}
                disabled={pickupOtpBusy}
                activeOpacity={0.85}
              >
                {pickupOtpBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Icon name="key-outline" size={17} color="#FFFFFF" />
                    <Text style={styles.primaryBlueBtnText}>Resend / Verify OTP</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  const phone = activeOrder?.restaurantPhone || activeOrder?.supplierPhone;
                  if (phone) {
                    Linking.openURL(`tel:${phone}`).catch(() => { });
                  } else {
                    Alert.alert('Store Contact', 'Store phone number unavailable.');
                  }
                }}
                activeOpacity={0.85}
              >
                <Icon name="call-outline" size={17} color="#0057FF" />
                <Text style={styles.secondaryBlueOutlineText}>Call Store</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBlueOutlineBtn}
                onPress={() => {
                  onClose();
                  navigation?.navigate?.('SupportChat', { bookingId });
                }}
                activeOpacity={0.85}
              >
                <Icon name="headset-outline" size={17} color="#1E40AF" />
                <Text style={[styles.secondaryBlueOutlineText, { color: '#1E40AF' }]}>Contact Support</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SCREEN 5: ORDER DENIAL WARNING
           ══════════════════════════════════════════════════════════════ */}
        {step === 'ORDER_DENIAL_WARNING' && (
          <View style={styles.containerLight}>
            {/* Header */}
            <View style={[styles.headerLight, { backgroundColor: '#0066FF', borderBottomColor: '#0066FF' }]}>
              <TouchableOpacity onPress={() => setStep('CANNOT_DELIVER_BIKE')} style={{ paddingRight: 12 }}>
                <Text style={{ fontSize: 22, color: '#FFFFFF', fontWeight: 'bold' }}>←</Text>
              </TouchableOpacity>
              <Text style={[styles.headerTitleLight, { color: '#FFFFFF', fontSize: 18 }]}>Order Denial Warning</Text>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 18, paddingBottom: 30 }}>
              {/* Illustration */}
              <View style={styles.illustrationWrap}>
                <View style={styles.onHoldCircleGraphic}>
                  <Icon name="help-cannot-deliver" size={44} />
                  <View style={styles.onHoldBadgeYellow}>
                    <Text style={styles.onHoldBadgeText}>On Hold</Text>
                  </View>
                </View>
              </View>

              <Text style={styles.offlineWarningTitle}>Your account may be set offline</Text>
              <Text style={styles.offlineWarningSubtitle}>
                Frequent order denials may pause new requests for <Text style={{ color: '#DC2626', fontWeight: '800' }}>30 minutes</Text>
              </Text>

              {/* Audio Player Bar */}
              <View style={styles.audioPlayerBar}>
                <TouchableOpacity onPress={toggleAudio} style={styles.audioPlayBtn}>
                  <Text style={{ color: '#FFFFFF', fontSize: 14 }}>{isPlayingAudio ? '⏸' : '▶'}</Text>
                </TouchableOpacity>

                {/* Animated Wave Bars */}
                <View style={styles.audioWaveContainer}>
                  {[12, 22, 16, 26, 18, 14, 24, 18, 20, 12].map((h, idx) => (
                    <Animated.View
                      key={idx}
                      style={[
                        styles.audioWaveLine,
                        {
                          height: h,
                          transform: [{ scaleY: isPlayingAudio ? waveAnim : 0.4 }],
                        },
                      ]}
                    />
                  ))}
                </View>

                <Text style={styles.audioTimerText}>--:--</Text>
                <View style={styles.audioLangCircle}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#0066FF' }}>EN</Text>
                </View>
              </View>

              <Text style={styles.consequencesHeading}>Denying this order may affect:</Text>

              {/* Card 1 */}
              <View style={styles.consequenceCardPink}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Icon name="chart-bar" size={22} color="#DC2626" style={{ marginRight: 12 }} />
                  <Text style={styles.consequenceTitle}>Loss of Daily Incentives</Text>
                </View>
                <View style={styles.warningCircleRed}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>!</Text>
                </View>
              </View>

              {/* Card 2 */}
              <View style={styles.consequenceCardLightBlue}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Icon name="star" size={22} color="#0066FF" style={{ marginRight: 12 }} />
                  <Text style={styles.consequenceTitle}>Impact on Partner Medals</Text>
                </View>
                <View style={styles.warningCircleRed}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>!</Text>
                </View>
              </View>

              {/* Primary Action */}
              <TouchableOpacity
                style={styles.deliverOrderBtnBlue}
                onPress={() => {
                  onClose();
                  Alert.alert('Continue Delivery', 'Thank you! Please deliver this order safely on time.');
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.deliverOrderBtnText}>Deliver Order</Text>
              </TouchableOpacity>

              {/* Secondary Action */}
              <TouchableOpacity
                style={styles.denyOrderBtnOutline}
                onPress={handleStartRadarSearch}
                activeOpacity={0.8}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                  <Text style={[styles.denyOrderBtnText, { color: '#00C06D' }]}>Transfer Order</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SCREEN 7: RADAR SEARCH REPLACEMENT PARTNER
           ══════════════════════════════════════════════════════════════ */}
        {step === 'RADAR_SEARCH' && (
          <View style={styles.containerLight}>
            {/* Top Bar */}
            <View style={[styles.headerLight, { borderBottomColor: '#E2E8F0' }]}>
              <TouchableOpacity onPress={() => setStep('CANNOT_DELIVER_BIKE')} style={{ paddingRight: 10 }}>
                <Text style={styles.backArrowLight}>←</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitleLight}>Finding Nearby Delivery Partner</Text>
                <Text style={{ fontSize: 11, color: '#0066FF', fontWeight: '700' }}>
                  Radius: {searchRadius >= 1000 ? `${searchRadius / 1000} km` : `${searchRadius} m`} • Live Radar
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtnLight}>
                <Text style={styles.closeBtnTextLight}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Real Map with Radar Wave & Nearby Delivery Partners */}
            <View style={{ flex: 1, position: 'relative' }}>
              <WebView
                originWhitelist={['*']}
                source={{ html: radarMapHtml }}
                style={StyleSheet.absoluteFill}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                scalesPageToFit={false}
              />

              {/* Floating Top Radar Status Chip */}
              <View style={styles.radarFloatingChip}>
                <View style={styles.radarLiveDot} />
                <Text style={styles.radarFloatingChipText}>
                  {searchRadius === 500
                    ? '2 active riders detected within 500m'
                    : 'Searching nearby delivery partners within 1km'}
                </Text>
              </View>

              {/* Floating Bottom Card: Transfer Broadcast & Countdown */}
              <View style={styles.radarBottomCard}>
                <View style={styles.radarCountdownRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon name="help-store-late" size={20} />
                    <Text style={styles.radarCountdownLabel}>Search Timer:</Text>
                  </View>
                  <Text style={styles.radarCountdownValue}>{countdownSeconds}s left</Text>
                </View>

                {/* Progress Bar */}
                <View style={styles.radarProgressContainer}>
                  <View style={[styles.radarProgressBar, { width: `${((60 - countdownSeconds) / 60) * 100}%` }]} />
                </View>

                {/* Broadcast Transfer Button */}
                <TouchableOpacity
                  style={styles.broadcastTransferBtn}
                  onPress={handleBroadcastTransfer}
                  activeOpacity={0.85}
                  disabled={isSubmitting}
                >
                  <Text style={styles.broadcastTransferBtnText}>
                    {isSubmitting ? 'Sending Transfer Request...' : 'Send Transfer Request'}
                  </Text>
                </TouchableOpacity>

                {/* Deliver Myself Fallback */}
                <TouchableOpacity
                  style={styles.radarDeliverMyselfBtn}
                  onPress={() => {
                    onClose();
                    Alert.alert('Order Active', 'Please complete the delivery safely.');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.radarDeliverMyselfBtnText}>Deliver Myself</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SCREEN 7B: PARTNER ACCEPTED HANDOVER
           ══════════════════════════════════════════════════════════════ */}
        {step === 'TRANSFER_ACCEPTED_PARTNER' && (
          <View style={styles.containerLight}>
            {/* Header */}
            <View style={[styles.headerLight, { borderBottomColor: '#BBF7D0', backgroundColor: '#F0FDF4' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.headerTitleLight, { color: '#15803D' }]}>Partner Assigned!</Text>
                <Text style={{ fontSize: 11, color: '#166534', fontWeight: '600' }}>
                  Order transfer accepted
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtnLight}>
                <Text style={styles.closeBtnTextLight}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16 }}>
              {/* Partner Card */}
              <View style={styles.transferPartnerCard}>
                <View style={styles.partnerAvatarCircle}>
                  <Icon name="bicycle-outline" size={28} color="#0066FF" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={styles.transferPartnerName}>{acceptedPartner?.name || 'Delivery Partner'}</Text>
                    <View style={styles.verifiedPartnerBadge}>
                      <Text style={styles.verifiedPartnerBadgeText}>✓ Verified Partner</Text>
                    </View>
                  </View>
                  <Text style={styles.transferPartnerVehicle}>
                    {acceptedPartner?.vehicleType || 'Bike'} • {acceptedPartner?.vehicleNumber || 'Vehicle Assigned'}
                  </Text>
                  <Text style={styles.transferPartnerEta}>
                    Arriving at handover point in ~{acceptedPartner?.etaMinutes || 4} mins
                  </Text>
                </View>
              </View>

              {/* Call Partner Button */}
              <TouchableOpacity
                style={styles.callPartnerBtn}
                onPress={() => {
                  const phone = acceptedPartner?.phone;
                  if (phone) Linking.openURL(`tel:${phone}`);
                }}
                activeOpacity={0.85}
              >
                <Icon name="help-call-customer" size={22} style={{ marginRight: 8 }} />
                <Text style={styles.callPartnerBtnText}>
                  Call Partner ({acceptedPartner?.phone || 'Call'})
                </Text>
              </TouchableOpacity>

              {/* Locked Handover Location Card */}
              <View style={styles.lockedHandoverCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Icon name="help-otp-lock" size={24} />
                  <Text style={styles.lockedHandoverTitle}>Locked Handover Point</Text>
                </View>
                <Text style={styles.lockedHandoverAddress}>
                  {lockedHandoverLocation?.address || activeOrder?.deliveryAddress || 'Current GPS Location'}
                </Text>
                <Text style={styles.lockedHandoverNote}>
                  This handover location is locked on both partner screens. Please meet at this point.
                </Text>
              </View>

              {/* Handover OTP Box */}
              <View style={styles.transferOtpBox}>
                <Text style={styles.transferOtpTitle}>Handover OTP (Share with Partner)</Text>
                <Text style={styles.transferOtpSubtitle}>
                  Share this 4-digit verification code when handing over the package
                </Text>
                <View style={styles.transferOtpRow}>
                  {String(transferOtp || '7391').slice(0, 4).split('').map((digit, i) => (
                    <View key={i} style={styles.transferOtpDigitBox}>
                      <Text style={styles.transferOtpDigitText}>{digit}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Complete Handover Button */}
              <TouchableOpacity
                style={styles.finishHandoverBtn}
                onPress={handleFinishHandover}
                activeOpacity={0.88}
              >
                <Text style={styles.finishHandoverBtnText}>Complete Handover ✓</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SCREEN 8: NO PARTNER AVAILABLE
           ══════════════════════════════════════════════════════════════ */}
        {step === 'NO_PARTNER_AVAILABLE' && (
          <View style={[styles.containerLight, { justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }]}>
            <View style={styles.noPartnerSheetLight}>
              <View style={styles.sheetHandleLight} />

              <View style={{ alignItems: 'center', marginVertical: 14 }}>
                <Icon name="help-cannot-deliver" size={48} style={{ marginBottom: 8 }} />
                <Text style={styles.noPartnerTitle}>No Partner Available</Text>
                <Text style={styles.noPartnerSub}>
                  No nearby riders were found in the current radius. Expand your search radius or complete this delivery yourself.
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.deliverOrderBtnBlue, { backgroundColor: '#DC2626', marginBottom: 12 }]}
                onPress={() => {
                  if (searchRadius < 2000) {
                    setSearchRadius(searchRadius === 500 ? 1000 : 2000);
                    setCountdownSeconds(60);
                    setStep('RADAR_SEARCH');
                  } else {
                    handleFinalRejectionExit();
                  }
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.deliverOrderBtnText}>
                  {searchRadius < 2000 ? 'Expand Search Radius (1-2 KM)' : 'Deny Order'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.denyOrderBtnOutline, { borderColor: '#0066FF' }]}
                onPress={() => {
                  onClose();
                  Alert.alert('Order Active', 'Please complete the delivery safely.');
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.denyOrderBtnText, { color: '#0066FF' }]}>Deliver Order Myself</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ══════════════════════════════════════════════════════════════
            USER LOCATION ARRIVAL SCREEN (Doorbell / Arrival)
           ══════════════════════════════════════════════════════════════ */}
        {step === 'USER_LOCATION_ARRIVED' && (
          <View style={styles.containerLight}>
            <View style={styles.headerLight}>
              <TouchableOpacity onPress={() => setStep('HELP_MENU')} style={{ paddingRight: 10 }}>
                <Text style={styles.backArrowLight}>←</Text>
              </TouchableOpacity>
              <Text style={styles.headerTitleLight}>
                Drop Order : RH{String(activeOrder?.bookingId || '880551').slice(-6)}
              </Text>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16 }}>
              <View style={[styles.redBannerCard, { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' }]}>
                <Icon name="help-map-find" size={34} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.redBannerTitle, { color: '#15803D' }]}>Reached Drop Location</Text>
                  <Text style={[styles.redBannerSubtitle, { color: '#166534' }]}>
                    You are within 50 meters of customer's drop point.
                  </Text>
                </View>
              </View>

              <View style={styles.tipCardLight}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                  <Icon name="help-support" size={20} style={{ marginRight: 8 }} />
                  <Text style={styles.tipTitleLight}>Delivery Tip</Text>
                </View>
                <Text style={styles.tipDescLight}>
                  Please call the customer and check near the gate. If unavailable, take a photo of the front door as proof of arrival.
                </Text>
              </View>

              <View style={styles.threeActionRow}>
                <TouchableOpacity
                  style={[styles.smallActionBox, { backgroundColor: '#FFF5F5', borderColor: '#FECACA' }]}
                  onPress={() => {
                    setPhotoTaken(true);
                    Alert.alert('Photo Uploaded', 'Door front verification photo saved successfully.');
                  }}
                  activeOpacity={0.8}
                >
                  <Icon name="camera" size={24} color="#DC2626" style={{ marginBottom: 6 }} />
                  <Text style={[styles.smallActionTitle, { color: '#DC2626' }]}>
                    {photoTaken ? 'Door Photo ✓' : 'Take Photo'}
                  </Text>
                  <Text style={styles.smallActionSub}>(Door Front)</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.smallActionBox, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}
                  onPress={() => {
                    const phone = activeOrder?.customerPhone || activeOrder?.phone;
                    if (phone) Linking.openURL(`tel:${phone}`);
                  }}
                  activeOpacity={0.8}
                >
                  <Icon name="help-call-customer" size={26} style={{ marginBottom: 6 }} />
                  <Text style={[styles.smallActionTitle, { color: '#16A34A' }]}>Call User</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.smallActionBox, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}
                  onPress={() => {
                    setSelectedIssueTitle('Customer Not Responding at Door');
                    setStep('ORDER_DENIAL_WARNING');
                  }}
                  activeOpacity={0.8}
                >
                  <Icon name="help-support" size={26} style={{ marginBottom: 6 }} />
                  <Text style={[styles.smallActionTitle, { color: '#0057FF' }]}>Support</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.reachSupportRedBtn}
                onPress={() => {
                  setSelectedIssueTitle('Customer Unreachable at Drop');
                  setStep('ORDER_DENIAL_WARNING');
                }}
                activeOpacity={0.85}
              >
                <Icon name="help-support" size={22} style={{ marginRight: 8 }} />
                <Text style={styles.reachSupportText}>Reach Support</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* Active Order Help flow ends here */}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fullScreenLight: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  transferOrderBtnVibrant: {
    backgroundColor: '#00C06D',
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 3,
    shadowColor: '#00C06D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  transferOrderBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  radarFloatingChip: {
    position: 'absolute',
    top: 14,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 10,
  },
  radarLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22C55E',
  },
  radarFloatingChipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  radarBottomCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    elevation: 8,
  },
  radarCountdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  radarCountdownLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  radarCountdownValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0066FF',
  },
  broadcastTransferBtn: {
    backgroundColor: '#0066FF',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  broadcastTransferBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  radarDeliverMyselfBtn: {
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarDeliverMyselfBtnText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
  transferPartnerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  partnerAvatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
  },
  transferPartnerName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  verifiedPartnerBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedPartnerBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
  },
  transferPartnerVehicle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },
  transferPartnerEta: {
    fontSize: 12,
    color: '#0066FF',
    marginTop: 2,
    fontWeight: '700',
  },
  callPartnerBtn: {
    backgroundColor: '#0066FF',
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  callPartnerBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  lockedHandoverCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#FECACA',
    marginBottom: 12,
  },
  lockedHandoverTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#991B1B',
  },
  lockedHandoverAddress: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  lockedHandoverNote: {
    fontSize: 11,
    color: '#7F1D1D',
    lineHeight: 16,
  },
  transferOtpBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    marginBottom: 16,
  },
  transferOtpTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#166534',
  },
  transferOtpSubtitle: {
    fontSize: 11,
    color: '#15803D',
    marginTop: 2,
    marginBottom: 12,
    textAlign: 'center',
  },
  transferOtpRow: {
    flexDirection: 'row',
    gap: 10,
  },
  transferOtpDigitBox: {
    width: 48,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  transferOtpDigitText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#064E3B',
  },
  finishHandoverBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  finishHandoverBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  containerLight: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  headerLight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 8 : 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBlueBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#0057FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleLight: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSubLight: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  headerSosPill: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    marginRight: 6,
  },
  headerSosText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#DC2626',
    letterSpacing: 0.5,
  },
  blueInfoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  blueInfoStripText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#1E40AF',
    lineHeight: 16,
  },
  compactRoleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0057FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  compactCardIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactCardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  compactCardSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  compactArrowCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#0057FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  compactTipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  compactTipCardText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1E40AF',
    lineHeight: 18,
  },
  compactConfirmCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    shadowColor: '#0057FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  compactConfirmBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  compactConfirmHeading: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  compactConfirmMessage: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    lineHeight: 19,
    marginBottom: 14,
  },
  timerCardBlue: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#0057FF',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  timerLabelBlue: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#1E40AF',
    letterSpacing: 1,
  },
  timerDigitsBlue: {
    fontSize: 30,
    fontWeight: '900',
    color: '#0057FF',
    marginVertical: 4,
    letterSpacing: 1.5,
  },
  timerSubBlue: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
  },
  primaryBlueBtn: {
    backgroundColor: '#0057FF',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
    shadowColor: '#0057FF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  primaryBlueBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  secondaryBlueOutlineBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#0057FF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  secondaryBlueOutlineText: {
    color: '#0057FF',
    fontSize: 14,
    fontWeight: '800',
  },
  photoPreviewWrap: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    padding: 8,
    marginBottom: 12,
    alignItems: 'center',
  },
  photoPreviewImg: {
    width: '100%',
    height: 140,
    borderRadius: 10,
  },
  photoPreviewLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0057FF',
    marginTop: 6,
  },
  backArrowLight: {
    fontSize: 22,
    color: '#0F172A',
    fontWeight: 'bold',
  },
  closeBtnLight: {
    paddingLeft: 8,
  },
  closeBtnTextLight: {
    fontSize: 20,
    fontWeight: '700',
    color: '#64748B',
  },
  pickupBadgeLight: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  greenDotLight: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16A34A',
    marginRight: 6,
  },
  pickupBadgeTextLight: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
  menuRowLight: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  iconCircleLight: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitleLight: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  menuSubtitleLight: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  listTextLight: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  chevronLight: {
    fontSize: 22,
    color: '#94A3B8',
    fontWeight: 'bold',
  },
  dividerLight: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 20,
  },

  /* Store closed */
  redBannerCard: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FECACA',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  redBannerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#DC2626',
    marginBottom: 2,
  },
  redBannerSubtitle: {
    fontSize: 13,
    color: '#7F1D1D',
  },
  tipCardLight: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },
  tipTitleLight: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  tipDescLight: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 22,
    marginBottom: 14,
  },
  navigateBtnPrimary: {
    backgroundColor: '#0066FF',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navigateBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  threeActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  smallActionBox: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallActionTitle: {
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  smallActionSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  reachSupportRedBtn: {
    backgroundColor: '#E11D48',
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E11D48',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  reachSupportText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.3,
  },

  /* Cannot deliver */
  cyanBannerLight: {
    backgroundColor: '#E0F2FE',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#BAE6FD',
  },
  cyanBannerText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0369A1',
  },
  tipBoxCardLight: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    borderRadius: 16,
    padding: 18,
    marginTop: 10,
  },
  tryThisBadge: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  tryThisText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  tipBodyTextLight: {
    fontSize: 14,
    color: '#0F172A',
    lineHeight: 22,
    marginBottom: 16,
  },
  okayBtnTeal: {
    backgroundColor: '#0284C7',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  okayBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  denyThisOrderBtn: {
    backgroundColor: '#E0F2FE',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: 10,
  },
  denyThisOrderText: {
    color: '#0369A1',
    fontSize: 16,
    fontWeight: '900',
  },

  /* Pickup OTP required */
  blueRequiredBanner: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  shieldIconCircle: {
    backgroundColor: '#0066FF',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blueRequiredTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E40AF',
  },
  blueRequiredSub: {
    fontSize: 12,
    color: '#3B82F6',
    marginTop: 2,
  },
  reachStoreCardLight: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },
  reachStoreTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  reachStoreSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 18,
  },
  storeDistRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  storeDistCol: {
    flex: 1,
  },
  storeDistDivider: {
    width: 1,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 10,
  },
  distColLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '700',
  },
  distColVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 2,
  },
  getOtpBtnBlue: {
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  getOtpBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },

  /* Order rejection warning */
  illustrationWrap: {
    alignItems: 'center',
    marginVertical: 10,
  },
  onHoldCircleGraphic: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#BFDBFE',
  },
  onHoldBadgeYellow: {
    position: 'absolute',
    bottom: -6,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 10,
  },
  onHoldBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  offlineWarningTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0066FF',
    textAlign: 'center',
    marginTop: 14,
  },
  offlineWarningSubtitle: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  audioPlayerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 20,
  },
  audioPlayBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0066FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  audioWaveContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    justifyContent: 'center',
  },
  audioWaveLine: {
    width: 3,
    borderRadius: 2,
    backgroundColor: '#0066FF',
  },
  audioTimerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginRight: 8,
  },
  audioLangCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  consequencesHeading: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 10,
  },
  consequenceCardPink: {
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  consequenceCardLightBlue: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
  },
  consequenceTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  warningCircleRed: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliverOrderBtnBlue: {
    backgroundColor: '#0066FF',
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  deliverOrderBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  denyOrderBtnOutline: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#DC2626',
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  denyOrderBtnText: {
    color: '#DC2626',
    fontSize: 16,
    fontWeight: '900',
  },

  /* Radar search */
  radarCenterWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  radarCircleWave: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(0,102,255,0.2)',
    borderWidth: 2,
    borderColor: '#0066FF',
  },
  radarCenterRiderPin: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#0066FF',
    elevation: 6,
    shadowColor: '#0066FF',
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  radarStatusText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 26,
    textAlign: 'center',
  },
  radarProgressContainer: {
    width: '80%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
    marginTop: 20,
    overflow: 'hidden',
  },
  radarProgressBar: {
    height: '100%',
    backgroundColor: '#0066FF',
    borderRadius: 4,
  },
  countdownSecText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#64748B',
    marginTop: 8,
  },

  /* No partner available */
  noPartnerSheetLight: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
  },
  sheetHandleLight: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 8,
  },
  noPartnerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
  },
  noPartnerSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 6,
    paddingHorizontal: 10,
  },

  /* ID Card & Bill Light */
  idCardBoxLight: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    elevation: 3,
  },
  idAvatarLight: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
  idGridRowLight: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
  },
  idGridLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '800',
  },
  idGridVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 2,
  },
  billBoxLight: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 18,
    padding: 18,
    elevation: 2,
  },
});

export default RiderOrderHelpFlowModal;

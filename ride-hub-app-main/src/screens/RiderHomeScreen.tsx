import React, { useState, useEffect, useRef, useContext, useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Dimensions,
  Platform,
  Alert,
  Animated,
  PermissionsAndroid,
  LayoutAnimation,
  UIManager,
  BackHandler,
  Linking,
  Vibration,
  RefreshControl,
  Modal,
  ActivityIndicator,
  AppState,
} from 'react-native';
import Geolocation from 'react-native-geolocation-service';
import { AuthContext } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

import api from '../services/api';
import Icon from '../components/PngIcon';
import AsyncStorage from '@react-native-async-storage/async-storage';
import rideStore from '../services/rideStore';
import { BASE_URL, resolveUploadUrl } from '../config/apiConfig';
import { IS_SINGLE_ROLE_APP } from '../config/appRole';
import { useTheme } from '../context/ThemeContext';
import StoreHelpModal from '../components/StoreHelpModal';
import RoleBannerCarousel from '../components/RoleBannerCarousel';
import CancellationPopupModal, { isCancellationEventProcessed } from '../components/CancellationPopupModal';
import BillPrintModal from '../components/BillPrintModal';
import RidersTrackingModal from '../components/RidersTrackingModal';
import { getCategoryLabel, getCategoryTotalLabel, getCategoryStoreLabel } from '../utils/categoryHelper';
import SoundService from '../services/SoundService';
import PushNotificationService from '../services/PushNotificationService';
import { OrderHistorySkeletonLoader } from '../components/OrderHistorySkeletonLoader';
import { getOrderTimingSummary } from '../utils/orderTiming';

// Category Resolution
export type SellerCategoryType =
  | 'restaurant'
  | 'beauty'
  | 'grocery'
  | 'vegetables'
  | 'fruits'
  | 'namkeen'
  | 'oil_food'
  | 'stationery'
  | 'fashion'
  | 'toys'
  | 'bakery'
  | 'electronics'
  | 'services'
  | 'pharmacy'
  | 'general';

export const getSellerCategoryType = (
  categoryRaw?: string,
  partnerTypeRaw?: string,
  businessTypeRaw?: string
): SellerCategoryType => {
  const s = (categoryRaw || '').toLowerCase();
  const pt = (partnerTypeRaw || '').toUpperCase();
  const bt = (businessTypeRaw || '').toLowerCase().trim();

  // 1. Check partnerType first if explicitly set
  if (pt === 'BEAUTY') return 'beauty';
  if (pt === 'GROCERY') return 'grocery';
  if (pt === 'VEGETABLES') return 'vegetables';
  if (pt === 'FRUITS') return 'fruits';
  if (pt === 'NAMKEEN') return 'namkeen';
  if (pt === 'OIL_FOOD') return 'oil_food';
  if (pt === 'STATIONERY') return 'stationery';
  if (pt === 'FASHION') return 'fashion';
  if (pt === 'TOYS') return 'toys';
  if (pt === 'BAKERY') return 'bakery';
  if (pt === 'ELECTRONICS') return 'electronics';
  if (pt === 'SERVICES' || pt === 'CLEANING') return 'services';
  if (pt === 'PHARMACY') return 'pharmacy';
  if (pt === 'RESTAURANT') return 'restaurant';

  // 2. Comprehensive Keyword matching on categoryRaw (Highest priority after explicit PT)
  if (s.includes('beauty') || s.includes('salon') || s.includes('cosmetic') || s.includes('makeup') || s.includes('spa') || s.includes('wellness')) return 'beauty';
  if (s.includes('fashion') || s.includes('cloth') || s.includes('wear') || s.includes('garment') || s.includes('apparel') || s.includes('shoe') || s.includes('dress')) return 'fashion';
  if (s.includes('fruit') || s.includes('fal')) return 'fruits';
  if (s.includes('veg') || s.includes('sabji')) return 'vegetables';
  if (s.includes('namkeen') || s.includes('snack') || s.includes('farsan') || s.includes('bhujia')) return 'namkeen';
  if (s.includes('oil') || s.includes('tel') || s.includes('food product')) return 'oil_food';
  if (s.includes('stationery') || s.includes('stationary') || s.includes('book') || s.includes('pen') || s.includes('office') || s.includes('school')) return 'stationery';
  if (s.includes('grocery') || s.includes('kirana') || s.includes('supermarket') || s.includes('daily') || s.includes('mart') || s.includes('pantry') || s.includes('rashan')) return 'grocery';
  if (s.includes('toy') || s.includes('game') || s.includes('kids') || s.includes('baby') || s.includes('khilon')) return 'toys';
  if (s.includes('bakery') || s.includes('cake') || s.includes('sweet') || s.includes('mithai') || s.includes('pastry') || s.includes('dessert')) return 'bakery';
  if (s.includes('electr') || s.includes('gadget') || s.includes('appliances') || s.includes('repair') || s.includes('mobile') || s.includes('phone') || s.includes('hardware')) return 'electronics';
  if (s.includes('clean') || s.includes('service') || s.includes('plumb') || s.includes('house') || s.includes('maid') || s.includes('ride') || s.includes('auto') || s.includes('taxi') || s.includes('cab') || s.includes('bike')) return 'services';
  if (s.includes('pharm') || s.includes('medic') || s.includes('chemist') || s.includes('health') || s.includes('dawa')) return 'pharmacy';
  if (s.includes('food') || s.includes('restaurant') || s.includes('cafe') || s.includes('hotel') || s.includes('dhaba') || s.includes('kitchen') || s.includes('dine') || s.includes('meal') || s.includes('pizza') || s.includes('burger') || s.includes('biryani')) return 'restaurant';

  // 3. Fallback to businessType checking LAST
  if (bt === 'toys' || bt === 'toy') return 'toys';
  if (bt === 'beauty') return 'beauty';
  if (bt === 'grocery' || bt === 'kirana') return 'grocery';
  if (bt === 'vegetables' || bt === 'vegetable') return 'vegetables';
  if (bt === 'fruits' || bt === 'fruit') return 'fruits';
  if (bt === 'namkeen' || bt === 'snacks') return 'namkeen';
  if (bt === 'oil_food' || bt === 'oil' || bt === 'food_products') return 'oil_food';
  if (bt === 'stationery' || bt === 'stationary' || bt === 'non_food') return 'stationery';
  if (bt === 'fashion') return 'fashion';
  if (bt === 'restaurant') return 'restaurant';

  return 'restaurant';
};

export const getCategoryTerminology = (catType: SellerCategoryType) => {
  switch (catType) {
    case 'beauty':
      return {
        storeTypeLabel: 'Beauty Store',
        statusTitle: 'Beauty Store Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Catalogue',
        menuNavIcon: '💄',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Product',
        itemsNoun: 'Products',
        addItemActionLabel: 'Add Product',
        emptyItemsText: 'No products found',
        searchPlaceholder: 'Search beauty products...',
        categoriesLabel: 'Product Categories',
        refreshLabel: 'Refresh Products',
        totalLabel: 'Order Total',
        isFoodDietFilterAllowed: false,
      };
    case 'fashion':
      return {
        storeTypeLabel: 'Fashion Store',
        statusTitle: 'Fashion Store Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Products',
        menuNavIcon: '👗',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Fashion Item',
        itemsNoun: 'Products',
        addItemActionLabel: 'Add Product',
        emptyItemsText: 'No products found',
        searchPlaceholder: 'Search clothing & fashion...',
        categoriesLabel: 'Fashion Categories',
        refreshLabel: 'Refresh Products',
        totalLabel: 'Fashion Total',
        isFoodDietFilterAllowed: false,
      };
    case 'vegetables':
      return {
        storeTypeLabel: 'Vegetables Store',
        statusTitle: 'Vegetable Store Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Vegetables',
        menuNavIcon: '🥦',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Vegetable',
        itemsNoun: 'Vegetables',
        addItemActionLabel: 'Add Vegetable',
        emptyItemsText: 'No vegetables found',
        searchPlaceholder: 'Search fresh vegetables...',
        categoriesLabel: 'Vegetable Categories',
        refreshLabel: 'Refresh Vegetables',
        totalLabel: 'Vegetables Total',
        isFoodDietFilterAllowed: false,
      };
    case 'fruits':
      return {
        storeTypeLabel: 'Fruits Store',
        statusTitle: 'Fruits Store Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Fruits',
        menuNavIcon: '🍎',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Fruit',
        itemsNoun: 'Fruits',
        addItemActionLabel: 'Add Fruit',
        emptyItemsText: 'No fruits found',
        searchPlaceholder: 'Search fresh fruits...',
        categoriesLabel: 'Fruit Categories',
        refreshLabel: 'Refresh Fruits',
        totalLabel: 'Fruits Total',
        isFoodDietFilterAllowed: false,
      };
    case 'grocery':
      return {
        storeTypeLabel: 'Grocery Store',
        statusTitle: 'Grocery Store Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Products',
        menuNavIcon: '🛒',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Grocery Item',
        itemsNoun: 'Products',
        addItemActionLabel: 'Add Product',
        emptyItemsText: 'No products found',
        searchPlaceholder: 'Search grocery items...',
        categoriesLabel: 'Grocery Categories',
        refreshLabel: 'Refresh Products',
        totalLabel: 'Grocery Total',
        isFoodDietFilterAllowed: false,
      };
    case 'namkeen':
      return {
        storeTypeLabel: 'Namkeen & Snacks',
        statusTitle: 'Snacks Store Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Snacks',
        menuNavIcon: '🥨',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Snack Item',
        itemsNoun: 'Snacks',
        addItemActionLabel: 'Add Snack',
        emptyItemsText: 'No snacks found',
        searchPlaceholder: 'Search snacks & namkeen...',
        categoriesLabel: 'Snack Categories',
        refreshLabel: 'Refresh Snacks',
        totalLabel: 'Snacks Total',
        isFoodDietFilterAllowed: false,
      };
    case 'oil_food':
      return {
        storeTypeLabel: 'Oil & Food Products',
        statusTitle: 'Food Products Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Products',
        menuNavIcon: '🌻',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Food Product',
        itemsNoun: 'Products',
        addItemActionLabel: 'Add Product',
        emptyItemsText: 'No products found',
        searchPlaceholder: 'Search oil & food products...',
        categoriesLabel: 'Product Categories',
        refreshLabel: 'Refresh Products',
        totalLabel: 'Oil & Food Total',
        isFoodDietFilterAllowed: false,
      };
    case 'stationery':
      return {
        storeTypeLabel: 'Stationery Store',
        statusTitle: 'Stationery Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Catalogue',
        menuNavIcon: '📚',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Stationery Item',
        itemsNoun: 'Products',
        addItemActionLabel: 'Add Product',
        emptyItemsText: 'No stationery items found',
        searchPlaceholder: 'Search stationery & supplies...',
        categoriesLabel: 'Product Categories',
        refreshLabel: 'Refresh Catalogue',
        totalLabel: 'Stationery Total',
        isFoodDietFilterAllowed: false,
      };
    case 'toys':
      return {
        storeTypeLabel: 'Toy Store',
        statusTitle: 'Toy Store Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Toys',
        menuNavIcon: '🧸',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Toy & Game Item',
        itemsNoun: 'Toys',
        addItemActionLabel: 'Add Toy',
        emptyItemsText: 'No toys found',
        searchPlaceholder: 'Search toys & games...',
        categoriesLabel: 'Toy Categories',
        refreshLabel: 'Refresh Toys',
        totalLabel: 'Toy Total',
        isFoodDietFilterAllowed: false,
      };
    case 'bakery':
      return {
        storeTypeLabel: 'Bakery & Sweets',
        statusTitle: 'Bakery Status',
        tabs: ['Preparing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Catalogue',
        menuNavIcon: '🧁',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Bakery Item',
        itemsNoun: 'Bakery Items',
        addItemActionLabel: 'Add Bakery Item',
        emptyItemsText: 'No bakery items found',
        searchPlaceholder: 'Search cakes & bakery...',
        categoriesLabel: 'Bakery Categories',
        refreshLabel: 'Refresh Catalogue',
        totalLabel: 'Bakery Total',
        isFoodDietFilterAllowed: false,
      };
    case 'electronics':
      return {
        storeTypeLabel: 'Electronics Store',
        statusTitle: 'Electronics Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Products',
        menuNavIcon: '🔌',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Electronic Item',
        itemsNoun: 'Products',
        addItemActionLabel: 'Add Product',
        emptyItemsText: 'No electronic items found',
        searchPlaceholder: 'Search gadgets & accessories...',
        categoriesLabel: 'Product Categories',
        refreshLabel: 'Refresh Products',
        totalLabel: 'Electronics Total',
        isFoodDietFilterAllowed: false,
      };
    case 'services':
      return {
        storeTypeLabel: 'Services Partner',
        statusTitle: 'Service Status',
        tabs: ['Assigned', 'In Progress', 'Completed'],
        menuNavLabel: 'Services',
        menuNavIcon: '🧹',
        readyBtnText: '✅ Mark Service Done',
        itemNoun: 'Service',
        itemsNoun: 'Services',
        addItemActionLabel: 'Add Service',
        emptyItemsText: 'No services found',
        searchPlaceholder: 'Search services...',
        categoriesLabel: 'Service Categories',
        refreshLabel: 'Refresh Services',
        totalLabel: 'Service Total',
        isFoodDietFilterAllowed: false,
      };
    case 'pharmacy':
      return {
        storeTypeLabel: 'Pharmacy / Medical',
        statusTitle: 'Pharmacy Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Medicines',
        menuNavIcon: '💊',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Medicine',
        itemsNoun: 'Medicines',
        addItemActionLabel: 'Add Medicine',
        emptyItemsText: 'No medicines found',
        searchPlaceholder: 'Search medicines & health products...',
        categoriesLabel: 'Medicine Categories',
        refreshLabel: 'Refresh Medicines',
        totalLabel: 'Pharmacy Total',
        isFoodDietFilterAllowed: false,
      };
    case 'general':
      return {
        storeTypeLabel: 'Store Partner',
        statusTitle: 'Store Status',
        tabs: ['Packing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Products',
        menuNavIcon: '🛍️',
        readyBtnText: '📦 Mark Order Ready',
        itemNoun: 'Product',
        itemsNoun: 'Products',
        addItemActionLabel: 'Add Product',
        emptyItemsText: 'No products found',
        searchPlaceholder: 'Search products...',
        categoriesLabel: 'Product Categories',
        refreshLabel: 'Refresh Products',
        totalLabel: 'Store Total',
        isFoodDietFilterAllowed: false,
      };
    case 'restaurant':
    default:
      return {
        storeTypeLabel: 'Restaurant',
        statusTitle: 'Restaurant Status',
        tabs: ['Preparing', 'Ready', 'Pickup', 'Completed'],
        menuNavLabel: 'Menu',
        menuNavIcon: '🍽️',
        readyBtnText: '🍲 Mark Food Ready',
        itemNoun: 'Dish',
        itemsNoun: 'Dishes',
        addItemActionLabel: 'Add Dish',
        emptyItemsText: 'No dishes found',
        searchPlaceholder: 'Search in dishes...',
        categoriesLabel: 'Menu Categories',
        refreshLabel: 'Refresh Menu',
        totalLabel: 'Food Total',
        isFoodDietFilterAllowed: true,
      };
  }
};

const { width } = Dimensions.get('window');

const RiderHomeScreen = ({ navigation, route }: any) => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useContext(AuthContext);
  const { socket, unreadNotifCount } = useSocket();

  const routePartnerType = route?.params?.partnerType || '';
  const routeCategoryName = route?.params?.businessType || route?.params?.categoryName || '';

  const [partnerProfile, setPartnerProfile] = useState<any>(null);
  const [showStoreHelpModal, setShowStoreHelpModal] = useState(false);

  // Restore cached supplierUser ONLY if it matches the currently logged-in supplier ID (zero cross-account bleed)
  useEffect(() => {
    let mounted = true;
    const currentUserId = String(user?._id || user?.id || '');
    const currentRole = String(user?.role || '').toLowerCase();
    // Reset stale supplier UI immediately if identity changed
    setPartnerProfile(null);
    setRestoDisplayName('Restaurant Partner');

    const restoreCachedProfile = async () => {
      try {
        if (currentRole && !['supplier', 'seller_partner', 'restaurant'].includes(currentRole)) {
          return;
        }
        const cached = await AsyncStorage.getItem('supplierUser');
        if (cached && mounted) {
          const parsed = JSON.parse(cached);
          const cachedId = String(parsed?._id || parsed?.id || '');
          const cachedRole = String(parsed?.role || '').toLowerCase();
          const isSupplierRole = ['supplier', 'seller_partner', 'restaurant'].includes(cachedRole);
          if (isSupplierRole && (!currentUserId || cachedId === currentUserId)) {
            setPartnerProfile(parsed);
            const sName = parsed.restaurantName || parsed.businessName || parsed.storeName || parsed.name;
            if (sName) {
              setRestoDisplayName(sName);
            }
          }
        }
      } catch (e) { }
    };
    restoreCachedProfile();
    return () => { mounted = false; };
  }, [user?._id, user?.id, user?.role]);

  // Fetch real partner profile from backend whenever logged-in user changes
  useEffect(() => {
    let isMounted = true;
    const loadPartnerProfile = async () => {
      try {
        const res = await api.get('/auth/partner-profile');
        if (res.data?.success && res.data.partner) {
          if (isMounted) {
            const partnerObj = res.data.partner;
            const pRole = String(partnerObj.role || '').toLowerCase();
            if (!['supplier', 'seller_partner', 'restaurant'].includes(pRole)) {
              return;
            }
            setPartnerProfile(partnerObj);
            const pName = partnerObj.restaurantName || partnerObj.businessName || partnerObj.storeName || partnerObj.name;
            if (pName) {
              setRestoDisplayName(pName);
            }
            const targetId = (partnerObj._id || partnerObj.id || user?._id || user?.id)?.toString();
            let savedStatus = null;
            if (targetId) {
              savedStatus = await AsyncStorage.getItem(`restaurant_status_${targetId}`).catch(() => null);
            }
            if (savedStatus !== null && savedStatus !== undefined) {
              const parsed = JSON.parse(savedStatus);
              setIsOnline(parsed);
              switchAnim.setValue(parsed ? 1 : 0);
            } else if (partnerObj.restaurant_status !== undefined || partnerObj.isOnline !== undefined) {
              const serverOnline = partnerObj.restaurant_status === 'online' || partnerObj.isOnline === true;
              setIsOnline(serverOnline);
              switchAnim.setValue(serverOnline ? 1 : 0);
            }
          }
        }
      } catch (e: any) {
        console.log('[RiderHomeScreen] Partner profile fetch notice:', e.message);
      }
    };
    loadPartnerProfile();
    return () => { isMounted = false; };
  }, [user?._id, user?.id]);

  // Instant local disk restore of online/offline status on initial render
  useEffect(() => {
    let isMounted = true;
    const restoreSavedStatus = async () => {
      const targetId = user?._id || user?.id;
      if (targetId) {
        try {
          const saved = await AsyncStorage.getItem(`restaurant_status_${targetId}`);
          if (saved !== null && isMounted) {
            const parsed = JSON.parse(saved);
            setIsOnline(parsed);
            switchAnim.setValue(parsed ? 1 : 0);
          }
        } catch (e) { }
      }
    };
    restoreSavedStatus();
    return () => { isMounted = false; };
  }, [user?._id, user?.id]);

  const rawPartnerType = partnerProfile?.partnerType || routePartnerType || (user as any)?.partnerType || '';
  const rawCat = partnerProfile?.categoryName || partnerProfile?.businessCategoryName || routeCategoryName || user?.categoryName || (user as any)?.businessCategoryName || (user as any)?.businessType || (user as any)?.category || '';
  const catType = getSellerCategoryType(rawCat, rawPartnerType);
  const terminology = getCategoryTerminology(catType);
  const homeTabs = ['New Order', ...terminology.tabs];
  const firstStatusTab = terminology.tabs[0] || 'Preparing';
  const { isDark } = useTheme('supplier');

  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return (user as any)?.restaurant_status === 'online' || user?.isOnline === true;
  });
  const isOnlineRef = useRef<boolean>(isOnline);
  isOnlineRef.current = isOnline;
  const lastManualToggleAtRef = useRef<number>(0);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState(firstStatusTab);
  const [activeBottomNav, setActiveBottomNav] = useState('Home');
  const mainScrollRef = useRef<ScrollView>(null);

  const navigateSupplierBottomNav = (tab: string, routeName: string, params?: any) => {
    if (activeBottomNav === tab) return;
    const routes = navigation.getState?.()?.routes;
    const currentRouteName = routes?.[routes.length - 1]?.name;
    if (currentRouteName === routeName) return;
    setActiveBottomNav(tab);
    navigation.navigate(routeName, params);
  };

  useEffect(() => {
    if (activeBottomNav !== 'Home') return;
    setActiveTab((currentTab) => (
      homeTabs.includes(currentTab) ? currentTab : firstStatusTab
    ));
  }, [activeBottomNav, catType, firstStatusTab]);

  useEffect(() => {
    if (route?.params?.openOrderId) {
      setActiveBottomNav('Home');
      setActiveTab('New Order');
    }
  }, [route?.params?.openOrderId, route?.params?.ts]);
  const [historyFilter, setHistoryFilter] = useState<'All' | 'Completed' | 'Cancelled'>('All');
  const [showTroubleshoot, setShowTroubleshoot] = useState(true);
  const [currentLocation, setCurrentLocation] = useState('Fetching location...');
  const [restoDisplayName, setRestoDisplayName] = useState<string>('Restaurant Partner');

  // Smooth Bottom Bar Hide/Show on Scroll Animation for Supplier Home
  const bottomBarTranslateY = useRef(new Animated.Value(0)).current;
  const lastScrollY = useRef(0);

  const handleSupplierScroll = (event: any) => {
    const currentY = event.nativeEvent.contentOffset.y;
    const diff = currentY - lastScrollY.current;

    if (currentY <= 15) {
      // Top of screen -> Always show
      Animated.timing(bottomBarTranslateY, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }).start();
    } else if (diff > 8 && currentY > 40) {
      // User is scrolling DOWN (content moving UP) -> Smoothly hide bottom bar
      Animated.timing(bottomBarTranslateY, {
        toValue: 120,
        duration: 220,
        useNativeDriver: true,
      }).start();
    } else if (diff < -8) {
      // User is scrolling UP (content moving DOWN) -> Smoothly show bottom bar
      Animated.timing(bottomBarTranslateY, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }).start();
    }

    lastScrollY.current = currentY;
  };

  const resolveTargetSupplierId = useCallback(async (): Promise<string> => {
    // 1. Prioritize canonical 24-character hex MongoDB ObjectId
    const candidates = [
      user?._id,
      user?.id,
      partnerProfile?._id,
      partnerProfile?.id,
      partnerProfile?.businessId,
      partnerProfile?.ownerUserId,
    ];
    for (const c of candidates) {
      const s = c?.toString();
      if (s && /^[0-9a-fA-F]{24}$/.test(s)) {
        return s;
      }
    }

    try {
      const suppUserStr = await AsyncStorage.getItem('supplierUser');
      if (suppUserStr) {
        const p = JSON.parse(suppUserStr);
        const pId = (p?._id || p?.id || p?.businessId)?.toString();
        if (pId && /^[0-9a-fA-F]{24}$/.test(pId)) return pId;
      }
    } catch (e) { }

    // 2. Fallback to alphanumeric partnerId/supplierId
    const partnerCode = (
      partnerProfile?.partnerId ||
      partnerProfile?.supplierId ||
      partnerProfile?.restaurantId ||
      user?.partnerId ||
      user?.supplierId ||
      user?.restaurantId
    )?.toString();
    if (partnerCode && partnerCode !== 'undefined' && partnerCode !== 'null') {
      return partnerCode;
    }

    return (user?._id || user?.id)?.toString() || '';
  }, [partnerProfile, user]);

  // Real Orders & Real-time Request States
  const [orders, setOrders] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(false);
  const [loadingMoreOrders, setLoadingMoreOrders] = useState<boolean>(false);
  const [hasMoreOrders, setHasMoreOrders] = useState<boolean>(false);
  const [nextOrdersPage, setNextOrdersPage] = useState<number>(2);
  const [totalOrdersCount, setTotalOrdersCount] = useState<number>(0);
  const [supplierPickupOtps, setSupplierPickupOtps] = useState<Record<string, string>>({});
  const [incomingOrder, setIncomingOrder] = useState<any | null>(null);
  const incomingCountdownRef = useRef<any>(null);
  const [cancelModalVisible, setCancelModalVisible] = useState<boolean>(false);
  const [orderToCancel, setOrderToCancel] = useState<any | null>(null);
  const [selectedCancelReason, setSelectedCancelReason] = useState<string>('Item / Ingredients Out of Stock');
  const [cancellationPopup, setCancellationPopup] = useState<{
    visible: boolean;
    orderId?: string;
    reason?: string;
    cancelledBy?: string;
    customerName?: string;
    restaurantName?: string;
  }>({ visible: false });

  const [billModalVisible, setBillModalVisible] = useState<boolean>(false);
  const [selectedOrderToPrint, setSelectedOrderToPrint] = useState<any | null>(null);
  const [showRidersModal, setShowRidersModal] = useState<boolean>(false);
  const [showAvailableRidersModal, setShowAvailableRidersModal] = useState<boolean>(false);
  const [availableRiders, setAvailableRiders] = useState<any[]>([]);
  const [loadingAvailableRiders, setLoadingAvailableRiders] = useState<boolean>(false);
  const [availableRidersError, setAvailableRidersError] = useState<string | null>(null);

  const fetchAvailableRiders = useCallback(async () => {
    setLoadingAvailableRiders(true);
    setAvailableRidersError(null);
    try {
      const suppId = await resolveTargetSupplierId();
      if (!suppId) throw new Error('Supplier account could not be identified.');
      const supplierToken = await AsyncStorage.getItem('supplierToken') || await AsyncStorage.getItem('userToken');
      const response = await api.get(
        `/bookings/restaurant/available-riders?restaurantId=${encodeURIComponent(suppId)}`,
        { headers: supplierToken ? { Authorization: `Bearer ${supplierToken}` } : {} },
      );
      if (!response.data?.success || !Array.isArray(response.data.riders)) {
        throw new Error(response.data?.message || 'Unable to load available delivery partners.');
      }
      setAvailableRiders(response.data.riders);
    } catch (error: any) {
      const message = error?.message || 'Unable to load available delivery partners.';
      console.error('[RIDER HOME AVAILABLE RIDERS ERROR]', error);
      setAvailableRidersError(message);
    } finally {
      setLoadingAvailableRiders(false);
    }
  }, [resolveTargetSupplierId]);

  const openAvailableRiders = useCallback(() => {
    setShowAvailableRidersModal(true);
    void fetchAvailableRiders();
  }, [fetchAvailableRiders]);

  // 🛡️ One-Click Order Acceptance & Duplicate Request / Popup Guards
  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null);
  const inFlightAcceptIdsRef = useRef<Set<string>>(new Set());
  const acceptedOrderIdsRef = useRef<Set<string>>(new Set());
  const dismissedOrderIdsRef = useRef<Set<string>>(new Set());
  const shownAcceptPopupsRef = useRef<Set<string>>(new Set());
  // 🛡️ Request Deduplication: Vibrate only ONCE per order ID, never repeat or re-add cancelled orders
  const cancelledOrderIdsRef = useRef<Set<string>>(new Set());
  const alertedOrderIdsRef = useRef<Set<string>>(new Set());

  // 🛡️ Helper: Guarantees "Order Accepted!" popup is shown exactly once per Order ID
  const showOrderAcceptedPopupOnce = useCallback((orderId: string, prepTime: number) => {
    if (!orderId) return;
    const cleanId = orderId.toString();
    if (shownAcceptPopupsRef.current.has(cleanId)) {
      console.log(`🛡️ [POPUP GUARD] "Order Accepted!" popup already displayed for order #${cleanId}. Suppressing duplicate.`);
      return;
    }
    shownAcceptPopupsRef.current.add(cleanId);
    Alert.alert(
      'Order Accepted! 🍳',
      `Order #${cleanId.slice(-6)} accepted (${prepTime} min prep time). Nearest rider search started!`,
      [{ text: 'OK', style: 'default' }]
    );
  }, []);

  // Continuous looping sound + foreground alarm for unaccepted supplier orders (keeps ringing until Accept/Reject)
  const pendingUnacceptedOrder = useMemo(() => {
    return (orders || []).find((o: any) => {
      const bId = String(o?.bookingId || o?.rideId || o?._id || '');
      if (
        !bId ||
        acceptedOrderIdsRef.current.has(bId) ||
        inFlightAcceptIdsRef.current.has(bId) ||
        cancelledOrderIdsRef.current.has(bId) ||
        dismissedOrderIdsRef.current.has(bId)
      ) {
        return false;
      }
      const st = String(o?.status || '').toUpperCase();
      return ['PENDING', 'PENDING_RESTAURANT', 'BOOKING_REQUESTED', 'RINGING', 'ORDER_PLACED'].includes(st);
    });
  }, [orders]);

  useEffect(() => {
    const activeLoopOrder = incomingOrder || pendingUnacceptedOrder;
    if (activeLoopOrder) {
      console.log('🔔 [RESTAURANT HOME] Unaccepted order active -> Continuous looping supplier ringtone');
      PushNotificationService.startSupplierLoopAlert(activeLoopOrder).catch(() => {
        SoundService.playIncomingOrderAlert('supplier');
      });
    } else {
      PushNotificationService.stopSupplierLoopAlert().catch(() => {
        SoundService.stopIncomingOrderAlert();
      });
    }
  }, [incomingOrder, pendingUnacceptedOrder]);

  // Preparation Timer (server-driven countdown)
  const [selectedPrepTime, setSelectedPrepTime] = useState<number>(15);
  const [, setTimerTick] = useState<number>(0);

  useEffect(() => {
    const ticker = setInterval(() => {
      setTimerTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(ticker);
  }, []);

  const getRemainingPrepSeconds = (order: any) => {
    if (order?.prepEndsAt) {
      const ends = new Date(order.prepEndsAt).getTime();
      return Number.isFinite(ends) ? Math.floor((ends - Date.now()) / 1000) : null;
    }
    if (order?.acceptedAt && order?.preparationTime) {
      const ends = new Date(order.acceptedAt).getTime() + Number(order.preparationTime) * 60 * 1000;
      return Number.isFinite(ends) ? Math.floor((ends - Date.now()) / 1000) : null;
    }
    return null;
  };

  const formatCountdown = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const formatElapsedWait = (order: any) => {
    const reachedAt = order?.arrivedAtStoreAt ||
      order?.stageTimestamps?.arrivedAtStoreAt ||
      order?.stageTimestamps?.reachedStoreAt ||
      order?.riderReachedAt ||
      order?.riderReachedStoreAt;
    if (!reachedAt) return null;
    const reachedTimestamp = new Date(reachedAt).getTime();
    if (!Number.isFinite(reachedTimestamp)) return null;

    const pickedUpAt = order?.pickedUpAt || order?.stageTimestamps?.pickedUpAt || order?.riderPickedUpAt;
    const orderStatus = String(order?.status || '').toUpperCase();
    const isCancelled = orderStatus.includes('CANCEL') || orderStatus === 'RESTAURANT_DECLINED';
    const cancelledAt = order?.cancelledAt || order?.cancellationAt || (isCancelled ? order?.updatedAt : null);
    const stoppedAt = pickedUpAt || cancelledAt;
    const stoppedTimestamp = stoppedAt
      ? new Date(stoppedAt).getTime()
      : (isCancelled ? reachedTimestamp : Date.now());
    if (!Number.isFinite(stoppedTimestamp)) return null;
    const elapsedSeconds = Math.max(
      0,
      Math.floor((stoppedTimestamp - reachedTimestamp) / 1000),
    );
    const minutes = Math.floor(elapsedSeconds / 60);
    const seconds = elapsedSeconds % 60;
    const waitLabel = pickedUpAt ? 'Partner waited' : isCancelled ? 'Partner wait ended' : 'Partner waiting';
    return `${waitLabel}: ${minutes.toString().padStart(2, '0')}m ${seconds.toString().padStart(2, '0')}s`;
  };

  // Real-time Wallet Balance
  const [walletBalance, setWalletBalance] = useState<number>(0);

  // Fetch Wallet Balance & Earnings in Real-Time
  const fetchWalletBalance = useCallback(async () => {
    try {
      const pId = await resolveTargetSupplierId();
      if (!pId) return;
      const res = await api.get('/bookings/earnings', {
        params: { providerId: pId },
        headers: { 'X-Role': 'supplier' },
      });
      const data = res.data;
      if (data && data.success) {
        setWalletBalance(Number(data.pocketBalance ?? data.totalEarnings ?? 0));
      }
    } catch (e) {
      console.log('Error fetching restaurant wallet balance:', e);
    }
  }, [resolveTargetSupplierId]);

  useEffect(() => {
    let cancelled = false;
    const readyOrders = orders.filter((order: any) => {
      const status = String(order.status || '').toUpperCase();
      return ['FOOD_READY', 'READY', 'READY_FOR_PICKUP'].includes(status);
    });
    if (readyOrders.length === 0) return;

    readyOrders.forEach(async (order: any) => {
      const bId = String(order.bookingId || order.rideId || order._id || '').trim();
      if (!bId || supplierPickupOtps[bId]) return;
      try {
        const res = await api.get(`/bookings/${encodeURIComponent(bId)}/pickup-otp`);
        if (!cancelled && res.data?.visible && /^\d{4}$/.test(String(res.data.pickupOtp))) {
          setSupplierPickupOtps((prev) => ({ ...prev, [bId]: String(res.data.pickupOtp) }));
        }
      } catch (_) {}
    });
    return () => {
      cancelled = true;
    };
  }, [orders]);

  useEffect(() => {
    fetchWalletBalance();
    if (!socket) return;
    const onEarningsUpdate = (_data: any) => {
      console.log('💰 [RESTAURANT] Earnings updated in real time:', _data);
      fetchWalletBalance();
    };
    socket.on('earnings_updated', onEarningsUpdate);
    return () => {
      socket.off('earnings_updated', onEarningsUpdate);
    };
  }, [socket, fetchWalletBalance]);

  const CANCELLATION_REASONS = [
    'Item / Ingredients Out of Stock',
    'Kitchen Overloaded / Long Delay',
    'Power / Kitchen Equipment Issue',
    'Customer Requested Cancellation',
    'Closing Kitchen Early',
    'Other Operational Reason',
  ];

  // Removed 60-second ringing countdown as per requirements
  // (No countdown needed for incoming orders)

  // Immediately load cached online status on mount
  useEffect(() => {
    const userId = user?._id || user?.id;
    if (userId) {
      AsyncStorage.getItem(`restaurant_status_${userId}`).then((cached) => {
        if (cached !== null) {
          const isCachedOnline = JSON.parse(cached) === true;
          setIsOnline(isCachedOnline);
        }
      }).catch(() => { });
    }
  }, [user?._id, user?.id]);



  useEffect(() => {
    if (!socket) return;
    const handleName = async (data: any) => {
      // Strictly ignore events from Customers, Riders, or OTHER Suppliers!
      const evRole = String(data?.role || data?.user?.role || '').toLowerCase();
      if (evRole && !['supplier', 'seller_partner', 'restaurant'].includes(evRole)) {
        return;
      }
      const eventTargetId = String(
        data?.restaurantId || data?.supplierId || data?.userId || data?.id || data?.user?._id || ''
      );
      if (!eventTargetId) return;

      const myResolvedId = String(await resolveTargetSupplierId());
      const myUserId = String(user?._id || user?.id || '');
      const myPartnerId = String(user?.partnerId || partnerProfile?.partnerId || '');
      const isMyStore =
        (myResolvedId && eventTargetId === myResolvedId) ||
        (myUserId && eventTargetId === myUserId) ||
        (myPartnerId && eventTargetId === myPartnerId);
      if (!isMyStore) {
        return;
      }

      const newName = (data?.restaurantName || data?.name || '').trim();
      if (newName) {
        console.log('📢 [RIDER HOME] Real-time OWN store name updated:', newName);
        setRestoDisplayName(newName);
      }

      // ⚡ REAL-TIME STORE STATUS SYNC (Web <-> Android App) - Strictly ignore non-supplier roles!
      const eventRole = String(data?.role || '').toLowerCase();
      if (eventRole && !['supplier', 'seller_partner', 'restaurant', 'store', 'merchant'].includes(eventRole)) {
        return;
      }
      const hasOnlineField = data?.restaurant_status !== undefined || data?.isOnline !== undefined || data?.status !== undefined;
      if (hasOnlineField) {
        const nextOnline = data?.restaurant_status !== undefined
          ? data.restaurant_status === 'online'
          : Boolean(data.isOnline === true || data.status === 'online');
        console.log('⚡ [RIDER HOME] Real-time store status synced from Web/Socket:', nextOnline);
        setIsOnline(nextOnline);
        switchAnim.setValue(nextOnline ? 1 : 0);
        if (myResolvedId) {
          AsyncStorage.setItem(`restaurant_status_${myResolvedId}`, JSON.stringify(nextOnline)).catch(() => { });
        }
      }
    };
    socket.on('RESTAURANT_NAME_UPDATED', handleName);
    socket.on('restaurant_name_updated', handleName);
    socket.on('RESTAURANT_UPDATED', handleName);
    socket.on('supplier_status_changed', handleName);
    socket.on('restaurant_status_updated', handleName);
    return () => {
      socket.off('RESTAURANT_NAME_UPDATED', handleName);
      socket.off('restaurant_name_updated', handleName);
      socket.off('RESTAURANT_UPDATED', handleName);
      socket.off('supplier_status_changed', handleName);
      socket.off('restaurant_status_updated', handleName);
    };
  }, [socket, resolveTargetSupplierId, user?._id, user?.id, user?.partnerId, partnerProfile?.partnerId]);

  // Supplier location is read from the authenticated profile and is never refreshed from device GPS.
  const loadSavedStoreLocation = useCallback(() => {
    const profile = partnerProfile || user;
    const permanentAddress = profile?.permanentStoreLocation?.formattedAddress;
    const addressValue = permanentAddress || profile?.businessAddress || profile?.fullAddress || profile?.address || profile?.location;
    const address = typeof addressValue === 'string' ? addressValue.trim() : '';
    setCurrentLocation(address || 'Location unavailable');
  }, [partnerProfile, user]);

  useEffect(() => {
    loadSavedStoreLocation();
  }, [loadSavedStoreLocation, partnerProfile, user]);

  const getOrderId = (o: any) => String(o?.bookingId || o?.rideId || o?._id || o?.id || '').trim();

  // Helper to format Date and Time cleanly (e.g. "Today, 08:30 PM", "Yesterday, 08:30 PM", "05 Sep 2026, 08:30 PM")
  const formatOrderDateTime = (dateStr: any) => {
    if (!dateStr) return 'Just now';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return 'Recently';
      const now = new Date();
      const isToday = d.toDateString() === now.toDateString();

      const yesterday = new Date();
      yesterday.setDate(now.getDate() - 1);
      const isYesterday = d.toDateString() === yesterday.toDateString();

      const timeString = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

      if (isToday) {
        return `Today, ${timeString}`;
      }
      if (isYesterday) {
        return `Yesterday, ${timeString}`;
      }
      const day = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      return `${day}, ${timeString}`;
    } catch (e) {
      return 'Recently';
    }
  };

  // Safe item parser ensuring real dish name, quantity and real price are shown, never ₹0
  const parseOrderItems = (cartItems: any, fallbackPrice?: number) => {
    if (!cartItems) return [];
    let itemsList: any[] = [];
    if (Array.isArray(cartItems)) {
      itemsList = cartItems.map((it: any, index: number) => ({
        id: it.id || it.itemId || `item_${index}`,
        name: it.name || it.dishName || it.title || 'Dish Item',
        quantity: Number(it.quantity) || 1,
        price: Number(it.price) || 0,
        isVeg: it.isVeg !== false,
      }));
    } else if (typeof cartItems === 'object') {
      itemsList = Object.entries(cartItems).map(([key, val]: [string, any]) => {
        if (typeof val === 'number') {
          return {
            id: key,
            name: 'Dish Item',
            quantity: val,
            price: 0,
          };
        }
        return {
          id: key,
          name: val?.name || val?.dishName || val?.title || 'Dish Item',
          quantity: Number(val?.quantity) || 1,
          price: Number(val?.price) || 0,
          isVeg: val?.isVeg !== false,
        };
      });
    }

    const totalItemsSum = itemsList.reduce((sum, it) => sum + ((Number(it.price) || 0) * (Number(it.quantity) || 1)), 0);
    if (totalItemsSum === 0 && fallbackPrice && fallbackPrice > 0 && itemsList.length > 0) {
      const totalQty = itemsList.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0) || 1;
      const perItemPrice = Math.round(fallbackPrice / totalQty);
      itemsList = itemsList.map((it) => ({
        ...it,
        price: it.price > 0 ? it.price : perItemPrice,
      }));
    }

    return itemsList;
  };

  // Get restaurant's real food earning (excludes rider delivery fee completely)
  const getOrderFoodTotal = (order: any) => {
    if (!order) return 0;
    const sub = Number(order.subtotal);
    if (!isNaN(sub) && sub > 0) return sub;
    const items = parseOrderItems(order.cartItems);
    const itemsTotal = items.reduce((sum, it) => sum + ((Number(it.price) || 0) * (Number(it.quantity) || 1)), 0);
    if (itemsTotal > 0) return itemsTotal;
    const deliveryFee = Number(order.deliveryFee) || 0;
    const price = Number(order.price) || 0;
    return Math.max(0, price - deliveryFee);
  };

  // Fetch Restaurant Orders from Backend
  const isFetchingOrdersRef = useRef(false);
  const lastSupplierOrdersFetchTimeRef = useRef<number>(0);
  const hasInitialOrdersFetchRef = useRef<boolean>(false);
  const ordersSupplierIdRef = useRef<string | null>(null);

  // Fetch Restaurant Orders from Backend
  const fetchOrders = useCallback(async (
    isUserInitiated: any = false,
    page = 1,
    append = false,
    unlimited = activeBottomNav === 'Order History',
  ) => {
    if (isFetchingOrdersRef.current) return;
    try {
      isFetchingOrdersRef.current = true;
      if (append) setLoadingMoreOrders(true);
      const suppId = await resolveTargetSupplierId();
      if (!suppId) {
        hasInitialOrdersFetchRef.current = true;
        setLoadingOrders(false);
        setLoadingMoreOrders(false);
        return;
      }

      const suppToken = (await AsyncStorage.getItem('supplierToken')) || (await AsyncStorage.getItem('userToken'));
      const authHeaders: any = { 'X-Role': 'supplier' };
      if (suppToken) authHeaders.Authorization = `Bearer ${suppToken}`;

      if (!append && (isUserInitiated === true || (!hasInitialOrdersFetchRef.current && orders.length === 0))) {
        setLoadingOrders(true);
      }

      const targetRestoName = (restoDisplayName && restoDisplayName !== 'Restaurant Partner')
        ? restoDisplayName
        : (partnerProfile?.restaurantName || partnerProfile?.businessName || partnerProfile?.name || '');
      const suppPhone = user?.phone || partnerProfile?.phone;

      const fetchAllOrders = unlimited && !append && page === 1;
      let queryUrl = `/bookings/my-bookings?userId=${encodeURIComponent(suppId)}&role=provider&page=${page}&limit=${fetchAllOrders ? 'all' : 50}`;
      if (targetRestoName) {
        queryUrl += `&restaurantName=${encodeURIComponent(targetRestoName)}`;
      }
      if (suppPhone) {
        queryUrl += `&phone=${encodeURIComponent(suppPhone)}`;
      }

      let res = await api.get(queryUrl, {
        headers: authHeaders,
      });

      if (res.data?.success && Array.isArray(res.data.bookings)) {
        // Strict deduplication by order ID
        const uniqueList: any[] = [];
        const seenIds = new Set<string>();
        res.data.bookings.forEach((b: any) => {
          const id = getOrderId(b);
          if (id && !seenIds.has(id)) {
            seenIds.add(id);
            // 🛡️ Status Protection: If order is accepted in this session, never regress status back to pending
            if (acceptedOrderIdsRef.current.has(id)) {
              const currentSt = (b.status || '').toUpperCase();
              if (['ORDER_PLACED', 'PENDING_RESTAURANT', 'BOOKING_REQUESTED', 'RINGING', 'PENDING'].includes(currentSt)) {
                b.status = 'PREPARING';
                b.deliveryStatus = b.deliveryStatus || 'SEARCHING_FOR_RIDER';
              }
            }
            uniqueList.push(b);
          }
        });

        // Strict sort by Date and Time descending (newest first)
        uniqueList.sort((a, b) => {
          const timeA = new Date(a.createdAt || a.scheduledDate || 0).getTime();
          const timeB = new Date(b.createdAt || b.scheduledDate || 0).getTime();
          return timeB - timeA;
        });

        const preserveLoadedHistory = page === 1 && ordersSupplierIdRef.current === suppId;
        if (append && ordersSupplierIdRef.current === suppId) {
          setOrders((prev) => {
            const existingIds = new Set(prev.map(getOrderId).filter(Boolean));
            return [...prev, ...uniqueList.filter((order) => !existingIds.has(getOrderId(order)))];
          });
        } else {
          ordersSupplierIdRef.current = suppId;
          setOrders((prev) => {
            if (!preserveLoadedHistory) return uniqueList;
            const refreshedIds = new Set(uniqueList.map(getOrderId).filter(Boolean));
            const olderOrders = prev.filter((order) => !refreshedIds.has(getOrderId(order)));
            return [...uniqueList, ...olderOrders];
          });
        }
        const responseTotalCount = Number(res.data.totalCount ?? res.data.count ?? uniqueList.length);
        setHasMoreOrders(!fetchAllOrders && Boolean(res.data.hasMore) && (!preserveLoadedHistory || orders.length < responseTotalCount));
        setTotalOrdersCount(responseTotalCount);
        setNextOrdersPage(preserveLoadedHistory ? 2 : page + 1);
        lastSupplierOrdersFetchTimeRef.current = Date.now();
        if (!append) {
          AsyncStorage.setItem(`CACHE_SUPPLIER_ORDERS_${suppId}`, JSON.stringify(uniqueList)).catch(() => { });
        }

        // If there is an active pending incoming food order created at least 20 seconds ago, show alert modal to supplier
        const pendingOrder = append ? null : uniqueList.find((b: any) => {
          const id = getOrderId(b);
          if (!id) return false;
          // 🛡️ Skip any order already accepted, in-flight, cancelled, or previously alerted
          if (
            acceptedOrderIdsRef.current.has(id) ||
            inFlightAcceptIdsRef.current.has(id) ||
            dismissedOrderIdsRef.current.has(id) ||
            cancelledOrderIdsRef.current.has(id) ||
            alertedOrderIdsRef.current.has(id)
          ) {
            return false;
          }
          // Strict store isolation: only alert if this order strictly belongs to this store
          const oRestoId = String(b.restaurantId || b.supplierId || b.providerId || '');
          if (oRestoId && oRestoId !== suppId && oRestoId !== String(user?._id || user?.id)) {
            return false;
          }
          const st = (b.status || '').toUpperCase();
          const isPending =
            st === 'PENDING_RESTAURANT' ||
            st === 'PENDING' ||
            st === 'BOOKING_REQUESTED' ||
            st === 'ORDER_PLACED' ||
            st === 'RINGING';
          if (!isPending) return false;
          const createdMs = new Date(b.createdAt).getTime();
          const ageMs = Date.now() - createdMs;
          // Only alert for active fresh pending orders (between 20s and 3 minutes old)
          return !isNaN(createdMs) && ageMs >= 20000 && ageMs < 180000;
        });

        if (pendingOrder) {
          const bId = getOrderId(pendingOrder);
          const createdAgeMs = pendingOrder.createdAt ? (Date.now() - new Date(pendingOrder.createdAt).getTime()) : 999999;
          if (createdAgeMs >= 20000 && !acceptedOrderIdsRef.current.has(bId) && !inFlightAcceptIdsRef.current.has(bId) && !cancelledOrderIdsRef.current.has(bId) && !alertedOrderIdsRef.current.has(bId)) {
            alertedOrderIdsRef.current.add(bId);
            // Show inside New Order section instead of full-screen popup modal
            setActiveTab('New Order');
            try {
              Vibration.vibrate([0, 500, 200, 500]);
            } catch (e) { }
            if (socket) {
              socket.emit('restaurant_ringing', {
                bookingId: bId,
                rideId: bId,
                restaurantId: suppId || pendingOrder.restaurantId || user?._id || user?.id,
                restaurantName: restoDisplayName || partnerProfile?.restaurantName || partnerProfile?.name || 'Restaurant Partner',
                customerId: pendingOrder.customerId,
              });
            }
          }
        } else {
          // If no pending order or active incomingOrder was already accepted, dismiss it
          setIncomingOrder((curr: any) => {
            if (curr) {
              const currId = getOrderId(curr);
              if (currId && (acceptedOrderIdsRef.current.has(currId) || inFlightAcceptIdsRef.current.has(currId))) {
                return null;
              }
            }
            return curr;
          });
        }
      }
    } catch (e) {
      console.log('[RIDER HOME FETCH ORDERS ERROR]', e);
    } finally {
      hasInitialOrdersFetchRef.current = true;
      isFetchingOrdersRef.current = false;
      setLoadingOrders(false);
      setLoadingMoreOrders(false);
    }
  }, [activeBottomNav, user?._id, user?.id, user?.phone, resolveTargetSupplierId, restoDisplayName, partnerProfile, socket, orders.length]);

  // ⚡ Instant Cache Hydration: Load cached orders in 0ms so supplier sees orders instantly
  useEffect(() => {
    let isMounted = true;
    const hydrateCachedSupplierOrders = async () => {
      try {
        const suppId = await resolveTargetSupplierId();
        if (!suppId) return;
        const cached = await AsyncStorage.getItem(`CACHE_SUPPLIER_ORDERS_${suppId}`);
        if (cached && isMounted) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setOrders(parsed);
          }
        }
      } catch (e) { }
    };
    hydrateCachedSupplierOrders();
    return () => { isMounted = false; };
  }, [resolveTargetSupplierId]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchOrders(true),
        fetchWalletBalance(),
      ]);
    } catch (e) { }
    setRefreshing(false);
  }, [fetchOrders, fetchWalletBalance]);

  // Production-Grade Status Synchronization (Source of truth: Backend DB)
  const lastFocusSyncAtRef = useRef<number>(0);
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const syncAuthoritativeStatus = async () => {
        const nowTs = Date.now();
        if (nowTs - lastFocusSyncAtRef.current < 15000) return;
        lastFocusSyncAtRef.current = nowTs;
        const userId = user?._id || user?.id;
        try {
          // Check local supplierUser cache first
          const cachedSupp = await AsyncStorage.getItem('supplierUser');
          if (cachedSupp && isMounted) {
            const parsed = JSON.parse(cachedSupp);
            const sName = parsed.restaurantName || parsed.businessName || parsed.storeName || (parsed.role === 'supplier' ? parsed.name : null);
            if (sName) {
              setRestoDisplayName(sName);
            }
          }

          // 1. Fetch authoritative status directly from Backend API / Database (bypass 304 cache)
          const res = await api.get(`/auth/me?_t=${Date.now()}`, {
            headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
          });
          if (res.data && res.data.success && res.data.user) {
            const dbUser = res.data.user;
            if (String(dbUser.approvalStatus || '').toUpperCase() === 'REJECTED') {
              try { SoundService.stopIncomingOrderAlert(); } catch (_) { }
              await AsyncStorage.setItem('supplierUser', JSON.stringify(dbUser)).catch(() => { });
              if (isMounted) {
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'SellerPendingApprovalScreen', params: { user: dbUser } }],
                });
              }
              return;
            }
            const isDbOnline = (dbUser.restaurant_status !== undefined && dbUser.restaurant_status !== null)
              ? dbUser.restaurant_status === 'online'
              : dbUser.isOnline === true;

            if (isMounted) {
              if (Date.now() - lastManualToggleAtRef.current > 8000) {
                setIsOnline(isDbOnline);
                switchAnim.setValue(isDbOnline ? 1 : 0);
                try { rideStore?.setRiderOnline?.(isDbOnline); } catch (e) { }
                if (userId) {
                  await AsyncStorage.setItem(`restaurant_status_${userId}`, JSON.stringify(isDbOnline));
                }
              }
              const sName = dbUser.restaurantName || dbUser.businessName || dbUser.storeName || (dbUser.role === 'supplier' ? dbUser.name : null);
              if (sName) {
                setRestoDisplayName(sName);
              }
              const dbAddr = dbUser.fullAddress || dbUser.address || dbUser.location;
              if (dbAddr) {
                setCurrentLocation(dbAddr);
              }
              if (dbUser.categoryName || dbUser.businessCategoryName || dbUser.partnerType) {
                setPartnerProfile((prev: any) => ({ ...(prev || {}), ...dbUser }));
                AsyncStorage.setItem('supplierUser', JSON.stringify({ ...(cachedSupp ? JSON.parse(cachedSupp) : {}), ...dbUser })).catch(() => { });
              }
              try { rideStore?.setRiderOnline?.(isDbOnline); } catch (e) { }
              if (userId) {
                await AsyncStorage.setItem(`restaurant_status_${userId}`, JSON.stringify(isDbOnline));
              }
            }
            return;
          }
        } catch (err) {
          console.warn('[STATUS SYNC] Backend API offline/network error, using restaurant local cache');
        }

        // 2. Offline Fallback: Restaurant-specific local storage cache
        try {
          if (userId) {
            const cached = await AsyncStorage.getItem(`restaurant_status_${userId}`);
            if (cached !== null && isMounted) {
              const isCachedOnline = JSON.parse(cached) === true;
              setIsOnline(isCachedOnline);
              try { rideStore?.setRiderOnline?.(isCachedOnline); } catch (e) { }
            }
          }
        } catch (e) { }
      };

      syncAuthoritativeStatus();
      const now = Date.now();
      if (now - lastSupplierOrdersFetchTimeRef.current > 20000) {
        fetchOrders(false);
      }
      loadSavedStoreLocation();

      const onBackPress = () => {
        if (incomingOrder) {
          return true;
        }

        if (activeBottomNav !== 'Home') {
          setActiveBottomNav('Home');
          setActiveTab(firstStatusTab);
          return true;
        }

        if (IS_SINGLE_ROLE_APP) {
          BackHandler.exitApp();
          return true;
        }

        navigation.reset({
          index: 0,
          routes: [{ name: 'RoleSelection' }],
        });
        return true;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);

      return () => {
        isMounted = false;
        sub.remove();
      };
    }, [user?._id, user?.id, navigation, fetchOrders, loadSavedStoreLocation, incomingOrder, activeBottomNav, firstStatusTab])
  );

  useEffect(() => {
    const initialBottomNav = route?.params?.initialBottomNav;
    if (initialBottomNav !== 'Home') return;

    setActiveBottomNav(initialBottomNav);
    setActiveTab(terminology.tabs[0] || 'Preparing');
    fetchOrders();
    fetchWalletBalance();

    navigation.setParams({ initialBottomNav: undefined });
  }, [route?.params?.initialBottomNav]);

  // Socket events are the primary order-delivery mechanism. Poll only as a
  // foreground fallback so the screen does not continuously compete with API
  // requests while it is in the background or while another request is active.
  useEffect(() => {
    let appState = AppState.currentState;
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      appState = nextState;
    });

    const interval = setInterval(() => {
      if (appState === 'active') {
        fetchOrders(false);
      }
    }, 15000);

    return () => {
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, [fetchOrders]);

  // Real-Time Socket Listener for Incoming Orders & Status Sync
  useEffect(() => {
    if (!socket) return;
    const registerSocket = async () => {
      const myId = await resolveTargetSupplierId();
      const uId = (user?._id || user?.id)?.toString();
      const myPartnerId = (user?.partnerId || partnerProfile?.partnerId)?.toString();

      if (myId) {
        socket.emit('join_restaurant_room', { supplierId: myId, restaurantId: myId, partnerId: myPartnerId });
        socket.emit('join_supplier_room', { supplierId: myId });
        socket.emit('register_user', myId);
        socket.emit('join_room', `supplier:${myId}`);
        socket.emit('join_room', `supplier_${myId}`);
        socket.emit('join_room', `restaurant_${myId}`);
      }
      if (uId && uId !== myId) {
        socket.emit('join_restaurant_room', { supplierId: uId, restaurantId: uId, partnerId: myPartnerId });
        socket.emit('join_supplier_room', { supplierId: uId });
        socket.emit('register_user', uId);
        socket.emit('join_room', `supplier:${uId}`);
        socket.emit('join_room', `supplier_${uId}`);
        socket.emit('join_room', `restaurant_${uId}`);
      }
      socket.emit('join_room', 'online_suppliers');
      socket.emit('join_room', 'suppliers_room');
      console.log(`[RIDER HOME] Socket registered for myId=${myId}, uId=${uId}, myPartnerId=${myPartnerId}`);
    };

    registerSocket();
    socket.on('connect', registerSocket);

    const onIncomingOrder = async (data: any) => {
      if (!isOnlineRef.current) {
        console.log('🛑 [RESTAURANT HOME] Ignoring incoming order because store is Offline.');
        return;
      }
      console.log('📢 [RESTAURANT HOME] Incoming food order received:', data);
      const bId = getOrderId(data);
      if (!bId) return;
      const cleanBId = bId.toString();

      // 🛡️ Skip if this order was already accepted, in-flight, or cancelled
      if (
        acceptedOrderIdsRef.current.has(cleanBId) ||
        inFlightAcceptIdsRef.current.has(cleanBId) ||
        cancelledOrderIdsRef.current.has(cleanBId)
      ) {
        console.log(`🛑 [RESTAURANT HOME] Discarding incoming event for already handled order #${cleanBId}`);
        return;
      }

      const orderData = data.booking || data;
      const myId = (await resolveTargetSupplierId())?.toString();
      const uId = (user?._id || user?.id)?.toString();
      const myPartnerId = (user?.partnerId || partnerProfile?.partnerId)?.toString();

      const reqRestoId = (orderData.restaurantId || orderData.supplierId || orderData.partnerId || orderData.providerId || data.restaurantId || data.supplierId)?.toString();

      // STRICT ROLE & IDENTITY GUARDS:
      if ((user?.role || '').toLowerCase() === 'customer') {
        console.log(`🛑 [RESTAURANT HOME] Logged-in user is Customer. Ignoring incoming supplier order #${bId}`);
        return;
      }

      // Verify that this order strictly belongs to THIS logged-in supplier
      if (reqRestoId && reqRestoId !== 'null' && reqRestoId !== 'undefined') {
        const isMatch =
          (myId && reqRestoId === myId) ||
          (uId && reqRestoId === uId) ||
          (myPartnerId && reqRestoId === myPartnerId) ||
          (partnerProfile?.businessId && reqRestoId === partnerProfile?.businessId?.toString()) ||
          (user?.businessId && reqRestoId === (user as any)?.businessId?.toString());
        if (!isMatch) {
          console.log(`🛑 [RESTAURANT HOME] Ignoring incoming order #${bId}: target restaurantId (${reqRestoId}) does not match this supplier (${myId || uId}).`);
          return;
        }
      } else {
        console.log(`🛑 [RESTAURANT HOME] Ignoring incoming order #${bId} with missing restaurantId.`);
        return;
      }

      console.log('✅ [RESTAURANT HOME] Instantly showing incoming order modal for supplier:', bId);

      // 1. Switch to New Order section and trigger continuous foreground + sound loop
      setActiveTab('New Order');
      try {
        PushNotificationService.startSupplierLoopAlert(data).catch(() => {
          SoundService.playIncomingOrderAlert('supplier');
        });
      } catch (sErr) { }
      try {
        Vibration.vibrate([0, 500, 200, 500]);
      } catch (e) { }

      // 2. ⚡ Emit ringing acknowledgement back to customer screen ONLY AFTER modal is displayed!
      socket.emit('restaurant_ringing', {
        bookingId: bId,
        rideId: bId,
        restaurantId: myId || uId,
        restaurantName: restoDisplayName || partnerProfile?.restaurantName || partnerProfile?.name || 'Restaurant Partner',
        customerId: data?.customerId,
      });

      // 3. Add to orders list deduplicated
      setOrders((prev) => {
        const exists = prev.some((o) => getOrderId(o) === bId);
        if (exists) {
          return prev.map((o) => (getOrderId(o) === bId ? { ...o, ...data } : o));
        }
        return [data, ...prev];
      });
    };

    const onStatusUpdate = (data: any) => {
      const bId = data?.bookingId || data?.rideId;
      if (!bId) return;
      const cleanBId = bId.toString();
      const st = (data.status || '').toUpperCase();
      if (
        ['FOOD_READY', 'READY', 'READY_FOR_PICKUP'].includes(st) &&
        /^\d{4}$/.test(String(data?.pickupOtp || ''))
      ) {
        setSupplierPickupOtps((prev) => ({ ...prev, [cleanBId]: String(data.pickupOtp) }));
      }
      const riderDetails = data.rider || data.acceptedBy || data.booking?.rider || data.booking?.acceptedBy;
      const hasRiderName = Boolean(data.riderName || data.providerName || riderDetails?.name || riderDetails?.riderName || data.booking?.riderName || data.booking?.providerName);
      const hasRiderPhone = Boolean(data.riderPhone || data.providerPhone || riderDetails?.phone || riderDetails?.phoneNumber || riderDetails?.riderPhone || data.booking?.riderPhone || data.booking?.providerPhone);

      // 🛡️ Record acceptance if status is PREPARING or RESTAURANT_ACCEPTED
      if (st === 'PREPARING' || st === 'RESTAURANT_ACCEPTED' || st === 'FOOD_READY' || st === 'READY') {
        acceptedOrderIdsRef.current.add(cleanBId);
        // Dismiss ringing incoming modal if matching this order
        setIncomingOrder((curr: any) => (curr && getOrderId(curr) === cleanBId ? null : curr));
      }

      if (st === 'COMPLETED' || st === 'DELIVERED' || st === 'SERVICE_COMPLETED') {
        fetchWalletBalance();
      }
      if (st === 'CANCELLED' || st.includes('CANCEL')) {
        onOrderCancelledOrTimedOut(data);
        return;
      }
      setOrders((prev) =>
        prev.map((o) => {
          const oIds = [o.bookingId, o.rideId, o._id, o.orderId].filter(Boolean).map(String);
          if (oIds.includes(String(bId)) || oIds.includes(cleanBId)) {
            const currentSt = (o.status || '').toUpperCase();
            if (currentSt === 'CANCELLED' && st !== 'CANCELLED') {
              console.log(`🛡️ [RIDER HOME] Blocked stale status "${st}" on cancelled order #${bId}`);
              return o;
            }
            const rName = data.riderName || data.providerName || data.rider?.name || data.acceptedBy?.riderName || data.booking?.riderName || data.booking?.providerName;
            const rPhone = data.riderPhone || data.providerPhone || data.rider?.phone || data.acceptedBy?.riderPhone || data.booking?.riderPhone || data.booking?.providerPhone;
            const rPhoto = data.riderPhoto || data.providerPhoto || data.rider?.photo || data.acceptedBy?.riderPhoto || data.booking?.riderPhoto || data.booking?.providerPhoto;
            const rId = data.riderId || data.providerId || data.rider?.riderId || data.acceptedBy?.riderId || data.booking?.riderId || data.booking?.providerId;
            return {
              ...o,
              ...(data.status ? { status: data.status } : {}),
              ...(data.riderStatus ? { riderStatus: data.riderStatus } : (rId ? { riderStatus: 'ASSIGNED' } : {})),
              ...(data.deliveryStatus ? { deliveryStatus: data.deliveryStatus } : {}),
              ...(rId ? { providerId: rId, riderId: rId } : {}),
              ...(rName ? { providerName: rName, riderName: rName } : {}),
              ...(rPhone ? { providerPhone: rPhone, riderPhone: rPhone } : {}),
              ...(rPhoto ? { providerPhoto: rPhoto, riderPhoto: rPhoto } : {}),
              ...(data.riderVehicleNumber ? { riderVehicleNumber: data.riderVehicleNumber } : {}),
              ...(data.riderVehicleType ? { riderVehicleType: data.riderVehicleType } : {}),
            };
          }
          return o;
        })
      );
      if ((data.riderId || data.riderName || data.deliveryStatus === 'RIDER_ASSIGNED') && !(hasRiderName && hasRiderPhone)) {
        fetchOrders();
      fetchWalletBalance();
      }
    };

    const onRiderReachedRestaurant = async (data: any) => {
      const bId = data?.bookingId || data?.rideId;
      if (!bId) return;

      // Guard 1: Verify current active role is actually SUPPLIER
      try {
        const activeRole = ((await AsyncStorage.getItem('activeRole')) || '').toUpperCase();
        if (activeRole && activeRole !== 'SUPPLIER') {
          console.log(`[SUPPLIER GUARD] Ignoring arrival popup because activeRole is ${activeRole}`);
          return;
        }
      } catch (_) { }

      // Guard 2: Verify order restaurant ID matches this supplier store
      const myId = String(partnerProfile?._id || user?.partnerId || user?._id || user?.id || '');
      const orderRestoId = String(data?.restaurantId || data?.partnerId || data?.supplierId || '');
      if (orderRestoId && myId && orderRestoId !== myId) {
        console.log(`[SUPPLIER GUARD] Ignoring arrival popup for different store (${orderRestoId} vs ${myId})`);
        return;
      }

      console.log('🛵 [RESTAURANT HOME] Rider reached restaurant:', data);

      // Play crisp rider arrived alert tune without clobbering unrelated incoming order alarm
      try {
        SoundService.playEventTune('rider_arrived');
      } catch (e) { }

      try {
        Vibration.vibrate([0, 500, 200, 500]);
      } catch (e) { }

      const riderDisplayName = data.riderName || 'Assigned Delivery Partner';
      Alert.alert(
        '🛵 Rider Arrived at Store!',
        `${riderDisplayName} has arrived at your store for Order #${bId.slice(-6)}. Please prepare to hand over the package!`,
        [
          { text: 'View Rider', onPress: () => setShowRidersModal(true) },
          { text: 'OK', style: 'default' }
        ]
      );

      setOrders((prev) =>
        prev.map((o) => {
          if ((o.bookingId || o.rideId) === bId) {
            return {
              ...o,
              riderStatus: 'REACHED_RESTAURANT',
              deliveryStatus: 'RIDER_AT_RESTAURANT',
              providerId: data.riderId || o.providerId,
              providerName: data.riderName || o.providerName,
              providerPhone: data.riderPhone || o.providerPhone,
              providerPhoto: data.riderPhoto || o.providerPhoto,
            };
          }
          return o;
        })
      );
    };

    const onSupplierPenalty = (data: any) => {
      console.log('⚠️ [SUPPLIER PENALTY RECEIVED]', data);
      const penaltyAmt = data?.penaltyAmount || 20;
      const bId = data?.bookingId || data?.orderId || '';
      Alert.alert(
        'Cancellation Notice',
        `You cancelled the order${bId ? ` #${bId.slice(-6)}` : ''}. Penalty: ₹${penaltyAmt}`,
        [{ text: 'OK', style: 'default' }]
      );
      fetchOrders();
      fetchWalletBalance();
      fetchWalletBalance();
    };

    const onOrderCancelledOrTimedOut = (data: any) => {
      const bId = String(data?.bookingId || data?.rideId || data?.orderId || data?._id || '');
      if (!bId) return;
      console.log('📢 [RESTAURANT HOME] Order cancelled or declined:', data);

      // 🛡️ Immediately remember this cancelled ID so it is NEVER re-added or alerted again
      cancelledOrderIdsRef.current.add(bId);
      dismissedOrderIdsRef.current.add(bId);
      alertedOrderIdsRef.current.add(bId);
      try { Vibration.cancel(); } catch (_) { }

      const isMatch = (o: any) => {
        const id = String(o?.bookingId || o?.rideId || o?.orderId || o?._id || '');
        return id === bId || id.endsWith(bId) || bId.endsWith(id);
      };

      // Stop incoming order alert if this order was ringing
      setIncomingOrder((curr: any) => {
        if (curr && isMatch(curr)) {
          PushNotificationService.stopSupplierLoopAlert().catch(() => {});
          return null;
        }
        return curr;
      });

      // 0ms INSTANT STATE UPDATE: Mark CANCELLED so it immediately vanishes from active tabs without reload!
      setOrders((prev) =>
        prev.map((o) => {
          if (isMatch(o)) {
            return {
              ...o,
              status: 'CANCELLED',
              riderStatus: 'CANCELLED',
              deliveryStatus: 'CANCELLED',
              cancelledAt: data?.cancelledAt || data?.cancellationAt || o.cancelledAt || new Date().toISOString(),
              cancellationReason: data.reason || data.cancellationReason || 'Cancelled by customer',
            };
          }
          return o;
        })
      );
      fetchOrders();
      fetchWalletBalance();

      const cancelMsg = data?.reason || data?.cancellationReason || 'Customer cancelled the order';
      const custDisplayName = data?.customerName || 'Customer';

      // 1. Popup Modal
      setCancellationPopup({
        visible: true,
        orderId: bId,
        reason: cancelMsg,
        cancelledBy: data?.cancelledBy || 'CUSTOMER',
        customerName: custDisplayName,
        restaurantName: data?.restaurantName || restoDisplayName,
      });

      // 2. Alert Notification banner fallback
      Alert.alert(
        '❌ Order Cancelled',
        `Order #${bId.slice(-6)} has been cancelled by ${custDisplayName}.\nReason: ${cancelMsg}`,
        [{ text: 'OK', style: 'default' }]
      );
    };

    const onRiderArrivedRemoved = (data: any) => {
      console.log('🛵 [RESTAURANT HOME] Rider arrived removed event received:', data);
    };

    const onFoodPickedUp = (data: any) => {
      const bId = data?.bookingId || data?.rideId;
      if (!bId) return;
      console.log('🛵 [SUPPLIER HOME] Order picked up by rider:', data);
      setOrders((prev) =>
        prev.map((o) => {
          if ((o.bookingId || o.rideId) === bId) {
            return {
              ...o,
              status: 'OUT_FOR_DELIVERY',
              riderStatus: 'OUT_FOR_DELIVERY',
              deliveryStatus: 'OUT_FOR_DELIVERY',
            };
          }
          return o;
        })
      );
      fetchOrders();
      fetchWalletBalance();
    };

    socket.on('new_food_order', onIncomingOrder);
    socket.on('new_ride_request', onIncomingOrder);
    socket.on('ride_request', onIncomingOrder);
    socket.on('service_request', onIncomingOrder);
    socket.on('new_booking_request', onIncomingOrder);
    socket.on('BOOKING_REQUEST', onIncomingOrder);
    socket.on('FOOD_ORDER', onIncomingOrder);
    socket.on('DELIVERY_REQUEST', onIncomingOrder);
    socket.on('new_order', onIncomingOrder);
    socket.on('booking_status_updated', onStatusUpdate);
    socket.on('order_status_updated', onStatusUpdate);
    socket.on('rider_assigned', onStatusUpdate);
    socket.on('RIDER_ASSIGNED', onStatusUpdate);
    socket.on('ride_accepted', onStatusUpdate);
    socket.on('booking_assigned', onStatusUpdate);
    socket.on('food_picked_up', onFoodPickedUp);
    socket.on('rider_reached_restaurant', onRiderReachedRestaurant);
    socket.on('rider_arrived_at_store', onRiderReachedRestaurant);
    socket.on('supplier_cancellation_penalty', onSupplierPenalty);
    socket.on('rider_arrived_removed', onRiderArrivedRemoved);
    socket.on('order_timed_out', onOrderCancelledOrTimedOut);
    socket.on('service_cancelled', onOrderCancelledOrTimedOut);
    socket.on('ride_cancelled', onOrderCancelledOrTimedOut);
    socket.on('order_cancelled', onOrderCancelledOrTimedOut);
    socket.on('ORDER_CANCELLED', onOrderCancelledOrTimedOut);
    socket.on('DELIVERY_REQUEST_CANCELLED', onOrderCancelledOrTimedOut);
    socket.on('FOOD_ORDER_UPDATED', (data: any) => {
      const st = (data?.status || '').toUpperCase();
      if (st === 'CANCELLED' || st.includes('CANCEL')) {
        onOrderCancelledOrTimedOut(data);
      } else {
        onStatusUpdate(data);
      }
    });
    socket.on('RESTAURANT_DECLINED', onOrderCancelledOrTimedOut);
    socket.on('booking_cancelled', onOrderCancelledOrTimedOut);
    socket.on('booking_cancelled_by_customer', onOrderCancelledOrTimedOut);

    const onApprovalStatusUpdated = async (data: any) => {
      const targetId = String(data?.supplierId || data?.sellerId || data?.userId || data?.user?._id || data?.user?.id || '');
      const myId = String(user?._id || user?.id || partnerProfile?._id || partnerProfile?.id || '');
      if (targetId && myId && targetId !== myId) return;
      const nextStatus = String(data?.approvalStatus || data?.user?.approvalStatus || '').toUpperCase();
      if (nextStatus === 'REJECTED') {
        try { SoundService.stopIncomingOrderAlert(); } catch (_) { }
        const updated = data?.user || { ...(user || {}), ...(partnerProfile || {}), approvalStatus: 'REJECTED', rejectionReason: data?.rejectionReason };
        await AsyncStorage.setItem('supplierUser', JSON.stringify(updated)).catch(() => { });
        navigation.reset({
          index: 0,
          routes: [{ name: 'SellerPendingApprovalScreen', params: { user: updated } }],
        });
      }
    };
    const approvalRevokeEvents = ['approval_status_updated', 'seller_approval_updated', 'seller_status_updated', 'user_status_changed', 'verification_status_updated', 'SUPPLIER_APPROVED'];
    approvalRevokeEvents.forEach((evt) => socket.on(evt, onApprovalStatusUpdated));

    return () => {
      approvalRevokeEvents.forEach((evt) => socket.off(evt, onApprovalStatusUpdated));
      socket.off('connect', registerSocket);
      socket.off('new_food_order', onIncomingOrder);
      socket.off('new_ride_request', onIncomingOrder);
      socket.off('ride_request', onIncomingOrder);
      socket.off('service_request', onIncomingOrder);
      socket.off('new_booking_request', onIncomingOrder);
      socket.off('BOOKING_REQUEST', onIncomingOrder);
      socket.off('FOOD_ORDER', onIncomingOrder);
      socket.off('DELIVERY_REQUEST', onIncomingOrder);
      socket.off('new_order', onIncomingOrder);
      socket.off('booking_status_updated', onStatusUpdate);
      socket.off('order_status_updated', onStatusUpdate);
      socket.off('rider_assigned', onStatusUpdate);
      socket.off('RIDER_ASSIGNED', onStatusUpdate);
      socket.off('ride_accepted', onStatusUpdate);
      socket.off('booking_assigned', onStatusUpdate);
      socket.off('food_picked_up', onFoodPickedUp);
      socket.off('rider_reached_restaurant', onRiderReachedRestaurant);
      socket.off('rider_arrived_at_store', onRiderReachedRestaurant);
      socket.off('supplier_cancellation_penalty', onSupplierPenalty);
      socket.off('rider_arrived_removed', onRiderArrivedRemoved);
      socket.off('order_timed_out', onOrderCancelledOrTimedOut);
      socket.off('service_cancelled', onOrderCancelledOrTimedOut);
      socket.off('ride_cancelled', onOrderCancelledOrTimedOut);
      socket.off('order_cancelled', onOrderCancelledOrTimedOut);
      socket.off('ORDER_CANCELLED', onOrderCancelledOrTimedOut);
      socket.off('DELIVERY_REQUEST_CANCELLED', onOrderCancelledOrTimedOut);
      socket.off('FOOD_ORDER_UPDATED');
      socket.off('RESTAURANT_DECLINED', onOrderCancelledOrTimedOut);
      socket.off('booking_cancelled', onOrderCancelledOrTimedOut);
      socket.off('booking_cancelled_by_customer', onOrderCancelledOrTimedOut);
      socket.off('order_timed_out', onOrderCancelledOrTimedOut);
      socket.off('service_cancelled', onOrderCancelledOrTimedOut);
      socket.off('ride_cancelled', onOrderCancelledOrTimedOut);
      socket.off('order_cancelled', onOrderCancelledOrTimedOut);
      socket.off('RESTAURANT_DECLINED', onOrderCancelledOrTimedOut);
      socket.off('booking_cancelled', onOrderCancelledOrTimedOut);
      socket.off('booking_cancelled_by_customer', onOrderCancelledOrTimedOut);
    };
  }, [socket, user?._id, user?.id, partnerProfile?._id, partnerProfile?.id, fetchOrders]);

  const handleAcceptOrder = async (order: any, prepTime?: number) => {
    const bId = order?.bookingId || order?.rideId || order?._id;
    if (!bId) return;
    const cleanId = bId.toString();

    // 🛡️ 1. In-flight guard: Prevent duplicate click / concurrent requests
    if (inFlightAcceptIdsRef.current.has(cleanId) || acceptingOrderId === cleanId) {
      console.log(`⏳ [ACCEPT GUARD] Order #${cleanId} acceptance already in progress. Ignoring duplicate click.`);
      return;
    }

    // 🛡️ 2. Already accepted guard: Never accept an already accepted order
    const currStatus = (order?.status || '').toUpperCase();
    if (
      acceptedOrderIdsRef.current.has(cleanId) ||
      ['PREPARING', 'RESTAURANT_ACCEPTED', 'FOOD_READY', 'READY_FOR_PICKUP', 'READY', 'PROVIDER_ACCEPTED', 'RIDER_ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED'].includes(currStatus)
    ) {
      console.log(`⚠️ [ACCEPT GUARD] Order #${cleanId} has already been accepted (status: ${currStatus}).`);
      setIncomingOrder((curr: any) => (curr && (curr.bookingId || curr.rideId || curr._id)?.toString() === cleanId ? null : curr));
      return;
    }

    const effectivePrepTime = prepTime || selectedPrepTime || 15;

    // 🛡️ 3. One-Click Immediate Processing State Lock
    inFlightAcceptIdsRef.current.add(cleanId);
    setAcceptingOrderId(cleanId);

    try {
      try { Vibration.cancel(); } catch (e) { }
      try { await PushNotificationService.stopSupplierLoopAlert(); } catch (e) { }

      // Immediately dismiss incoming order modal so user cannot click again
      setIncomingOrder((curr: any) => (curr && (curr.bookingId || curr.rideId || curr._id)?.toString() === cleanId ? null : curr));
      setActiveTab('Preparing');

      const now = new Date();
      const endsAt = new Date(now.getTime() + effectivePrepTime * 60 * 1000);

      // Optimistic status update
      setOrders((prev) =>
        prev.map((o) =>
          (o.bookingId || o.rideId || o._id)?.toString() === cleanId
            ? {
              ...o,
              status: 'PREPARING',
              prepStartedAt: now,
              prepEndsAt: endsAt,
              preparationTime: effectivePrepTime,
              deliveryStatus: 'SEARCHING_FOR_RIDER',
            }
            : o
        )
      );

      const targetSuppId = await resolveTargetSupplierId();
      const res = await api.put('/bookings/restaurant-accept', {
        bookingId: cleanId,
        restaurantId: targetSuppId,
        preparationTime: effectivePrepTime,
      }, {
        timeout: 15000,
      });

      if (res.data?.success) {
        // Record as accepted, ensure loop is stopped, & play short confirmation beep
        acceptedOrderIdsRef.current.add(cleanId);
        try { SoundService.playEventTune('confirm', { stopActiveLoop: true }); } catch (_) {}

        // Display "Order Accepted!" popup exactly once
        showOrderAcceptedPopupOnce(cleanId, effectivePrepTime);

        // Fetch fresh orders
        fetchOrders();
      fetchWalletBalance();
      } else {
        throw new Error(res.data?.message || 'Could not accept order.');
      }
    } catch (e: any) {
      console.error('[ACCEPT ORDER ERROR]', e);
      // Handle idempotent already-accepted response gracefully
      if (e.response?.data?.alreadyAccepted) {
        acceptedOrderIdsRef.current.add(cleanId);
        showOrderAcceptedPopupOnce(cleanId, effectivePrepTime);
        fetchOrders();
      fetchWalletBalance();
      } else {
        Alert.alert('Error', e.response?.data?.message || e.message || 'Could not accept order. Please check network connection and try again.');
      }
    } finally {
      inFlightAcceptIdsRef.current.delete(cleanId);
      setAcceptingOrderId(null);
    }
  };

  const readyingOrderIdRef = useRef<string | null>(null);
  const [readyingOrderId, setReadyingOrderId] = useState<string | null>(null);
  const handleMarkReady = async (order: any) => {
    const bId = String(order?.bookingId || order?.rideId || order?._id || '').trim();
    if (!bId || readyingOrderIdRef.current === bId) return;
    readyingOrderIdRef.current = bId;
    setReadyingOrderId(bId);
    try {
      const targetSuppId = await resolveTargetSupplierId();
      const resp = await api.put('/bookings/food-ready', {
        bookingId: bId,
        restaurantId: targetSuppId,
        requestId: `ready_${bId}`,
      });
      if (resp?.data?.success !== true) throw new Error(resp?.data?.message || 'Could not mark ready. Please try again.');
      const confirmedStatus = String(resp.data.booking?.status || '').toUpperCase();
      if (!['FOOD_READY', 'READY_FOR_PICKUP', 'READY'].includes(confirmedStatus)) {
        throw new Error('The server did not confirm the order as ready.');
      }
      setOrders((prev) =>
        prev.map((o) =>
          String(o.bookingId || o.rideId || o._id || '').trim() === bId
            ? { ...o, status: confirmedStatus, foodReadyAt: resp.data.booking?.foodReadyAt || o.foodReadyAt, version: resp.data.booking?.version || o.version }
            : o
        )
      );
      setActiveTab('Ready');
    } catch (e: any) {
      fetchOrders();
      fetchWalletBalance();
      Alert.alert('Error', e.response?.data?.message || e.response?.data?.error || e.message || 'Could not update order status.');
    } finally {
      readyingOrderIdRef.current = null;
      setReadyingOrderId(null);
    }
  };

  const handleRejectOrder = async (order: any) => {
    const bId = order?.bookingId || order?.rideId;
    if (!bId) return;
    try {
      dismissedOrderIdsRef.current.add(String(bId));
      try { Vibration.cancel(); } catch (e) { }
      try { await PushNotificationService.stopSupplierLoopAlert(); } catch (e) { }
      try { SoundService.playEventTune('cancel', { stopActiveLoop: true }); } catch (e) { }
      const targetSuppId = await resolveTargetSupplierId();
      await api.put('/bookings/restaurant-decline', {
        bookingId: bId,
        restaurantId: targetSuppId,
        reason: 'Restaurant unable to prepare order right now',
      });
      setIncomingOrder(null);
      setOrders((prev) =>
        prev.map((o) =>
          (o.bookingId || o.rideId) === bId ? { ...o, status: 'RESTAURANT_DECLINED' } : o
        )
      );
      fetchOrders();
      fetchWalletBalance();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not decline order.');
    }
  };

  const handleCompleteOrder = async (order: any) => {
    const bId = order?.bookingId || order?.rideId;
    if (!bId) return;
    const foodTotal = getOrderFoodTotal(order);
    try {
      const targetSuppId = await resolveTargetSupplierId();
      await api.put('/bookings/status', {
        bookingId: bId,
        status: 'COMPLETED',
        providerId: targetSuppId,
      });
      setOrders((prev) =>
        prev.map((o) =>
          (o.bookingId || o.rideId) === bId ? { ...o, status: 'COMPLETED' } : o
        )
      );
      fetchOrders();
      fetchWalletBalance();
      fetchWalletBalance();
      Alert.alert(
        'Order Completed! 🎉',
        `Order #${bId.slice(-6)} completed. ₹${foodTotal} has been added to your earnings!`
      );
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not complete order.');
    }
  };

  const promptCancelOrder = (order: any) => {
    setOrderToCancel(order);
    setSelectedCancelReason(CANCELLATION_REASONS[0]);
    setCancelModalVisible(true);
  };

  const confirmCancelOrder = async () => {
    if (!orderToCancel) return;
    const targetOrder = orderToCancel;
    const bId = targetOrder?.bookingId || targetOrder?.rideId || targetOrder?._id;
    if (!bId) return;
    const reasonText = selectedCancelReason || 'Cancelled by store';
    const cancelledAt = new Date().toISOString();

    // 0ms Instant optimistic UI + socket broadcast
    cancelledOrderIdsRef.current.add(String(bId));
    setCancelModalVisible(false);
    setOrderToCancel(null);
    setOrders((prev) =>
      prev.map((o) =>
        (o.bookingId || o.rideId || o._id) === bId
          ? { ...o, status: 'CANCELLED', orderStage: 'cancelled', cancelledAt, cancellationReason: reasonText, cancelledBy: 'STORE' }
          : o
      )
    );
    if (socket && socket.connected) {
      const quickPayload = {
        bookingId: bId,
        orderId: bId,
        rideId: bId,
        status: 'CANCELLED',
        cancelledBy: 'STORE',
        cancelledAt,
        cancellationReason: reasonText,
        reason: reasonText,
        customerId: targetOrder?.customerId,
      };
      socket.emit('order_cancelled', quickPayload);
      socket.emit('order:cancelled', quickPayload);
      socket.emit('DELIVERY_REQUEST_CANCELLED', quickPayload);
    }

    try {
      const suppToken = await AsyncStorage.getItem('supplierToken');
      const headers: Record<string, string> = { 'X-Role': 'supplier' };
      if (suppToken) headers.Authorization = `Bearer ${suppToken}`;
      // Try unified cancel endpoint first (most reliable)
      let success = false;
      try {
        const res = await api.post(
          '/bookings/cancel',
          {
            orderId: bId,
            bookingId: bId,
            rideId: bId,
            reason: reasonText,
            cancellationReason: reasonText,
            cancelledBy: 'STORE',
          },
          { headers }
        );
        if (res?.data?.success !== false) success = true;
      } catch (postErr: any) {
        console.log('[confirmCancelOrder] POST /cancel failed, trying PUT /restaurant-decline', postErr?.message);
      }
      // Fallback to restaurant-decline endpoint
      if (!success) {
        const targetSuppId = await resolveTargetSupplierId();
        await api.put(
          '/bookings/restaurant-decline',
          {
            bookingId: bId,
            restaurantId: targetSuppId,
            reason: reasonText,
          },
          { headers }
        );
      }
      fetchOrders();
      fetchWalletBalance();
      setCancellationPopup({
        visible: true,
        orderId: bId,
        reason: reasonText,
        cancelledBy: 'STORE',
        customerName: targetOrder?.customerName || targetOrder?.userName,
        restaurantName: restoDisplayName,
      });
    } catch (e: any) {
      console.error('[confirmCancelOrder] BOTH cancel attempts failed:', e);
      Alert.alert('Cancel Failed', e?.response?.data?.error || e.message || 'Could not cancel order. Please try again.');
    }
  };

  const filteredOrders = orders
    .filter((order) => {
      const orderId = getOrderId(order);
      const activeIncomingId = getOrderId(incomingOrder);

      // If this order is currently active in the Incoming Modal, DO NOT display in the background list
      if (activeIncomingId && orderId === activeIncomingId) {
        return false;
      }

      if (activeBottomNav === 'Order History' || activeTab === 'Order History') {
        const stHist = (order.status || '').toUpperCase();
        if (historyFilter === 'Completed') {
          return stHist === 'COMPLETED' || stHist === 'SERVICE_COMPLETED' || stHist === 'DELIVERED';
        }
        if (historyFilter === 'Cancelled') {
          return stHist.includes('CANCEL') || stHist === 'RESTAURANT_DECLINED' || stHist === 'DECLINED';
        }
        return true;
      }

      const st = (order.status || '').toUpperCase();
      if (activeTab === 'New Order') {
        return st === 'ORDER_PLACED' || st === 'BOOKING_REQUESTED' || st === 'PENDING_RESTAURANT' || st === 'PENDING';
      }
      if (activeTab === 'Preparing' || activeTab === 'Packing') {
        // Strictly show orders that are accepted and cooking/packing - NOT pending/unaccepted orders!
        return (
          st === 'RESTAURANT_ACCEPTED' ||
          st === 'ACCEPTED' ||
          st === 'PROVIDER_ACCEPTED' ||
          st === 'PREPARING' ||
          st === 'PACKING'
        );
      }
      if (activeTab === 'Ready') {
        return st === 'FOOD_READY' || st === 'READY_FOR_PICKUP' || st === 'READY';
      }
      if (activeTab === 'Pickup' || activeTab === 'Out for delivery' || activeTab === 'Out for pick up') {
        return (
          st === 'OUT_FOR_DELIVERY' ||
          st === 'FOOD_PICKED_UP' ||
          st === 'PICKED_UP' ||
          st === 'STARTED' ||
          st === 'SERVICE_STARTED'
        );
      }
      if (activeTab === 'Scheduled') {
        return st === 'SCHEDULED';
      }
      if (activeTab === 'Completed') {
        return st === 'COMPLETED' || st === 'SERVICE_COMPLETED' || st === 'DELIVERED';
      }
      return false;
    })
    .sort((a, b) => {
      const timeA = new Date(a.createdAt || a.scheduledDate || 0).getTime();
      const timeB = new Date(b.createdAt || b.scheduledDate || 0).getTime();
      return timeB - timeA;
    });

  const searchStatusTabs = ['New Order', 'Preparing', 'Packing', 'Ready', 'Pickup'];
  const showSearchingForOrders =
    isOnline &&
    activeBottomNav !== 'Order History' &&
    searchStatusTabs.includes(activeTab) &&
    filteredOrders.length === 0 &&
    !loadingOrders;
  const searchingOrdersOpacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!showSearchingForOrders) {
      searchingOrdersOpacity.setValue(0.35);
      return;
    }

    const searchingPulse = Animated.loop(
      Animated.sequence([
        Animated.timing(searchingOrdersOpacity, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(searchingOrdersOpacity, {
          toValue: 0.35,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );
    searchingPulse.start();
    return () => searchingPulse.stop();
  }, [searchingOrdersOpacity, showSearchingForOrders]);

  // Load saved store location on mount
  useEffect(() => {
    loadSavedStoreLocation();
  }, [loadSavedStoreLocation]);

  // Button press scale animation
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.92,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      tension: 40,
      useNativeDriver: true,
    }).start();
  };

  // Toggle Switch Animation (Super-Fast 100fps Spring Response)
  const switchAnim = useRef(new Animated.Value(isOnline ? 1 : 0)).current;

  // Wi-Fi Pulse & Live Indicator Animations
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(0.8)).current;
  const dotPulseAnim = useRef(new Animated.Value(1)).current;

  // Animate switch instantly when isOnline changes
  useEffect(() => {
    Animated.spring(switchAnim, {
      toValue: isOnline ? 1 : 0,
      speed: 60,
      bounciness: 6,
      useNativeDriver: false,
    }).start();
  }, [isOnline]);

  useEffect(() => {
    if (isOnline) {
      const pulseLoop = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(pulseAnim, {
              toValue: 1.6,
              duration: 1200,
              useNativeDriver: true,
            }),
            Animated.timing(pulseAnim, {
              toValue: 1,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.timing(opacityAnim, {
              toValue: 0,
              duration: 1200,
              useNativeDriver: true,
            }),
            Animated.timing(opacityAnim, {
              toValue: 0.8,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.timing(dotPulseAnim, {
              toValue: 0.3,
              duration: 600,
              useNativeDriver: true,
            }),
            Animated.timing(dotPulseAnim, {
              toValue: 1,
              duration: 600,
              useNativeDriver: true,
            }),
          ]),
        ])
      );
      pulseLoop.start();
      return () => pulseLoop.stop();
    }
  }, [isOnline]);

  // Ultra-Fast Instant Optimistic Status Toggle (0ms UI latency + Direct Animation + Async DB Sync)
  const toggleOnlineStatus = () => {
    lastManualToggleAtRef.current = Date.now();
    const targetStatusBool = !isOnline;
    const targetStatusStr = targetStatusBool ? 'online' : 'offline';
    const targetId = user?._id || user?.id;

    // ⚡ 0. INSTANT MICROSECOND ANIMATION FLIP (0ms Latency!)
    try {
      Vibration.vibrate(40);
    } catch (e) { }
    switchAnim.setValue(targetStatusBool ? 1 : 0);

    // ⚡ 1. INSTANT OPTIMISTIC UI STATE UPDATE
    setIsOnline(targetStatusBool);
    try {
      rideStore?.setRiderOnline?.(targetStatusBool);
    } catch (e) { }

    // ⚡ 2. Instant Background Local Disk Persistence
    if (targetId) {
      AsyncStorage.setItem(`restaurant_status_${targetId}`, JSON.stringify(targetStatusBool)).catch(() => { });
    }

    // ⚡ 3. Instant Real-Time WebSocket Emit
    if (socket && socket.connected) {
      socket.emit('toggle_online_status', { userId: targetId, isOnline: targetStatusBool, isAvailable: targetStatusBool, role: 'supplier' });
    }

    // ⚡ 4. Asynchronous Non-Blocking Backend REST API Sync
    api.put('/profile/status', {
      role: 'supplier',
      status: targetStatusStr,
      isOnline: targetStatusBool,
      isAvailable: targetStatusBool,
    }).then((res) => {
      console.log(`⚡ [SUPER FAST STATUS SYNC] MongoDB updated to '${targetStatusStr}'`);
    }).catch((err) => {
      console.log('[SUPER FAST STATUS NOTICE] Network retry queued:', err?.message || err);
    });
  };

  const pillBgColor = switchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#475569', '#22C55E'],
  });

  const restaurantName = (restoDisplayName && restoDisplayName !== 'Restaurant Partner')
    ? restoDisplayName
    : (partnerProfile?.restaurantName || partnerProfile?.businessName || partnerProfile?.storeName || (partnerProfile?.role === 'supplier' ? partnerProfile?.name : null) || (catType === 'restaurant' ? 'Restaurant Partner' : 'Store Partner'));

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          try {
            const FastStorage = require('../services/FastStorage').default;
            if (FastStorage?.clearUserSession) await FastStorage.clearUserSession();
          } catch (_) { }
          try {
            const { clearSupplierLocationCache } = require('../services/LocationAddressService');
            if (clearSupplierLocationCache) await clearSupplierLocationCache();
          } catch (_) { }
          if (logout) {
            await logout('SUPPLIER');
          } else {
            try {
              await AsyncStorage.removeItem('supplierToken');
              await AsyncStorage.removeItem('registeredSupplierId');
              await AsyncStorage.removeItem('activeRole');
              await AsyncStorage.removeItem('supplierUser');
            } catch (e) { }
            navigation.reset({
              index: 0,
              routes: [{ name: 'RoleSelection' }],
            });
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safeArea, isDark && { backgroundColor: '#0B0F19' }]}>
      <StatusBar hidden={false} barStyle="light-content" backgroundColor={isDark ? '#0F172A' : '#0066FF'} translucent={false} />

      {/* MAIN SCROLL VIEW */}
      <ScrollView
        ref={mainScrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContainer,
          isDark && { backgroundColor: '#0B0F19' },
          activeBottomNav === 'Order History' && Platform.OS === 'android' && {
            paddingTop: Math.max(insets.top, StatusBar.currentHeight || 0),
          },
        ]}
        onScroll={handleSupplierScroll}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0066FF']} />}
      >
        {/* Home header */}
        {activeBottomNav !== 'Order History' && (
        <View style={[styles.topHeader, isDark && { backgroundColor: '#0F172A' }]}>
          {/* Left: Store Name & Location */}
          <View style={styles.restoHeaderLeft}>
            <View style={styles.headerTitleRow}>
              <View style={styles.storeHeaderIconCircle}>
                <Icon name="storefront" size={18} color="#0066FF" />
              </View>
              <Text style={styles.restoTitleText} numberOfLines={1}>
                {restaurantName || (catType === 'restaurant' ? 'Restaurant Partner' : 'Store Partner')}
              </Text>
            </View>
            <View style={styles.locationRow}>
              <Icon name="location-sharp" size={13} color="#FFFFFF" style={{ marginRight: 3 }} />
              <Text style={styles.locationText} numberOfLines={1} ellipsizeMode="tail">
                {(() => {
                  if (!currentLocation || currentLocation.includes('Fetching')) return currentLocation || 'Location';
                  const displayAddr = currentLocation.replace(/,?\s*(India|IN)\s*$/i, '').trim();
                  return displayAddr || 'Store Location';
                })()}
              </Text>
            </View>
          </View>

          {/* Right: Toggle Button & Icons */}
          <View style={styles.headerRightActions}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={toggleOnlineStatus}
              disabled={isUpdatingStatus}
              style={[
                styles.onlinePill,
                { backgroundColor: isOnline ? '#22C55E' : '#EF4444', opacity: isUpdatingStatus ? 0.7 : 1 },
              ]}
            >
              <View style={styles.pillDotRow}>
                <View
                  style={[
                    styles.dotCircle,
                    { backgroundColor: '#FFFFFF' },
                  ]}
                />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Text style={styles.onlinePillText}>
                    {isOnline ? 'Online' : 'Offline'}
                  </Text>
                  <Icon name="chevron-down" size={11} color="#FFFFFF" />
                </View>
              </View>
            </TouchableOpacity>

            {/* Notification Icon */}
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => navigation.navigate('Notifications')}
            >
              <Icon name="notifications" size={18} color="#FFFFFF" />
              {unreadNotifCount > 0 && (
                <View style={styles.notifDot}>
                  <Text style={styles.notifDotText}>
                    {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Chat / Message Icon */}
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => {
                try { navigation.navigate('ChatList'); } catch (e) { }
              }}
              activeOpacity={0.7}
            >
              <Icon name="chatbubble-ellipses" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
        )}

        {/* 1.1 Dynamic Admin Uploaded Store/Restaurant Banner (Home Screen Only) */}
        <View style={activeBottomNav === 'Order History' ? { display: 'none' } : undefined}>
          <RoleBannerCarousel
            target="SUPPLIER"
            category={user?.categoryName || user?.businessCategoryName || user?.partnerType}
            containerMarginHorizontal={14}
            borderRadius={16}
            aspectRatio={2.5}
            heightScale={0.7}
            autoSlideInterval={6000}
          />
        </View>

        {/* 3. ORDER STATUS TABS (HORIZONTAL FILTER) OR ORDER HISTORY BANNER */}
        {activeBottomNav === 'Order History' ? (
          <View style={{ marginHorizontal: 14, marginVertical: 8, padding: 10, backgroundColor: '#EFF6FF', borderRadius: 12, borderWidth: 1.5, borderColor: '#BFDBFE' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <TouchableOpacity
                  onPress={() => {
                    setActiveBottomNav('Home');
                    setActiveTab(terminology.tabs[0] || 'Preparing');
                    mainScrollRef.current?.scrollTo({ y: 0, animated: true });
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Back to Home"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="arrow-back" size={18} color="#1D4ED8" />
                </TouchableOpacity>
                <Icon name="receipt" size={16} color="#1D4ED8" />
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D4ED8' }}>
                  Order History
                </Text>
              </View>
              <TouchableOpacity
                style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#0066FF', alignItems: 'center', justifyContent: 'center' }}
                onPress={() => fetchOrders(true, 1, false, true)}
                activeOpacity={0.8}
              >
                <Icon name="refresh" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8 }}>
              {(['All', 'Completed', 'Cancelled'] as const).map((opt) => {
                const isSelected = historyFilter === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    onPress={() => setHistoryFilter(opt)}
                    style={{
                      flex: 1,
                      paddingVertical: 6,
                      borderRadius: 8,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isSelected ? '#0066FF' : '#FFFFFF',
                      borderWidth: 1,
                      borderColor: isSelected ? '#0066FF' : '#BFDBFE',
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: isSelected ? '#FFFFFF' : '#1E40AF' }}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabScrollContainer}
          >
            {homeTabs.map((tab) => {
              const isSelected = activeTab === tab;
              const tabLabel = tab === 'Out for delivery' ? 'Pickup' : tab;
              const newOrderBadge = tab === 'New Order'
                ? orders.filter((o) => {
                  const st = (o.status || '').toUpperCase();
                  return st === 'ORDER_PLACED' || st === 'BOOKING_REQUESTED' || st === 'PENDING_RESTAURANT' || st === 'PENDING';
                }).length
                : 0;
              return (
                <TouchableOpacity
                  key={tab}
                  onPress={() => setActiveTab(tab)}
                  style={[
                    styles.tabChip,
                    isSelected ? styles.tabChipActive : styles.tabChipInactive,
                    { flexDirection: 'row', alignItems: 'center', gap: 5 },
                  ]}
                >
                  <Text
                    style={[
                      styles.tabChipText,
                      isSelected
                        ? styles.tabChipTextActive
                        : styles.tabChipTextInactive,
                    ]}
                  >
                    {tabLabel}
                  </Text>
                  {newOrderBadge > 0 && (
                    <View style={{ backgroundColor: '#EF4444', borderRadius: 9, minWidth: 18, height: 18, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>{newOrderBadge}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* 4. STORE ONLINE STATUS GREEN PILL STRIP (Home Screen Only) */}
        {isOnline && activeBottomNav !== 'Order History' && (
          <View style={styles.storeOnlinePillStrip}>
            <View style={styles.lightningCircle}>
              <Icon name="flash" size={12} color="#16A34A" />
            </View>
            <Text style={styles.storeOnlinePillText}>
              Store is ONLINE • Ready to Receive Orders
            </Text>
          </View>
        )}

        {/* ORDER LIST / OFFLINE CONTENT DISPLAY */}
        {!isOnline && activeBottomNav !== 'Order History' && (
          <View style={styles.offlineContainer}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#FEE2E2', justifyContent: 'center', alignItems: 'center', marginBottom: 12 }}>
              <Icon name="moon" size={28} color="#DC2626" />
            </View>
            <Text style={styles.offlineMsgTitle}>
              Please Go Online to Accept Orders
            </Text>
            <Text style={styles.offlineMsgSub}>
              Turn on the switch above to receive customer orders with 0% commission.
            </Text>
          </View>
        )}

        <View style={styles.ordersContentArea}>
          {filteredOrders.length > 0 ? (
            filteredOrders.map((order: any, orderIndex: number) => {
              const bId = getOrderId(order) || `order_${orderIndex}`;
              const isHistoryCard = activeBottomNav === 'Order History';
              const historyVertical = (value: number) =>
                isHistoryCard ? Math.round(value * 0.7) : value;
              const historyFont = (value: number) =>
                isHistoryCard ? Math.max(10, Math.round(value * 0.9)) : value;
              const historyActionButton = isHistoryCard ? { height: 36 } : undefined;
              const foodTotal = getOrderFoodTotal(order);
              const items = parseOrderItems(order.cartItems, foodTotal);
              const isPlaced = order.status === 'ORDER_PLACED' || order.status === 'BOOKING_REQUESTED' || order.status === 'PENDING_RESTAURANT';
              const isPreparing = order.status === 'PREPARING' || order.status === 'RESTAURANT_ACCEPTED' || order.status === 'ACCEPTED' || order.status === 'PROVIDER_ACCEPTED';
              const isReady = order.status === 'READY_FOR_PICKUP' || order.status === 'READY' || order.status === 'FOOD_READY';
              const isOutForDelivery = order.status === 'OUT_FOR_DELIVERY' || order.status === 'FOOD_PICKED_UP' || order.status === 'PICKED_UP' || order.status === 'STARTED' || order.status === 'SERVICE_STARTED';
              const isCompleted = order.status === 'COMPLETED' || order.status === 'SERVICE_COMPLETED' || order.status === 'DELIVERED';
              const isCancelled = (order.status || '').includes('CANCEL') || order.status === 'RESTAURANT_DECLINED';
              const remainingPrepSeconds = isPreparing ? getRemainingPrepSeconds(order) : null;
              const overdueMinutes = remainingPrepSeconds !== null && remainingPrepSeconds <= 0
                ? Math.floor(Math.abs(remainingPrepSeconds) / 60)
                : 0;
              const isOrderLate = remainingPrepSeconds !== null && remainingPrepSeconds <= 0;

              return (
                <View key={bId} style={[styles.orderCard, { paddingVertical: historyVertical(12), paddingHorizontal: 12, marginBottom: historyVertical(10), borderRadius: 12 }]}>
                  {/* Compact Header: Order ID + Time + Status Badge in 1 Row */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: historyVertical(8), paddingBottom: historyVertical(6), borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: historyFont(14), fontWeight: '800', color: '#0F172A' }}>#{bId.slice(-6).toUpperCase()}</Text>
                      <Text style={{ fontSize: historyFont(11), color: '#64748B' }}>• {formatOrderDateTime(order.createdAt || order.scheduledDate)}</Text>
                    </View>
                    <View style={[
                      { paddingHorizontal: 8, paddingVertical: historyVertical(3), borderRadius: 6, borderWidth: 1 },
                      isPlaced && { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
                      isPreparing && { backgroundColor: '#DBEAFE', borderColor: '#0066FF' },
                      isReady && { backgroundColor: '#D1FAE5', borderColor: '#10B981' },
                      isOutForDelivery && { backgroundColor: '#EFF6FF', borderColor: '#0066FF' },
                      isCompleted && { backgroundColor: '#DCFCE7', borderColor: '#22C55E' },
                      isCancelled && { backgroundColor: '#FEE2E2', borderColor: '#EF4444' },
                      isOrderLate && { backgroundColor: '#FEE2E2', borderColor: '#DC2626' },
                    ]}>
                      <Text style={[
                        { fontSize: historyFont(11), fontWeight: '800' },
                        isPlaced && { color: '#B45309' },
                        isPreparing && { color: '#1D4ED8' },
                        isReady && { color: '#047857' },
                        isOutForDelivery && { color: '#6D28D9' },
                        isCompleted && { color: '#15803D' },
                        isCancelled && { color: '#B91C1C' },
                        isOrderLate && { color: '#B91C1C' },
                      ]}>
                        {isOrderLate
                          ? `Order is late • +${overdueMinutes} ${overdueMinutes === 1 ? 'min' : 'mins'}`
                          : isPlaced ? '🔔 NEW' : isPreparing ? '🍳 PREPARING' : isReady ? '🍲 READY' : isOutForDelivery ? '📦 PICKUP' : isCompleted ? '✅ DONE' : isCancelled ? '❌ CANCELLED' : order.status}
                      </Text>
                    </View>
                  </View>

                  {/* Supplier / Store Name with direct rider tracking action */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: historyVertical(8) }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                      <Icon name="storefront" size={14} color="#0066FF" />
                      <Text style={{ marginLeft: 5, fontSize: historyFont(12), fontWeight: '800', color: '#1E293B' }} numberOfLines={1}>
                        {order.restaurantName || restoDisplayName || partnerProfile?.restaurantName || restaurantName || 'Store'}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {isReady && supplierPickupOtps[String(order.bookingId || order.rideId || order._id || '')] && (
                        <View style={{
                          backgroundColor: '#EFF6FF',
                          borderWidth: 1,
                          borderColor: '#2563EB',
                          borderRadius: 7,
                          paddingHorizontal: 8,
                          paddingVertical: 5,
                        }}>
                          <Text style={{ color: '#1D4ED8', fontSize: historyFont(10.5), fontWeight: '900', letterSpacing: 1 }}>
                            OTP: {supplierPickupOtps[String(order.bookingId || order.rideId || order._id || '')]}
                          </Text>
                        </View>
                      )}
                      <TouchableOpacity
                        onPress={() => setShowRidersModal(true)}
                        activeOpacity={0.75}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#2563EB', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 }}
                      >
                        <Icon name="bicycle" size={13} color="#FFFFFF" />
                        <Text style={{ fontSize: historyFont(10.5), fontWeight: '800', color: '#FFFFFF' }}>View Rider</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Customer & Address Row (Inline & Compact) */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: historyVertical(8) }}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Icon name="person" size={13} color="#0066FF" />
                        <Text style={{ fontSize: historyFont(13), fontWeight: '800', color: '#1E293B' }} numberOfLines={1}>
                          {order.customerName || 'Customer'}
                        </Text>
                      </View>
                      <Text style={{ fontSize: historyFont(11.5), color: '#64748B', marginTop: historyVertical(1) }} numberOfLines={1}>
                        📍 {order.destinationAddress || order.serviceAddress || order.customerAddress || 'Delivery Address'}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {order.customerPhone ? (
                        <TouchableOpacity
                          style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#86EFAC' }}
                          onPress={() => Linking.openURL(`tel:${order.customerPhone}`)}
                          activeOpacity={0.7}
                        >
                          <Icon name="call" size={14} color="#16A34A" />
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 9, paddingVertical: historyVertical(5), borderRadius: 8 }}
                        onPress={() => {
                          setSelectedOrderToPrint(order);
                          setBillModalVisible(true);
                        }}
                        activeOpacity={0.7}
                      >
                        <Icon name="bill-invoice" size={16} />
                        <Text style={{ fontSize: historyFont(11), fontWeight: '800', color: '#0057FF' }}>Bill</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Rider Reached Alert (Compact Banner) */}
                  {(order.riderStatus === 'REACHED_RESTAURANT' ||
                    order.deliveryStatus === 'RIDER_AT_RESTAURANT' ||
                    order.orderStage === 'reached_store' ||
                    Boolean(order.arrivedAtStoreAt || order.stageTimestamps?.arrivedAtStoreAt || order.stageTimestamps?.reachedStoreAt)) && (
                      <View style={{
                        backgroundColor: '#EFF6FF',
                        borderColor: '#3B82F6',
                        borderWidth: 1,
                        borderRadius: 8,
                        paddingVertical: historyVertical(5),
                        paddingHorizontal: 8,
                        marginBottom: historyVertical(8),
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Icon name="bicycle" size={14} color="#1D4ED8" />
                            <Text style={{ fontSize: historyFont(11.5), fontWeight: '800', color: '#1D4ED8' }} numberOfLines={1}>
                              Rider Arrived: {order.providerName || 'Partner'}
                            </Text>
                          </View>
                          {formatElapsedWait(order) ? (
                            <Text style={{ color: '#1D4ED8', fontSize: historyFont(11), fontWeight: '800', marginLeft: 18, marginTop: historyVertical(2) }}>
                              {formatElapsedWait(order)}
                            </Text>
                          ) : null}
                        </View>
                        {order.providerPhone ? (
                          <TouchableOpacity
                            onPress={() => Linking.openURL(`tel:${order.providerPhone}`)}
                            style={{ backgroundColor: '#2563EB', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: historyFont(10.5), fontWeight: '800' }}>📞 Call</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    )}

                  {/* Compact Items & Total Row */}
                  <View style={{
                    backgroundColor: '#F8FAFC',
                    borderRadius: 8,
                    padding: 8,
                    paddingVertical: historyVertical(8),
                    marginBottom: historyVertical(8),
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={{ fontSize: historyFont(12), fontWeight: '600', color: '#334155' }} numberOfLines={1}>
                        📦 {items.length > 0 ? items.map((it: any) => `${it.quantity || 1}x ${it.name}`).join(', ') : `${getCategoryLabel(order)} items`}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: historyFont(13), fontWeight: '900', color: '#16A34A' }}>
                        ₹{foodTotal}
                      </Text>
                    </View>
                  </View>

                  {/* Customer Instruction / Note (if any - compact) */}
                  {Boolean(order.specialInstructions || order.customerNotes || order.deliveryNotes) && (
                    <View style={{ backgroundColor: '#FEF3C7', borderRadius: 6, paddingVertical: historyVertical(4), paddingHorizontal: 8, marginBottom: historyVertical(8), flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={{ fontSize: historyFont(11) }}>📝</Text>
                      <Text style={{ fontSize: historyFont(11), fontWeight: '600', color: '#78350F', flex: 1 }} numberOfLines={1}>
                        {order.specialInstructions || order.customerNotes || order.deliveryNotes}
                      </Text>
                    </View>
                  )}

                  {/* Compact Preparation Countdown & Rider Search Status */}
                  {isPreparing && (() => {
                    const hasPrepTimer = Boolean(order?.prepEndsAt || (order?.acceptedAt && order?.preparationTime));
                    if (!hasPrepTimer) return null;
                    const remainingSec = remainingPrepSeconds;
                    if (remainingSec === null) return null;
                    const isOverdue = remainingSec <= 0;
                    const displaySec = isOverdue ? Math.abs(remainingSec) : remainingSec;
                    const formattedTime = formatCountdown(displaySec);
                    const overdueMins = isOverdue ? Math.floor(displaySec / 60) : 0;

                    return (
                      <View style={{
                        backgroundColor: isOverdue ? '#FEF2F2' : '#EFF6FF',
                        borderWidth: 1,
                        borderColor: isOverdue ? '#DC2626' : '#BFDBFE',
                        borderRadius: 8,
                        paddingVertical: historyVertical(5),
                        paddingHorizontal: 8,
                        marginBottom: historyVertical(8),
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Icon name={isOverdue ? "warning" : "timer-outline"} size={13} color={isOverdue ? "#DC2626" : "#1D4ED8"} />
                          <Text style={{ fontSize: historyFont(11.5), fontWeight: '800', color: isOverdue ? '#DC2626' : '#1D4ED8' }}>
                            {isOverdue
                              ? `Order is late • +${overdueMins} ${overdueMins === 1 ? 'min' : 'mins'}`
                              : `Preparation time • ${formattedTime}`}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Icon name="bicycle" size={12} color={order.riderName ? "#16A34A" : "#64748B"} />
                          <Text style={{ fontSize: historyFont(11), fontWeight: '700', color: order.riderName ? '#16A34A' : '#64748B' }}>
                            {order.riderName ? order.riderName : 'Searching Rider...'}
                          </Text>
                        </View>
                      </View>
                    );
                  })()}

                  {/* Action Buttons - Clean Column Layout (No overlapping) */}
                  <View style={[styles.orderActionsRow, isHistoryCard && { gap: historyVertical(8) }]}>
                    {isPlaced && (
                      <View style={[styles.orderActionsPrimaryRow, isHistoryCard && { gap: historyVertical(10) }]}>
                        <TouchableOpacity
                          style={[styles.actionBtn, historyActionButton, { backgroundColor: '#FEE2E2', borderColor: '#EF4444', flex: 1 }]}
                          onPress={() => promptCancelOrder(order)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.actionBtnText, { fontSize: historyFont(14), color: '#EF4444' }]}>Reject</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.actionBtn,
                            historyActionButton,
                            {
                              backgroundColor: acceptingOrderId === (order.bookingId || order.rideId || order._id)?.toString() ? '#16A34A' : '#22C55E',
                              borderColor: '#16A34A',
                              flex: 2,
                              opacity: Boolean(acceptingOrderId) ? 0.7 : 1,
                            },
                          ]}
                          onPress={() => handleAcceptOrder(order)}
                          disabled={Boolean(acceptingOrderId)}
                          activeOpacity={0.8}
                        >
                          {acceptingOrderId === (order.bookingId || order.rideId || order._id)?.toString() ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                              <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
                              <Text style={[styles.actionBtnText, { fontSize: historyFont(14), color: '#FFFFFF' }]}>Accepting...</Text>
                            </View>
                          ) : (
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                              <Icon name="checkmark" size={16} color="#FFFFFF" />
                              <Text style={[styles.actionBtnText, { fontSize: historyFont(14), color: '#FFFFFF' }]}>Accept Order</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionBtn, historyActionButton, { backgroundColor: '#0066FF', borderColor: '#1D4ED8', flex: 1.5 }]}
                          onPress={() => navigation.navigate('SingleOrderStatusScreen', { bookingId: order.bookingId || order.rideId, activeFoodOrder: order, order: order })}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.actionBtnText, { fontSize: historyFont(14), color: '#FFFFFF' }]}>Details</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {isPreparing && (
                      <View style={[styles.orderActionsPrimaryRow, isHistoryCard && { gap: historyVertical(10) }]}>
                        <TouchableOpacity
                          style={[styles.actionBtn, historyActionButton, { backgroundColor: '#FEE2E2', borderColor: '#EF4444', flex: 1 }]}
                          onPress={() => promptCancelOrder(order)}
                          activeOpacity={0.8}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                            <Icon name="close" size={15} color="#EF4444" />
                            <Text style={[styles.actionBtnText, { fontSize: historyFont(14), color: '#EF4444' }]}>Cancel</Text>
                          </View>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionBtn, historyActionButton, { backgroundColor: '#0066FF', borderColor: '#1D4ED8', flex: 2 }]}
                          onPress={() => handleMarkReady(order)}
                          disabled={readyingOrderId === String(order.bookingId || order.rideId || order._id || '').trim()}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.actionBtnText, { fontSize: historyFont(14), color: '#FFFFFF' }]}>
                            {readyingOrderId === String(order.bookingId || order.rideId || order._id || '').trim() ? 'Marking Ready...' : terminology.readyBtnText}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {isReady && (
                      <View style={[styles.orderActionsPrimaryRow, isHistoryCard && { gap: historyVertical(10) }]}>
                        <TouchableOpacity
                          style={[styles.actionBtn, historyActionButton, { backgroundColor: '#FEE2E2', borderColor: '#EF4444', flex: 1 }]}
                          onPress={() => promptCancelOrder(order)}
                          activeOpacity={0.8}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                            <Icon name="close" size={15} color="#EF4444" />
                            <Text style={[styles.actionBtnText, { fontSize: historyFont(14), color: '#EF4444' }]}>Cancel</Text>
                          </View>
                        </TouchableOpacity>
                      </View>
                    )}

                    {isOutForDelivery && (
                      <View style={[styles.orderActionsPrimaryRow, isHistoryCard && { gap: historyVertical(10) }]}>
                        <TouchableOpacity
                          style={[styles.actionBtn, historyActionButton, { backgroundColor: '#FEE2E2', borderColor: '#EF4444', flex: 1 }]}
                          onPress={() => promptCancelOrder(order)}
                          activeOpacity={0.8}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                            <Icon name="close" size={15} color="#EF4444" />
                            <Text style={[styles.actionBtnText, { fontSize: historyFont(14), color: '#EF4444' }]}>Cancel</Text>
                          </View>
                        </TouchableOpacity>
                        <View style={{ backgroundColor: '#F5F3FF', borderColor: '#8B5CF6', borderWidth: 1, paddingVertical: historyVertical(10), paddingHorizontal: 12, borderRadius: 8, flex: 2, alignItems: 'center' }}>
                          <Text style={{ color: '#6D28D9', fontWeight: '800', fontSize: historyFont(13) }}>
                            📦 Pickup
                          </Text>
                        </View>
                      </View>
                    )}

                    {/* Real-time Customer Chat & Call Options for Active Orders */}
                    {(isPlaced || isPreparing || isReady || isOutForDelivery) && (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: historyVertical(4), paddingTop: historyVertical(10), borderTopWidth: 1, borderTopColor: '#E2E8F0', width: '100%' }}>
                        <TouchableOpacity
                          style={{
                            flex: 1,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: '#EFF6FF',
                            borderWidth: 1,
                            borderColor: '#BFDBFE',
                            paddingVertical: historyVertical(10),
                            borderRadius: 8,
                            gap: 6,
                          }}
                          onPress={() => {
                            const custId = order.customerId || order.userId || order.customer?._id || order.customer?.id;
                            const custName = order.customerName || order.customer?.name || 'Customer';
                            navigation.navigate('ChatRoom', {
                              user: { _id: custId, name: custName, username: custName },
                              otherUser: { _id: custId, name: custName, username: custName },
                              receiverId: custId,
                              userId: custId,
                              orderId: (order._id || order.bookingId || '').slice(-6),
                              bookingId: order._id || order.bookingId,
                              rideId: order._id || order.bookingId,
                              restaurantName: order.restaurantName || restoDisplayName || partnerProfile?.restaurantName || 'Restaurant',
                              customerName: custName,
                              orderStatus: order.status,
                              chatContext: 'RESTAURANT',
                            });
                          }}
                          activeOpacity={0.8}
                        >
                          <Icon name="chatbubble-ellipses" size={14} color="#0066FF" />
                          <Text style={{ color: '#0066FF', fontWeight: '700', fontSize: historyFont(12) }}>
                            Chat & Send Photo to Customer
                          </Text>
                        </TouchableOpacity>

                        {Boolean(order.customerPhone || order.customer?.phone) && (
                          <TouchableOpacity
                            style={{
                              paddingHorizontal: 14,
                              paddingVertical: historyVertical(10),
                              borderRadius: 8,
                              backgroundColor: '#F0FDF4',
                              borderWidth: 1,
                              borderColor: '#BBF7D0',
                              justifyContent: 'center',
                              alignItems: 'center',
                            }}
                            onPress={() => {
                              Linking.openURL(`tel:${order.customerPhone || order.customer?.phone}`).catch(() => { });
                            }}
                            activeOpacity={0.8}
                          >
                            <Icon name="call" size={14} color="#16A34A" />
                          </TouchableOpacity>
                        )}
                      </View>
                    )}

                    {isCompleted && (
                      <View style={{ flex: 1 }}>
                        <View style={{ backgroundColor: '#DCFCE7', paddingVertical: historyVertical(8), paddingHorizontal: 12, borderRadius: 8, alignItems: 'center' }}>
                          <Text style={{ color: '#16A34A', fontWeight: '800', fontSize: historyFont(13) }}>
                            ✅ Completed • ₹{foodTotal} Added to Wallet
                          </Text>
                        </View>
                        {(() => {
                          const timing = getOrderTimingSummary(order);
                          return (
                            <View style={{ backgroundColor: '#F8FAFC', padding: 8, paddingVertical: historyVertical(8), borderRadius: 8, marginTop: historyVertical(6) }}>
                              <Text style={{ color: '#334155', fontSize: historyFont(11), fontWeight: '800' }}>
                                Pickup {timing.pickupDuration} • Delivery {timing.deliveryDuration} • Total {timing.totalDuration}
                              </Text>
                              <Text style={{ color: '#64748B', fontSize: historyFont(10), marginTop: historyVertical(3) }}>
                                Arrived {timing.arrivedAt} • Picked up {timing.pickedUpAt} • Dropped off {timing.deliveredAt}
                              </Text>
                            </View>
                          );
                        })()}
                      </View>
                    )}

                    {isCancelled && (() => {
                      const actor = (order.cancelledBy || 'STORE').toUpperCase();
                      const reason = order.cancellationReason || order.reason || 'Order cancelled';
                      return (
                        <View style={{ backgroundColor: '#FEE2E2', paddingVertical: historyVertical(10), paddingHorizontal: 12, borderRadius: 10, flex: 1, borderWidth: 1, borderColor: '#FCA5A5' }}>
                          <Text style={{ color: '#991B1B', fontWeight: '800', fontSize: historyFont(13), marginBottom: historyVertical(2) }}>
                            ❌ Order Cancelled (By {actor})
                          </Text>
                          <Text style={{ color: '#DC2626', fontWeight: '600', fontSize: historyFont(12) }}>
                            Reason: {reason}
                          </Text>
                        </View>
                      );
                    })()}
                  </View>
                </View>
              );
            })
          ) : loadingOrders && filteredOrders.length === 0 ? (
            <OrderHistorySkeletonLoader isDark={isDark} message="Syncing live store orders..." />
          ) : !isOnline && activeBottomNav !== 'Order History' ? null : (
            showSearchingForOrders ? (
              <Animated.Text
                style={[
                  styles.searchingOrdersText,
                  { opacity: searchingOrdersOpacity },
                ]}
              >
                Searching for orders...
              </Animated.Text>
            ) : (
              <View style={styles.emptyOrdersWrap}>
                <View style={styles.emptyBoxIconCircle}>
                  <Icon name="cube-outline" size={44} color="#94A3B8" />
                </View>
                {catType === 'toys' ? (
                  <>
                    <Text style={styles.emptyOrdersTitle}>No toys found</Text>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#0066FF', borderColor: '#1D4ED8', marginTop: 10, minWidth: 180 }]}
                      onPress={() => navigation.navigate('RestaurantMenu', {
                        restaurantId: (user?._id || user?.id || partnerProfile?._id || partnerProfile?.id)?.toString(),
                        partnerType: rawPartnerType,
                        catType,
                      })}
                    >
                      <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>Add Toy</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <Text style={styles.emptyOrdersTitle}>
                    {`No '${activeTab}' orders right now`}
                  </Text>
                )}
                <Text style={styles.emptyOrdersSub}>
                  New orders from customers nearby will appear here automatically with sound alert!
                </Text>
              </View>
            )
          )}
          {activeBottomNav === 'Order History' && hasMoreOrders && (
            <TouchableOpacity
              style={{
                alignSelf: 'center',
                marginTop: 8,
                marginBottom: 16,
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderRadius: 10,
                backgroundColor: '#0066FF',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: loadingMoreOrders ? 0.7 : 1,
              }}
              onPress={() => fetchOrders(false, nextOrdersPage, true)}
              disabled={loadingMoreOrders}
            >
              {loadingMoreOrders ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>
                  Load Older Orders ({Math.max(totalOrdersCount - orders.length, 0)} more)
                </Text>
              )}
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* BOTTOM OFFLINE BAR (IF OFFLINE) */}
      {!isOnline && activeBottomNav !== 'Order History' && (
        <View style={styles.bottomOfflineAlert}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bottomAlertTitle}>Offline Your Store</Text>
          </View>
          <TouchableOpacity
            style={[styles.viewBtn, { opacity: isUpdatingStatus ? 0.7 : 1 }]}
            onPress={toggleOnlineStatus}
            disabled={isUpdatingStatus}
          >
            <Text style={styles.viewBtnText}>Turn On</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* CUSTOM BOTTOM NAVIGATION BAR - BLUE THEME (SMOOTH SLIDE HIDE ON SCROLL) */}
      <Animated.View
        style={[
          styles.bottomTabBar,
          {
            transform: [{ translateY: activeBottomNav === 'Order History' ? 0 : bottomBarTranslateY }],
          },
        ]}
      >
        {/* 1. Home */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => {
            if (activeBottomNav === 'Home') {
              mainScrollRef.current?.scrollTo({ y: 0, animated: true });
              return;
            }
            setActiveBottomNav('Home');
            setActiveTab(terminology.tabs[0] || 'Preparing');
            mainScrollRef.current?.scrollTo({ y: 0, animated: true });
          }}
        >
          <Icon
            name={activeBottomNav === 'Home' ? "home" : "home-outline"}
            size={22}
            color={activeBottomNav === 'Home' ? '#0066FF' : '#64748B'}
            style={{ marginBottom: 2 }}
          />
          <Text style={[styles.navLabel, activeBottomNav === 'Home' && { color: '#0066FF', fontWeight: '700' }]}>
            Home
          </Text>
        </TouchableOpacity>

        {/* 2. Order History */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => {
            setActiveBottomNav('Order History');
            setHistoryFilter('All');
            fetchOrders(true, 1, false, true);
            mainScrollRef.current?.scrollTo({ y: 0, animated: true });
          }}
        >
          <Icon
            name={activeBottomNav === 'Order History' ? "receipt" : "receipt-outline"}
            size={22}
            color={activeBottomNav === 'Order History' ? '#0066FF' : '#64748B'}
            style={{ marginBottom: 2 }}
          />
          <Text style={[styles.navLabel, activeBottomNav === 'Order History' && { color: '#0066FF', fontWeight: '700' }]}>
            History
          </Text>
        </TouchableOpacity>

        {/* 3. Menu / Catalog / Products */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={async () => {
            if (activeBottomNav === 'Menu') return;
            try {
              const mySuppId = await resolveTargetSupplierId();
              navigateSupplierBottomNav('Menu', 'RestaurantMenu', {
                restaurantId: mySuppId,
                partnerType: rawPartnerType,
                catType,
              });
            } catch (e) {
              console.log('[NAV MENU ERROR]', e);
            }
          }}
        >
          <Icon
            name={activeBottomNav === 'Menu' ? "restaurant" : "restaurant-outline"}
            size={22}
            color={activeBottomNav === 'Menu' ? '#0066FF' : '#64748B'}
            style={{ marginBottom: 2 }}
          />
          <Text style={[styles.navLabel, activeBottomNav === 'Menu' && { color: '#0066FF', fontWeight: '700' }]}>
            {terminology.menuNavLabel}
          </Text>
        </TouchableOpacity>

        {/* 4. Earnings */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => {
            navigateSupplierBottomNav('Earnings', 'Earnings');
          }}
        >
          <Icon
            name={activeBottomNav === 'Earnings' ? "wallet" : "wallet-outline"}
            size={22}
            color={activeBottomNav === 'Earnings' ? '#0066FF' : '#64748B'}
            style={{ marginBottom: 2 }}
          />
          <Text style={[styles.navLabel, activeBottomNav === 'Earnings' && { color: '#0066FF', fontWeight: '700' }]}>
            Earnings
          </Text>
        </TouchableOpacity>

        {/* 5. Profile */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={async () => {
            if (activeBottomNav === 'Profile') return;
            try {
              const mySuppId = await resolveTargetSupplierId();
              navigateSupplierBottomNav('Profile', 'ProfileScreen', { role: 'supplier', restaurantId: mySuppId });
            } catch (e) {
              navigateSupplierBottomNav('Profile', 'ProfileScreen', { role: 'supplier' });
            }
          }}
        >
          {(() => {
            const rawPhoto =
              partnerProfile?.profilePicture ||
              partnerProfile?.coverImage ||
              partnerProfile?.image ||
              partnerProfile?.logo;
            if (rawPhoto) {
              return (
                <Image
                  source={{ uri: resolveUploadUrl(rawPhoto) }}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    borderWidth: activeBottomNav === 'Profile' ? 1.5 : 1,
                    borderColor: activeBottomNav === 'Profile' ? '#0066FF' : '#94A3B8',
                    marginBottom: 2,
                  }}
                />
              );
            }
            return (
              <Icon
                name={activeBottomNav === 'Profile' ? "person" : "person-outline"}
                size={22}
                color={activeBottomNav === 'Profile' ? '#0066FF' : '#64748B'}
                style={{ marginBottom: 2 }}
              />
            );
          })()}
          <Text style={[styles.navLabel, activeBottomNav === 'Profile' && { color: '#0066FF', fontWeight: '700' }]}>
            Profile
          </Text>
        </TouchableOpacity>
      </Animated.View>

      {/* REAL-TIME INCOMING ORDER POPUP MODAL */}
      <Modal
        visible={Boolean(incomingOrder)}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
        onRequestClose={() => { }}
      >
        {incomingOrder && (
          <View style={styles.modalBackdrop}>
            <View style={styles.incomingModalCard}>
              <View style={styles.modalHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon name="notifications" size={18} color="#D97706" />
                    <View>
                      <Text style={styles.modalHeaderTitle}>NEW {getCategoryLabel(incomingOrder).toUpperCase()} ORDER RECEIVED!</Text>
                      <Text style={styles.modalHeaderSub}>
                        Order #{String(incomingOrder.bookingId || incomingOrder.rideId || incomingOrder._id || '').slice(-6).toUpperCase()} • {formatOrderDateTime(incomingOrder.createdAt)}
                      </Text>
                    </View>
                  </View>
                  <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#D97706' }}>PENDING</Text>
                  </View>
                </View>
              </View>

              <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                <View style={styles.modalCustomerBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Icon name="person" size={15} color="#0F172A" />
                        <Text style={styles.modalCustomerName}>
                          {incomingOrder.customerName || 'Customer'}
                        </Text>
                      </View>
                      {incomingOrder.customerPhone ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <Icon name="call-outline" size={13} color="#0066FF" />
                          <Text style={{ fontSize: 13, color: '#0066FF', fontWeight: '700' }}>
                            +91 {incomingOrder.customerPhone}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    {incomingOrder.customerPhone ? (
                      <TouchableOpacity
                        style={[styles.customerCallBtn, { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10 }]}
                        onPress={() => Linking.openURL(`tel:${incomingOrder.customerPhone}`)}
                        activeOpacity={0.7}
                      >
                        <Icon name="call" size={14} color="#16A34A" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#16A34A' }}>Call</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4, marginTop: 4 }}>
                    <Icon name="location-sharp" size={14} color="#64748B" style={{ marginTop: 2 }} />
                    <Text style={styles.modalDeliveryAddr}>
                      {incomingOrder.destinationAddress || incomingOrder.serviceAddress || 'Customer Address'}
                    </Text>
                  </View>

                  {Boolean(incomingOrder.distanceKm) && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <Icon name="bicycle" size={14} color="#0066FF" />
                      <Text style={styles.modalDistanceText}>
                        Delivery Distance: {incomingOrder.distanceKm} km
                      </Text>
                    </View>
                  )}
                </View>

                <Text style={styles.modalSectionLabel}>ITEMS TO {getCategoryLabel(incomingOrder).toLowerCase() === 'food' ? 'PREPARE' : 'PACK'}:</Text>
                <View style={styles.modalItemsList}>
                  {(() => {
                    const modalFoodTotal = getOrderFoodTotal(incomingOrder);
                    const incomingItems = parseOrderItems(incomingOrder.cartItems, modalFoodTotal);
                    return incomingItems.length > 0 ? (
                      incomingItems.map((item: any, idx: number) => (
                        <View key={item.id || idx} style={styles.modalItemRow}>
                          <Text style={styles.modalItemName}>
                            • {item.name} <Text style={{ fontWeight: 'bold' }}>x {item.quantity}</Text>
                          </Text>
                          <Text style={styles.modalItemPrice}>
                            ₹{Math.round((Number(item.price) || 0) * (Number(item.quantity) || 1))}
                          </Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.modalItemName}>• {getCategoryLabel(incomingOrder)} items ordered</Text>
                    );
                  })()}
                </View>

                <View style={styles.modalTotalRow}>
                  <Text style={styles.modalTotalLabel}>
                    {getCategoryTotalLabel(incomingOrder)} ({incomingOrder.paymentMethod === 'cash' ? 'COD' : 'PAID'}):
                  </Text>
                  <Text style={styles.modalTotalVal}>₹{getOrderFoodTotal(incomingOrder)}</Text>
                </View>

                {/* Preparation / Packing Time Selection (10m, 15m, 20m, 25m) */}
                <View style={{ marginTop: 12, marginBottom: 6, backgroundColor: '#EFF6FF', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#BFDBFE' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 }}>
                    <Icon name="timer-outline" size={15} color="#1D4ED8" />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#1D4ED8' }}>
                      Select {getCategoryLabel(incomingOrder).toLowerCase() === 'food' ? 'Preparation' : 'Packing'} Time:
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
                    {[10, 15, 20, 25].map((mins) => {
                      const isSel = selectedPrepTime === mins;
                      return (
                        <TouchableOpacity
                          key={mins}
                          onPress={() => setSelectedPrepTime(mins)}
                          activeOpacity={0.7}
                          style={{
                            flex: 1,
                            paddingVertical: 8,
                            borderRadius: 8,
                            backgroundColor: isSel ? '#0066FF' : '#FFFFFF',
                            borderWidth: 1.5,
                            borderColor: isSel ? '#1D4ED8' : '#BFDBFE',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: '800', color: isSel ? '#FFFFFF' : '#7C2D12' }}>
                            {mins}m
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text style={{ fontSize: 11, color: '#9A3412', marginTop: 6, textAlign: 'center' }}>
                    Accepting order will start a {selectedPrepTime} min timer + Rider search
                  </Text>
                </View>
              </ScrollView>

              {/* REAL-TIME BILL PRINT BUTTON FOR INCOMING ORDER */}
              <TouchableOpacity
                style={{
                  backgroundColor: '#EFF6FF',
                  borderWidth: 1.5,
                  borderColor: '#0066FF',
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 8,
                  marginTop: 10,
                  marginBottom: 6,
                }}
                onPress={() => {
                  setSelectedOrderToPrint(incomingOrder);
                  setBillModalVisible(true);
                }}
                activeOpacity={0.8}
              >
                <Icon name="bill-printer" size={20} />
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#0057FF' }}>
                  Print Bill (RideHub Invoice)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  backgroundColor: '#F0FDF4',
                  borderWidth: 1.5,
                  borderColor: '#16A34A',
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 8,
                  marginBottom: 6,
                }}
                onPress={openAvailableRiders}
                activeOpacity={0.8}
              >
                <Icon name="bicycle" size={16} color="#15803D" />
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#15803D' }}>
                  Provide Rider
                </Text>
              </TouchableOpacity>

              <View style={styles.modalActionsRow}>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: '#FEE2E2', borderColor: '#EF4444' }]}
                  onPress={() => handleRejectOrder(incomingOrder)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.modalBtnText, { color: '#EF4444' }]}>Decline</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modalBtn,
                    {
                      backgroundColor: acceptingOrderId === (incomingOrder?.bookingId || incomingOrder?.rideId || incomingOrder?._id)?.toString() ? '#16A34A' : '#22C55E',
                      borderColor: '#16A34A',
                      flex: 2,
                      opacity: Boolean(acceptingOrderId) ? 0.7 : 1,
                    },
                  ]}
                  onPress={() => handleAcceptOrder(incomingOrder, selectedPrepTime)}
                  disabled={Boolean(acceptingOrderId)}
                  activeOpacity={0.8}
                >
                  {acceptingOrderId === (incomingOrder?.bookingId || incomingOrder?.rideId || incomingOrder?._id)?.toString() ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                      <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
                      <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>Accepting...</Text>
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                      <Icon name="checkmark" size={16} color="#FFFFFF" />
                      <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>Accept ({selectedPrepTime}m)</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </Modal>

      {/* RESTAURANT CANCELLATION REASON MODAL */}
      <Modal
        visible={Boolean(cancelModalVisible && orderToCancel)}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={() => setCancelModalVisible(false)}
      >
        {cancelModalVisible && orderToCancel && (
          <View style={styles.modalBackdrop}>
            <View style={styles.cancelModalCard}>
              <View style={styles.cancelModalHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Icon name="close-circle" size={18} color="#DC2626" />
                  <Text style={styles.cancelModalTitle}>Cancel Order</Text>
                </View>
                <Text style={styles.cancelModalSub}>
                  Order cancel karne par aap par 20 rupaye ki penalty lagegi.
                </Text>
                <Text style={styles.cancelModalSub}>
                  Order #{((orderToCancel.bookingId || orderToCancel.rideId) || '').slice(-6)} • Select cancellation reason
                </Text>
              </View>

              <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
                {CANCELLATION_REASONS.map((reason) => {
                  const isSelected = selectedCancelReason === reason;
                  return (
                    <TouchableOpacity
                      key={reason}
                      style={[styles.cancelReasonItem, isSelected && styles.cancelReasonItemActive]}
                      onPress={() => setSelectedCancelReason(reason)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.cancelRadioOuter, isSelected && styles.cancelRadioOuterActive]}>
                        {isSelected && <View style={styles.cancelRadioInner} />}
                      </View>
                      <Text style={[styles.cancelReasonText, isSelected && styles.cancelReasonTextActive]}>
                        {reason}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.modalActionsRow}>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' }]}
                  onPress={() => {
                    setCancelModalVisible(false);
                    setOrderToCancel(null);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.modalBtnText, { color: '#475569' }]}>Go Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: '#EF4444', borderColor: '#DC2626' }]}
                  onPress={confirmCancelOrder}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>Confirm Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </Modal>

      {/* Real-Time Store Help & Support Modal */}
      <StoreHelpModal
        visible={showStoreHelpModal}
        onClose={() => setShowStoreHelpModal(false)}
        storeUser={user || partnerProfile}
        categoryName={terminology?.storeTypeLabel || 'Store'}
        activeOrders={orders}
      />

      {/* Role-Based Cancellation Popup Modal for Restaurant/Supplier */}
      <CancellationPopupModal
        visible={cancellationPopup.visible}
        role="RESTAURANT"
        orderId={cancellationPopup.orderId}
        reason={cancellationPopup.reason}
        cancelledBy={cancellationPopup.cancelledBy}
        customerName={cancellationPopup.customerName}
        restaurantName={cancellationPopup.restaurantName}
        onClose={() => setCancellationPopup({ visible: false })}
        onOk={() => setCancellationPopup({ visible: false })}
      />

      {/* Real-Time POS Thermal Bill Print Modal */}
      <BillPrintModal
        visible={billModalVisible}
        order={selectedOrderToPrint}
        storeInfo={{
          name: restoDisplayName || partnerProfile?.restaurantName || partnerProfile?.name || 'Restaurant Partner',
          address: currentLocation || partnerProfile?.fullAddress || partnerProfile?.address || user?.fullAddress || (user as any)?.address || '',
          phone: user?.phone || (user as any)?.mobile,
        }}
        onClose={() => {
          setBillModalVisible(false);
          setSelectedOrderToPrint(null);
        }}
      />

      <Modal
        visible={showAvailableRidersModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAvailableRidersModal(false)}
      >
        <View style={[styles.modalBackdrop, { justifyContent: 'center', paddingHorizontal: 20 }]}>
          <View style={{ width: '100%', maxHeight: '75%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: '#0F172A', fontSize: 18, fontWeight: '800' }}>Available Riders</Text>
              <TouchableOpacity onPress={() => setShowAvailableRidersModal(false)} hitSlop={8}>
                <Icon name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={{ color: '#64748B', fontSize: 12, marginTop: 4, marginBottom: 12 }}>
              Online delivery partners who are not handling an active order
            </Text>

            {loadingAvailableRiders ? (
              <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#0066FF" />
                <Text style={{ color: '#64748B', marginTop: 10 }}>Finding available riders...</Text>
              </View>
            ) : availableRidersError ? (
              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                <Text style={{ color: '#B91C1C', textAlign: 'center' }}>{availableRidersError}</Text>
                <TouchableOpacity
                  onPress={() => { void fetchAvailableRiders(); }}
                  style={{ marginTop: 12, backgroundColor: '#0066FF', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8 }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : availableRiders.length === 0 ? (
              <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                <Icon name="bicycle" size={36} color="#94A3B8" />
                <Text style={{ color: '#475569', fontWeight: '700', marginTop: 8 }}>No riders available right now</Text>
              </View>
            ) : (
              <ScrollView style={{ flexGrow: 0 }}>
                {availableRiders.map((rider) => (
                  <View
                    key={rider.riderId}
                    style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}
                  >
                    <Icon name="bicycle" size={20} color="#16A34A" />
                    <Text style={{ color: '#0F172A', fontSize: 14, fontWeight: '700', marginLeft: 10 }}>
                      {rider.name || 'Delivery Partner'}
                    </Text>
                    <Text style={{ color: '#16A34A', fontSize: 11, fontWeight: '700', marginLeft: 'auto' }}>AVAILABLE</Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Real-Time Delivery Partners List & Interactive GPS Tracking Map Modal */}
      <RidersTrackingModal
        visible={showRidersModal}
        onClose={() => setShowRidersModal(false)}
        restaurantId={(user?._id || user?.id || partnerProfile?._id || partnerProfile?.id)?.toString()}
        socket={socket}
      />
    </SafeAreaView>
  );
};

export default RiderHomeScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 8 : 16,
    paddingBottom: 16,
    backgroundColor: '#0066FF',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  restoHeaderLeft: {
    flex: 1,
    paddingRight: 10,
    minWidth: 0,
  },
  restoTitleText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    maxWidth: '100%',
  },
  locationDot: {
    fontSize: 12,
    marginRight: 4,
  },
  locationText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  walletPillAmount: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '900',
  },
  walletWithdrawTag: {
    backgroundColor: '#0066FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 6,
  },
  walletWithdrawText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  onlinePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    overflow: 'hidden',
  },
  pillDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dotCircle: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  onlinePillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
    minWidth: 16,
    alignItems: 'center',
  },
  notifDotText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: 'bold',
  },
  scrollContainer: {
    paddingBottom: 20,
  },
  alertBanner: {
    backgroundColor: '#FEF3C7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  alertText: {
    color: '#92400E',
    fontSize: 13,
    flex: 1,
  },
  underlineText: {
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  closeAlert: {
    color: '#92400E',
    fontSize: 16,
    paddingLeft: 10,
  },
  bannerCenterContainer: {
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    height: 150,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storeHeaderIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeHeroCard: {
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 8,
    borderRadius: 20,
    backgroundColor: '#0066FF',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    height: 165,
  },
  storeHeroCardLeft: {
    flex: 1.2,
    zIndex: 2,
    justifyContent: 'center',
  },
  storeStatusBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  storeStatusSubtitle: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '600',
  },
  storeStatusMainTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 2,
    marginBottom: 4,
  },
  storeStatusDesc: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 11.5,
    lineHeight: 15,
    marginBottom: 8,
  },
  viewDetailsBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
    alignSelf: 'flex-start',
  },
  viewDetailsBtnText: {
    color: '#0066FF',
    fontSize: 12,
    fontWeight: '800',
  },
  storeHeroCardRight: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeHeroImg: {
    width: 145,
    height: 135,
    borderRadius: 14,
  },
  tabScrollContainer: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  tabChip: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 22,
  },
  tabChipActive: {
    backgroundColor: '#0066FF',
    elevation: 2,
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  tabChipInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabChipText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  tabChipTextActive: {
    color: '#FFFFFF',
  },
  tabChipTextInactive: {
    color: '#334155',
  },
  bannerCenterImg: {
    width: '100%',
    height: '100%',
  },
  wifiAnimationBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 10,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.4)',
  },
  wifiPulseRing: {
    position: 'absolute',
    left: 4,
    top: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#22C55E',
  },
  wifiIconCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wifiLiveText: {
    color: '#22C55E',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  bannerOverlayTag: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bannerOverlayTagText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  offlineCenterImg: {
    width: 200,
    height: 130,
    borderRadius: 12,
    marginBottom: 16,
    alignSelf: 'center',
  },
  offlineContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  storeIconWrap: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    position: 'relative',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  offlineTag: {
    position: 'absolute',
    bottom: 25,
    backgroundColor: '#64748B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  offlineTagText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  offlineMsgTitle: {
    color: '#1E293B',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  offlineMsgSub: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 280,
  },
  ordersContentArea: {
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  storeOnlinePillStrip: {
    marginHorizontal: 14,
    marginVertical: 10,
    backgroundColor: '#DCFCE7',
    borderRadius: 20,
    paddingVertical: 9,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  lightningCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeOnlinePillText: {
    color: '#15803D',
    fontSize: 13,
    fontWeight: '800',
  },
  emptyBoxIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyOrdersWrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  searchingOrdersText: {
    color: '#0066FF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 28,
  },
  onlineEmptyCenterImg: {
    width: '100%',
    height: 140,
    borderRadius: 12,
    marginBottom: 14,
  },
  onlineEmptyLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 10,
  },
  emptyOrdersTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  emptyOrdersSub: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  bottomOfflineAlert: {
    position: 'absolute',
    bottom: 75,
    left: 16,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  bottomAlertTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: 'bold',
  },
  viewBtn: {
    backgroundColor: '#0066FF',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  viewBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  bottomTabBar: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 32,
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIcon: {
    fontSize: 16,
    color: '#64748B',
    marginBottom: 2,
  },
  navLabel: {
    fontSize: 10,
    color: '#64748B',
  },
  // Order Card Styles
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  orderCardId: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  orderCardTime: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  orderStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  orderStatusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  orderCustomerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
  },
  customerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  orderCustomerName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  orderDeliveryAddr: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  orderItemsBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  orderItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  orderItemText: {
    fontSize: 13,
    color: '#334155',
  },
  orderItemPriceText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  orderBillRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginBottom: 12,
  },
  orderPaymentMode: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  orderTotalAmount: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0066FF',
  },
  orderActionsRow: {
    flexDirection: 'column',
    gap: 8,
    width: '100%',
  },
  orderActionsPrimaryRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    alignItems: 'center',
  },
  actionBtn: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  waitingRiderBanner: {
    flex: 1,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  waitingRiderText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#047857',
  },
  // Modal Styles
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    padding: 20,
  },
  incomingModalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 10,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 12,
  },
  modalHeaderTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0066FF',
    letterSpacing: 0.5,
  },
  modalHeaderSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },
  modalCustomerBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  modalCustomerName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  modalDeliveryAddr: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
  },
  modalDistanceText: {
    fontSize: 12,
    color: '#0066FF',
    fontWeight: 'bold',
    marginTop: 4,
  },
  modalSectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 6,
  },
  modalItemsList: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  modalItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  modalItemName: {
    fontSize: 13,
    color: '#1E293B',
  },
  modalItemPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    marginBottom: 16,
  },
  modalTotalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  modalTotalVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0066FF',
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtn: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  modalPrepSelectorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
  },
  modalPrepTextCol: {
    flex: 1,
    marginRight: 8,
  },
  modalPrepSelectorTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#9A3412',
  },
  modalPrepSelectorSub: {
    fontSize: 10,
    color: '#1D4ED8',
    marginTop: 2,
  },
  modalPrepControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  prepStepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0066FF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  prepStepBtnDisabled: {
    backgroundColor: '#E2E8F0',
    elevation: 0,
    shadowOpacity: 0,
  },
  prepStepBtnText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 22,
  },
  prepStepBtnTextDisabled: {
    color: '#94A3B8',
  },
  prepTimeNumberWrap: {
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prepTimeNumberVal: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0066FF',
  },
  prepTimeUnitVal: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9A3412',
    marginTop: -2,
  },
  customerCallBtn: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 18,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  cancelModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  cancelModalHeader: {
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 10,
  },
  cancelModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#DC2626',
  },
  cancelModalSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  cancelReasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
  },
  cancelReasonItemActive: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  cancelRadioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cancelRadioOuterActive: {
    borderColor: '#EF4444',
  },
  cancelRadioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
  },
  cancelReasonText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '500',
    flex: 1,
  },
  cancelReasonTextActive: {
    color: '#991B1B',
    fontWeight: '700',
  },
  cancelModalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metricsSummaryContainer: {
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  metricsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  metricsHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  refreshMetricsBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
  },
  refreshMetricsText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  metricsCardsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
  },
  metricIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  metricNumber: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 2,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
  },
});

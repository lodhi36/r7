import { createSignal } from 'solid-js';
import api from './api';

// Cache expiration: 30 seconds for fresher partner/store online status
const CACHE_TTL = 30 * 1000;

// 1. Users Store
export const [adminUsers, setAdminUsers] = createSignal([]);
export const [adminUsersLoaded, setAdminUsersLoaded] = createSignal(false);
let lastUsersFetch = 0;

export const fetchUsersCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminUsersLoaded() && now - lastUsersFetch < CACHE_TTL) {
    return adminUsers();
  }
  try {
    const res = await api.get(`/admin/users?t=${now}`);
    if (res.data?.success) {
      const normalUsers = (res.data.users || []).filter(u => u.role !== 'admin' && !u.isAdmin);
      setAdminUsers(normalUsers);
      setAdminUsersLoaded(true);
      lastUsersFetch = now;
      return normalUsers;
    }
  } catch (err) {
    console.warn('fetchUsersCached error:', err.message);
  }
  return adminUsers();
};

// 2. Dashboard Store
export const [adminDashboardStats, setAdminDashboardStats] = createSignal(null);
export const [adminDashboardTrend, setAdminDashboardTrend] = createSignal([]);
export const [adminPendingUsers, setAdminPendingUsers] = createSignal([]);
export const [adminDashboardLoaded, setAdminDashboardLoaded] = createSignal(false);
let lastDashboardFetch = 0;

export const fetchDashboardCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminDashboardLoaded() && now - lastDashboardFetch < CACHE_TTL) {
    return { stats: adminDashboardStats(), trend: adminDashboardTrend(), pending: adminPendingUsers() };
  }
  try {
    const [statsRes, usersRes] = await Promise.all([
      api.get(`/admin/dashboard-stats?t=${now}`),
      api.get(`/admin/users?t=${now}`),
    ]);

    if (statsRes.data?.success) {
      setAdminDashboardStats(statsRes.data.stats);
      if (statsRes.data.registrationTrend) {
        setAdminDashboardTrend(statsRes.data.registrationTrend);
      }
    }

    if (usersRes.data?.success) {
      const allUsers = usersRes.data.users || [];
      const pending = allUsers.filter(u => {
        const appSt = String(u.approvalStatus || '').toUpperCase();
        if (appSt === 'APPROVED' || appSt === 'REJECTED') return false;
        return u.role !== 'admin' && !u.isAdmin && (
          u.verificationStatus === 'pending' ||
          ['PENDING_VERIFICATION', 'PENDING_TERMS', 'PENDING_DOCUMENTS', 'PENDING'].includes(appSt)
        );
      });
      setAdminPendingUsers(pending.slice(0, 8));
    }

    setAdminDashboardLoaded(true);
    lastDashboardFetch = now;
  } catch (err) {
    console.warn('fetchDashboardCached error:', err.message);
  }
  return { stats: adminDashboardStats(), trend: adminDashboardTrend(), pending: adminPendingUsers() };
};

// 3. Orders / LiveActivity Store
export const [adminOrders, setAdminOrders] = createSignal([]);
export const [adminOrdersLoaded, setAdminOrdersLoaded] = createSignal(false);
let lastOrdersFetch = 0;

export const fetchOrdersCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminOrdersLoaded() && now - lastOrdersFetch < CACHE_TTL) {
    return adminOrders();
  }
  try {
    const res = await api.get('/admin/orders');
    if (res.data?.success && Array.isArray(res.data.orders)) {
      setAdminOrders(res.data.orders);
      setAdminOrdersLoaded(true);
      lastOrdersFetch = now;
      return res.data.orders;
    } else {
      const fallbackRes = await api.get('/booking/history');
      if (fallbackRes.data?.success && Array.isArray(fallbackRes.data.bookings)) {
        setAdminOrders(fallbackRes.data.bookings);
        setAdminOrdersLoaded(true);
        lastOrdersFetch = now;
        return fallbackRes.data.bookings;
      }
    }
  } catch (err) {
    console.warn('fetchOrdersCached error:', err.message);
  }
  return adminOrders();
};

export const updateAdminOrderStatus = (bookingId, updatedFields) => {
  if (!bookingId || !updatedFields) return;
  setAdminOrders(prev => prev.map(o => {
    if (o.bookingId === bookingId || o.rideId === bookingId || o._id === bookingId || o.id === bookingId) {
      return { ...o, ...updatedFields };
    }
    return o;
  }));
};

// 4. Categories Store
export const [adminCategories, setAdminCategories] = createSignal([]);
export const [adminCategoriesLoaded, setAdminCategoriesLoaded] = createSignal(false);
let lastCategoriesFetch = 0;

export const fetchCategoriesCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminCategoriesLoaded() && now - lastCategoriesFetch < CACHE_TTL) {
    return adminCategories();
  }
  try {
    let list = [];
    try {
      const res = await api.get('/categories/all');
      if (res.data?.success && Array.isArray(res.data.categories)) {
        list = res.data.categories;
      }
    } catch (_) {
      const fallbackRes = await api.get('/categories');
      if (fallbackRes.data?.success && Array.isArray(fallbackRes.data.categories)) {
        list = fallbackRes.data.categories;
      }
    }
    if (list.length > 0 || force || !adminCategoriesLoaded()) {
      setAdminCategories(list);
      setAdminCategoriesLoaded(true);
      lastCategoriesFetch = now;
    }
    return list;
  } catch (err) {
    console.warn('fetchCategoriesCached error:', err.message);
  }
  return adminCategories();
};

// 5. Withdrawals Store
export const [adminWithdrawals, setAdminWithdrawals] = createSignal([]);
export const [adminWithdrawalsLoaded, setAdminWithdrawalsLoaded] = createSignal(false);
let lastWithdrawalsFetch = 0;

export const fetchWithdrawalsCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminWithdrawalsLoaded() && now - lastWithdrawalsFetch < CACHE_TTL) {
    return adminWithdrawals();
  }
  try {
    const res = await api.get('/admin/withdrawals');
    if (res.data?.success) {
      const list = res.data.withdrawals || [];
      setAdminWithdrawals(list);
      setAdminWithdrawalsLoaded(true);
      lastWithdrawalsFetch = now;
      return list;
    }
  } catch (err) {
    console.warn('fetchWithdrawalsCached error:', err.message);
  }
  return adminWithdrawals();
};

// 6. Banners Store
export const [adminBanners, setAdminBanners] = createSignal([]);
export const [adminBannersLoaded, setAdminBannersLoaded] = createSignal(false);
let lastBannersFetch = 0;

export const fetchBannersCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminBannersLoaded() && now - lastBannersFetch < CACHE_TTL) {
    return adminBanners();
  }
  try {
    let bannerList = [];
    try {
      const res = await api.get('/banner');
      if (res.data?.success) {
        bannerList = res.data.data || res.data.banners || [];
      }
    } catch (_) {
      const fallbackRes = await api.get('/banners');
      if (fallbackRes.data?.success) {
        bannerList = fallbackRes.data.banners || fallbackRes.data.data || [];
      }
    }
    setAdminBanners(bannerList);
    setAdminBannersLoaded(true);
    lastBannersFetch = now;
    return bannerList;
  } catch (err) {
    console.warn('fetchBannersCached error:', err.message);
  }
  return adminBanners();
};

// 7. Settings Store
export const [adminSettings, setAdminSettings] = createSignal(null);
export const [adminSettingsLoaded, setAdminSettingsLoaded] = createSignal(false);
let lastSettingsFetch = 0;

export const fetchSettingsCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminSettingsLoaded() && now - lastSettingsFetch < CACHE_TTL) {
    return adminSettings();
  }
  try {
    const res = await api.get('/admin/settings');
    if (res.data?.success && res.data.settings) {
      setAdminSettings(res.data.settings);
      setAdminSettingsLoaded(true);
      lastSettingsFetch = now;
      return res.data.settings;
    }
  } catch (err) {
    console.warn('fetchSettingsCached error:', err.message);
  }
  return adminSettings();
};

// 8. Screen Media Store
export const [adminScreenMedia, setAdminScreenMedia] = createSignal([]);
export const [adminScreenMediaLoaded, setAdminScreenMediaLoaded] = createSignal(false);
export const [adminFashionDemographics, setAdminFashionDemographics] = createSignal(null);
let lastScreenMediaFetch = 0;

export const fetchScreenMediaCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminScreenMediaLoaded() && now - lastScreenMediaFetch < CACHE_TTL) {
    return { screens: adminScreenMedia(), demographics: adminFashionDemographics() };
  }
  try {
    const [mediaRes, demoRes] = await Promise.all([
      api.get('/screen-media').catch(() => ({ data: { success: false } })),
      api.get('/settings/fashion-demographics').catch(() => ({ data: { success: false } })),
    ]);
    if (mediaRes.data?.success && Array.isArray(mediaRes.data.screens)) {
      setAdminScreenMedia(mediaRes.data.screens);
      setAdminScreenMediaLoaded(true);
    }
    if (demoRes.data?.success && demoRes.data.fashionImages) {
      setAdminFashionDemographics(demoRes.data.fashionImages);
    }
    lastScreenMediaFetch = now;
  } catch (err) {
    console.warn('fetchScreenMediaCached error:', err.message);
  }
  return { screens: adminScreenMedia(), demographics: adminFashionDemographics() };
};

// 9. Splash Screen Store
export const [adminSplashData, setAdminSplashData] = createSignal(null);
export const [adminSplashLoaded, setAdminSplashLoaded] = createSignal(false);
let lastSplashFetch = 0;

export const fetchSplashDataCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminSplashLoaded() && now - lastSplashFetch < CACHE_TTL) {
    return adminSplashData();
  }
  try {
    let splash = null;
    try {
      const res = await api.get('/settings/splash');
      if (res.data && res.data.splashScreen) {
        splash = res.data.splashScreen;
      }
    } catch (_) {}

    // Check screen media for SPLASH_SCREEN media
    try {
      const mediaRes = await api.get('/screen-media/splash');
      if (mediaRes.data?.success && mediaRes.data.screen) {
        const sc = mediaRes.data.screen;
        const activeImg = sc.mediaUrl || sc.imageUrl || sc.lottieUrl;
        if (activeImg) {
          splash = {
            ...(splash || {}),
            splashImage: activeImg,
            mediaUrl: sc.mediaUrl,
            imageUrl: sc.imageUrl,
            currentMediaType: sc.currentMediaType
          };
        }
      }
    } catch (_) {}

    if (splash) {
      setAdminSplashData(splash);
      setAdminSplashLoaded(true);
      lastSplashFetch = now;
      return splash;
    }
  } catch (err) {
    console.warn('fetchSplashDataCached error:', err.message);
  }
  return adminSplashData();
};

// 10. Notifications Store
export const [adminNotifications, setAdminNotifications] = createSignal([]);
export const [adminNotificationsLoaded, setAdminNotificationsLoaded] = createSignal(false);
let lastNotificationsFetch = 0;

export const fetchNotificationsCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminNotificationsLoaded() && now - lastNotificationsFetch < CACHE_TTL) {
    return adminNotifications();
  }
  try {
    let notifs = [];
    try {
      const res = await api.get('/admin/notifications');
      if (res.data?.success) {
        notifs = res.data.notifications || res.data.data || [];
      }
    } catch (_) {
      const fallbackRes = await api.get('/notifications/history');
      if (fallbackRes.data?.success) {
        notifs = fallbackRes.data.history || fallbackRes.data.notifications || [];
      }
    }
    setAdminNotifications(Array.isArray(notifs) ? notifs : []);
    setAdminNotificationsLoaded(true);
    lastNotificationsFetch = now;
    return notifs;
  } catch (err) {
    console.warn('fetchNotificationsCached error:', err.message);
  }
  return adminNotifications();
};

// 11. Earnings Store
export const [adminEarnings, setAdminEarnings] = createSignal(null);
export const [adminEarningsLoaded, setAdminEarningsLoaded] = createSignal(false);
let lastEarningsFetch = 0;

export const fetchEarningsCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminEarningsLoaded() && now - lastEarningsFetch < CACHE_TTL) {
    return adminEarnings();
  }
  try {
    const res = await api.get('/admin/earnings');
    if (res.data?.success) {
      setAdminEarnings(res.data);
      setAdminEarningsLoaded(true);
      lastEarningsFetch = now;
      return res.data;
    }
  } catch (err) {
    console.warn('fetchEarningsCached error:', err.message);
  }
  return adminEarnings();
};

// 12. Reports Store
export const [adminReports, setAdminReports] = createSignal(null);
export const [adminReportsLoaded, setAdminReportsLoaded] = createSignal(false);
let lastReportsFetch = 0;

export const fetchReportsCached = async (force = false) => {
  const now = Date.now();
  if (!force && adminReportsLoaded() && now - lastReportsFetch < CACHE_TTL) {
    return adminReports();
  }
  try {
    const res = await api.get('/admin/reports');
    if (res.data?.success) {
      setAdminReports(res.data);
      setAdminReportsLoaded(true);
      lastReportsFetch = now;
      return res.data;
    }
  } catch (err) {
    console.warn('fetchReportsCached error:', err.message);
  }
  return adminReports();
};

/**
 * NewSplashScreen — 100% Real Dynamic Admin Splash Screen (ZERO DUMMY)
 *
 * Requirements:
 *  - NO SKIP BUTTON: Completely removed.
 *  - 1.5 Second Duration: Fixed ultra-fast 1500ms.
 *  - Instant Rendering: Cached in memory & AsyncStorage so it never reloads or flickers.
 *  - Real Animation / Real Image: Strictly only media uploaded by Admin.
 *  - Real-time Socket.IO: Live background sync without disturbing the current screen.
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Image,
  StyleSheet,
  StatusBar,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { io } from 'socket.io-client';
import { CLOUD_URL, CENTRAL_IP, CENTRAL_PORT, SOCKET_URL, USE_CLOUD, resolveUploadUrl } from '../config/apiConfig';
import { APP_ROLE, IS_SINGLE_ROLE_APP, getRoleLoginRoute } from '../config/appRole';
import { LottieAnimation } from '../components/LottieAnimation';
import FastStorage from '../services/FastStorage';
import restaurantDataService from '../services/RestaurantDataService';
import api from '../services/api';

// Safe multi-host resolver for Cloud (Render), Wi-Fi, USB adb, & emulator
let activeHost = USE_CLOUD ? CLOUD_URL : `http://${CENTRAL_IP}:${CENTRAL_PORT}`;

const toAbsUrl = (path: string): string => {
  if (!path) return '';
  if (path.startsWith('http') || path.startsWith('data:')) return path;
  const resolved = resolveUploadUrl(path);
  if (resolved) return resolved;
  return `${activeHost}${path.startsWith('/') ? '' : '/'}${path}`;
};

const isAnimationPath = (p?: string | null): boolean => {
  if (!p) return false;
  const clean = p.trim().toLowerCase().split('?')[0];
  return clean.endsWith('.json') || clean.endsWith('.lottie');
};

const ROLE_SPLASH_SCREEN_ID =
  APP_ROLE === 'CUSTOMER'
    ? 'CUSTOMER_SPLASH'
    : APP_ROLE === 'SUPPLIER'
      ? 'SUPPLIER_SPLASH'
      : APP_ROLE === 'DELIVERY'
        ? 'DELIVERY_SPLASH'
        : 'SPLASH_SCREEN';

const CACHE_MEDIA_KEY = `@ridehub_admin_splash_media_v4_${APP_ROLE}`;
const CACHE_JSON_KEY  = `@ridehub_admin_splash_json_v4_${APP_ROLE}`;

// In-memory module cache for instant 0ms access without disk read latency
let memoryCache: {
  path: string;
  isAnim: boolean;
  animJson: any;
  absUrl: string;
} | null = null;

const SPLASH_DURATION_MS = 1500; // 1.5 seconds ultra-fast

const NewSplashScreen = ({ navigation }: any) => {
  const hasNavigated = useRef(false);
  const [resolvedScreen, setResolvedScreen] = useState<string | null>(null);
  const [mediaCheckDone, setMediaCheckDone] = useState<boolean>(() => Boolean(memoryCache?.path));
  const [activeType, setActiveType]         = useState<'idle' | 'animation' | 'image'>(() => {
    if (memoryCache?.path) {
      return memoryCache.isAnim && memoryCache.animJson ? 'animation' : (memoryCache.absUrl ? 'image' : 'idle');
    }
    return 'idle';
  });
  const [animJson, setAnimJson]             = useState<any>(() => memoryCache?.animJson || null);
  const [imageUrl, setImageUrl]             = useState<string>(() => (memoryCache && !memoryCache.isAnim ? memoryCache.absUrl : ''));

  // Ultra-fast media loader with disk + memory caching
  const applyMedia = useCallback(async (mediaPath: string) => {
    const clean = (mediaPath || '').trim();

    if (!clean) {
      memoryCache = null;
      setActiveType('idle');
      setAnimJson(null);
      setImageUrl('');
      AsyncStorage.removeItem(CACHE_MEDIA_KEY).catch(() => {});
      AsyncStorage.removeItem(CACHE_JSON_KEY).catch(() => {});
      return;
    }

    const absUrl = toAbsUrl(clean);
    const isAnim = isAnimationPath(clean);

    // If identical to current memory cache, avoid reload/re-render
    if (memoryCache && memoryCache.path === clean) {
      if (isAnim && memoryCache.animJson) {
        setAnimJson(memoryCache.animJson);
        setActiveType('animation');
        return;
      } else if (!isAnim) {
        setImageUrl(absUrl);
        setActiveType('image');
        return;
      }
    }

    if (isAnim) {
      try {
        const res = await fetch(absUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const parsed = await res.json();
        if (parsed && (parsed.v || parsed.layers || parsed.assets)) {
          memoryCache = { path: clean, isAnim: true, animJson: parsed, absUrl };
          setAnimJson(parsed);
          setImageUrl('');
          setActiveType('animation');
          AsyncStorage.setItem(CACHE_MEDIA_KEY, clean).catch(() => {});
          try {
            AsyncStorage.setItem(CACHE_JSON_KEY, JSON.stringify(parsed)).catch(() => {});
          } catch (_) {}
          return;
        }
      } catch (_) {}
    }

    // Static image
    memoryCache = { path: clean, isAnim: false, animJson: null, absUrl };
    setImageUrl(absUrl);
    setAnimJson(null);
    setActiveType('image');
    AsyncStorage.setItem(CACHE_MEDIA_KEY, clean).catch(() => {});
    AsyncStorage.removeItem(CACHE_JSON_KEY).catch(() => {});
  }, []);

  // 1. Instant Cache Hydration on Mount (0ms)
  useEffect(() => {
    if (memoryCache) return;

    AsyncStorage.multiGet([CACHE_MEDIA_KEY, CACHE_JSON_KEY]).then(([[_, cachedPath], [__, cachedJson]]) => {
      if (!cachedPath) return;
      const isAnim = isAnimationPath(cachedPath);
      const absUrl = toAbsUrl(cachedPath);

      if (isAnim && cachedJson) {
        try {
          const parsed = JSON.parse(cachedJson);
          memoryCache = { path: cachedPath, isAnim: true, animJson: parsed, absUrl };
          setAnimJson(parsed);
          setActiveType('animation');
          return;
        } catch (_) {}
      } else if (!isAnim) {
        memoryCache = { path: cachedPath, isAnim: false, animJson: null, absUrl };
        setImageUrl(absUrl);
        setActiveType('image');
      }
    }).catch(() => {});
  }, []);

  // 2. Resolve target screen in parallel (instant)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (IS_SINGLE_ROLE_APP) {
          await AsyncStorage.setItem('activeRole', APP_ROLE);
          if (APP_ROLE === 'CUSTOMER') {
            const [cTok, cUser] = await AsyncStorage.multiGet(['customerToken', 'customerUser']).then((r) => [r[0][1], r[1][1]]);
            if (alive) setResolvedScreen(cTok || cUser ? 'CustomerHomeScreen' : 'CustomerLogin');
            return;
          }
          if (APP_ROLE === 'SUPPLIER') {
            const [sTok, sUser] = await AsyncStorage.multiGet(['supplierToken', 'supplierUser']).then((r) => [r[0][1], r[1][1]]);
            if (sTok || sUser) {
              try {
                const u = JSON.parse(sUser || '{}');
                const approved =
                  u?.isApproved === true ||
                  String(u?.approvalStatus || '').toUpperCase() === 'APPROVED' ||
                  String(u?.status || '').toUpperCase() === 'APPROVED';
                if (!approved) {
                  if (alive) setResolvedScreen('SellerPendingApprovalScreen');
                  return;
                }
              } catch (_) {}
              if (alive) setResolvedScreen('RiderHomeScreen');
              return;
            }
            if (alive) setResolvedScreen('SupplierLogin');
            return;
          }
          if (APP_ROLE === 'DELIVERY') {
            const [dTok, dUser] = await AsyncStorage.multiGet(['deliveryToken', 'deliveryUser']).then((r) => [r[0][1], r[1][1]]);
            if (dTok || dUser) {
              try {
                const u = JSON.parse(dUser || '{}');
                const approved =
                  u?.isApproved === true ||
                  String(u?.approvalStatus || 'PENDING').toUpperCase() === 'APPROVED' ||
                  String(u?.status || '').toUpperCase() === 'APPROVED';
                if (!approved) {
                  if (alive) setResolvedScreen('DeliveryPendingApprovalScreen');
                  return;
                }
              } catch (_) {}
              if (alive) setResolvedScreen('DeliveryRiderHomeScreen');
              return;
            }
            if (alive) setResolvedScreen('DeliveryLogin');
            return;
          }
        }

        const role   = ((await AsyncStorage.getItem('activeRole')) || '').toUpperCase();
        const cTok   = await AsyncStorage.getItem('customerToken');
        const dTok   = await AsyncStorage.getItem('deliveryToken');
        const sTok   = await AsyncStorage.getItem('supplierToken');
        const cUser  = await AsyncStorage.getItem('customerUser');
        const dUser  = await AsyncStorage.getItem('deliveryUser');
        const sUser  = await AsyncStorage.getItem('supplierUser');

        if ((role === 'DELIVERY' || role === 'RIDER') && (dTok || dUser)) {
          try {
            const u = JSON.parse(dUser || '{}');
            const isApproved =
              u?.isApproved === true ||
              String(u?.approvalStatus || 'PENDING').toUpperCase() === 'APPROVED' ||
              String(u?.status || '').toUpperCase() === 'APPROVED';
            if (!isApproved) {
              if (alive) setResolvedScreen('DeliveryPendingApprovalScreen'); return;
            }
          } catch (_) {}
          if (alive) setResolvedScreen('DeliveryRiderHomeScreen'); return;
        }
        if (role === 'CUSTOMER' && (cTok || cUser)) {
          if (alive) setResolvedScreen('CustomerHomeScreen'); return;
        }
        if (role === 'SUPPLIER' && (sTok || sUser)) {
          try {
            const u = JSON.parse(sUser || '{}');
            if (u?.approvalStatus !== 'APPROVED') {
              if (alive) setResolvedScreen('SellerPendingApprovalScreen'); return;
            }
          } catch (_) {}
          if (alive) setResolvedScreen('RiderHomeScreen'); return;
        }
        if (cTok && cUser) { if (alive) setResolvedScreen('CustomerHomeScreen'); return; }
        if (dTok && dUser) {
          try {
            const u = JSON.parse(dUser || '{}');
            if (String(u?.approvalStatus || 'PENDING').toUpperCase() !== 'APPROVED') {
              if (alive) setResolvedScreen('DeliveryPendingApprovalScreen'); return;
            }
          } catch (_) {}
          if (alive) setResolvedScreen('DeliveryRiderHomeScreen'); return;
        }
        if (sTok && sUser) { if (alive) setResolvedScreen('RiderHomeScreen'); return; }
      } catch (_) {}
      if (alive) setResolvedScreen(IS_SINGLE_ROLE_APP ? getRoleLoginRoute() : 'RoleSelection');
    })();
    return () => { alive = false; };
  }, []);

  // 3. Background Admin Media Fetch (never blocks rendering)
  useEffect(() => {
    let alive = true;
    (async () => {
      const candidateHosts = Array.from(new Set(
        USE_CLOUD
          ? [CLOUD_URL]
          : [
              `http://${CENTRAL_IP}:${CENTRAL_PORT}`,
              `http://127.0.0.1:${CENTRAL_PORT}`,
              `http://10.0.2.2:${CENTRAL_PORT}`,
            ]
      ));

      for (const host of candidateHosts) {
        if (!alive) break;
        try {
          // 1. Single-role apps strictly show ONLY their dedicated Admin splash (zero shared/dummy fallback)
          if (IS_SINGLE_ROLE_APP) {
            const roleCtrl = new AbortController();
            const roleTmr = setTimeout(() => roleCtrl.abort(), USE_CLOUD ? 4500 : 2200);
            const roleSmRes = await fetch(`${host}/api/screen-media/${ROLE_SPLASH_SCREEN_ID}`, { signal: roleCtrl.signal }).catch(() => null);
            clearTimeout(roleTmr);
            if (roleSmRes && roleSmRes.ok && alive) {
              activeHost = host;
              const roleSmJson = await roleSmRes.json();
              const sc = roleSmJson?.screen;
              const isEnabled = sc && sc.isActive !== false && String(sc.displayMode || '').toUpperCase() !== 'NONE' && String(sc.currentMediaType || '').toUpperCase() !== 'NONE';
              const mode = String(sc?.displayMode || sc?.currentMediaType || '').toUpperCase();
              const roleTarget = isEnabled
                ? (
                    mode === 'LOTTIE'
                      ? (sc.lottieUrl || sc.mediaUrl || sc.imageUrl)
                      : (sc.imageUrl || sc.mediaUrl || sc.lottieUrl)
                  || '').trim()
                : '';
              await applyMedia(roleTarget);
              if (alive) setMediaCheckDone(true);
              return;
            }
            continue;
          }

          const ctrl = new AbortController();
          const timeout = setTimeout(() => ctrl.abort(), USE_CLOUD ? 8000 : 2000);
          const res = await fetch(`${host}/api/settings/splash`, { signal: ctrl.signal });
          clearTimeout(timeout);

          if (res.ok && alive) {
            activeHost = host;
            const json = await res.json();
            const splash = json?.splashScreen || json?.config || json?.data || {};
            const target = (splash.splashImage || splash.animationUrl || '').trim();
            if (target) {
              await applyMedia(target);
              if (alive) setMediaCheckDone(true);
              return;
            }
          }

          // Secondary check: Shared ScreenMedia SPLASH_SCREEN (Multivendor fallback only)
          const smRes = await fetch(`${host}/api/screen-media/SPLASH_SCREEN`);
          if (smRes.ok && alive) {
            activeHost = host;
            const smJson = await smRes.json();
            const sc = smJson?.screen;
            const smTarget = (
              sc?.currentMediaType === 'LOTTIE'
                ? (sc?.lottieUrl || sc?.mediaUrl || sc?.imageUrl)
                : (sc?.imageUrl || sc?.mediaUrl || sc?.lottieUrl)
            || '').trim();
            await applyMedia(smTarget);
            if (alive) setMediaCheckDone(true);
            return;
          }
        } catch (_) {}
      }
      if (alive) setMediaCheckDone(true);
    })();
    return () => { alive = false; };
  }, [applyMedia]);

  // 4. Silent CustomerHome Data Prewarm during 1.5s splash (0ms home paint)
  useEffect(() => {
    if (IS_SINGLE_ROLE_APP && APP_ROLE !== 'CUSTOMER') return;
    let mounted = true;
    const prewarmHome = async () => {
      try {
        restaurantDataService.preload().catch(() => {});
        const [bannerRes, smRes, catRes] = await Promise.all([
          api.get('/banner?target=USER&status=Active', { timeout: 3500 }).catch(() => null),
          api.get('/screen-media/CUSTOMER_HOME', { timeout: 3500 }).catch(() => null),
          api.get('/categories', { timeout: 3500 }).catch(() => null),
        ]);
        if (!mounted) return;

        // Cache CUSTOMER banners for RoleBannerCarousel
        const bannerList: any[] = [];
        const seen = new Set<string>();
        const rawBanners = Array.isArray(bannerRes?.data?.data) ? bannerRes.data.data : [];
        rawBanners
          .filter((b: any) => {
            const t = String(b?.target || 'USER').toUpperCase();
            return t === 'USER' || t === 'CUSTOMER' || t === 'HOME' || t === 'ALL' || !b?.target;
          })
          .sort((a: any, b: any) => Number(a?.order || 0) - Number(b?.order || 0))
          .forEach((b: any) => {
            const raw = String(b?.imageUrl || b?.mediaUrl || '').split('?')[0].trim();
            if (raw && !seen.has(raw)) {
              seen.add(raw);
              bannerList.push(b);
            }
          });
        const sm = smRes?.data?.screen;
        if (sm && sm.isActive !== false && String(sm.displayMode || '').toUpperCase() !== 'NONE') {
          const smRaw = String(sm.imageUrl || sm.mediaUrl || '').split('?')[0].trim();
          if (smRaw && !seen.has(smRaw)) {
            seen.add(smRaw);
            bannerList.unshift({
              id: `sm_img_${sm.screenId}`,
              mediaType: 'IMAGE',
              imageUrl: sm.imageUrl || sm.mediaUrl,
              mediaUrl: sm.mediaUrl || sm.imageUrl,
              title: sm.title || 'Banner',
              order: 0,
              updatedAt: sm.publishedAt || sm.updatedAt || '1',
            });
          }
        }
        if (bannerList.length > 0) {
          const top = bannerList.slice(0, 4);
          FastStorage.setItemSync('@cached_role_banners_USER', top, 30 * 60 * 1000);
          AsyncStorage.setItem('@cached_role_banners_USER', JSON.stringify(top)).catch(() => {});
          top.forEach((item) => {
            const u = resolveUploadUrl(item?.imageUrl || item?.mediaUrl);
            if (u && !u.startsWith('data:')) Image.prefetch(u).catch(() => {});
          });
        } else if (bannerRes || smRes) {
          FastStorage.removeItem('@cached_role_banners_USER');
          AsyncStorage.removeItem('@cached_role_banners_USER').catch(() => {});
        }

        // Cache categories
        if (catRes?.data?.success && Array.isArray(catRes.data.categories)) {
          const activeCats = catRes.data.categories.filter(
            (c: any) => c.isActive !== false && c.image && typeof c.image === 'string' && c.image.trim() !== ''
          );
          if (activeCats.length > 0) {
            const dynamicList = [
              { id: 'all', _id: 'all', name: 'All Services', icon: '⚡', isAll: true, isActive: true },
              ...activeCats.map((c: any) => ({
                id: c._id || c.id,
                _id: c._id || c.id,
                name: c.name,
                icon: c.icon || 'store',
                image: c.image || '',
                description: c.description || '',
                isActive: c.isActive !== false,
                subcategories: c.subcategories || [],
              })),
            ];
            FastStorage.setItemSync('@cached_customer_categories', dynamicList, 60 * 60 * 1000);
            AsyncStorage.setItem('@cached_customer_categories', JSON.stringify(dynamicList)).catch(() => {});
          }
        }
      } catch (_) {}
    };
    prewarmHome();
    return () => { mounted = false; };
  }, []);

  // 4. Background Real-time Socket.IO Sync (updates without reload)
  useEffect(() => {
    let socket: any = null;
    try {
      socket = io(SOCKET_URL, {
        transports: ['websocket', 'polling'],
        timeout: 3000,
      });

      const handleUpdate = (data: any) => {
        const target = (data?.splashImage || data?.mediaUrl || data?.animationUrl || '').trim();
        applyMedia(target);
      };

      if (!IS_SINGLE_ROLE_APP) {
        socket.on('splash_screen_updated', handleUpdate);
        socket.on('splash_updated', handleUpdate);
        socket.on('screen_media_splash_screen', handleUpdate);
      }
      socket.on('screen_media_updated', (data: any) => {
        const sid = String(data?.screenId || '').toUpperCase();
        const matchesThisApp = IS_SINGLE_ROLE_APP
          ? sid === ROLE_SPLASH_SCREEN_ID
          : (sid === ROLE_SPLASH_SCREEN_ID || sid === 'SPLASH_SCREEN');
        if (matchesThisApp) {
          const mode = String(data?.displayMode || data?.currentMediaType || '').toUpperCase();
          const isRemoved = data?.isActive === false || mode === 'NONE';
          const next = isRemoved
            ? ''
            : (mode === 'LOTTIE' ? (data?.lottieUrl || data?.mediaUrl || data?.imageUrl) : (data?.imageUrl || data?.mediaUrl || data?.lottieUrl || '')).trim();
          applyMedia(next);
        }
      });
    } catch (_) {}

    return () => {
      if (socket) socket.disconnect();
    };
  }, [applyMedia]);

  const navigateToTarget = useCallback((targetRoute?: string | null) => {
    if (hasNavigated.current) return;
    const routeName = targetRoute || resolvedScreen;
    if (!routeName) return;
    hasNavigated.current = true;
    if (navigation) {
      navigation.replace(routeName);
    }
  }, [navigation, resolvedScreen]);

  // 5. Show Admin Splash cleanly when present (1.5s); skip immediately when Admin has no splash uploaded (no dummy wait)
  useEffect(() => {
    if (!resolvedScreen) return;
    if (activeType !== 'idle') {
      const timer = setTimeout(() => {
        navigateToTarget(resolvedScreen);
      }, SPLASH_DURATION_MS);
      return () => clearTimeout(timer);
    }
    if (mediaCheckDone) {
      const quickTimer = setTimeout(() => {
        navigateToTarget(resolvedScreen);
      }, 80);
      return () => clearTimeout(quickTimer);
    }
    const maxWaitTimer = setTimeout(() => {
      navigateToTarget(resolvedScreen);
    }, 3500);
    return () => clearTimeout(maxWaitTimer);
  }, [resolvedScreen, activeType, mediaCheckDone, navigateToTarget]);

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* 1. Real Admin Animation (Crisp High-DPI canvas smoothing) */}
      {activeType === 'animation' && animJson ? (
        <LottieAnimation
          source={animJson}
          width="100%"
          height="100%"
          loop={true}
          autoPlay={true}
          renderer="canvas"
          preserveAspectRatio="xMidYMid slice"
          style={styles.fillAbsolute}
        />
      ) : null}

      {/* 2. Real Admin Image (Edge-to-edge fullscreen) */}
      {activeType === 'image' && imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={styles.fillAbsolute}
          resizeMode="cover"
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  fillAbsolute: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
});

export default NewSplashScreen;

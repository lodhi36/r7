import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL, REQUEST_TIMEOUT, SOCKET_URL, UPLOADS_URL, CONNECTION_INFO, CENTRAL_IP, CLOUD_URL, USE_CLOUD, USE_LOCALHOST, setDynamicServerUrl } from '../config/apiConfig';

// ============================================================
// CENTRALIZED AXIOS INSTANCE
// All API calls go through this instance.
// ============================================================

console.log(`[API] Mode: ${CONNECTION_INFO?.mode || 'LIVE'} | Active URL: ${CONNECTION_INFO?.activeUrl || BASE_URL}`);
const normalizedBaseUrl = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
setDynamicServerUrl(normalizedBaseUrl);

const api = axios.create({
  baseURL: normalizedBaseUrl,
  timeout: REQUEST_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Hydrate last locked working backend URL and probe fastest reachable local/LAN host immediately
const LOCAL_CANDIDATES = USE_CLOUD
  ? [`${CLOUD_URL}/api/`]
  : Array.from(new Set(
      USE_LOCALHOST
        ? ['http://127.0.0.1:5000/api/', normalizedBaseUrl, `http://${CENTRAL_IP}:5000/api/`]
        : [normalizedBaseUrl, `http://${CENTRAL_IP}:5000/api/`, 'http://127.0.0.1:5000/api/']
    ));

const probeFastestHost = async () => {
  if (USE_CLOUD) return;
  try {
    const saved = await AsyncStorage.getItem('LOCKED_WORKING_BACKEND_URL').catch(() => null);
    const preferSaved = USE_LOCALHOST
      ? Boolean(saved && saved.includes('127.0.0.1'))
      : Boolean(saved && saved.includes(CENTRAL_IP));
    if (preferSaved && saved) {
      api.defaults.baseURL = saved;
      setDynamicServerUrl(saved);
    }
    const winner = await new Promise<string | null>((resolve) => {
      let remaining = LOCAL_CANDIDATES.length;
      let settled = false;
      LOCAL_CANDIDATES.forEach((base) => {
        axios.get(`${base}health`, { timeout: 1500 }).then((r) => {
          if (!settled && r?.status === 200) {
            settled = true;
            resolve(base);
          }
        }).catch(() => { }).finally(() => {
          remaining -= 1;
          if (!settled && remaining <= 0) {
            resolve(null);
          }
        });
      });
    });
    if (winner) {
      api.defaults.baseURL = winner;
      setDynamicServerUrl(winner);
      AsyncStorage.setItem('LOCKED_WORKING_BACKEND_URL', winner).catch(() => { });
    }
  } catch (_) { }
};
probeFastestHost();

// In-Memory Token Cache to eliminate redundant AsyncStorage bridge latency on every request
let _cachedTokens: { [key: string]: string | null } = {};
let _cachedActiveRole: string | null = null;
let _lastAuthReadTime = 0;

export const clearApiCachedAuth = () => {
  _cachedTokens = {};
  _cachedActiveRole = null;
  _lastAuthReadTime = 0;
};

// ── REQUEST INTERCEPTOR ─────────────────────────────────────
const normalizeAppRole = (role?: string | null): string | null => {
  const r = (role || '').toString().trim().toLowerCase();
  if (!r) return null;
  if (['rider', 'delivery', 'delivery_partner', 'provider'].includes(r)) return 'rider';
  if (['supplier', 'seller_partner'].includes(r)) return 'supplier';
  if (['customer', 'user'].includes(r)) return 'customer';
  return r;
};

const decodeJwtRole = (token?: string | null): string | null => {
  try {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const part = token.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const atobFn = (globalThis as any)?.atob;
    const decoded = typeof atobFn === 'function' ? atobFn(padded) : '';
    if (!decoded) return null;
    const payload = JSON.parse(decoded);
    return normalizeAppRole(payload?.role);
  } catch {
    return null;
  }
};

// Automatically attach JWT token from memory cache or AsyncStorage to every request
api.interceptors.request.use(
  async (config) => {
    if (config.url && config.url.startsWith('/')) {
      config.url = config.url.substring(1);
    }
    try {
      const headerRoleRaw = (config.headers?.['X-Role'] || (config.headers as any)?.['x-role'])?.toString().toUpperCase();
      const expectedHeaderRole = normalizeAppRole(headerRoleRaw);
      const existingAuth = config.headers?.Authorization || (config.headers as any)?.authorization;
      let useExistingAuth = Boolean(
        existingAuth &&
        typeof existingAuth === 'string' &&
        existingAuth.startsWith('Bearer ') &&
        !existingAuth.includes('undefined') &&
        !existingAuth.includes('null')
      );

      if (useExistingAuth && expectedHeaderRole && expectedHeaderRole !== 'admin') {
        const existingJwtRole = decodeJwtRole(String(existingAuth).slice(7).trim());
        if (existingJwtRole && existingJwtRole !== 'admin' && existingJwtRole !== expectedHeaderRole) {
          useExistingAuth = false;
        }
      }

      if (useExistingAuth) {
        config.headers.Authorization = existingAuth;
      } else {
        const headerRole = headerRoleRaw;
        const now = Date.now();
        const isCacheFresh = (now - _lastAuthReadTime < 15000) && _cachedActiveRole !== null;

        let activeRole = headerRole || (isCacheFresh ? _cachedActiveRole : await AsyncStorage.getItem('activeRole'));
        if (!isCacheFresh && !headerRole) {
          _cachedActiveRole = activeRole;
        }

        let token: string | null = null;
        const roleKey = activeRole || 'USER';
        const expectedRole = normalizeAppRole(activeRole);
        const roleStorageKey =
          activeRole === 'SUPPLIER' ? 'supplierToken' :
          activeRole === 'DELIVERY' ? 'deliveryToken' :
          activeRole === 'CUSTOMER' ? 'customerToken' : null;

        if (isCacheFresh && _cachedTokens[roleKey]) {
          token = _cachedTokens[roleKey];
        } else {
          if (roleStorageKey) {
            token = await AsyncStorage.getItem(roleStorageKey);
          }
          if (!token && !headerRole) {
            token = await AsyncStorage.getItem('userToken');
          }
          _cachedTokens[roleKey] = token;
          _lastAuthReadTime = now;
        }

        if (token && expectedRole && expectedRole !== 'admin') {
          const jwtRole = decodeJwtRole(token);
          if (jwtRole && jwtRole !== 'admin' && jwtRole !== expectedRole) {
            // Auto-clean polluted cross-role token instead of sending a mismatched JWT
            if (roleStorageKey) {
              AsyncStorage.removeItem(roleStorageKey).catch(() => {});
            }
            delete _cachedTokens[roleKey];
            token = null;
            if (!headerRole) {
              const fallback = await AsyncStorage.getItem('userToken');
              const fallbackRole = decodeJwtRole(fallback);
              if (fallback && (!fallbackRole || fallbackRole === 'admin' || fallbackRole === expectedRole)) {
                token = fallback;
              }
            }
          }
        }

        if (activeRole) {
          config.headers['X-Role'] = activeRole.toLowerCase();
        }
        if (token && typeof token === 'string' && token.includes('.') && token !== 'jwt_token' && token !== 'undefined' && token !== 'null') {
          config.headers.Authorization = `Bearer ${token}`;
        } else {
          delete config.headers.Authorization;
        }
      }
    } catch (e) {
      // If AsyncStorage fails, continue without token
    }
    // Detailed logging
    const fullUrl = `${config.baseURL}${config.url}`;
    console.log(`\n--- [API Call] ---`);
    console.log(`Mode: ${CONNECTION_INFO.mode} (${CONNECTION_INFO.mode === 'USB' ? 'ADB Reverse / USB tunnel' : 'Wi-Fi LAN'})`);
    console.log(`Active URL: ${CONNECTION_INFO.activeUrl}`);
    console.log(`Port: ${CONNECTION_INFO.port}`);
    console.log(`Full request URL: ${fullUrl}`);
    console.log(`-------------------\n`);

    return config;
  },
  (error) => Promise.reject(error)
);

// ── RESPONSE INTERCEPTOR ────────────────────────────────────
// Normalize errors and automatically try USB/local fallback URLs if network fails
api.interceptors.response.use(
  (response) => {
    console.log(`[API Response] ${response.status} ${response.config.url}`);
    return response;
  },
  async (error) => {
    const config = error.config;
    console.log('[API Error] code:', error.code, '| message:', error.message);

    // Automatic Multi-Host Fallback Retry (Wi-Fi LAN IP <-> USB ADB Reverse <-> Emulator)
    if (!error.response && config && !config._retryAttempted) {
      config._retryAttempted = true;
      const currentNorm = (config.baseURL || '').replace(/\/+$/, '');
      const altCandidates = USE_CLOUD
        ? [`${CLOUD_URL}/api`]
        : USE_LOCALHOST
          ? [
            'http://127.0.0.1:5000/api',
            `http://${CENTRAL_IP}:5000/api`,
            'http://localhost:5000/api',
          ]
          : [
            `http://${CENTRAL_IP}:5000/api`,
            'http://127.0.0.1:5000/api',
            'http://localhost:5000/api',
          ];
      // Only keep distinct alternative URLs that are different from the failed one
      const altUrls = Array.from(new Set(altCandidates)).filter(u => u.replace(/\/+$/, '') !== currentNorm);

      // Try alternative reachable hosts FIRST (e.g. USB 127.0.0.1 <-> Wi-Fi LAN IP) so dead hosts never stall UI
      for (const altBaseUrl of altUrls) {
        if (!USE_CLOUD && altBaseUrl.includes('onrender.com')) continue;
        try {
          const targetUrl = altBaseUrl.endsWith('/') ? altBaseUrl : `${altBaseUrl}/`;
          console.log(`[API Fallback Auto-Connect] Trying: ${targetUrl}${config.url}`);
          const retryInstance = axios.create({
            baseURL: targetUrl,
            timeout: 4500,
            headers: config.headers,
          });
          const res = await retryInstance.request({
            method: config.method,
            url: config.url,
            data: config.data,
            params: config.params,
          });
          console.log(`✅ [API Connected & Locked] Successfully reached backend on ${targetUrl}`);
          // Lock working backend URL globally so every other screen connects instantly!
          api.defaults.baseURL = targetUrl;
          setDynamicServerUrl(targetUrl);
          if (USE_CLOUD || !targetUrl.includes('onrender.com')) {
            AsyncStorage.setItem('LOCKED_WORKING_BACKEND_URL', targetUrl).catch(() => { });
          }
          return res;
        } catch (e) { }
      }

      // If alternates also failed, briefly retry current baseURL once when idempotent
      const methodUpper = String(config.method || 'GET').toUpperCase();
      const hasRequestKey = Boolean(config.data?.requestId || config.data?.idempotencyKey || config.headers?.['Idempotency-Key']);
      if (methodUpper === 'GET' || hasRequestKey) {
        try {
          await new Promise<void>((r) => setTimeout(() => r(), 300));
          const retryRes = await axios.request({
            ...config,
            baseURL: config.baseURL || normalizedBaseUrl,
            timeout: 5000,
          });
          return retryRes;
        } catch (_) { }
      }
    }

    if (error.response && error.response.status === 401 && !config._retry) {
      if (config.url === 'auth/refresh' || config.url === 'auth/login' || config.url === 'auth/otp/login' || config.url === 'auth/register') {
        return Promise.reject(error);
      }

      config._retry = true;
      try {
        const storedActiveRole = ((await AsyncStorage.getItem('activeRole')) || '').toUpperCase();
        const reqHeaderRole = String(config.headers?.['X-Role'] || (config.headers as any)?.['x-role'] || '').toUpperCase();
        const targetRole = reqHeaderRole || storedActiveRole;

        let roleRefreshKey = 'refreshToken';
        let roleTokenKey = 'userToken';
        if (targetRole === 'DELIVERY' || targetRole === 'RIDER') {
          roleRefreshKey = 'deliveryRefreshToken';
          roleTokenKey = 'deliveryToken';
        } else if (targetRole === 'SUPPLIER') {
          roleRefreshKey = 'supplierRefreshToken';
          roleTokenKey = 'supplierToken';
        } else if (targetRole === 'CUSTOMER') {
          roleRefreshKey = 'customerRefreshToken';
          roleTokenKey = 'customerToken';
        }

        // If ROLE_SESSION_MISMATCH occurred, switch directly to the matching role's stored token if available
        if (error.response?.data?.code === 'ROLE_SESSION_MISMATCH' && roleTokenKey !== 'userToken') {
          const matchingRoleToken = await AsyncStorage.getItem(roleTokenKey);
          if (matchingRoleToken && matchingRoleToken.includes('.')) {
            clearApiCachedAuth();
            config.headers.Authorization = `Bearer ${matchingRoleToken}`;
            return api(config);
          }
        }

        const refreshToken =
          roleRefreshKey !== 'refreshToken'
            ? await AsyncStorage.getItem(roleRefreshKey)
            : await AsyncStorage.getItem('refreshToken');
        if (refreshToken && refreshToken !== 'undefined' && refreshToken !== 'null') {
          const activeBase = api.defaults.baseURL || normalizedBaseUrl;
          const refreshUrl = activeBase.endsWith('/') ? `${activeBase}auth/refresh` : `${activeBase}/auth/refresh`;
          const res = await axios.post(refreshUrl, { refreshToken });
          if (res.data && res.data.token) {
            if (roleTokenKey === 'userToken' || targetRole === storedActiveRole) {
              await AsyncStorage.setItem('userToken', res.data.token);
            }
            if (roleTokenKey !== 'userToken') {
              await AsyncStorage.setItem(roleTokenKey, res.data.token);
            }
            if (res.data.refreshToken) {
              await AsyncStorage.setItem(roleRefreshKey, res.data.refreshToken);
              if (roleRefreshKey === 'refreshToken' || targetRole === storedActiveRole) {
                await AsyncStorage.setItem('refreshToken', res.data.refreshToken);
              }
            }
            clearApiCachedAuth();
            config.headers.Authorization = `Bearer ${res.data.token}`;
            return api(config);
          }
        }
      } catch (refreshError) {
        // LIFETIME SESSION PERSISTENCE: NEVER delete tokens or auto-logout on transient 401 / refresh error!
        console.log('[API Refresh Note] Preserving persistent session despite refresh error');
      }
    }

    if (error.code === 'ECONNABORTED') {
      error.message = 'Request timed out. Please check network connection.';
    } else if (!error.response) {
      error.message = `Cannot reach server. Ensure backend (npm start) is running on port 5000.`;
    }
    return Promise.reject(error);
  }
);

export default api;
export { BASE_URL, SOCKET_URL, UPLOADS_URL };

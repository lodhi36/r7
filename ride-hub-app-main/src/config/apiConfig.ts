// ============================================================
// CENTRALIZED API CONFIGURATION - RIDE HUB
// ============================================================
// Live Production Backend: Render Cloud (24/7 online)
// Cloud URL: https://r4-r729.onrender.com
// ============================================================

export const USE_CLOUD = true; // true = connects to Render Cloud
export const CLOUD_URL = 'https://r4-r729.onrender.com';

// USB ADB Reverse (127.0.0.1:5000) or Local Network IP
export const USE_LOCALHOST = false;
export const CENTRAL_IP = '10.46.84.224'; // Current computer IP on the local network
export const CENTRAL_PORT = '5000';

// Ola Maps API Configuration (Centralized Single Source of Truth)
export const OLA_MAPS_API_KEY = 'mjtBVYBi8g7MxQMmZCa53QOYCq2beDxhHds9vANS';
export const OLA_MAPS_BASE_URL = 'https://api.olamaps.io';

// Connect using Render Cloud, Computer's Local IP, or USB adb reverse
export const LOCAL_URL = USE_CLOUD
  ? CLOUD_URL
  : (USE_LOCALHOST ? `http://127.0.0.1:${CENTRAL_PORT}` : `http://${CENTRAL_IP}:${CENTRAL_PORT}`);

// Base URL for all REST API calls
export const BASE_URL = `${LOCAL_URL}/api`;

// Centralized Categories API URL (Single Source of Truth)
export const CATEGORIES_API_URL = `${LOCAL_URL}/api/categories`;

// Socket.IO server URL
export const SOCKET_URL = LOCAL_URL;

// Request timeout (fast failover locally; longer only for cloud cold starts)
export const REQUEST_TIMEOUT = USE_CLOUD ? 35000 : 10000;

// LocationIQ & Mappls / MapmyIndia API Keys
export const MAPPLI_TOKEN = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjFkOGVjM2NlZTljODQyOWY5MTY2MTNkOGVmMzU2NGQ4IiwiaCI6Im11cm11cjY0In0=';
export const LOCATIONIQ_KEY = '11c8e94d2cb34945948b31fc14356b31';

// SPEC PART 1: ZERO DUMMY LOCATION POLICY
// Hardcoded dummy/fallback coordinates are strictly prohibited across the entire Ride Hub system.
export const MATCHING_RADIUS_KM = 4.0;

// OpenRouteService / OSRM Real Road Routing Endpoints
export const OSRM_ROUTING_URL = 'https://api.olamaps.io/routing/v1/directions';
export const OPENROUTESERVICE_ROUTING_URL = 'https://api.openrouteservice.org/v2/directions/driving-car';

// Uploads base URL for images
export const UPLOADS_URL = `${LOCAL_URL}/uploads`;

// Raw GitHub CDN for Instant High-Speed Media Delivery (Zero 404s, Global Caching)
export const CLOUD_UPLOADS_CDN = 'https://raw.githubusercontent.com/lodhi36/r4/main/uploads';

// Dynamic Server URL tracker (updated whenever active backend changes)
let _dynamicServerUrl: string = (LOCAL_URL || `http://127.0.0.1:${CENTRAL_PORT}`).replace(/\/api\/?$/, '').replace(/\/+$/, '');
const _serverUrlListeners = new Set<(url: string) => void>();

export const subscribeServerUrlChange = (listener: (url: string) => void): (() => void) => {
  _serverUrlListeners.add(listener);
  return () => {
    _serverUrlListeners.delete(listener);
  };
};

export const setDynamicServerUrl = (url: string) => {
  if (url && typeof url === 'string') {
    const next = url.replace(/\/api\/?$/, '').replace(/\/+$/, '');
    if (next && next !== _dynamicServerUrl) {
      _dynamicServerUrl = next;
      _serverUrlListeners.forEach((fn) => {
        try { fn(next); } catch (_) {}
      });
    } else {
      _dynamicServerUrl = next;
    }
  }
};

export const getDynamicServerUrl = (): string => {
  return _dynamicServerUrl || (LOCAL_URL || `http://127.0.0.1:${CENTRAL_PORT}`).replace(/\/api\/?$/, '').replace(/\/+$/, '');
};

// Unified Static Asset Resolver (Primary: active server host / Wi-Fi LAN IP, with cloud fallback)
export const resolveUploadUrl = (img?: string): string => {
  if (!img || typeof img !== 'string') return '';
  const trimmed = img.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return '';
  if (trimmed.startsWith('file://') || trimmed.startsWith('content://')) return '';

  const serverUrl = getDynamicServerUrl();

  // If URL already points to an older/alternative IP (e.g. http://10.xxx:5000/uploads/...), rewrite to active serverUrl
  if (/^https?:\/\/[^\/]+(:\d+)?\/(uploads|api)\//.test(trimmed)) {
    const cleanPath = trimmed.replace(/^https?:\/\/[^\/]+(:\d+)?\/(api\/)?(uploads\/)?/, '');
    if (USE_CLOUD || serverUrl.includes('onrender.com')) {
      return `${CLOUD_URL}/uploads/${cleanPath}`;
    }
    return `${serverUrl}/uploads/${cleanPath}`;
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const cleanPath = trimmed.replace(/^\/?(api\/)?(uploads\/)?/, '');

  if (USE_CLOUD || serverUrl.includes('onrender.com')) {
    return `${CLOUD_URL}/uploads/${cleanPath}`;
  }
  return `${serverUrl}/uploads/${cleanPath}`;
};

// Expose connection metadata
export const CONNECTION_INFO = {
  mode: USE_CLOUD ? 'CLOUD (Render)' : (USE_LOCALHOST ? 'USB' : 'CENTRALIZED'),
  activeUrl: LOCAL_URL,
  categoriesUrl: CATEGORIES_API_URL,
  port: USE_CLOUD ? '443 (HTTPS)' : CENTRAL_PORT,
  ip: USE_CLOUD ? 'r4-r729.onrender.com' : CENTRAL_IP,
};
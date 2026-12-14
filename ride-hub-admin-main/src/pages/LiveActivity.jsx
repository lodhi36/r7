import { createSignal, createMemo, createEffect, onMount, onCleanup, For, Show } from 'solid-js';
import { useSearchParams } from '@solidjs/router';
import {
  MapPin, 
  Navigation, 
  Wifi, 
  Map as MapIcon, 
  RefreshCw, 
  Radio, 
  Search, 
  Filter, 
  Clock, 
  X, 
  Compass, 
  DollarSign,
  Package,
  Store,
  Phone,
  ShoppingBag,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  FileText,
  Layers,
  Sparkles,
  Bike,
  UserCheck,
  Download,
  Check,
  ChevronRight,
  TrendingUp,
  Percent,
  Video,
  Trash2,
  ShieldAlert
} from 'lucide-solid';
import api, { SERVER_BASE_URL, getUploadUrl } from '../services/api';
import { adminOrders, adminOrdersLoaded, fetchOrdersCached, updateAdminOrderStatus } from '../services/adminStore';
import { io } from 'socket.io-client';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet marker icon paths in Vite builds
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Three distinct transparent markers
const createRealisticBikeIcon = (riderName = 'Rider') => L.divIcon({
  className: 'custom-rider-bike-marker',
  html: `
    <div style="background: transparent !important; border: none !important; box-shadow: none !important; position: relative; width: 48px; height: 48px; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; top: -26px; left: 50%; transform: translateX(-50%); background: #1e293b; color: #ffffff; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 9999px; white-space: nowrap; border: 1px solid #3b82f6; box-shadow: 0 4px 10px rgba(0,0,0,0.25);">
        🏍️ ${riderName}
      </div>
      <div style="position: absolute; width: 44px; height: 44px; border-radius: 50%; background: rgba(59, 130, 246, 0.2); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
      <img src="/icons/bike.png" style="width: 44px; height: 44px; object-fit: contain; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.35)); position: relative; z-index: 2;" alt="${riderName}" />
    </div>
  `,
  iconSize: [48, 48],
  iconAnchor: [24, 24]
});

const createCustomerIcon = (customerName = 'Customer') => L.divIcon({
  className: 'custom-customer-marker',
  html: `
    <div style="background: transparent !important; border: none !important; box-shadow: none !important; position: relative; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; top: -26px; left: 50%; transform: translateX(-50%); background: #047857; color: #ffffff; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 9999px; white-space: nowrap; border: 1px solid #10b981; box-shadow: 0 4px 10px rgba(0,0,0,0.25);">
        🏠 ${customerName}
      </div>
      <div style="position: absolute; width: 40px; height: 40px; border-radius: 50%; background: rgba(16, 185, 129, 0.2); animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
      <img src="/icons/customer.png" style="width: 40px; height: 40px; object-fit: contain; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3)); position: relative; z-index: 2;" alt="${customerName}" onError="this.src='/icons/rider.png'" />
    </div>
  `,
  iconSize: [44, 44],
  iconAnchor: [22, 22]
});

const createStoreIcon = (storeName = 'Store', isOnline = false) => L.divIcon({
  className: 'custom-store-pin-marker',
  html: `
    <div style="background: transparent !important; border: none !important; box-shadow: none !important; position: relative; width: 44px; height: 50px; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; top: -24px; left: 50%; transform: translateX(-50%); background: ${isOnline ? '#047857' : '#475569'}; color: #ffffff; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 9999px; white-space: nowrap; border: 1px solid ${isOnline ? '#10b981' : '#94a3b8'}; box-shadow: 0 4px 10px rgba(0,0,0,0.25);">
        🏪 ${storeName} • ${isOnline ? 'ONLINE' : 'OFFLINE'}
      </div>
      <svg width="40" height="48" viewBox="0 0 38 48" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 4px 10px ${isOnline ? 'rgba(16, 185, 129, 0.45)' : 'rgba(100, 116, 139, 0.45)'});">
        <path d="M19 1C9.05888 1 1 9.05888 1 19C1 31.8 19 47 19 47C19 47 37 31.8 37 19C37 9.05888 28.9411 1 19 1Z" fill="${isOnline ? '#10B981' : '#64748B'}" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="19" cy="19" r="10" fill="#FFFFFF"/>
        <text x="19" y="24" text-anchor="middle" font-size="13" font-weight="900" fill="${isOnline ? '#047857' : '#475569'}">🏪</text>
      </svg>
    </div>
  `,
  iconSize: [44, 50],
  iconAnchor: [22, 48]
});

const LiveActivity = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = createSignal(searchParams.tab || 'orders');

  createEffect(() => {
    const t = searchParams.tab;
    if (t && ['orders', 'map', 'supplier_search'].includes(t)) {
      setActiveTab(t);
    }
  });

  // Role section: 'all' | 'customer' | 'supplier' | 'rider'
  const [orderRoleSection, setOrderRoleSection] = createSignal('all');
  
  // Status sub-filter: 'all' | 'completed' | 'cancelled'
  const [orderStatusSubFilter, setOrderStatusSubFilter] = createSignal('all');

  // Cancellation actor filter: 'all' | 'customer' | 'supplier' | 'rider'
  const [cancellationActorFilter, setCancellationActorFilter] = createSignal('all');

  // Date range filter
  const [dateRangeFilter, setDateRangeFilter] = createSignal('all');
  const [customStartDate, setCustomStartDate] = createSignal('');
  const [customEndDate, setCustomEndDate] = createSignal('');

  // Orders Search & State
  const [orderSearchText, setOrderSearchText] = createSignal('');
  const [ordersMaster, setOrdersMaster] = createSignal(adminOrders());
  const [ordersLoading, setOrdersLoading] = createSignal(!adminOrdersLoaded());

  // Chronological timeline modal
  const [selectedOrderDetails, setSelectedOrderDetails] = createSignal(null);

  // Map & GPS Tracking state
  let mapContainerRef;
  let mapInstance = null;
  const riderMarkers = {};
  const bookingMarkers = {};
  const storeMarkers = {};

  const [onlineRiders, setOnlineRiders] = createSignal([]);
  const [activeBookings, setActiveBookings] = createSignal([]);
  const [registeredStores, setRegisteredStores] = createSignal([]);

  // Supplier phone search state
  const [searchPhoneInput, setSearchPhoneInput] = createSignal('');
  const [supplierSearchResult, setSupplierSearchResult] = createSignal(null);
  const [supplierSearching, setSupplierSearching] = createSignal(false);
  const [supplierSearchError, setSupplierSearchError] = createSignal('');
  const [supplierDisambiguationList, setSupplierDisambiguationList] = createSignal([]);

  const getCancellationActor = (order) => {
    if (!order) return 'UNKNOWN';
    const cb = String(order.cancelledBy || '').toUpperCase();
    if (cb === 'CUSTOMER' || cb === 'USER') return 'CUSTOMER';
    if (cb === 'RIDER' || cb === 'DRIVER' || cb === 'DELIVERY_PARTNER') return 'RIDER';
    if (['STORE', 'SUPPLIER', 'RESTAURANT', 'PROVIDER', 'MERCHANT'].includes(cb)) return 'SUPPLIER';
    
    const reason = String(order.cancellationReason || order.restaurantCancellationFault || '').toLowerCase();
    if (reason.includes('rider') || reason.includes('driver')) return 'RIDER';
    if (reason.includes('restaurant') || reason.includes('store') || reason.includes('item unavailable')) return 'SUPPLIER';
    if (reason.includes('customer') || reason.includes('changed mind') || reason.includes('wrong address')) return 'CUSTOMER';

    return order.restaurantPenaltyAmount > 0 ? 'SUPPLIER' : 'CUSTOMER';
  };

  const fetchOrdersMaster = async (force = false) => {
    try {
      if (!adminOrdersLoaded() || force) {
        setOrdersLoading(true);
      }
      const data = await fetchOrdersCached(force);
      setOrdersMaster(data || []);
    } catch (err) {
      console.error('Error fetching orders:', err);
    } finally {
      setOrdersLoading(false);
    }
  };

  const isStoreOnlineFlag = (st) => {
    if (!st) return false;
    return (st.restaurant_status === 'online' && st.isOnline !== false) || (st.isOnline === true && st.restaurant_status !== 'offline');
  };

  const fetchRegisteredStoresForMap = async () => {
    try {
      const res = await api.get(`/admin/users?t=${Date.now()}`);
      const allUsers = res.data?.users || [];
      const stores = allUsers.filter((u) => {
        const r = String(u.role || '').toLowerCase();
        return r === 'supplier' || r === 'restaurant' || r === 'seller_partner' || r === 'store' || r === 'merchant' || Boolean(u.restaurantName);
      });
      setRegisteredStores(stores);
    } catch (err) {
      console.error('Error fetching stores for map', err);
    }
  };

  onMount(() => {
    if (adminOrdersLoaded()) {
      setOrdersMaster(adminOrders());
      setOrdersLoading(false);
    }
    fetchOrdersMaster(false);

    const socket = io(SERVER_BASE_URL, {
      transports: ['websocket', 'polling']
    });

    socket.on('connect', () => {
      socket.emit('join_admin_tracking');
      socket.emit('join_room', 'admin_tracking');
    });

    socket.on('initial_admin_data', (data) => {
      const { onlineRiders: rList = [], pendingRides: bList = [] } = data || {};
      setOnlineRiders(rList);
      setActiveBookings(bList);
    });

    socket.on('rider_online_admin', (rider) => {
      setOnlineRiders(prev => {
        const filtered = prev.filter(r => r.riderId !== rider.riderId);
        return [...filtered, rider];
      });
    });

    socket.on('rider_offline_admin', (data) => {
      const targetId = data?.riderId || data?.userId || data?._id;
      setOnlineRiders(prev => prev.filter(r => r.riderId !== targetId && r._id !== targetId));
    });

    socket.on('rider_location_update_admin', (data) => {
      const { riderId, latitude, longitude, location } = data;
      const lat = Number(location?.latitude || latitude);
      const lon = Number(location?.longitude || longitude);
      if (isNaN(lat) || isNaN(lon)) return;

      setOnlineRiders(prev => prev.map(r => {
        if (r.riderId === riderId) {
          return {
            ...r,
            location: { latitude: lat, longitude: lon },
            lastLocationUpdate: new Date()
          };
        }
        return r;
      }));

      if (riderMarkers[riderId]) {
        riderMarkers[riderId].setLatLng([lat, lon]);
      }
    });

    socket.on('new_order_admin', (newOrder) => {
      setOrdersMaster(prev => [newOrder, ...prev.filter(o => o.bookingId !== newOrder.bookingId)]);
    });

    const handleAdminOrderUpdate = (updatedOrder) => {
      if (!updatedOrder) return;
      const bId = updatedOrder.bookingId || updatedOrder.rideId || updatedOrder._id || updatedOrder.id;
      updateAdminOrderStatus(bId, updatedOrder);
      setOrdersMaster(prev => prev.map(o => {
        if (o.bookingId === bId || o.rideId === bId || o._id === bId || o.id === bId) {
          return { ...o, ...updatedOrder };
        }
        return o;
      }));
      setActiveBookings(prev => {
        const isCancelled = String(updatedOrder.status || '').toUpperCase().includes('CANCEL');
        if (isCancelled) {
          return prev.filter(b => b.bookingId !== bId && b._id !== bId);
        }
        return prev.map(b => (b.bookingId === bId || b._id === bId) ? { ...b, ...updatedOrder } : b);
      });
    };

    const handleMapStoreStatus = (data, explicitOnline) => {
      const sId = String(data?.supplierId || data?.restaurantId || data?.storeId || data?.userId || data?._id || '');
      if (!sId) return;
      const rawStatus = String(data?.restaurant_status || data?.status || '').toLowerCase();
      const nextOnline = explicitOnline !== undefined
        ? explicitOnline
        : (data?.isOnline !== undefined ? Boolean(data.isOnline) : rawStatus === 'online');
      setRegisteredStores((prev) => prev.map((st) => (
        String(st._id) === sId || String(st.partnerId || '') === sId
          ? { ...st, isOnline: nextOnline, restaurant_status: nextOnline ? 'online' : 'offline' }
          : st
      )));
    };

    socket.on('order_status_update', handleAdminOrderUpdate);
    socket.on('order_status_updated', handleAdminOrderUpdate);
    socket.on('order_cancelled', handleAdminOrderUpdate);
    socket.on('admin_order_cancelled', handleAdminOrderUpdate);
    socket.on('ADMIN_ORDER_UPDATED', handleAdminOrderUpdate);
    socket.on('supplier_status_admin', (d) => handleMapStoreStatus(d));
    socket.on('RESTAURANT_UPDATED', (d) => handleMapStoreStatus(d));
    socket.on('supplier_status_changed', (d) => handleMapStoreStatus(d));
    socket.on('restaurant_status_changed', (d) => handleMapStoreStatus(d));
    socket.on('restaurant_status_updated', (d) => handleMapStoreStatus(d));
    socket.on('SUPPLIER_ONLINE', (d) => handleMapStoreStatus(d, true));
    socket.on('SUPPLIER_OFFLINE', (d) => handleMapStoreStatus(d, false));

    const mapStorePoll = setInterval(() => {
      if (activeTab() === 'map') {
        fetchRegisteredStoresForMap();
      }
    }, 10000);

    onCleanup(() => {
      clearInterval(mapStorePoll);
      socket.disconnect();
    });
  });

  // Initialize and manage Leaflet map
  createEffect(() => {
    if (activeTab() === 'map' && mapContainerRef) {
      if (!mapInstance) {
        mapInstance = L.map(mapContainerRef).setView([23.2505, 77.4065], 13);
        const olaKey = import.meta.env.VITE_OLA_MAPS_API_KEY || 'mjtBVYBi8g7MxQMmZCa53QOYCq2beDxhHds9vANS';
        const olaTileUrl = `https://api.olamaps.io/tiles/raster/v1/{z}/{x}/{y}.png?api_key=${olaKey}`;
        if (typeof L.maplibreGL === 'function') {
          L.maplibreGL({
            style: 'https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json?api_key=' + olaKey,
            attribution: '© Ola Maps'
          }).addTo(mapInstance);
        }

        fetchRegisteredStoresForMap();
      }
    } else {
      if (mapInstance) {
        Object.keys(storeMarkers).forEach((k) => delete storeMarkers[k]);
        Object.keys(riderMarkers).forEach((k) => delete riderMarkers[k]);
        Object.keys(bookingMarkers).forEach((k) => delete bookingMarkers[k]);
        mapInstance.remove();
        mapInstance = null;
      }
    }
  });

  // Sync riders, stores, and bookings on map
  createEffect(() => {
    if (activeTab() === 'map' && mapInstance) {
      const riders = onlineRiders();
      const bookings = activeBookings();
      const stores = registeredStores();

      stores.forEach(st => {
        const sLat = Number(st.latitude || st.businessLatitude || st.locationCoords?.latitude);
        const sLon = Number(st.longitude || st.businessLongitude || st.locationCoords?.longitude);
        if (sLat > 0 && sLon > 0) {
          const isOnline = isStoreOnlineFlag(st);
          const sName = st.restaurantName || st.name || 'Store';
          const popupHtml = `
            <div style="font-family:sans-serif; min-width: 165px;">
              <b style="color: ${isOnline ? '#047857' : '#475569'}; font-size: 13px;">🏪 ${sName}</b><br/>
              <span style="display:inline-block; margin: 3px 0; padding: 1px 6px; border-radius: 9999px; font-size: 10px; font-weight: 800; background: ${isOnline ? '#d1fae5' : '#f1f5f9'}; color: ${isOnline ? '#047857' : '#475569'};">● ${isOnline ? 'ONLINE' : 'OFFLINE'}</span><br/>
              <span style="font-size: 11px; color: #475569;">${st.businessAddress || st.address || 'Verified Store Location'}</span><br/>
              <span style="font-size: 10px; font-family: monospace; color: #2563eb;">Lat: ${sLat.toFixed(4)}, Lon: ${sLon.toFixed(4)}</span>
            </div>
          `;
          if (storeMarkers[st._id]) {
            storeMarkers[st._id].setLatLng([sLat, sLon]);
            storeMarkers[st._id].setIcon(createStoreIcon(sName, isOnline));
            storeMarkers[st._id].setPopupContent(popupHtml);
          } else {
            const marker = L.marker([sLat, sLon], {
              icon: createStoreIcon(sName, isOnline)
            }).addTo(mapInstance);
            marker.bindPopup(popupHtml);
            storeMarkers[st._id] = marker;
          }
        }
      });

      riders.forEach(rider => {
        const rLat = Number(rider.location?.latitude);
        const rLon = Number(rider.location?.longitude);
        if (rLat > 0 && rLon > 0) {
          const lastSeen = rider.lastLocationUpdate ? new Date(rider.lastLocationUpdate).toLocaleTimeString() : 'Live';
          if (riderMarkers[rider.riderId]) {
            riderMarkers[rider.riderId].setLatLng([rLat, rLon]);
          } else {
            const marker = L.marker([rLat, rLon], {
              icon: createRealisticBikeIcon(rider.name || 'Rider')
            }).addTo(mapInstance);

            marker.bindPopup(`
              <div style="font-family:sans-serif; min-width: 150px;">
                <b style="color: #1e3a8a; font-size: 13px;">🏍️ ${rider.name || 'Rider'}</b><br/>
                <span style="font-size: 11px; color: #475569;">Phone: ${rider.phone || rider.phoneNumber || 'N/A'}</span><br/>
                <span style="font-size: 10px; color: #10b981; font-weight: bold;">Status: Online (Active GPS)</span><br/>
                <span style="font-size: 10px; color: #64748b;">Last Updated: ${lastSeen}</span>
              </div>
            `);
            riderMarkers[rider.riderId] = marker;
          }
        }
      });

      bookings.forEach(booking => {
        const cLat = Number(booking.pickupLatitude || booking.deliveryLatitude);
        const cLon = Number(booking.pickupLongitude || booking.deliveryLongitude);
        if (cLat > 0 && cLon > 0) {
          const bId = booking.rideId || booking.bookingId;
          if (!bookingMarkers[bId]) {
            const marker = L.marker([cLat, cLon], {
              icon: createCustomerIcon(booking.customerName || 'Customer')
            }).addTo(mapInstance);

            marker.bindPopup(`
              <div style="font-family:sans-serif; min-width: 150px;">
                <b style="color: #047857; font-size: 13px;">🏠 ${booking.customerName || 'Customer'}</b><br/>
                <span style="font-size: 11px; color: #475569;">${booking.pickupAddress || booking.deliveryAddress || 'Delivery Location'}</span><br/>
                <span style="font-size: 10px; color: #b45309; font-weight: bold;">Order #${String(bId).slice(-6).toUpperCase()}</span>
              </div>
            `);
            bookingMarkers[bId] = marker;
          }
        }
      });
    }
  });

  onCleanup(() => {
    if (mapInstance) {
      mapInstance.remove();
      mapInstance = null;
    }
  });

  const matchesDateRange = (dateStr) => {
    const f = dateRangeFilter();
    if (!dateStr || f === 'all') return true;
    const date = new Date(dateStr);
    const now = new Date();

    if (f === 'today') return date.toDateString() === now.toDateString();
    if (f === 'yesterday') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      return date.toDateString() === y.toDateString();
    }
    if (f === '7days') {
      const past = new Date();
      past.setDate(past.getDate() - 7);
      return date >= past;
    }
    if (f === '30days') {
      const past = new Date();
      past.setDate(past.getDate() - 30);
      return date >= past;
    }
    if (f === 'this_month') {
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    }
    if (f === 'custom') {
      const start = customStartDate();
      const end = customEndDate();
      if (start && new Date(start) > date) return false;
      if (end && new Date(end + 'T23:59:59') < date) return false;
      return true;
    }
    return true;
  };

  const stats = createMemo(() => {
    const orders = ordersMaster();
    const isCancelled = (o) => String(o.status || '').toUpperCase().includes('CANCEL');
    const isCompleted = (o) => ['COMPLETED', 'DELIVERED', 'SERVICE_COMPLETED'].includes(String(o.status || '').toUpperCase());

    const now = new Date();
    const isToday = (o) => new Date(o.createdAt || o.updatedAt).toDateString() === now.toDateString();
    const isThisMonth = (o) => {
      const d = new Date(o.createdAt || o.updatedAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    };

    const customerCancelled = orders.filter(o => isCancelled(o) && getCancellationActor(o) === 'CUSTOMER');
    const supplierCancelled = orders.filter(o => isCancelled(o) && getCancellationActor(o) === 'SUPPLIER');
    const riderCancelled = orders.filter(o => isCancelled(o) && getCancellationActor(o) === 'RIDER');

    const customerCompleted = orders.filter(o => isCompleted(o));
    const supplierCompleted = orders.filter(o => isCompleted(o) && Boolean(o.restaurantName || o.restaurantId));
    const riderCompleted = orders.filter(o => isCompleted(o) && Boolean(o.providerName || o.riderId));

    return {
      customer: {
        totalCancelled: customerCancelled.length,
        todayCancelled: customerCancelled.filter(isToday).length,
        monthlyCancelled: customerCancelled.filter(isThisMonth).length,
        totalCompleted: customerCompleted.length,
      },
      supplier: {
        totalCancelled: supplierCancelled.length,
        todayCancelled: supplierCancelled.filter(isToday).length,
        monthlyCancelled: supplierCancelled.filter(isThisMonth).length,
        totalCompleted: supplierCompleted.length,
      },
      rider: {
        totalCancelled: riderCancelled.length,
        todayCancelled: riderCancelled.filter(isToday).length,
        monthlyCancelled: riderCancelled.filter(isThisMonth).length,
        totalCompleted: riderCompleted.length,
      },
      overall: {
        totalOrders: orders.length,
        totalCancelled: orders.filter(isCancelled).length,
        totalCompleted: orders.filter(isCompleted).length,
      }
    };
  });

  const filteredOrders = createMemo(() => {
    const roleSec = orderRoleSection();
    const stSub = orderStatusSubFilter();
    const actorF = cancellationActorFilter();
    const q = orderSearchText().toLowerCase().trim();

    return ordersMaster().filter(order => {
      const st = String(order.status || '').toUpperCase();
      const isCompleted = ['COMPLETED', 'DELIVERED', 'SERVICE_COMPLETED'].includes(st);
      const isCancelled = st.includes('CANCEL');
      const actor = getCancellationActor(order);

      // 1. Role Section Filter
      if (roleSec === 'customer') {
        if (!order.customerName && !order.customerId && !order.customerPhone) return false;
      } else if (roleSec === 'supplier') {
        if (!order.restaurantName && !order.restaurantId && !order.supplierId) return false;
      } else if (roleSec === 'rider') {
        if (!order.providerName && !order.riderId && !order.providerPhone) return false;
      }

      // 2. Status Sub-filter
      if (stSub === 'completed' && !isCompleted) return false;
      if (stSub === 'cancelled') {
        if (!isCancelled) return false;
        if (actorF === 'customer' && actor !== 'CUSTOMER') return false;
        if (actorF === 'supplier' && actor !== 'SUPPLIER') return false;
        if (actorF === 'rider' && actor !== 'RIDER') return false;
      }

      // 3. Date Range
      if (!matchesDateRange(order.createdAt)) return false;

      // 4. Text Search
      if (q) {
        const idMatch = String(order.bookingId || order.rideId || order._id || '').toLowerCase().includes(q);
        const custMatch = (order.customerName || '').toLowerCase().includes(q);
        const storeMatch = (order.restaurantName || order.serviceName || '').toLowerCase().includes(q);
        const riderMatch = (order.providerName || order.riderName || '').toLowerCase().includes(q);
        const phoneMatch = String(order.customerPhone || order.providerPhone || '').includes(q);
        if (!idMatch && !custMatch && !storeMatch && !riderMatch && !phoneMatch) return false;
      }

      return true;
    });
  });

  const exportOrdersCSV = () => {
    const list = filteredOrders();
    if (list.length === 0) {
      alert('No orders to export.');
      return;
    }
    const headers = ['Order ID', 'Date', 'Customer Name', 'Customer Phone', 'Store Name', 'Rider Name', 'Amount', 'Status', 'Cancelled By', 'Cancellation Reason'];
    const rows = list.map(o => [
      `"${o.bookingId || o.rideId || o._id}"`,
      `"${new Date(o.createdAt).toLocaleString('en-IN')}"`,
      `"${(o.customerName || '').replace(/"/g, '""')}"`,
      `"${o.customerPhone || ''}"`,
      `"${(o.restaurantName || '').replace(/"/g, '""')}"`,
      `"${(o.providerName || '').replace(/"/g, '""')}"`,
      `"${o.price || 0}"`,
      `"${o.status}"`,
      `"${getCancellationActor(o)}"`,
      `"${(o.cancellationReason || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.href = encodeURI(csvContent);
    link.download = `ridehub_orders_${orderRoleSection()}_${orderStatusSubFilter()}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  const handleSupplierSearch = async (phoneToSearch) => {
    const queryPhone = phoneToSearch || searchPhoneInput();
    if (!queryPhone || !String(queryPhone).trim()) {
      setSupplierSearchError('Please enter a supplier contact number or user ID.');
      return;
    }

    try {
      setSupplierSearching(true);
      setSupplierSearchError('');
      setSupplierSearchResult(null);
      setSupplierDisambiguationList([]);

      const res = await api.get(`/admin/supplier-search?phone=${encodeURIComponent(queryPhone.trim())}`);
      if (res.data?.success) {
        if (res.data.disambiguation) {
          setSupplierDisambiguationList(res.data.matches || []);
        } else {
          setSupplierSearchResult(res.data);
        }
      } else {
        setSupplierSearchError(res.data?.message || 'No registered supplier found.');
      }
    } catch (err) {
      setSupplierSearchError(err.response?.data?.message || 'Error executing supplier lookup.');
    } finally {
      setSupplierSearching(false);
    }
  };

  const calculateStageDelta = (currentTimestamp, previousTimestamp) => {
    if (!currentTimestamp || !previousTimestamp) return null;
    const diffMs = Math.max(0, new Date(currentTimestamp) - new Date(previousTimestamp));
    const mins = Math.floor(diffMs / 60000);
    const secs = Math.floor((diffMs % 60000) / 1000);
    if (mins > 0) return `+${mins}m ${secs}s`;
    return `+${secs}s`;
  };

  return (
    <div class="space-y-6 animate-fade-in max-w-7xl mx-auto pb-16">
      {/* TOP HEADER & TAB SWITCHER */}
      <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-black text-slate-900 flex items-center gap-2.5">
            <Radio class="text-rose-500 animate-pulse" size={24} />
            <span>Live Dispatch Map & Order Lifecycles</span>
          </h1>
          <p class="text-xs text-slate-500 font-medium mt-0.5">
            Real-time GPS tracking map, role-segregated order history, cancellation statistics, and timeline inspection.
          </p>
        </div>

        {/* Tab Buttons */}
        <div class="bg-slate-100 p-1.5 rounded-2xl flex flex-wrap gap-1 shadow-inner self-start sm:self-center">
          <For each={[
            { id: 'orders', label: 'Orders & Lifecycles', icon: Package, badge: () => filteredOrders().length },
            { id: 'map', label: 'Live GPS Tracking Map', icon: MapIcon, badge: () => onlineRiders().length },
            { id: 'supplier_search', label: 'Supplier Phone Search', icon: Phone },
          ]}>
            {(tab) => {
              const Icon = tab.icon;
              const isActive = () => activeTab() === tab.id;
              return (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearchParams({ tab: tab.id });
                  }}
                  class={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                    isActive()
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 scale-[1.02]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <Icon size={14} class={isActive() ? 'text-white' : 'text-slate-500'} />
                  <span>{tab.label}</span>
                  <Show when={tab.badge !== undefined}>
                    <span class={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      isActive() ? 'bg-white text-blue-700' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {tab.badge()}
                    </span>
                  </Show>
                </button>
              );
            }}
          </For>
        </div>
      </div>

      {/* TAB 1: ROLE-WISE ORDER HISTORY & SEPARATE CANCELLATION STATS */}
      <Show when={activeTab() === 'orders'}>
        <div class="space-y-6">
          {/* SEPARATE CANCELLATION & COMPLETION STATISTICS */}
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1. Customer Performance Card */}
            <div class="glass-panel p-5 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-3">
              <div class="flex items-center justify-between pb-2 border-b border-slate-100">
                <span class="text-xs font-black text-slate-800 flex items-center gap-2">
                  <UserCheck size={16} class="text-emerald-600" /> Customer Orders
                </span>
                <span class="text-[10px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  {stats().customer.totalCompleted} Completed
                </span>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center text-xs">
                <div class="p-2 bg-rose-50 rounded-xl border border-rose-100">
                  <span class="text-[10px] uppercase font-bold text-rose-700">Total Cancelled</span>
                  <p class="font-black text-rose-800 text-sm mt-0.5">{stats().customer.totalCancelled}</p>
                </div>
                <div class="p-2 bg-rose-50/60 rounded-xl border border-rose-100">
                  <span class="text-[10px] uppercase font-bold text-rose-700">Today</span>
                  <p class="font-black text-rose-800 text-sm mt-0.5">{stats().customer.todayCancelled}</p>
                </div>
                <div class="p-2 bg-rose-50/60 rounded-xl border border-rose-100">
                  <span class="text-[10px] uppercase font-bold text-rose-700">Monthly</span>
                  <p class="font-black text-rose-800 text-sm mt-0.5">{stats().customer.monthlyCancelled}</p>
                </div>
              </div>
            </div>

            {/* 2. Supplier Performance Card */}
            <div class="glass-panel p-5 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-3">
              <div class="flex items-center justify-between pb-2 border-b border-slate-100">
                <span class="text-xs font-black text-slate-800 flex items-center gap-2">
                  <Store size={16} class="text-amber-600" /> Supplier Orders
                </span>
                <span class="text-[10px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  {stats().supplier.totalCompleted} Completed
                </span>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center text-xs">
                <div class="p-2 bg-amber-50 rounded-xl border border-amber-100">
                  <span class="text-[10px] uppercase font-bold text-amber-700">Total Cancelled</span>
                  <p class="font-black text-amber-800 text-sm mt-0.5">{stats().supplier.totalCancelled}</p>
                </div>
                <div class="p-2 bg-amber-50/60 rounded-xl border border-amber-100">
                  <span class="text-[10px] uppercase font-bold text-amber-700">Today</span>
                  <p class="font-black text-amber-800 text-sm mt-0.5">{stats().supplier.todayCancelled}</p>
                </div>
                <div class="p-2 bg-amber-50/60 rounded-xl border border-amber-100">
                  <span class="text-[10px] uppercase font-bold text-amber-700">Monthly</span>
                  <p class="font-black text-amber-800 text-sm mt-0.5">{stats().supplier.monthlyCancelled}</p>
                </div>
              </div>
            </div>

            {/* 3. Rider Performance Card */}
            <div class="glass-panel p-5 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-3">
              <div class="flex items-center justify-between pb-2 border-b border-slate-100">
                <span class="text-xs font-black text-slate-800 flex items-center gap-2">
                  <Bike size={16} class="text-blue-600" /> Delivery Partner Orders
                </span>
                <span class="text-[10px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                  {stats().rider.totalCompleted} Completed
                </span>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center text-xs">
                <div class="p-2 bg-blue-50 rounded-xl border border-blue-100">
                  <span class="text-[10px] uppercase font-bold text-blue-700">Total Cancelled</span>
                  <p class="font-black text-blue-800 text-sm mt-0.5">{stats().rider.totalCancelled}</p>
                </div>
                <div class="p-2 bg-blue-50/60 rounded-xl border border-blue-100">
                  <span class="text-[10px] uppercase font-bold text-blue-700">Today</span>
                  <p class="font-black text-blue-800 text-sm mt-0.5">{stats().rider.todayCancelled}</p>
                </div>
                <div class="p-2 bg-blue-50/60 rounded-xl border border-blue-100">
                  <span class="text-[10px] uppercase font-bold text-blue-700">Monthly</span>
                  <p class="font-black text-blue-800 text-sm mt-0.5">{stats().rider.monthlyCancelled}</p>
                </div>
              </div>
            </div>
          </div>

          {/* ROLE-WISE ORDER HISTORY CONTROLS */}
          <div class="glass-panel p-5 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div class="flex items-center gap-1.5 overflow-x-auto">
                <For each={[
                  { id: 'all', label: 'All Platform Orders' },
                  { id: 'customer', label: '👤 Customer Orders' },
                  { id: 'supplier', label: '🏪 Supplier Orders' },
                  { id: 'rider', label: '🏍️ Rider Orders' },
                ]}>
                  {(s) => (
                    <button
                      type="button"
                      onClick={() => setOrderRoleSection(s.id)}
                      class={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                        orderRoleSection() === s.id
                          ? 'bg-slate-900 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {s.label}
                    </button>
                  )}
                </For>
              </div>

              {/* Status Sub-Filters: All, Completed, Cancelled */}
              <div class="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <For each={[
                  { id: 'all', label: 'All Lifecycles' },
                  { id: 'completed', label: '✅ Completed Orders' },
                  { id: 'cancelled', label: '❌ Cancelled Orders' },
                ]}>
                  {(st) => (
                    <button
                      type="button"
                      onClick={() => setOrderStatusSubFilter(st.id)}
                      class={`px-3 py-1 rounded-lg transition-all ${
                        orderStatusSubFilter() === st.id
                          ? 'bg-white text-slate-900 shadow-sm font-black'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {st.label}
                    </button>
                  )}
                </For>
              </div>
            </div>

            {/* Actor Cancellation Specific Filter when Cancelled filter is active */}
            <Show when={orderStatusSubFilter() === 'cancelled'}>
              <div class="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-extrabold text-rose-900">
                  Classify by Cancellation Actor:
                </span>
                <div class="flex items-center gap-1.5">
                  <For each={[
                    { id: 'all', label: 'All Cancellations' },
                    { id: 'customer', label: '👤 Customer Cancellations' },
                    { id: 'supplier', label: '🏪 Supplier Cancellations' },
                    { id: 'rider', label: '🏍️ Rider Cancellations' },
                  ]}>
                    {(act) => (
                      <button
                        type="button"
                        onClick={() => setCancellationActorFilter(act.id)}
                        class={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                          cancellationActorFilter() === act.id
                            ? 'bg-rose-600 text-white shadow-sm'
                            : 'bg-white text-rose-800 hover:bg-rose-100'
                        }`}
                      >
                        {act.label}
                      </button>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            {/* Search Bar & Date Filter */}
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="relative flex-1 max-w-md">
                <Search class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="Search by Order ID, Store, Customer, Delivery Partner, Phone..."
                  value={orderSearchText()}
                  onInput={(e) => setOrderSearchText(e.currentTarget.value)}
                  class="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>

              <div class="flex items-center gap-2">
                <select
                  value={dateRangeFilter()}
                  onChange={(e) => setDateRangeFilter(e.target.value)}
                  class="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="7days">Last 7 Days</option>
                  <option value="30days">Last 30 Days</option>
                  <option value="this_month">This Month</option>
                  <option value="custom">Custom Range</option>
                </select>

                <Show when={dateRangeFilter() === 'custom'}>
                  <div class="flex items-center gap-1.5">
                    <input
                      type="date"
                      value={customStartDate()}
                      onInput={(e) => setCustomStartDate(e.currentTarget.value)}
                      class="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700"
                    />
                    <span class="text-xs text-slate-400">to</span>
                    <input
                      type="date"
                      value={customEndDate()}
                      onInput={(e) => setCustomEndDate(e.currentTarget.value)}
                      class="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700"
                    />
                  </div>
                </Show>

                <button
                  type="button"
                  onClick={exportOrdersCSV}
                  class="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5"
                >
                  <Download size={14} /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => fetchOrdersMaster(true)}
                  class="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl"
                  title="Refresh Orders"
                >
                  <RefreshCw size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* ORDERS TABLE */}
          <div class="glass-panel rounded-3xl border border-white/90 bg-white/80 shadow-sm overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm whitespace-nowrap">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] font-extrabold tracking-wider border-b border-slate-200">
                  <tr>
                    <th class="px-5 py-3.5">Order ID</th>
                    <th class="px-5 py-3.5">Date & Time</th>
                    <th class="px-5 py-3.5">Customer Details</th>
                    <th class="px-5 py-3.5">Store / Supplier</th>
                    <th class="px-5 py-3.5">Delivery Partner</th>
                    <th class="px-5 py-3.5">Amount & Payment</th>
                    <th class="px-5 py-3.5 text-center">Current Status</th>
                    <Show when={orderStatusSubFilter() === 'cancelled'}>
                      <th class="px-5 py-3.5">Cancellation Audit</th>
                    </Show>
                    <th class="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-slate-700 font-medium">
                  <Show when={!ordersLoading()} fallback={
                    <tr>
                      <td colSpan={9} class="px-6 py-16 text-center text-slate-400 font-semibold">
                        <div class="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Fetching real order lifecycle records...
                      </td>
                    </tr>
                  }>
                    <Show when={filteredOrders().length > 0} fallback={
                      <tr>
                        <td colSpan={9} class="px-6 py-16 text-center text-slate-400 font-semibold">
                          <Package size={36} class="mx-auto mb-2 opacity-40 text-slate-300" />
                          No orders found in this section.
                        </td>
                      </tr>
                    }>
                      <For each={filteredOrders()}>
                        {(ord) => {
                          const isCancelled = String(ord.status || '').toUpperCase().includes('CANCEL');
                          const isCompleted = ['COMPLETED', 'DELIVERED', 'SERVICE_COMPLETED'].includes(String(ord.status || '').toUpperCase());
                          const actor = getCancellationActor(ord);

                          return (
                            <tr class="hover:bg-slate-50/80 transition-colors">
                              <td class="px-5 py-4 font-mono text-xs font-bold text-slate-800">
                                #{String(ord.bookingId || ord.rideId || ord._id).slice(-8).toUpperCase()}
                              </td>

                              <td class="px-5 py-4 text-xs text-slate-500">
                                {new Date(ord.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                <div class="text-[10px] text-slate-400">
                                  {new Date(ord.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </td>

                              <td class="px-5 py-4 text-xs">
                                <div class="font-bold text-slate-900">{ord.customerName || 'Customer'}</div>
                                <div class="text-[11px] text-slate-500 font-mono">{ord.customerPhone || 'N/A'}</div>
                              </td>

                              <td class="px-5 py-4 text-xs">
                                <div class="font-bold text-slate-900">{ord.restaurantName || ord.serviceName || 'Store'}</div>
                                <div class="text-[11px] text-slate-400 truncate max-w-[150px]">{ord.pickupAddress || 'Store Location'}</div>
                              </td>

                              <td class="px-5 py-4 text-xs">
                                <div class="font-bold text-slate-800">{ord.providerName || ord.riderName || 'Rider Assigning...'}</div>
                                <div class="text-[11px] text-slate-400 font-mono">{ord.providerPhone || ''}</div>
                              </td>

                              <td class="px-5 py-4">
                                <div class="font-black text-slate-900 text-xs">₹{ord.price || 0}</div>
                                <span class={`text-[9px] font-black uppercase ${ord.paymentStatus === 'PAID' ? 'text-emerald-600' : 'text-amber-600'}`}>
                                  {ord.paymentStatus || ord.paymentMethod || 'COD'}
                                </span>
                              </td>

                              <td class="px-5 py-4 text-center">
                                <span class={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                  isCompleted ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                  isCancelled ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                  'bg-amber-50 text-amber-700 border-amber-200'
                                }`}>
                                  {ord.status}
                                </span>
                              </td>

                              <Show when={orderStatusSubFilter() === 'cancelled'}>
                                <td class="px-5 py-4 text-xs max-w-[220px]">
                                  <span class="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-rose-100 text-rose-800 border border-rose-200 inline-block mb-0.5">
                                    Actor: {actor}
                                  </span>
                                  <div class="text-[11px] text-rose-700 font-semibold truncate" title={ord.cancellationReason}>
                                    {ord.cancellationReason || 'Cancelled before dispatch'}
                                  </div>
                                </td>
                              </Show>

                              <td class="px-5 py-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrderDetails(ord)}
                                  class="px-3 py-1.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 font-bold text-xs rounded-xl transition-all"
                                >
                                  Inspect Order →
                                </button>
                              </td>
                            </tr>
                          );
                        }}
                      </For>
                    </Show>
                  </Show>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Show>

      {/* TAB 2: ADMIN LIVE TRACKING MAP */}
      <Show when={activeTab() === 'map'}>
        <div class="space-y-4 animate-fade-in">
          {/* Real GPS Live Stats Banner */}
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-3.5">
              <div class="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-blue-600">
                <Bike size={20} />
              </div>
              <div>
                <p class="text-[10px] text-slate-400 font-extrabold uppercase">Live Active Riders</p>
                <h3 class="text-xl font-black text-slate-900 mt-0.5">{onlineRiders().length}</h3>
              </div>
            </div>

            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-3.5">
              <div class="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-600">
                <Store size={20} />
              </div>
              <div>
                <p class="text-[10px] text-slate-400 font-extrabold uppercase">Verified Stores</p>
                <h3 class="text-xl font-black text-slate-900 mt-0.5">{registeredStores().length}</h3>
              </div>
            </div>

            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-3.5">
              <div class="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-600">
                <UserCheck size={20} />
              </div>
              <div>
                <p class="text-[10px] text-slate-400 font-extrabold uppercase">Active Customers</p>
                <h3 class="text-xl font-black text-slate-900 mt-0.5">{activeBookings().length}</h3>
              </div>
            </div>

            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-3.5">
              <div class="p-3 bg-indigo-50 border border-indigo-200 rounded-2xl text-indigo-600">
                <Wifi size={20} class="animate-pulse" />
              </div>
              <div>
                <p class="text-[10px] text-slate-400 font-extrabold uppercase">Live GPS Status</p>
                <h3 class="text-sm font-black text-emerald-600 mt-0.5">Socket Connected</h3>
              </div>
            </div>
          </div>

          {/* Map Display Card */}
          <div class="glass-panel rounded-3xl p-4 border border-white/90 bg-white/80 shadow-sm relative overflow-hidden">
            <div class="flex flex-wrap items-center justify-between gap-3 mb-3 px-1">
              <div class="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                <span>Live Admin GPS Dispatch Board</span>
              </div>
              <div class="flex items-center gap-3 text-xs">
                <span class="flex items-center gap-1 font-bold text-slate-700">
                  <span class="w-3 h-3 rounded-full bg-blue-500 inline-block" /> 🏍️ Rider (Bike PNG)
                </span>
                <span class="flex items-center gap-1 font-bold text-slate-700">
                  <span class="w-3 h-3 rounded-full bg-amber-500 inline-block" /> 🏪 Store Pin
                </span>
                <span class="flex items-center gap-1 font-bold text-slate-700">
                  <span class="w-3 h-3 rounded-full bg-emerald-500 inline-block" /> 🏠 Customer Home
                </span>
              </div>
            </div>

            <div
              ref={mapContainerRef}
              class="w-full h-[600px] rounded-2xl overflow-hidden border border-slate-200 z-10"
            />
          </div>
        </div>
      </Show>

      {/* TAB 3: SUPPLIER PHONE SEARCH */}
      <Show when={activeTab() === 'supplier_search'}>
        <div class="space-y-6">
          <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-4">
            <div>
              <h2 class="text-lg font-black text-slate-900 flex items-center gap-2">
                <Store class="text-blue-600" size={22} /> Supplier Contact Phone Lookup
              </h2>
              <p class="text-xs text-slate-500 font-medium mt-1">
                Lookup registered supplier and store details, catalog products, and live online operating status.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSupplierSearch();
              }}
              class="flex items-center gap-3"
            >
              <div class="relative flex-1">
                <Phone class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="text"
                  placeholder="Enter supplier registered mobile number (e.g. 9876543210)..."
                  value={searchPhoneInput()}
                  onInput={(e) => setSearchPhoneInput(e.currentTarget.value)}
                  class="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={supplierSearching()}
                class="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-blue-500/25 transition-all"
              >
                {supplierSearching() ? 'Searching...' : 'Lookup Supplier'}
              </button>
            </form>

            <Show when={supplierSearchError()}>
              <div class="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold flex items-center gap-2">
                <AlertTriangle size={16} class="shrink-0" />
                <span>{supplierSearchError()}</span>
              </div>
            </Show>
          </div>

          <Show when={supplierSearchResult()}>
            {(res) => (
              <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-5">
                <div class="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div class="flex items-center gap-3">
                    <div class="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-3xl shrink-0">
                      🏪
                    </div>
                    <div>
                      <h3 class="text-xl font-black text-slate-900">{res().supplier.storeName}</h3>
                      <p class="text-xs text-slate-500 font-semibold mt-0.5">
                        Proprietor: <span class="text-slate-800 font-bold">{res().supplier.name}</span> • ID: <span class="font-mono text-slate-400">{res().supplier.supplierId}</span>
                      </p>
                    </div>
                  </div>

                  <div class="text-right">
                    <span class="text-[10px] font-extrabold uppercase text-slate-400">Live Operating Status</span>
                    <p class={`text-xs font-black capitalize ${res().supplier.restaurant_status === 'online' ? 'text-emerald-600' : 'text-slate-500'}`}>
                      ● {res().supplier.restaurant_status}
                    </p>
                  </div>
                </div>

                <div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Phone</span>
                    <p class="font-mono font-bold text-slate-800 mt-1">{res().supplier.phoneNumber}</p>
                  </div>
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Total Orders</span>
                    <p class="font-black text-slate-900 text-base mt-0.5">{res().metrics.totalOrders}</p>
                  </div>
                  <div class="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
                    <span class="text-[10px] text-emerald-700 font-bold uppercase">Completed</span>
                    <p class="font-black text-emerald-800 text-base mt-0.5">{res().metrics.completedOrders}</p>
                  </div>
                  <div class="p-3 bg-blue-50 rounded-2xl border border-blue-200">
                    <span class="text-[10px] text-blue-700 font-bold uppercase">Total Earnings</span>
                    <p class="font-black text-blue-800 text-base mt-0.5">₹{res().metrics.totalEarnings}</p>
                  </div>
                </div>
              </div>
            )}
          </Show>
        </div>
      </Show>

      {/* COMPLETE ORDER DETAILS & CHRONOLOGICAL TIMELINE MODAL */}
      <Show when={selectedOrderDetails()}>
        {(ord) => (
          <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
            <div class="bg-white rounded-3xl w-full max-w-2xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto border border-slate-100">
              <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                <div class="flex items-center gap-2.5">
                  <Package size={22} class="text-blue-600" />
                  <div>
                    <h3 class="text-base font-black text-slate-900">
                      Order Details #{String(ord().bookingId || ord().rideId || ord()._id).slice(-8).toUpperCase()}
                    </h3>
                    <p class="text-[11px] text-slate-400 font-medium">
                      Created: {new Date(ord().createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrderDetails(null)}
                  class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center"
                >
                  ✕
                </button>
              </div>

              {/* 1. Core Addresses & GPS Locations */}
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                  <span class="text-[10px] font-black uppercase text-amber-700 flex items-center gap-1">
                    🏪 Store / Pickup Address & GPS
                  </span>
                  <p class="font-bold text-slate-900">{ord().restaurantName || 'Store'}</p>
                  <p class="text-slate-600">{ord().pickupAddress || 'Verified Store Location'}</p>
                  <p class="font-mono text-[11px] text-blue-700">
                    Lat: {ord().pickupLatitude || 'N/A'}, Lon: {ord().pickupLongitude || 'N/A'}
                  </p>
                </div>

                <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                  <span class="text-[10px] font-black uppercase text-emerald-700 flex items-center gap-1">
                    🏠 Customer / Delivery Address & GPS
                  </span>
                  <p class="font-bold text-slate-900">{ord().customerName || 'Customer'}</p>
                  <p class="text-slate-600">{ord().deliveryAddress || 'Customer Address'}</p>
                  <p class="font-mono text-[11px] text-emerald-700">
                    Lat: {ord().deliveryLatitude || 'N/A'}, Lon: {ord().deliveryLongitude || 'N/A'}
                  </p>
                </div>
              </div>

              {/* 2. Delivery Partner Information */}
              <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span class="text-[10px] font-black uppercase text-slate-400">Assigned Delivery Partner</span>
                  <p class="font-extrabold text-slate-900 text-sm mt-0.5">{ord().providerName || ord().riderName || 'Rider Assigning...'}</p>
                  <p class="font-mono text-slate-500 text-[11px]">{ord().providerPhone || 'No phone'}</p>
                </div>
                <div class="text-right">
                  <span class="text-[10px] font-black uppercase text-slate-400">Order Amount</span>
                  <p class="text-base font-black text-slate-900 mt-0.5">₹{ord().price || 0}</p>
                  <span class="text-[10px] font-black uppercase text-emerald-700">{ord().paymentStatus || 'PAID'} • {ord().paymentMethod || 'COD'}</span>
                </div>
              </div>

              {/* 3. Items Summary */}
              <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
                <span class="text-[10px] font-black uppercase text-slate-400">Ordered Items</span>
                <div class="space-y-1.5 max-h-36 overflow-y-auto">
                  <For each={Array.isArray(ord().cartItems) ? ord().cartItems : (Array.isArray(ord().items) ? ord().items : [])}>
                    {(it) => (
                      <div class="flex justify-between items-center py-1 border-b border-slate-100 last:border-0">
                        <span class="font-bold text-slate-800">{it.name || it.title} <span class="text-slate-400 font-normal">x{it.quantity || 1}</span></span>
                        <span class="font-mono font-bold text-slate-900">₹{(it.price || 0) * (it.quantity || 1)}</span>
                      </div>
                    )}
                  </For>
                </div>
              </div>

              {/* 4. Complete Chronological Timeline */}
              <div class="p-4 bg-slate-900 text-white rounded-2xl space-y-3">
                <span class="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Clock size={14} class="text-blue-400" /> Chronological Stage Timeline (Real Timestamps)
                </span>

                <div class="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-700">
                  <For each={[
                    { stage: '1. Order Placed', time: ord().createdAt, prevTime: null },
                    { stage: '2. Supplier Accepted', time: ord().restaurantAcceptedAt || ord().acceptedAt, prevTime: ord().createdAt },
                    { stage: '3. Rider Assigned', time: ord().riderAssignedAt, prevTime: ord().restaurantAcceptedAt || ord().createdAt },
                    { stage: '4. Rider Accepted', time: ord().riderAcceptedAt, prevTime: ord().riderAssignedAt },
                    { stage: '5. Rider Reached Store', time: ord().riderReachedStoreAt, prevTime: ord().riderAcceptedAt },
                    { stage: '6. Order Picked Up', time: ord().pickedUpAt, prevTime: ord().riderReachedStoreAt },
                    { stage: '7. Rider Started Delivery', time: ord().startedDeliveryAt, prevTime: ord().pickedUpAt },
                    { stage: '8. Rider Reached Customer', time: ord().reachedCustomerAt, prevTime: ord().startedDeliveryAt },
                    { stage: '9. Order Completed', time: ord().deliveredAt || ord().completedAt, prevTime: ord().reachedCustomerAt },
                  ]}>
                    {(item) => {
                      const delta = calculateStageDelta(item.time, item.prevTime);
                      const isDone = Boolean(item.time);

                      return (
                        <div class="flex items-center justify-between pl-7 relative text-xs">
                          <div class={`absolute left-2 w-2.5 h-2.5 rounded-full -translate-x-1/2 ${isDone ? 'bg-emerald-400 ring-2 ring-emerald-500/30' : 'bg-slate-700'}`} />
                          <span class={isDone ? 'font-bold text-white' : 'font-medium text-slate-500'}>
                            {item.stage}
                          </span>
                          <div class="text-right font-mono">
                            <Show when={isDone} fallback={
                              <span class="text-[10px] text-slate-600 font-bold">Stage Pending</span>
                            }>
                              <div class="flex items-center gap-2">
                                <Show when={delta}>
                                  <span class="text-[10px] font-bold text-emerald-400 bg-emerald-950 px-1.5 py-0.2 rounded border border-emerald-800">{delta}</span>
                                </Show>
                                <span class="text-slate-300 text-[11px]">{new Date(item.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                              </div>
                            </Show>
                          </div>
                        </div>
                      );
                    }}
                  </For>
                </div>
              </div>

              <div class="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedOrderDetails(null)}
                  class="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Show>
    </div>
  );
};

export default LiveActivity;

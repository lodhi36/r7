import { createSignal, onMount, onCleanup, Show, For } from 'solid-js';
import { useLocation, useNavigate, A } from '@solidjs/router';
import { io } from 'socket.io-client';
import api, { SERVER_BASE_URL } from '../services/api';
import {
  LayoutDashboard,
  Monitor,
  Users,
  Activity,
  CreditCard,
  DollarSign,
  Settings,
  LogOut,
  Bell,
  Image,
  Headphones,
  Layers,
  Sliders,
  ShieldCheck,
  Sparkles,
  Bike,
  Store,
  UserCheck,
  Package,
  Phone,
  Moon,
  Sun,
  Globe,
  MapPin
} from 'lucide-solid';
import adminDashboardIcon from '../assets/admin_dashboard_icon.svg';
import AdminProfileModal from './AdminProfileModal';
import { themeMode, toggleThemeMode, accentColor, ACCENT_COLORS } from '../services/themeStore';
import { currentLang, toggleLanguage, t } from '../services/i18n';

const Layout = (props) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isProfileOpen, setIsProfileOpen] = createSignal(false);
  const [approvalAlerts, setApprovalAlerts] = createSignal([]);
  const [unreadApprovalCount, setUnreadApprovalCount] = createSignal(0);
  const [isAlertMenuOpen, setIsAlertMenuOpen] = createSignal(false);
  const [liveApprovalToast, setLiveApprovalToast] = createSignal(null);
  const seenApprovalIds = new Set();

  const playAdminApprovalChime = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [660, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.14, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.26);
      });
    } catch (_) {}
  };

  onMount(() => {
    const token = localStorage.getItem('adminToken');
    if (!token || token === 'undefined' || token === 'null') {
      navigate('/login', { replace: true });
      return;
    }

    // Load initial pending approval count
    api.get('/admin/users?approvalStatus=PENDING&limit=15').then((res) => {
      const usersList = res.data?.users || [];
      const pending = usersList.filter((u) => (u.approvalStatus || '').toUpperCase() === 'PENDING');
      if (pending.length > 0) {
        const mapped = pending.map((u) => {
          const id = String(u._id || u.id || '');
          if (id) seenApprovalIds.add(id);
          return {
            userId: id,
            name: u.restaurantName || u.name || 'New Partner',
            role: u.role || 'supplier',
            phoneNumber: u.phoneNumber || '',
            createdAt: u.createdAt || new Date().toISOString(),
          };
        });
        setApprovalAlerts(mapped);
        setUnreadApprovalCount(mapped.length);
      }
    }).catch(() => {});

    const socket = io(SERVER_BASE_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socket.on('connect', () => {
      socket.emit('join_room', 'admin_tracking');
      socket.emit('join_admin_tracking');
    });

    const handleIncomingApproval = (raw) => {
      if (!raw) return;
      const u = raw.user || raw;
      const role = String(raw.role || u.role || '').toLowerCase();
      const status = String(raw.approvalStatus || u.approvalStatus || 'PENDING').toUpperCase();
      if (!['supplier', 'rider', 'delivery_partner', 'seller_partner'].includes(role) && status !== 'PENDING') return;
      if (status !== 'PENDING') return;

      const userId = String(raw.userId || raw.supplierId || raw.restaurantId || u._id || u.id || Date.now());
      if (seenApprovalIds.has(userId)) return;
      seenApprovalIds.add(userId);

      const alertItem = {
        userId,
        name: raw.restaurantName || raw.name || u.restaurantName || u.name || 'New Partner',
        role,
        phoneNumber: raw.phoneNumber || u.phoneNumber || '',
        categoryName: raw.categoryName || u.categoryName || '',
        createdAt: raw.createdAt || new Date().toISOString(),
      };

      setApprovalAlerts((prev) => [alertItem, ...prev].slice(0, 20));
      setUnreadApprovalCount((c) => c + 1);
      setLiveApprovalToast(alertItem);
      playAdminApprovalChime();

      setTimeout(() => {
        setLiveApprovalToast((cur) => (cur?.userId === userId ? null : cur));
      }, 8000);
    };

    socket.on('admin_approval_request', handleIncomingApproval);
    socket.on('NEW_SUPPLIER', handleIncomingApproval);
    socket.on('NEW_USER', handleIncomingApproval);
    socket.on('approval_status_changed', (ev) => {
      const changedId = String(ev?.userId || '');
      if (changedId) {
        setApprovalAlerts((prev) => prev.filter((a) => a.userId !== changedId));
        setUnreadApprovalCount((c) => Math.max(0, c - 1));
      }
    });

    onCleanup(() => {
      socket.disconnect();
    });
  });

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    navigate('/login');
  };

  const coreItems = () => [
    { path: '/', label: t('overviewDashboard'), icon: LayoutDashboard, color: 'text-blue-600 dark:text-blue-400', activeBg: 'from-blue-600 to-indigo-600', badgeBg: 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800' },
    { path: '/screen-media', label: t('screenMediaStudio'), icon: Monitor, color: 'text-indigo-600 dark:text-indigo-400', activeBg: 'from-indigo-600 to-violet-600', badgeBg: 'bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800' },
    { path: '/live', label: t('liveGpsTracking'), icon: Activity, color: 'text-emerald-600 dark:text-emerald-400', activeBg: 'from-emerald-500 to-teal-600', badgeBg: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800', isLive: true },
    { path: '/categories', label: t('serviceCategories'), icon: Layers, color: 'text-blue-600 dark:text-blue-400', activeBg: 'from-blue-600 to-indigo-600', badgeBg: 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800' },
    { path: '/splash', label: t('splashScreenMaster'), icon: Sliders, color: 'text-amber-600 dark:text-amber-400', activeBg: 'from-amber-500 to-orange-600', badgeBg: 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800' },
  ];

  const userDirectoryItems = () => [
    { path: '/users?view=approvals', role: 'approvals', label: t('approvalManagement'), icon: ShieldCheck, color: 'text-rose-600 dark:text-rose-400', activeBg: 'from-amber-500 to-rose-600', badgeBg: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' },
    { path: '/users?view=stores', role: 'stores', label: t('completeStoreManagement'), icon: Store, color: 'text-amber-600 dark:text-amber-400', activeBg: 'from-amber-500 to-orange-600', badgeBg: 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800' },
    { path: '/users?view=directory&role=riders', role: 'riders', label: t('deliveryPartners'), icon: Bike, color: 'text-blue-600 dark:text-blue-400', activeBg: 'from-blue-600 to-indigo-600', badgeBg: 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800' },
    { path: '/users?view=directory&role=suppliers', role: 'suppliers', label: t('suppliersDirectory'), icon: Store, color: 'text-amber-600 dark:text-amber-400', activeBg: 'from-amber-500 to-orange-600', badgeBg: 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800' },
    { path: '/users?view=directory&role=customers', role: 'customers', label: t('customersDirectory'), icon: UserCheck, color: 'text-emerald-600 dark:text-emerald-400', activeBg: 'from-emerald-500 to-teal-600', badgeBg: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800' },
    { path: '/users?view=supplier_search', role: 'supplier_search', label: t('supplierPhoneSearch'), icon: Phone, color: 'text-indigo-600 dark:text-indigo-400', activeBg: 'from-indigo-600 to-purple-600', badgeBg: 'bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800' },
  ];

  const operationsItems = () => [
    { path: '/live?tab=orders', label: t('orderHistory'), icon: Package, color: 'text-orange-600 dark:text-orange-400', activeBg: 'from-orange-500 to-amber-600', badgeBg: 'bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800' },
    { path: '/live?tab=map', label: t('gpsTrackingMap'), icon: MapPin, color: 'text-emerald-600 dark:text-emerald-400', activeBg: 'from-emerald-500 to-teal-600', badgeBg: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800', isLive: true },
    { path: '/withdrawals', label: t('withdrawalsPayouts'), icon: CreditCard, color: 'text-cyan-600 dark:text-cyan-400', activeBg: 'from-cyan-600 to-blue-600', badgeBg: 'bg-cyan-50 text-cyan-600 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800' },
    { path: '/support', label: t('supportDesk'), icon: Headphones, color: 'text-rose-600 dark:text-rose-400', activeBg: 'from-rose-500 to-red-600', badgeBg: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' },
    { path: '/earnings', label: t('platformFinancials'), icon: DollarSign, color: 'text-emerald-600 dark:text-emerald-400', activeBg: 'from-emerald-600 to-green-600', badgeBg: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800' },
    { path: '/banners', label: t('bannersMediaStudio'), icon: Image, color: 'text-pink-600 dark:text-pink-400', activeBg: 'from-pink-500 to-rose-600', badgeBg: 'bg-pink-50 text-pink-600 border-pink-200 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800' },
    { path: '/notifications', label: t('pushBroadcasts'), icon: Bell, color: 'text-yellow-600 dark:text-yellow-400', activeBg: 'from-yellow-500 to-amber-600', badgeBg: 'bg-yellow-50 text-yellow-600 border-yellow-200 dark:bg-yellow-950/60 dark:text-yellow-300 dark:border-yellow-800' },
    { path: '/settings', label: t('systemSettings'), icon: Settings, color: 'text-slate-600 dark:text-slate-400', activeBg: 'from-slate-700 to-slate-900', badgeBg: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
  ];

  const renderNavGroup = (title, items) => {
    return (
      <div class="space-y-1">
        <div class="px-3 pt-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {title}
        </div>
        <ul class="space-y-1">
          <For each={items}>
            {(item) => {
              const isItemActive = () => {
                const currentPath = location.pathname;
                const currentSearch = location.search;
                const fullCurrentPath = currentPath + currentSearch;

                if (item.path.includes('?')) {
                  const searchParams = new URLSearchParams(currentSearch);
                  const currentRole = searchParams.get('role');
                  const currentView = searchParams.get('view');
                  const currentTab = searchParams.get('tab');
                  return fullCurrentPath === item.path || (currentPath === item.path.split('?')[0] && (
                    (item.role && currentView === item.role) ||
                    (item.role && currentRole === item.role) ||
                    (item.path.includes('tab=') && item.path.includes(`tab=${currentTab}`))
                  ));
                }
                return currentPath === item.path;
              };

              const IconComp = item.icon;

              return (
                <li>
                  <A
                    href={item.path}
                    class={`flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-200 group ${isItemActive()
                      ? `bg-gradient-to-r ${item.activeBg} text-white shadow-md shadow-slate-900/10 font-semibold scale-[1.01]`
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                      }`}
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <div class={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 ${isItemActive()
                        ? 'bg-white/20 text-white shadow-sm'
                        : `${item.badgeBg} group-hover:scale-105`
                        }`}>
                        <IconComp size={15} class={isItemActive() ? 'text-white' : item.color} />
                      </div>
                      <span class={`text-xs truncate ${isItemActive() ? 'font-bold text-white' : 'font-medium'}`}>
                        {item.label}
                      </span>
                    </div>

                    <Show when={item.isLive}>
                      <span class="shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500 text-white shadow-sm animate-pulse">
                        LIVE
                      </span>
                    </Show>
                  </A>
                </li>
              );
            }}
          </For>
        </ul>
      </div>
    );
  };

  return (
    <div class="flex h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-800 dark:text-slate-100 overflow-hidden font-sans antialiased selection:bg-blue-600 selection:text-white transition-colors duration-200">
      {/* Frosted Glass Sidebar */}
      <aside class="w-72 bg-white/90 dark:bg-slate-900/95 backdrop-blur-2xl border-r border-blue-100/80 dark:border-slate-800 flex flex-col z-30 shadow-[4px_0_30px_rgba(37,99,235,0.05)] transition-colors duration-200">
        {/* Brand Header */}
        <div class="h-20 flex items-center justify-between px-6 border-b border-blue-100/80 dark:border-slate-800 bg-gradient-to-r from-blue-50/50 via-white to-blue-50/30 dark:from-slate-900 dark:via-slate-900/80 dark:to-slate-900 transition-colors">
          <div class="flex items-center gap-3.5">
            <img
              src={adminDashboardIcon}
              alt="RideHub Admin"
              class="w-10 h-10 rounded-2xl shadow-lg shadow-blue-500/30 ring-2 ring-white dark:ring-slate-800 shrink-0"
            />
            <div>
              <h1 class="text-lg font-black tracking-tight bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-900 dark:from-blue-400 dark:via-indigo-300 dark:to-blue-200 bg-clip-text text-transparent">
                {t('appName')}
              </h1>
              <div class="flex items-center gap-1.5 mt-0.5">
                <span class="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
                <p class="text-[10px] text-blue-600 dark:text-blue-400 font-extrabold tracking-widest uppercase">
                  {t('masterController')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation List */}
        <nav class="flex-1 overflow-y-auto py-3 px-3.5 space-y-2">
          {renderNavGroup(t('navOverview'), coreItems())}
          {renderNavGroup(t('navDirectory'), userDirectoryItems())}
          {renderNavGroup(t('navOperations'), operationsItems())}
        </nav>

        {/* Footer Quick Action / Profile & Logout */}
        <div class="p-4 border-t border-slate-200/80 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 space-y-2">
          {/* Admin Profile clickable card in sidebar */}
          <button
            type="button"
            onClick={() => setIsProfileOpen(true)}
            class="flex items-center gap-3 w-full p-2.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 shadow-sm transition-all cursor-pointer text-left group"
            title="Click to view & manage Admin Profile"
          >
            <div class="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-500 to-pink-600 flex items-center justify-center text-white font-extrabold shadow-sm ring-2 ring-white dark:ring-slate-700 shrink-0">
              SA
            </div>
            <div class="flex-1 min-w-0">
              <p class="text-xs font-black text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                {t('superAdmin')}
              </p>
              <p class="text-[10px] text-slate-400 dark:text-slate-400 font-medium truncate">
                {t('adminProfile')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            class="flex items-center justify-center gap-2.5 w-full px-4 py-2 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-950/40 rounded-xl transition-all duration-200 font-semibold text-xs border border-slate-200/80 dark:border-slate-700/80 hover:border-rose-200 dark:hover:border-rose-800 cursor-pointer"
          >
            <LogOut size={15} />
            <span>{t('signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main View Area */}
      <main class="flex-1 flex flex-col h-screen overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/20 to-indigo-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 transition-colors duration-200">
        {/* Top Header Glass */}
        <header class="h-20 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-blue-100/80 dark:border-slate-800 flex items-center justify-between px-6 md:px-8 z-20 shadow-[0_4px_20px_rgba(37,99,235,0.03)] transition-colors duration-200">
          <div class="flex items-center gap-4">
            <div>
              <h2 class="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight capitalize">
                {location.pathname === '/' ? t('dashboardTitle') : location.pathname.substring(1).replace('-', ' ')}
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('realtimeMonitoring')}</p>
            </div>

            <div class="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold shadow-sm">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              {t('serverOnline')}
            </div>
          </div>

          <div class="flex items-center gap-3">
            {/* Live Approval Notification Bell */}
            <div class="relative">
              <button
                type="button"
                onClick={() => {
                  setIsAlertMenuOpen(!isAlertMenuOpen());
                  if (!isAlertMenuOpen()) setUnreadApprovalCount(0);
                }}
                class="relative w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-blue-400 shadow-sm transition-all cursor-pointer"
                title="Approval Notifications"
              >
                <Bell size={17} class={unreadApprovalCount() > 0 ? 'text-rose-600 animate-bounce' : ''} />
                <Show when={unreadApprovalCount() > 0}>
                  <span class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center shadow">
                    {unreadApprovalCount() > 9 ? '9+' : unreadApprovalCount()}
                  </span>
                </Show>
              </button>

              <Show when={isAlertMenuOpen()}>
                <div class="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl z-50 overflow-hidden">
                  <div class="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span class="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                      Approval Requests
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAlertMenuOpen(false);
                        setUnreadApprovalCount(0);
                        navigate('/users?view=approvals');
                      }}
                      class="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  <div class="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    <Show
                      when={approvalAlerts().length > 0}
                      fallback={
                        <div class="p-4 text-center text-xs text-slate-400 font-medium">
                          No pending approval requests
                        </div>
                      }
                    >
                      <For each={approvalAlerts()}>
                        {(item) => (
                          <button
                            type="button"
                            onClick={() => {
                              setIsAlertMenuOpen(false);
                              setUnreadApprovalCount(0);
                              navigate('/users?view=approvals');
                            }}
                            class="w-full px-4 py-3 text-left hover:bg-blue-50/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer flex items-start gap-2.5"
                          >
                            <span class={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${item.role === 'supplier' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                            <div class="min-w-0 flex-1">
                              <p class="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                                {item.name}
                              </p>
                              <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {item.role === 'supplier' ? 'Store / Supplier Approval' : 'Delivery Partner Approval'}
                                {item.phoneNumber ? ` • ${item.phoneNumber}` : ''}
                              </p>
                            </div>
                          </button>
                        )}
                      </For>
                    </Show>
                  </div>
                </div>
              </Show>
            </div>

            {/* Language Switch Button (हिन्दी / EN) */}
            <button
              type="button"
              onClick={toggleLanguage}
              class="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400 dark:hover:border-blue-500 shadow-sm transition-all cursor-pointer"
              title="भाषा बदलें / Switch Language"
            >
              <Globe size={15} class="text-emerald-500" />
              <span>{currentLang() === 'en' ? 'हिन्दी' : 'English'}</span>
            </button>

            {/* Dark / Light Mode Switcher */}
            <button
              type="button"
              onClick={toggleThemeMode}
              class="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-amber-400 hover:bg-slate-50 dark:hover:bg-slate-700/80 shadow-sm transition-all cursor-pointer"
              title={themeMode() === 'dark' ? 'Light Mode' : 'Dark Mode'}
            >
              {themeMode() === 'dark' ? <Sun size={17} /> : <Moon size={17} class="text-indigo-600" />}
            </button>

            {/* Admin Profile Pill (Clickable -> Opens Admin Profile Modal) */}
            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              class="flex items-center gap-3 pl-3 border-l border-slate-200/80 dark:border-slate-700 text-left hover:opacity-90 transition-opacity cursor-pointer group"
              title="Click to view & manage Admin Profile"
            >
              <div class="text-right hidden sm:block">
                <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {t('authenticated')}
                </p>
                <p class="text-xs font-black text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {t('superAdmin')}
                </p>
              </div>
              <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 to-pink-600 flex items-center justify-center text-white font-extrabold shadow-md shadow-rose-500/25 ring-2 ring-white dark:ring-slate-800 group-hover:scale-105 transition-transform">
                SA
              </div>
            </button>
          </div>
        </header>

        {/* Scrollable Main Content Container */}
        <div class="flex-1 overflow-y-auto p-6 md:p-8">
          <div class="max-w-7xl mx-auto space-y-6">
            {props.children}
          </div>
        </div>
      </main>

      {/* Live Floating Toast for New Supplier / Rider Approval Request */}
      <Show when={liveApprovalToast()}>
        {(toast) => (
          <div class="fixed top-5 right-5 z-50 max-w-sm bg-slate-900 text-white rounded-2xl p-4 shadow-2xl border border-amber-400/50 flex items-start gap-3">
            <div class="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <Bell size={18} />
            </div>
            <div class="flex-1 min-w-0">
              <p class="text-xs font-black text-amber-300 uppercase tracking-wider">
                {toast().role === 'supplier' ? 'New Supplier Approval Request' : 'New Delivery Partner Request'}
              </p>
              <p class="text-sm font-bold text-white truncate mt-0.5">{toast().name}</p>
              <p class="text-xs text-slate-300 mt-0.5">
                {toast().phoneNumber ? `Phone: ${toast().phoneNumber}` : 'Waiting for admin review'}
              </p>
              <div class="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLiveApprovalToast(null);
                    setUnreadApprovalCount(0);
                    navigate('/users?view=approvals');
                  }}
                  class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  Review & Approve →
                </button>
                <button
                  type="button"
                  onClick={() => setLiveApprovalToast(null)}
                  class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}
      </Show>

      {/* Admin Profile & Master Settings Modal */}
      <AdminProfileModal
        isOpen={isProfileOpen()}
        onClose={() => setIsProfileOpen(false)}
      />
    </div>
  );
};

export default Layout;

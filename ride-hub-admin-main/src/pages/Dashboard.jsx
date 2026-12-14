import { createSignal, onMount, onCleanup, For, Show } from 'solid-js';
import { A } from '@solidjs/router';
import { io } from 'socket.io-client';
import {
  Users,
  Store,
  Bike,
  ShoppingBag,
  Coins,
  ShieldAlert,
  Sparkles,
  Check,
  X,
  Eye,
  ArrowUpRight,
  TrendingUp,
  ShieldCheck,
  Activity,
  IndianRupee,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  LifeBuoy,
  Sliders,
  Image as ImageIcon
} from 'lucide-solid';
import api, { getUploadUrl, SERVER_BASE_URL } from '../services/api';
import AreaChartSolid from '../components/AreaChartSolid';
import { t } from '../services/i18n';
import {
  adminDashboardStats,
  adminDashboardTrend,
  adminPendingUsers,
  adminDashboardLoaded,
  adminSplashData,
  fetchSplashDataCached,
  fetchDashboardCached,
  fetchUsersCached,
  setAdminDashboardStats,
  setAdminDashboardTrend,
  setAdminPendingUsers
} from '../services/adminStore';

const Dashboard = () => {
  const defaultStats = {
    totalUsers: 0,
    totalCustomers: 0,
    activeUsers: 0,
    totalSuppliers: 0,
    approvedSuppliers: 0,
    unapprovedSuppliers: 0,
    totalRiders: 0,
    approvedRiders: 0,
    unapprovedRiders: 0,
    pendingVerifications: 0,
    totalBookings: 0,
    activeBookings: 0,
    pendingOrders: 0,
    acceptedOrders: 0,
    processingOrders: 0,
    outForDeliveryOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
    supplierCancellations: 0,
    riderCancellations: 0,
    customerCancellations: 0,
    grossOrderVolume: 0,
    totalPlatformRevenue: 0,
    pendingWithdrawals: 0,
    settledWithdrawalsTotal: 0,
    openSupportRequests: 0,
    emergencySupportRequests: 0,
  };

  const [stats, setStats] = createSignal(adminDashboardStats() || defaultStats);
  const [pendingUsers, setPendingUsers] = createSignal(adminPendingUsers() || []);
  const [selectedPendingDetail, setSelectedPendingDetail] = createSignal(null);
  const [loading, setLoading] = createSignal(!adminDashboardLoaded());
  const [chartData, setChartData] = createSignal(adminDashboardTrend() || []);

  const activeSplashImg = () => adminSplashData()?.splashImage || adminSplashData()?.imageUrl || adminSplashData()?.mediaUrl || '';

  const fetchData = async (force = false) => {
    try {
      if (!adminDashboardLoaded()) setLoading(true);
      const [res] = await Promise.all([
        fetchDashboardCached(force),
        fetchSplashDataCached(force).catch(() => null)
      ]);
      if (res && res.stats) setStats(res.stats);
      if (res && res.trend) setChartData(res.trend);
      if (res && res.pending) setPendingUsers(res.pending);
    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    fetchData(true);

    const socket = io(SERVER_BASE_URL, {
      transports: ['websocket', 'polling'],
    });
    socket.on('connect', () => {
      socket.emit('join_room', 'admin_tracking');
    });

    const handleRealtimeUser = (data) => {
      const rawUser = data?.user && typeof data.user === 'object' ? data.user : data;
      const uid = rawUser?._id || data?.supplierId || data?.restaurantId;
      if (uid && (rawUser?.role === 'supplier' || data?.supplierId || rawUser?.approvalStatus === 'PENDING')) {
        const merged = { ...data, ...rawUser, _id: String(uid) };
        setPendingUsers((prev) => {
          const list = Array.isArray(prev) ? prev : [];
          if (list.some((u) => String(u._id) === String(merged._id))) return list;
          return [merged, ...list];
        });
      }
      fetchData(true);
      fetchUsersCached(true);
    };

    socket.on('NEW_SUPPLIER', handleRealtimeUser);
    socket.on('RESTAURANT_CREATED', handleRealtimeUser);
    socket.on('NEW_USER', handleRealtimeUser);
    socket.on('new_profile_active', handleRealtimeUser);
    socket.on('approval_status_changed', (ev) => {
      const changedId = String(ev?.userId || '');
      if (changedId) {
        setPendingUsers((prev) => prev.filter((u) => String(u._id) !== changedId));
      }
      fetchData(true);
      fetchUsersCached(true);
    });

    onCleanup(() => {
      socket.disconnect();
    });
  });

  const handleVerify = async (userId, action) => {
    try {
      const appStatus = action === 'approve' ? 'APPROVED' : 'REJECTED';
      await api.put(`/admin/users/${userId}/status`, { action: 'approval', status: appStatus, reason: 'Approved by Master Admin' });
      setPendingUsers(prev => prev.filter(u => u._id !== userId));

      // Refresh stores synchronously across all tabs
      fetchDashboardCached(true);
      fetchUsersCached(true);
    } catch (err) {
      console.error('Failed to update verification/approval status:', err);
    }
  };

  return (
    <>
      <Show when={loading()}>
        <div class="flex items-center justify-center min-h-[60vh]">
          <div class="relative">
            <div class="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-500 animate-spin flex items-center justify-center shadow-lg shadow-rose-500/30"></div>
            <div class="absolute inset-0 flex items-center justify-center text-white text-xs font-bold">...</div>
          </div>
        </div>
      </Show>

      <Show when={!loading()}>
        <div class="space-y-7">
          {/* Hero Welcome Glass Banner */}
          <div class="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-8 text-white shadow-xl shadow-indigo-950/20 border border-slate-700/50">
            <div class="relative z-10 max-w-2xl space-y-3">
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 backdrop-blur-md border border-cyan-400/30 text-xs font-bold tracking-wider uppercase text-cyan-300">
                {t('heroBannerTag')}
              </div>
              <h1 class="text-3xl md:text-4xl font-black tracking-tight text-white drop-shadow-sm">
                {t('heroBannerTitle')}
              </h1>
              <p class="text-slate-300 text-sm md:text-base font-medium leading-relaxed">
                {t('heroBannerDesc')}
              </p>
            </div>

            {/* Decorative Glass circles */}
            <div class="absolute -right-10 -bottom-10 w-64 h-64 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
            <div class="absolute right-32 -top-10 w-48 h-48 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
          </div>

          {/* Active Splash Screen Image Showcase Card */}
          <div class="glass-panel rounded-3xl p-5 border border-blue-100/90 dark:border-slate-800 bg-gradient-to-r from-blue-50/70 via-indigo-50/40 to-white dark:from-slate-900/90 dark:via-slate-800/80 dark:to-slate-900/90 backdrop-blur-xl shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
            <div class="flex items-center gap-4 min-w-0">
              <div class="relative w-16 h-24 rounded-2xl overflow-hidden shadow-md border-2 border-white dark:border-slate-700 shrink-0 bg-slate-900 flex items-center justify-center">
                <Show
                  when={activeSplashImg()}
                  fallback={
                    <div class="text-[10px] text-white/70 font-bold text-center px-1">
                      {t('rhSplash')}
                    </div>
                  }
                >
                  <img
                    src={getUploadUrl(activeSplashImg())}
                    alt="Active Splash"
                    class="w-full h-full object-cover"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                </Show>
              </div>
              <div class="space-y-1 min-w-0">
                <div class="flex items-center gap-2">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-white shadow-sm">
                    <span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    {t('liveInApp')}
                  </span>
                  <span class="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                    {t('activeSplashArtwork')}
                  </span>
                </div>
                <p class="text-xs text-slate-500 dark:text-slate-400 font-medium truncate max-w-md">
                  {activeSplashImg() || t('defaultSplash')}
                </p>
                <p class="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold">
                  {t('duration')}: {adminSplashData()?.durationSeconds || 5}{t('seconds')} • {t('background')}: {adminSplashData()?.backgroundColor || '#01299a'}
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2.5 shrink-0">
              <A
                href="/splash"
                class="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/25 transition-all cursor-pointer"
              >
                <Sliders size={14} />
                <span>{t('manageSplash')}</span>
              </A>
            </div>
          </div>

          {/* 1. Multi-Role Ecosystem Cards */}
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Customers */}
            <div class="glass-panel rounded-3xl p-6 relative overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-white/90 dark:border-slate-800 bg-white/75 dark:bg-slate-900/80 backdrop-blur-xl">
              <div class="flex items-start justify-between">
                <div class="space-y-1.5">
                  <span class="text-xs font-extrabold text-slate-400 dark:text-slate-400 uppercase tracking-wider">{t('registeredCustomers')}</span>
                  <p class="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{stats().totalCustomers || stats().totalUsers || 0}</p>
                  <div class="flex items-center gap-1.5 pt-1">
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                      {stats().activeUsers || 0} {t('online')}
                    </span>
                  </div>
                </div>
                <div class="w-13 h-13 rounded-2xl bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 ring-4 ring-white/80 dark:ring-slate-800">
                  <Users size={22} />
                </div>
              </div>
            </div>

            {/* Store Suppliers */}
            <div class="glass-panel rounded-3xl p-6 relative overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-white/90 dark:border-slate-800 bg-white/75 dark:bg-slate-900/80 backdrop-blur-xl">
              <div class="flex items-start justify-between">
                <div class="space-y-1.5">
                  <span class="text-xs font-extrabold text-slate-400 dark:text-slate-400 uppercase tracking-wider">{t('storeSuppliers')}</span>
                  <p class="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{stats().totalSuppliers || 0}</p>
                  <div class="flex items-center gap-1.5 pt-1">
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                      {stats().approvedSuppliers || 0} {t('approved')}
                    </span>
                    <Show when={stats().unapprovedSuppliers > 0}>
                      <span class="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                        {stats().unapprovedSuppliers} {t('pending')}
                      </span>
                    </Show>
                  </div>
                </div>
                <div class="w-13 h-13 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 ring-4 ring-white/80 dark:ring-slate-800">
                  <Store size={22} />
                </div>
              </div>
            </div>

            {/* Delivery Riders */}
            <div class="glass-panel rounded-3xl p-6 relative overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-white/90 dark:border-slate-800 bg-white/75 dark:bg-slate-900/80 backdrop-blur-xl">
              <div class="flex items-start justify-between">
                <div class="space-y-1.5">
                  <span class="text-xs font-extrabold text-slate-400 dark:text-slate-400 uppercase tracking-wider">{t('deliveryPartnersCard')}</span>
                  <p class="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{stats().totalRiders || 0}</p>
                  <div class="flex items-center gap-1.5 pt-1">
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300">
                      {stats().approvedRiders || 0} {t('approved')}
                    </span>
                    <Show when={stats().unapprovedRiders > 0}>
                      <span class="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                        {stats().unapprovedRiders} {t('pending')}
                      </span>
                    </Show>
                  </div>
                </div>
                <div class="w-13 h-13 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-md shadow-cyan-500/20 ring-4 ring-white/80 dark:ring-slate-800">
                  <Bike size={22} />
                </div>
              </div>
            </div>

            {/* Total Orders & Volume */}
            <div class="glass-panel rounded-3xl p-6 relative overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-white/90 dark:border-slate-800 bg-white/75 dark:bg-slate-900/80 backdrop-blur-xl">
              <div class="flex items-start justify-between">
                <div class="space-y-1.5">
                  <span class="text-xs font-extrabold text-slate-400 dark:text-slate-400 uppercase tracking-wider">{t('ordersAndGmv')}</span>
                  <p class="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{stats().totalBookings || 0}</p>
                  <div class="flex items-center gap-1.5 pt-1">
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                      ₹{Number(stats().grossOrderVolume || 0).toLocaleString('en-IN')} {t('gmv')}
                    </span>
                  </div>
                </div>
                <div class="w-13 h-13 rounded-2xl bg-gradient-to-tr from-purple-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-purple-500/20 ring-4 ring-white/80">
                  <ShoppingBag size={22} />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Real-Time Order Operations Matrix */}
          <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm space-y-4">
            <div class="flex items-center justify-between pb-2 border-b border-slate-100">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                  <Activity size={18} />
                </div>
                <div>
                  <h2 class="text-sm font-black text-slate-900 tracking-tight">{t('orderLifecycleMatrix')}</h2>
                  <p class="text-[11px] text-slate-500 font-medium">{t('authoritativeMatrix')}</p>
                </div>
              </div>
              <span class="text-xs font-bold text-slate-500">
                {t('activeInPipeline')}: <span class="text-indigo-600 font-black">{stats().activeBookings || 0}</span>
              </span>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {/* Pending */}
              <div class="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-1">
                <span class="text-[10px] font-black uppercase tracking-wider text-amber-700">{t('placedSearching')}</span>
                <p class="text-2xl font-black text-amber-900">{stats().pendingOrders || 0}</p>
                <p class="text-[10px] text-amber-600 font-semibold">{t('awaitingStoreRider')}</p>
              </div>

              {/* Accepted */}
              <div class="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/80 space-y-1">
                <span class="text-[10px] font-black uppercase tracking-wider text-blue-700">{t('storeAccepted')}</span>
                <p class="text-2xl font-black text-blue-900">{stats().acceptedOrders || 0}</p>
                <p class="text-[10px] text-blue-600 font-semibold">{t('confirmedByStore')}</p>
              </div>

              {/* Processing / Ready */}
              <div class="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 space-y-1">
                <span class="text-[10px] font-black uppercase tracking-wider text-indigo-700">{t('preparingReady')}</span>
                <p class="text-2xl font-black text-indigo-900">{stats().processingOrders || 0}</p>
                <p class="text-[10px] text-indigo-600 font-semibold">{t('readyForPickup')}</p>
              </div>

              {/* Out For Delivery */}
              <div class="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200/80 space-y-1">
                <span class="text-[10px] font-black uppercase tracking-wider text-purple-700">{t('outForDelivery')}</span>
                <p class="text-2xl font-black text-purple-900">{stats().outForDeliveryOrders || 0}</p>
                <p class="text-[10px] text-purple-600 font-semibold">{t('riderOnWay')}</p>
              </div>

              {/* Completed */}
              <div class="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-1">
                <span class="text-[10px] font-black uppercase tracking-wider text-emerald-700">{t('delivered')}</span>
                <p class="text-2xl font-black text-emerald-900">{stats().completedOrders || 0}</p>
                <p class="text-[10px] text-emerald-600 font-semibold">{t('deliveredSuccessfully')}</p>
              </div>

              {/* Cancelled */}
              <div class="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/80 space-y-1">
                <span class="text-[10px] font-black uppercase tracking-wider text-rose-700">{t('cancelled')}</span>
                <p class="text-2xl font-black text-rose-900">{stats().cancelledOrders || 0}</p>
                <p class="text-[10px] text-rose-600 font-semibold">
                  {t('store')}: {stats().supplierCancellations || 0} • {t('rider')}: {stats().riderCancellations || 0}
                </p>
              </div>
            </div>
          </div>

          {/* 3. Financial Settlements & Support Emergencies Banner */}
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="p-4 rounded-2xl bg-white/80 border border-slate-200/80 shadow-sm space-y-1">
              <span class="text-[10px] font-black uppercase tracking-wider text-slate-400">{t('platformRevenue')}</span>
              <p class="text-xl font-black text-slate-900">₹{Number(stats().totalPlatformRevenue || 0).toLocaleString('en-IN')}</p>
              <p class="text-[11px] text-slate-500 font-medium">{t('platformRevenueSub')}</p>
            </div>

            <div class="p-4 rounded-2xl bg-white/80 border border-slate-200/80 shadow-sm space-y-1">
              <span class="text-[10px] font-black uppercase tracking-wider text-slate-400">{t('pendingWithdrawals')}</span>
              <p class="text-xl font-black text-amber-600">{stats().pendingWithdrawals || 0} {t('requests')}</p>
              <p class="text-[11px] text-slate-500 font-medium">{t('pendingWithdrawalsSub')}</p>
            </div>

            <div class="p-4 rounded-2xl bg-white/80 border border-slate-200/80 shadow-sm space-y-1">
              <span class="text-[10px] font-black uppercase tracking-wider text-slate-400">{t('totalSettledPayouts')}</span>
              <p class="text-xl font-black text-emerald-600">₹{Number(stats().settledWithdrawalsTotal || 0).toLocaleString('en-IN')}</p>
              <p class="text-[11px] text-slate-500 font-medium">{t('settledPayoutsSub')}</p>
            </div>

            <div class="p-4 rounded-2xl bg-white/80 border border-slate-200/80 shadow-sm space-y-1">
              <span class="text-[10px] font-black uppercase tracking-wider text-slate-400">{t('supportAndEmergencies')}</span>
              <p class="text-xl font-black text-indigo-700">{stats().openSupportRequests || 0} {t('activeTickets')}</p>
              <p class="text-[11px] text-rose-600 font-bold">
                {stats().emergencySupportRequests || 0} {t('emergencyPriority')}
              </p>
            </div>
          </div>

          {/* Charts & Verification Queue Grid */}
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Registration Chart Card */}
            <div class="lg:col-span-2 glass-panel rounded-3xl p-6 shadow-sm border border-white/90 bg-white/75 backdrop-blur-xl space-y-5">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold border border-rose-100">
                    <TrendingUp size={20} />
                  </div>
                  <div>
                    <h3 class="text-base font-extrabold text-slate-900">{t('userGrowthTrend')}</h3>
                    <p class="text-xs text-slate-500 font-medium">{t('daysRegistrationTrend')}</p>
                  </div>
                </div>
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-50 text-rose-600 border border-rose-200">
                  <span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" /> {t('liveTelemetry')}
                </span>
              </div>

              <div class="h-72 w-full pt-2">
                <AreaChartSolid data={chartData()} />
              </div>
            </div>

            {/* KYC Face Verification Glass Card */}
            <div class="glass-panel rounded-3xl p-6 shadow-sm border border-white/90 bg-white/75 backdrop-blur-xl flex flex-col justify-between space-y-5">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold border border-amber-100">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <h3 class="text-base font-extrabold text-slate-900">{t('partnerApprovals')}</h3>
                    <p class="text-xs text-slate-500 font-medium">{t('pendingApprovalsSubtitle')}</p>
                  </div>
                </div>
                <span class="text-xs font-extrabold bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full border border-amber-200">
                  {pendingUsers().length} {t('queue')}
                </span>
              </div>

              <div class="flex-1 space-y-3 overflow-y-auto max-h-[290px] pr-1">
                <Show
                  when={pendingUsers().length > 0}
                  fallback={
                    <div class="h-full flex flex-col items-center justify-center text-center p-8 space-y-2.5 bg-slate-50/60 rounded-2xl border border-slate-100">
                      <div class="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-sm">
                        <Check size={24} class="stroke-[2.5]" />
                      </div>
                      <p class="text-sm font-extrabold text-slate-800">{t('allCaughtUp')}</p>
                      <p class="text-xs text-slate-400 font-medium">{t('noPendingApprovals')}</p>
                    </div>
                  }
                >
                  <For each={pendingUsers()}>
                    {(user) => (
                      <div class="flex items-center justify-between p-3.5 bg-white/90 border border-slate-200/80 rounded-2xl hover:border-rose-200 hover:shadow-md transition-all duration-200">
                        <div class="flex items-center space-x-3 min-w-0">
                          <img
                            src={user.profilePicture ? getUploadUrl(user.profilePicture) : `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || user.username || 'U')}&background=F1F5F9&color=334155&rounded=true`}
                            alt={user.name}
                            class="w-11 h-11 rounded-xl object-cover ring-2 ring-slate-100 shadow-sm"
                          />
                          <div class="truncate">
                            <p class="text-xs font-black text-slate-900 truncate">
                              {user.restaurantName || user.name || user.username}
                            </p>
                            <p class="text-[11px] text-slate-500 capitalize font-medium flex items-center gap-1">
                              <span class={`px-1.5 py-0.5 rounded text-[10px] font-bold ${user.role === 'supplier' ? 'bg-amber-100 text-amber-800' : user.role === 'rider' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'}`}>
                                {user.role === 'supplier' ? t('storePartner') : user.role === 'rider' ? t('delivery') : t('customer')}
                              </span>
                              {user.phoneNumber ? `• ${user.phoneNumber}` : ''}
                            </p>
                          </div>
                        </div>
                        <div class="flex items-center space-x-1.5 shrink-0 pl-2">
                          <A
                            href="/users?view=approvals"
                            class="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white text-[11px] font-extrabold transition-all duration-200 shadow-sm border border-blue-200 cursor-pointer flex items-center gap-1"
                          >
                            <span>Review</span>
                            <ArrowUpRight size={13} />
                          </A>
                        </div>
                      </div>
                    )}
                  </For>
                </Show>
              </div>
            </div>
          </div>
        </div>
      </Show>

      {/* FULL SUPPLIER / PARTNER DETAIL MODAL */}
      <Show when={selectedPendingDetail()}>
        {(user) => (
          <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <div class="bg-white rounded-3xl w-full max-w-xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto border border-slate-100">
              <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                <div class="flex items-center gap-2.5">
                  <Store size={20} class="text-amber-600" />
                  <h3 class="text-base font-black text-slate-900">{user().restaurantName || user().name || 'Partner Details'}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPendingDetail(null)}
                  class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center"
                >
                  ✕
                </button>
              </div>

              <div class="space-y-3 text-xs">
                <div class="grid grid-cols-2 gap-3">
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Owner / Name</span>
                    <p class="font-extrabold text-slate-900 text-sm mt-0.5">{user().ownerName || user().name || user().username}</p>
                    <p class="font-mono text-slate-600 font-bold mt-0.5">{user().phoneNumber || user().phone || 'N/A'}</p>
                  </div>
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Role & Category</span>
                    <p class="font-extrabold text-slate-900 text-sm mt-0.5 uppercase">{user().role || 'supplier'}</p>
                    <p class="text-slate-600 font-semibold mt-0.5">{user().categoryName || user().businessType || 'General'}</p>
                  </div>
                </div>

                <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                  <span class="text-[10px] text-slate-400 font-bold uppercase">Full Address & GPS</span>
                  <p class="font-bold text-slate-800">{user().fullAddress || user().businessAddress || user().address || 'Not provided'}</p>
                  <Show when={user().city || user().state || user().pincode}>
                    <p class="text-slate-600 font-semibold">{[user().city, user().state, user().pincode].filter(Boolean).join(', ')}</p>
                  </Show>
                  <p class="font-mono text-blue-700 font-bold">
                    Lat: {user().latitude || 'Pending'} • Lng: {user().longitude || 'Pending'}
                  </p>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">FSSAI</span>
                    <p class="font-mono font-bold text-slate-800 mt-0.5">{user().fssaiNumber || 'Not Provided'}</p>
                  </div>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">GST</span>
                    <p class="font-mono font-bold text-slate-800 mt-0.5">{user().gstNumber || 'Not Provided'}</p>
                  </div>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">PAN</span>
                    <p class="font-mono font-bold text-slate-800 mt-0.5">{user().panNumber || user().panCard || 'Not Provided'}</p>
                  </div>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">UPI ID</span>
                    <p class="font-mono font-bold text-emerald-700 mt-0.5">{user().upiId || 'Not Provided'}</p>
                  </div>
                </div>

                <Show when={user().openingTime || user().closingTime}>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Store Timings</span>
                    <p class="font-bold text-slate-800 mt-0.5">{user().openingTime || '09:00 AM'} — {user().closingTime || '10:00 PM'}</p>
                  </div>
                </Show>

                <Show when={(Array.isArray(user().photos) && user().photos.length > 0) || user().profilePicture}>
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Uploaded Photos</span>
                    <div class="flex flex-wrap gap-2">
                      <For each={
                        Array.isArray(user().photos) && user().photos.length > 0
                          ? user().photos
                          : (user().profilePicture ? [user().profilePicture] : [])
                      }>
                        {(img) => (
                          <a href={getUploadUrl(img)} target="_blank" rel="noreferrer" class="block w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-white">
                            <img src={getUploadUrl(img)} alt="Store" class="w-full h-full object-cover" />
                          </a>
                        )}
                      </For>
                    </div>
                  </div>
                </Show>
              </div>

              <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <A
                  href="/users?view=approvals"
                  onClick={() => setSelectedPendingDetail(null)}
                  class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all"
                >
                  Open Approval Management →
                </A>
              </div>
            </div>
          </div>
        )}
      </Show>
    </>
  );
};

export default Dashboard;

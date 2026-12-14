import { createSignal, onMount, For, Show } from 'solid-js';
import {
  Settings as SettingsIcon,
  Bell,
  Image,
  Mail,
  ShieldAlert,
  Plus,
  Trash2,
  CheckCircle2,
  Sliders,
  Shield,
  ShoppingBag,
  CreditCard,
  Percent,
  XCircle,
  AlertTriangle,
  MapPin,
  Lock,
  Save,
  Check
} from 'lucide-solid';
import api, { getUploadUrl } from '../services/api';
import { adminSettings, adminSettingsLoaded, setAdminSettings, fetchSettingsCached } from '../services/adminStore';

const Settings = () => {
  const [activeTab, setActiveTab] = createSignal('general');

  const [settings, setSettings] = createSignal({
    appName: 'RideHub Express Ecosystem',
    supportEmail: 'support@ridehub.com',
    logo: '',
    termsAndConditions: '',
    privacyPolicy: '',
    banners: [],
    notices: [],
    orderSettings: {
      autoAssignRadiusKm: 5,
      deliveryOtpRequired: true,
      minOrderAmount: 50,
      maxItemsPerOrder: 30,
      estimatedPrepTimeMinutes: 15,
    },
    paymentSettings: {
      codEnabled: true,
      onlinePaymentEnabled: true,
      upiDirectEnabled: true,
      razorpayActive: true,
      cashfreeActive: false,
    },
    commissionSettings: {
      platformCommissionPercent: 0,
      riderSharePercent: 0,
      supplierTakeRatePercent: 0,
      taxGstPercent: 0,
    },
    cancellationRules: {
      freeCancellationMinutes: 2,
      maxCustomerCancellationsPerDay: 3,
      allowCancellationAfterStoreAccept: false,
    },
    penaltySettings: {
      storeDeclinePenaltyAmount: 50,
      riderRejectPenaltyAmount: 25,
      autoWaiveFirstOffense: true,
    },
    locationSettings: {
      cityCenterLat: 23.2505,
      cityCenterLng: 77.4065,
      defaultCityName: 'Bhopal Central',
      maxDeliveryRadiusKm: 15,
    },
    notificationSettings: {
      pushNotificationsEnabled: true,
      smsOtpEnabled: true,
      emailAlertsForEmergency: true,
    },
    securitySettings: {
      requireAdmin2FA: false,
      sessionTimeoutHours: 24,
      allowMultipleAdminLogins: true,
    }
  });

  const [loading, setLoading] = createSignal(!adminSettingsLoaded());
  const [successMsg, setSuccessMsg] = createSignal('');
  const [saving, setSaving] = createSignal(false);
  const [newNotice, setNewNotice] = createSignal({ title: '', content: '' });
  const [roleTextColors, setRoleTextColors] = createSignal({
    supplier: '#0F172A',
    customer: '#0F172A',
    rider: '#0F172A',
  });
  const [savingColors, setSavingColors] = createSignal(false);

  const highContrastPalette = [
    { name: 'Slate Ink', hex: '#0F172A' },
    { name: 'Pure Charcoal', hex: '#1E293B' },
    { name: 'Deep Black', hex: '#111827' },
    { name: 'Royal Navy', hex: '#1E3A8A' },
    { name: 'Cobalt Blue', hex: '#1D4ED8' },
    { name: 'Indigo Ink', hex: '#3730A3' },
    { name: 'Deep Violet', hex: '#5B21B6' },
    { name: 'Plum Berry', hex: '#701A75' },
    { name: 'Crimson Dark', hex: '#991B1B' },
    { name: 'Burnt Rust', hex: '#9A3412' },
    { name: 'Amber Brown', hex: '#92400E' },
    { name: 'Forest Green', hex: '#065F46' },
    { name: 'Emerald Ink', hex: '#047857' },
    { name: 'Deep Teal', hex: '#115E59' },
  ];

  const applySettingsData = (data) => {
    if (!data) return;
    setSettings(prev => ({
      ...prev,
      ...data,
      orderSettings: { ...prev.orderSettings, ...(data.orderSettings || {}) },
      paymentSettings: { ...prev.paymentSettings, ...(data.paymentSettings || {}) },
      commissionSettings: { ...prev.commissionSettings, ...(data.commissionSettings || {}) },
      cancellationRules: { ...prev.cancellationRules, ...(data.cancellationRules || {}) },
      penaltySettings: { ...prev.penaltySettings, ...(data.penaltySettings || {}) },
      locationSettings: { ...prev.locationSettings, ...(data.locationSettings || {}) },
      notificationSettings: { ...prev.notificationSettings, ...(data.notificationSettings || {}) },
      securitySettings: { ...prev.securitySettings, ...(data.securitySettings || {}) },
    }));
  };

  const fetchSettings = async (force = false) => {
    try {
      if (!adminSettingsLoaded() || force) {
        setLoading(true);
      }
      const data = await fetchSettingsCached(force);
      applySettingsData(data);
    } catch (err) {
      console.error('Error fetching settings:', err);
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    if (adminSettingsLoaded()) {
      applySettingsData(adminSettings());
      setLoading(false);
    }
    fetchSettings(false);
    api.get('/settings/text-colors').then((res) => {
      if (res.data?.success && res.data?.roleTextColors) {
        setRoleTextColors((prev) => ({ ...prev, ...res.data.roleTextColors }));
      }
    }).catch(() => {});
  });

  const handleSaveTextColors = async () => {
    try {
      setSavingColors(true);
      setSuccessMsg('');
      const res = await api.put('/settings/text-colors', roleTextColors());
      if (res.data?.success) {
        if (res.data?.roleTextColors) setRoleTextColors(res.data.roleTextColors);
        setSuccessMsg('Role-wise global text colors saved and broadcast live to all connected apps!');
        setTimeout(() => setSuccessMsg(''), 4000);
      }
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to update role text colors');
    } finally {
      setSavingColors(false);
    }
  };

  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      setSuccessMsg('');
      const res = await api.put('/admin/settings', settings());
      if (res.data?.success) {
        setAdminSettings(settings());
        setSuccessMsg('Configurations successfully saved to MongoDB database!');
        setTimeout(() => setSuccessMsg(''), 3500);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleAddNotice = async (e) => {
    e.preventDefault();
    const notice = newNotice();
    if (!notice.title || !notice.content) return;
    try {
      const updatedNotices = [...(settings().notices || []), { ...notice, isActive: true, createdAt: new Date() }];
      const res = await api.put('/admin/settings', { notices: updatedNotices });
      if (res.data?.success) {
        setSettings(prev => ({ ...prev, notices: updatedNotices }));
        setNewNotice({ title: '', content: '' });
      }
    } catch (err) {
      console.error('Failed to add notice:', err);
    }
  };

  const handleToggleNotice = async (index) => {
    try {
      const updated = [...(settings().notices || [])];
      updated[index].isActive = !updated[index].isActive;
      await api.put('/admin/settings', { notices: updated });
      setSettings(prev => ({ ...prev, notices: updated }));
    } catch (err) {
      console.error('Failed to toggle notice:', err);
    }
  };

  const handleDeleteNotice = async (index) => {
    try {
      const updated = (settings().notices || []).filter((_, idx) => idx !== index);
      await api.put('/admin/settings', { notices: updated });
      setSettings(prev => ({ ...prev, notices: updated }));
    } catch (err) {
      console.error('Failed to delete notice:', err);
    }
  };

  const settingSections = [
    { id: 'general', label: 'General Settings', icon: SettingsIcon },
    { id: 'order', label: 'Order Settings', icon: ShoppingBag },
    { id: 'payment', label: 'Payment Settings', icon: CreditCard },
    { id: 'commission', label: 'Commission Settings', icon: Percent },
    { id: 'cancellation', label: 'Cancellation Rules', icon: XCircle },
    { id: 'penalty', label: 'Penalty Settings', icon: AlertTriangle },
    { id: 'location', label: 'Location Settings', icon: MapPin },
    { id: 'notification', label: 'Notification Settings', icon: Bell },
    { id: 'security', label: 'Security Settings', icon: Lock },
    { id: 'text_colors', label: 'Role Text Colors', icon: Sliders },
  ];

  return (
    <div class="space-y-6 animate-fade-in max-w-7xl mx-auto pb-16">
      {/* ── HEADER ── */}
      <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-black text-slate-900 flex items-center gap-2.5">
            <Sliders class="text-slate-800" size={24} />
            <span>Master System Configuration (प्रणाली विन्यास)</span>
          </h1>
          <p class="text-xs text-slate-500 font-medium mt-0.5">
            Organized platform parameters, financial rates, cancellation policies, and operational boundaries.
          </p>
        </div>

        <button
          onClick={handleSaveSettings}
          disabled={saving()}
          class="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-blue-500/25 flex items-center gap-1.5 transition-all self-start sm:self-center cursor-pointer"
        >
          <Save size={14} />
          <span>{saving() ? 'Saving...' : 'Save Configuration'}</span>
        </button>
      </div>

      <Show when={successMsg()}>
        <div class="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{successMsg()}</span>
        </div>
      </Show>

      {/* ── 9 ORGANIZED SECTIONS NAVIGATION (Requirement 13) ── */}
      <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
        <For each={settingSections}>
          {(sec) => {
            const Icon = sec.icon;
            const isActive = () => activeTab() === sec.id;
            return (
              <button
                onClick={() => setActiveTab(sec.id)}
                class={`px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${isActive()
                  ? 'bg-slate-900 text-white shadow-md shadow-slate-900/15 scale-[1.02]'
                  : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200/80'
                  }`}
              >
                <Icon size={14} class={isActive() ? 'text-white' : 'text-slate-400'} />
                <span>{sec.label}</span>
              </button>
            );
          }}
        </For>
      </div>

      {/* ── TAB CONTENT CONTAINERS ── */}
      <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-6">
        {/* 1. General Settings */}
        <Show when={activeTab() === 'general'}>
          <div class="space-y-4 animate-fade-in text-xs">
            <h3 class="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <SettingsIcon size={16} class="text-blue-600" /> Platform Brand & Legal Identity
            </h3>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">App Brand Name</label>
                <input
                  type="text"
                  value={settings().appName}
                  onInput={(e) => setSettings({ ...settings(), appName: e.currentTarget.value })}
                  class="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                />
              </div>

              <div>
                <label class="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Official Support Email</label>
                <input
                  type="email"
                  value={settings().supportEmail}
                  onInput={(e) => setSettings({ ...settings(), supportEmail: e.currentTarget.value })}
                  class="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                />
              </div>
            </div>

            <div>
              <label class="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Terms & Conditions (नियम व शर्तें)</label>
              <textarea
                rows={4}
                value={settings().termsAndConditions}
                onInput={(e) => setSettings({ ...settings(), termsAndConditions: e.currentTarget.value })}
                class="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>

            <div>
              <label class="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Privacy Policy (गोपनीयता नीति)</label>
              <textarea
                rows={4}
                value={settings().privacyPolicy}
                onInput={(e) => setSettings({ ...settings(), privacyPolicy: e.currentTarget.value })}
                class="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>
          </div>
        </Show>

        {/* 2. Order Settings */}
        <Show when={activeTab() === 'order'}>
          <div class="space-y-4 animate-fade-in text-xs">
            <h3 class="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <ShoppingBag size={16} class="text-orange-600" /> Order Lifecycle Rules
            </h3>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Auto-Assign Rider Search Radius (Km)</label>
                <p class="text-[11px] text-slate-500">Maximum distance to ping online riders for new orders.</p>
                <input
                  type="number"
                  value={settings().orderSettings?.autoAssignRadiusKm || 5}
                  onInput={(e) => setSettings({
                    ...settings(),
                    orderSettings: { ...settings().orderSettings, autoAssignRadiusKm: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Minimum Order Value (₹)</label>
                <p class="text-[11px] text-slate-500">Cart total threshold required before customer checkout.</p>
                <input
                  type="number"
                  value={settings().orderSettings?.minOrderAmount || 50}
                  onInput={(e) => setSettings({
                    ...settings(),
                    orderSettings: { ...settings().orderSettings, minOrderAmount: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Delivery Handover OTP Verification</label>
                <p class="text-[11px] text-slate-500">Require customer OTP before rider can complete drop-off.</p>
                <label class="flex items-center gap-2 font-bold cursor-pointer mt-1">
                  <input
                    type="checkbox"
                    checked={settings().orderSettings?.deliveryOtpRequired ?? true}
                    onChange={(e) => setSettings({
                      ...settings(),
                      orderSettings: { ...settings().orderSettings, deliveryOtpRequired: e.currentTarget.checked }
                    })}
                    class="w-4 h-4 rounded text-blue-600"
                  />
                  <span>Mandatory Delivery OTP Enabled</span>
                </label>
              </div>

              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Estimated Food Prep Time (Minutes)</label>
                <p class="text-[11px] text-slate-500">Default preparation window allocated to stores.</p>
                <input
                  type="number"
                  value={settings().orderSettings?.estimatedPrepTimeMinutes || 15}
                  onInput={(e) => setSettings({
                    ...settings(),
                    orderSettings: { ...settings().orderSettings, estimatedPrepTimeMinutes: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
            </div>
          </div>
        </Show>

        {/* 3. Payment Settings */}
        <Show when={activeTab() === 'payment'}>
          <div class="space-y-4 animate-fade-in text-xs">
            <h3 class="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <CreditCard size={16} class="text-cyan-600" /> Gateway & Payment Options
            </h3>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <label class="font-extrabold text-slate-800">Cash on Delivery (COD)</label>
                <label class="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings().paymentSettings?.codEnabled ?? true}
                    onChange={(e) => setSettings({
                      ...settings(),
                      paymentSettings: { ...settings().paymentSettings, codEnabled: e.currentTarget.checked }
                    })}
                    class="w-4 h-4 rounded text-cyan-600"
                  />
                  <span>Allow Cash on Delivery</span>
                </label>
              </div>

              <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <label class="font-extrabold text-slate-800">UPI Direct Intent / QR</label>
                <label class="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings().paymentSettings?.upiDirectEnabled ?? true}
                    onChange={(e) => setSettings({
                      ...settings(),
                      paymentSettings: { ...settings().paymentSettings, upiDirectEnabled: e.currentTarget.checked }
                    })}
                    class="w-4 h-4 rounded text-cyan-600"
                  />
                  <span>Allow Direct UPI Apps (PhonePe, GPay, Paytm)</span>
                </label>
              </div>

              <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <label class="font-extrabold text-slate-800">Razorpay Gateway</label>
                <label class="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings().paymentSettings?.razorpayActive ?? true}
                    onChange={(e) => setSettings({
                      ...settings(),
                      paymentSettings: { ...settings().paymentSettings, razorpayActive: e.currentTarget.checked }
                    })}
                    class="w-4 h-4 rounded text-cyan-600"
                  />
                  <span>Razorpay Integration Enabled</span>
                </label>
              </div>
            </div>
          </div>
        </Show>

        {/* 4. Commission Settings */}
        <Show when={activeTab() === 'commission'}>
          <div class="space-y-4 animate-fade-in text-xs">
            <h3 class="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <Percent size={16} class="text-emerald-600" /> Platform Commission & Revenue Splits
            </h3>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Platform Take Rate (%)</label>
                <input
                  type="number"
                  value={settings().commissionSettings?.platformCommissionPercent ?? 0}
                  onInput={(e) => setSettings({
                    ...settings(),
                    commissionSettings: { ...settings().commissionSettings, platformCommissionPercent: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Rider Delivery Share (%)</label>
                <input
                  type="number"
                  value={settings().commissionSettings?.riderSharePercent ?? 0}
                  onInput={(e) => setSettings({
                    ...settings(),
                    commissionSettings: { ...settings().commissionSettings, riderSharePercent: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">GST / Tax Rate (%)</label>
                <input
                  type="number"
                  value={settings().commissionSettings?.taxGstPercent ?? 0}
                  onInput={(e) => setSettings({
                    ...settings(),
                    commissionSettings: { ...settings().commissionSettings, taxGstPercent: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
            </div>
          </div>
        </Show>

        {/* 5. Cancellation Rules */}
        <Show when={activeTab() === 'cancellation'}>
          <div class="space-y-4 animate-fade-in text-xs">
            <h3 class="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <XCircle size={16} class="text-rose-600" /> Customer & Store Cancellation Rules
            </h3>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Free Cancellation Window (Minutes)</label>
                <p class="text-[11px] text-slate-500">Customer can cancel without fee within this time after placing order.</p>
                <input
                  type="number"
                  value={settings().cancellationRules?.freeCancellationMinutes || 2}
                  onInput={(e) => setSettings({
                    ...settings(),
                    cancellationRules: { ...settings().cancellationRules, freeCancellationMinutes: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Max Cancellations Allowed / User / Day</label>
                <input
                  type="number"
                  value={settings().cancellationRules?.maxCustomerCancellationsPerDay || 3}
                  onInput={(e) => setSettings({
                    ...settings(),
                    cancellationRules: { ...settings().cancellationRules, maxCustomerCancellationsPerDay: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
            </div>
          </div>
        </Show>

        {/* 6. Penalty Settings */}
        <Show when={activeTab() === 'penalty'}>
          <div class="space-y-4 animate-fade-in text-xs">
            <h3 class="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <AlertTriangle size={16} class="text-amber-600" /> Merchant & Partner Penalty Rules
            </h3>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Store Order Decline Penalty (₹)</label>
                <p class="text-[11px] text-slate-500">Fine charged to store for declining placed orders without reason.</p>
                <input
                  type="number"
                  value={settings().penaltySettings?.storeDeclinePenaltyAmount || 50}
                  onInput={(e) => setSettings({
                    ...settings(),
                    penaltySettings: { ...settings().penaltySettings, storeDeclinePenaltyAmount: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Rider Order Drop Penalty (₹)</label>
                <input
                  type="number"
                  value={settings().penaltySettings?.riderRejectPenaltyAmount || 25}
                  onInput={(e) => setSettings({
                    ...settings(),
                    penaltySettings: { ...settings().penaltySettings, riderRejectPenaltyAmount: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
            </div>
          </div>
        </Show>

        {/* 7. Location Settings */}
        <Show when={activeTab() === 'location'}>
          <div class="space-y-4 animate-fade-in text-xs">
            <h3 class="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <MapPin size={16} class="text-blue-600" /> Operational Territory & Geofencing
            </h3>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Default City Center Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={settings().locationSettings?.cityCenterLat || 23.2505}
                  onInput={(e) => setSettings({
                    ...settings(),
                    locationSettings: { ...settings().locationSettings, cityCenterLat: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Default City Center Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={settings().locationSettings?.cityCenterLng || 77.4065}
                  onInput={(e) => setSettings({
                    ...settings(),
                    locationSettings: { ...settings().locationSettings, cityCenterLng: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Max Delivery Radius (Km)</label>
                <input
                  type="number"
                  value={settings().locationSettings?.maxDeliveryRadiusKm || 15}
                  onInput={(e) => setSettings({
                    ...settings(),
                    locationSettings: { ...settings().locationSettings, maxDeliveryRadiusKm: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
            </div>
          </div>
        </Show>

        {/* 8. Notification Settings */}
        <Show when={activeTab() === 'notification'}>
          <div class="space-y-4 animate-fade-in text-xs">
            <h3 class="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <Bell size={16} class="text-yellow-600" /> Push Broadcasts & System Notices
            </h3>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <label class="font-extrabold text-slate-800">FCM Push Notifications</label>
                <label class="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings().notificationSettings?.pushNotificationsEnabled ?? true}
                    onChange={(e) => setSettings({
                      ...settings(),
                      notificationSettings: { ...settings().notificationSettings, pushNotificationsEnabled: e.currentTarget.checked }
                    })}
                    class="w-4 h-4 rounded text-yellow-600"
                  />
                  <span>Enable Real-time Firebase Cloud Messaging</span>
                </label>
              </div>

              <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <label class="font-extrabold text-slate-800">SMS Gateway Alerts</label>
                <label class="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings().notificationSettings?.smsOtpEnabled ?? true}
                    onChange={(e) => setSettings({
                      ...settings(),
                      notificationSettings: { ...settings().notificationSettings, smsOtpEnabled: e.currentTarget.checked }
                    })}
                    class="w-4 h-4 rounded text-yellow-600"
                  />
                  <span>Send SMS verification codes for auth</span>
                </label>
              </div>
            </div>

            {/* In-app Notices List */}
            <div class="pt-3 border-t border-slate-100 space-y-3">
              <h4 class="font-extrabold text-slate-800">In-App Banner Notices</h4>
              <form onSubmit={handleAddNotice} class="flex gap-2">
                <input
                  type="text"
                  placeholder="Notice Title..."
                  value={newNotice().title}
                  onInput={(e) => setNewNotice({ ...newNotice(), title: e.currentTarget.value })}
                  class="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                />
                <input
                  type="text"
                  placeholder="Notice Content..."
                  value={newNotice().content}
                  onInput={(e) => setNewNotice({ ...newNotice(), content: e.currentTarget.value })}
                  class="flex-1 p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
                <button type="submit" class="px-4 py-2 bg-slate-900 text-white rounded-xl font-bold cursor-pointer">
                  Publish
                </button>
              </form>

              <div class="space-y-1.5 max-h-48 overflow-y-auto">
                <For each={settings().notices || []}>
                  {(notice, idx) => (
                    <div class="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                      <div>
                        <p class="font-bold text-slate-800">{notice.title}</p>
                        <p class="text-[11px] text-slate-500">{notice.content}</p>
                      </div>
                      <div class="flex items-center gap-1.5">
                        <button onClick={() => handleToggleNotice(idx())} class="text-[10px] font-bold px-2 py-0.5 rounded bg-white border cursor-pointer">
                          {notice.isActive ? 'Active' : 'Off'}
                        </button>
                        <button onClick={() => handleDeleteNotice(idx())} class="text-rose-500 hover:text-rose-700 cursor-pointer">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </div>
        </Show>

        {/* 9. Security Settings */}
        <Show when={activeTab() === 'security'}>
          <div class="space-y-4 animate-fade-in text-xs">
            <h3 class="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <Lock size={16} class="text-slate-800" /> Administrative Security & Session Policies
            </h3>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <label class="font-extrabold text-slate-800">Admin 2-Factor Authentication (2FA)</label>
                <label class="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings().securitySettings?.requireAdmin2FA ?? false}
                    onChange={(e) => setSettings({
                      ...settings(),
                      securitySettings: { ...settings().securitySettings, requireAdmin2FA: e.currentTarget.checked }
                    })}
                    class="w-4 h-4 rounded text-slate-800"
                  />
                  <span>Require OTP confirmation on Super Admin login</span>
                </label>
              </div>

              <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <label class="font-extrabold text-slate-800">Admin Session Lifetime (Hours)</label>
                <input
                  type="number"
                  value={settings().securitySettings?.sessionTimeoutHours || 24}
                  onInput={(e) => setSettings({
                    ...settings(),
                    securitySettings: { ...settings().securitySettings, sessionTimeoutHours: Number(e.currentTarget.value) }
                  })}
                  class="w-full p-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
            </div>
          </div>
        </Show>

        {/* 10. Role-Wise Global Text Color Control */}
        <Show when={activeTab() === 'text_colors'}>
          <div class="space-y-5 animate-fade-in text-xs">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100">
              <div>
                <h3 class="text-sm font-black text-slate-900">Role-Wise Global Text Color Control</h3>
                <p class="text-[11px] text-slate-500 mt-0.5">
                  Configure readable, high-contrast primary text colors per role. Updates apply live via Socket.IO without altering buttons or error badges.
                </p>
              </div>
              <button
                type="button"
                disabled={savingColors()}
                onClick={handleSaveTextColors}
                class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={14} />
                <span>{savingColors() ? 'Applying...' : 'Save & Apply Text Colors'}</span>
              </button>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <For each={[
                { key: 'supplier', title: 'Supplier App', sample: 'New Order #RH1042 • Pickup Ready' },
                { key: 'customer', title: 'Customer App', sample: 'Fresh Groceries & Hot Meals Nearby' },
                { key: 'rider', title: 'Delivery Partner App', sample: 'Active Delivery • Pocket ₹450' },
              ]}>
                {(roleItem) => {
                  const currentHex = () => roleTextColors()[roleItem.key] || '#0F172A';
                  return (
                    <div class="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                      <div class="flex items-center justify-between">
                        <span class="font-black text-slate-900 text-sm">{roleItem.title}</span>
                        <span class="font-mono text-[11px] font-bold px-2 py-0.5 bg-white rounded-lg border border-slate-200">
                          {currentHex()}
                        </span>
                      </div>

                      {/* Live Preview Box */}
                      <div class="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                        <span class="text-[10px] font-bold uppercase text-slate-400">Live Typography Preview</span>
                        <p class="text-sm font-extrabold" style={{ color: currentHex() }}>
                          {roleItem.sample}
                        </p>
                        <p class="text-xs font-medium" style={{ color: currentHex() }}>
                          Body text & order details appear in this color.
                        </p>
                      </div>

                      {/* Curated High-Contrast Palette */}
                      <div class="grid grid-cols-7 gap-2">
                        <For each={highContrastPalette}>
                          {(c) => (
                            <button
                              type="button"
                              title={`${c.name} (${c.hex})`}
                              onClick={() => setRoleTextColors((prev) => ({ ...prev, [roleItem.key]: c.hex }))}
                              class={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                                currentHex().toUpperCase() === c.hex.toUpperCase()
                                  ? 'border-blue-600 scale-110 ring-2 ring-blue-300'
                                  : 'border-white shadow-sm hover:scale-105'
                              }`}
                              style={{ 'background-color': c.hex }}
                            />
                          )}
                        </For>
                      </div>
                    </div>
                  );
                }}
              </For>
            </div>
          </div>
        </Show>
      </div>
    </div>
  );
};

export default Settings;

import { createSignal, onMount, For, Show } from 'solid-js';
import api, { getUploadUrl } from '../services/api';
import {
  adminNotifications,
  adminNotificationsLoaded,
  fetchNotificationsCached,
  adminUsers,
  adminUsersLoaded,
  fetchUsersCached
} from '../services/adminStore';
import { Bell, Send, Trash2, Users, Search, Image as ImageIcon, AlertCircle, CheckCircle2, User, Radio, Sparkles } from 'lucide-solid';

export default function Notifications() {
  const [form, setForm] = createSignal({ title: '', message: '', target: 'all_users', userId: '' });
  const [imageFile, setImageFile] = createSignal(null);
  const [imagePreview, setImagePreview] = createSignal(null);
  const [sending, setSending] = createSignal(false);
  const [result, setResult] = createSignal(null);
  const [history, setHistory] = createSignal(adminNotifications());
  const [loadingHistory, setLoadingHistory] = createSignal(!adminNotificationsLoaded());
  const [users, setUsers] = createSignal(adminUsers());
  const [userSearch, setUserSearch] = createSignal('');
  const [showUserDropdown, setShowUserDropdown] = createSignal(false);
  const [confirmBroadcastOpen, setConfirmBroadcastOpen] = createSignal(false);

  const handleFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      setResult({ success: false, message: 'Banner image must be 300 KB or smaller.' });
      e.target.value = '';
      return;
    }

    setResult(null);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const estimatedRecipients = () => {
    const list = Array.isArray(users()) ? users() : [];
    const t = form().target;
    if (t === 'specific') return form().userId ? 1 : 0;
    if (t === 'customer') return list.filter(u => String(u.role || 'customer').toLowerCase() === 'customer').length;
    if (t === 'rider') return list.filter(u => ['rider', 'delivery_partner', 'driver', 'provider'].includes(String(u.role || '').toLowerCase())).length;
    if (t === 'supplier') return list.filter(u => ['supplier', 'seller_partner', 'restaurant', 'store'].includes(String(u.role || '').toLowerCase())).length;
    return list.length;
  };

  const previewSampleName = () => {
    if (form().target === 'specific' && selectedUser()) {
      return (selectedUser().name || selectedUser().username || '').trim();
    }
    return 'Rahul';
  };

  const resolvePreviewText = (raw) => {
    const nm = previewSampleName();
    return String(raw || '')
      .replace(/\{name\}\s*,?/gi, nm ? `${nm},` : '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  };

  const fetchHistory = async (force = false) => {
    try {
      if (!adminNotificationsLoaded() || force) {
        setLoadingHistory(true);
      }
      const data = await fetchNotificationsCached(force);
      setHistory(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Error fetching history', e);
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const fetchUsers = async (force = false) => {
    try {
      const data = await fetchUsersCached(force);
      setUsers(Array.isArray(data) ? data : []);
    } catch (e) {
      setUsers([]);
    }
  };

  onMount(() => {
    if (adminNotificationsLoaded()) {
      setHistory(adminNotifications());
      setLoadingHistory(false);
    }
    if (adminUsersLoaded()) {
      setUsers(adminUsers());
    }
    fetchHistory(false);
    fetchUsers(false);
  });

  const handleSend = (e) => {
    e.preventDefault();
    const currentForm = form();
    if (!currentForm.message.trim()) return;
    if (currentForm.target === 'specific' && !currentForm.userId) return;
    setConfirmBroadcastOpen(true);
  };

  const confirmAndDispatch = async () => {
    const currentForm = form();
    setConfirmBroadcastOpen(false);
    try {
      setSending(true);
      setResult(null);

      const formData = new FormData();
      formData.append('title', currentForm.title);
      formData.append('message', currentForm.message);
      formData.append('target', currentForm.target);
      if (currentForm.target === 'specific' && currentForm.userId) {
        formData.append('userId', currentForm.userId);
      }
      if (imageFile()) {
        formData.append('image', imageFile());
      }

      const res = await api.post('/admin/send-notification', formData);

      if (res.data.success) {
        setResult({ success: true, message: `Notification dispatched successfully to target recipients!` });
        setForm({ title: '', message: '', target: 'all_users', userId: '' });
        setUserSearch('');
        setImageFile(null);
        setImagePreview(null);
        fetchHistory(true);
      }
    } catch (err) {
      setResult({ success: false, message: err.response?.data?.message || 'Failed to dispatch notification.' });
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id, title, text, createdAt) => {
    if (!window.confirm('Are you sure you want to delete this notification broadcast?')) return;
    try {
      setHistory(prev => (Array.isArray(prev) ? prev.filter(n => n._id !== id && n.text !== text) : []));
      const res = await api.post('/admin/delete-notification', { id, title, text, createdAt });
      if (res.data?.success) {
        fetchHistory(true);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete notification.');
      fetchHistory(true);
    }
  };

  const filteredUsers = () => {
    const list = Array.isArray(users()) ? users() : [];
    const search = userSearch().trim().toLowerCase();
    return list.filter(u =>
      search === '' ? true :
        (u.name || '').toLowerCase().includes(search) ||
        (u.username || '').toLowerCase().includes(search) ||
        (u.phoneNumber || '').includes(search)
    ).slice(0, 8);
  };

  const selectedUser = () => {
    const list = Array.isArray(users()) ? users() : [];
    return list.find(u => u._id === form().userId);
  };

  const audienceOptions = [
    { id: 'all_users', label: '👥 Everyone (All)' },
    { id: 'customer', label: '🛍️ Customers Only' },
    { id: 'rider', label: '🚴 Riders Only' },
    { id: 'supplier', label: '🏪 Stores Only' },
    { id: 'specific', label: '🎯 Specific User' },
  ];

  return (
    <div class="space-y-6">
      {/* Header */}
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-yellow-50 border border-yellow-200 flex items-center justify-center text-yellow-600 shadow-sm">
          <Bell size={20} />
        </div>
        <div>
          <h1 class="text-2xl font-black text-slate-900 tracking-tight">Push Notification Broadcast Center</h1>
          <p class="text-xs text-slate-500 font-medium">Send real-time alerts and promotional announcements to customers, riders, or stores</p>
        </div>
      </div>

      <Show when={result()}>
        <div class={`p-4 rounded-2xl border flex items-center gap-3 text-xs font-bold shadow-sm ${result().success ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}>
          <Show when={result().success} fallback={<AlertCircle size={18} class="text-rose-500" />}>
            <CheckCircle2 size={18} class="text-emerald-500" />
          </Show>
          <span>{result().message}</span>
        </div>
      </Show>

      {/* Grid: Compose (Left) & History (Right) */}
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Compose */}
        <div class="lg:col-span-6 glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm space-y-4">
          <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Sparkles size={18} class="text-indigo-600" />
            <h2 class="text-base font-extrabold text-slate-900">Compose Broadcast</h2>
          </div>

          <form onSubmit={handleSend} class="space-y-4 text-xs font-medium">
            {/* Target Audience */}
            <div>
              <label class="block text-[11px] font-extrabold text-slate-500 mb-1.5 uppercase tracking-wider">Target Audience</label>
              <div class="grid grid-cols-2 gap-2">
                <For each={audienceOptions}>
                  {(tgt) => (
                    <button
                      type="button"
                      onClick={() => setForm(f => ({ ...f, target: tgt.id }))}
                      class={`p-2.5 rounded-xl border text-left font-bold transition-all cursor-pointer ${form().target === tgt.id
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-900 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                      {tgt.label}
                    </button>
                  )}
                </For>
              </div>
            </div>

            {/* Specific User Search */}
            <Show when={form().target === 'specific'}>
              <div class="relative">
                <label class="block text-[11px] font-extrabold text-slate-500 mb-1 uppercase tracking-wider">Search Recipient</label>
                <input
                  type="text"
                  placeholder="Type name or phone number..."
                  value={userSearch()}
                  onFocus={() => setShowUserDropdown(true)}
                  onInput={(e) => {
                    setUserSearch(e.currentTarget.value);
                    setShowUserDropdown(true);
                  }}
                  class="glass-input w-full px-3.5 py-2.5 rounded-xl text-xs"
                />
                <Show when={selectedUser()}>
                  <p class="text-[11px] text-emerald-600 font-bold mt-1">
                    Selected: {selectedUser().name || selectedUser().username} ({selectedUser().phoneNumber || selectedUser().email})
                  </p>
                </Show>
                <Show when={showUserDropdown() && filteredUsers().length > 0}>
                  <div class="absolute top-full left-0 right-0 z-30 bg-white border border-slate-200 rounded-2xl shadow-xl mt-1 max-h-48 overflow-y-auto divide-y divide-slate-100">
                    <For each={filteredUsers()}>
                      {(u) => (
                        <div
                          onClick={() => {
                            setForm(f => ({ ...f, userId: u._id }));
                            setUserSearch(u.name || u.username);
                            setShowUserDropdown(false);
                          }}
                          class="p-2.5 hover:bg-slate-50 cursor-pointer flex items-center justify-between"
                        >
                          <div>
                            <p class="font-bold text-slate-800">{u.name || u.username}</p>
                            <p class="text-[10px] text-slate-400">{u.role} • {u.phoneNumber || u.email}</p>
                          </div>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            </Show>

            {/* Title */}
            <div>
              <label class="block text-[11px] font-extrabold text-slate-500 mb-1 uppercase tracking-wider">Title (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Flash Offer 50% Off or Delivery Update"
                value={form().title}
                onInput={e => setForm(f => ({ ...f, title: e.currentTarget.value }))}
                class="glass-input w-full px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-800"
                maxLength={80}
              />
            </div>

            {/* Message Body */}
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">Broadcast Message *</label>
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, message: `${f.message ? f.message + ' ' : ''}{name}, ` }))}
                  class="px-2 py-0.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-[10px] font-extrabold cursor-pointer"
                >
                  + Insert {'{name}'}
                </button>
              </div>
              <textarea
                rows={3}
                placeholder="Type the message body (use {name} for recipient first name personalization)..."
                value={form().message}
                onInput={e => setForm(f => ({ ...f, message: e.currentTarget.value }))}
                required
                maxLength={300}
                class="glass-input w-full px-3.5 py-2.5 rounded-xl text-xs font-medium"
              />
            </div>

            {/* Live Personalization Preview */}
            <Show when={form().title.trim() || form().message.trim()}>
              <div class="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                <div class="flex items-center justify-between text-[10px] font-extrabold uppercase text-slate-400">
                  <span>Live Preview (Sample: {previewSampleName() || 'No Name'})</span>
                  <span>Est. Recipients: {estimatedRecipients()}</span>
                </div>
                <Show when={form().title.trim()}>
                  <p class="font-extrabold text-slate-900 text-xs">{resolvePreviewText(form().title)}</p>
                </Show>
                <p class="text-slate-700 text-xs">{resolvePreviewText(form().message)}</p>
              </div>
            </Show>

            {/* Image Upload */}
            <div>
              <label class="block text-[11px] font-extrabold text-slate-500 mb-1 uppercase tracking-wider">Attach Banner Image (Optional, Max 300 KB)</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                class="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-600 hover:file:bg-indigo-100 cursor-pointer"
              />
              <Show when={imagePreview()}>
                <div class="mt-2 relative w-32 h-20 rounded-xl overflow-hidden border border-slate-200 shadow-sm">
                  <img src={imagePreview()} alt="Preview" class="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => { setImageFile(null); setImagePreview(null); }}
                    class="absolute top-1 right-1 bg-black/70 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </Show>
            </div>

            <button
              type="submit"
              disabled={sending() || !form().message.trim()}
              class="w-full bg-gradient-to-r from-yellow-500 via-amber-500 to-yellow-600 hover:from-yellow-600 hover:to-amber-600 text-slate-900 font-black py-3 rounded-2xl transition-all shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 text-xs uppercase tracking-wider disabled:opacity-50 cursor-pointer"
            >
              <Send size={15} />
              <span>{sending() ? 'Sending Broadcast...' : 'Dispatch Push Notification'}</span>
            </button>
          </form>
        </div>

        {/* Right Column: Broadcast History */}
        <div class="lg:col-span-6 glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm space-y-4">
          <div class="flex items-center justify-between pb-2 border-b border-slate-100">
            <h2 class="text-base font-extrabold text-slate-900">Recent Broadcast History</h2>
            <span class="text-xs font-bold text-slate-400">{history().length} Logs</span>
          </div>

          <div class="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            <Show when={loadingHistory()}>
              <div class="p-8 text-center text-slate-400 font-semibold text-xs">Loading history...</div>
            </Show>
            <Show when={!loadingHistory() && history().length === 0}>
              <div class="p-8 text-center text-slate-400 font-semibold text-xs">No notifications sent yet.</div>
            </Show>
            <Show when={!loadingHistory() && history().length > 0}>
              <For each={history()}>
                {(item, idx) => (
                  <div class="p-3.5 bg-white border border-slate-200 rounded-2xl space-y-1.5 shadow-sm hover:border-slate-300 transition-all">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <span class="font-extrabold text-slate-900 text-xs">{item.title || 'Platform Announcement'}</span>
                        <span class="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 uppercase">
                          {item.target || 'ALL'}
                        </span>
                      </div>
                      <button
                        onClick={() => handleDelete(item._id, item.title, item.text || item.message, item.createdAt)}
                        class="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p class="text-xs text-slate-600 font-medium leading-relaxed">{item.text || item.message}</p>
                    <p class="text-[10px] text-slate-400 font-medium">Sent: {new Date(item.createdAt).toLocaleString()}</p>
                  </div>
                )}
              </For>
            </Show>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      <Show when={confirmBroadcastOpen()}>
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div class="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h3 class="text-base font-black text-slate-900">Confirm Push Broadcast</h3>
            <div class="text-xs text-slate-600 space-y-1.5">
              <p>Target Audience: <strong class="text-slate-900 uppercase">{form().target}</strong></p>
              <p>Estimated Recipients: <strong class="text-indigo-700">{estimatedRecipients()}</strong></p>
              <div class="p-3 bg-slate-50 rounded-xl border border-slate-200 mt-2">
                <p class="font-bold text-slate-900">{resolvePreviewText(form().title) || 'RideHub Announcement'}</p>
                <p class="text-slate-700 mt-0.5">{resolvePreviewText(form().message)}</p>
              </div>
            </div>
            <div class="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmBroadcastOpen(false)}
                class="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAndDispatch}
                class="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 rounded-xl text-xs font-black"
              >
                Confirm & Send
              </button>
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
}

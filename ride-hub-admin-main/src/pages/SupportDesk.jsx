import { createSignal, createMemo, createEffect, onMount, onCleanup, For, Show } from 'solid-js';
import {
  Headphones,
  MessageSquare,
  CheckCircle2,
  Clock,
  AlertCircle,
  User,
  Phone,
  Send,
  Search,
  Filter,
  RefreshCw,
  ChevronRight,
  ShieldCheck,
  Bike,
  Store,
  ShoppingBag,
  ExternalLink,
  Sparkles,
  BookOpen,
  Plus,
  Edit3,
  Trash2,
  X,
  ToggleLeft,
  ToggleRight
} from 'lucide-solid';
import api, { SERVER_BASE_URL } from '../services/api';
import { io } from 'socket.io-client';

const SupportDesk = () => {
  const [tickets, setTickets] = createSignal([]);
  const [stats, setStats] = createSignal(null);
  const [selectedTicket, setSelectedTicket] = createSignal(null);
  const [activeTab, setActiveTab] = createSignal('all'); // all, customer, rider, supplier
  const [statusFilter, setStatusFilter] = createSignal('all'); // all, OPEN, IN_PROGRESS, RESOLVED
  const [search, setSearch] = createSignal('');
  const [loading, setLoading] = createSignal(true);
  const [replyMessage, setReplyMessage] = createSignal('');
  const [sendingReply, setSendingReply] = createSignal(false);
  const [soundEnabled, setSoundEnabled] = createSignal(true);
  const [viewMode, setViewMode] = createSignal('inbox'); // 'inbox' | 'knowledge_base'

  // Knowledge Base Manager state
  const [kbEntries, setKbEntries] = createSignal([]);
  const [kbLoading, setKbLoading] = createSignal(false);
  const [kbRoleFilter, setKbRoleFilter] = createSignal('all');
  const [kbCategoryFilter, setKbCategoryFilter] = createSignal('all');
  const [kbSearch, setKbSearch] = createSignal('');
  const [kbModalOpen, setKbModalOpen] = createSignal(false);
  const [kbEditingId, setKbEditingId] = createSignal(null);
  const [kbSaving, setKbSaving] = createSignal(false);
  const [kbToast, setKbToast] = createSignal('');
  const [kbForm, setKbForm] = createSignal({
    question: '',
    keywords: '',
    role: 'all',
    category: 'General',
    answerEn: '',
    answerHi: '',
    answerHinglish: '',
    actionSuggestion: '',
    priority: 20,
    isActive: true,
  });

  const fetchKnowledgeBase = async () => {
    try {
      setKbLoading(true);
      const res = await api.get(`/support/knowledge-base?includeInactive=true&role=${kbRoleFilter()}&category=${encodeURIComponent(kbCategoryFilter())}&search=${encodeURIComponent(kbSearch())}`);
      if (res.data?.success) {
        setKbEntries(res.data.entries || []);
      }
    } catch (err) {
      console.error('Failed to load Knowledge Base:', err);
    } finally {
      setKbLoading(false);
    }
  };

  createEffect(() => {
    if (viewMode() === 'knowledge_base') {
      kbRoleFilter();
      kbCategoryFilter();
      fetchKnowledgeBase();
    }
  });

  const openAddKbModal = () => {
    setKbEditingId(null);
    setKbForm({
      question: '',
      keywords: '',
      role: 'customer',
      category: 'Orders',
      answerEn: '',
      answerHi: '',
      answerHinglish: '',
      actionSuggestion: '',
      priority: 25,
      isActive: true,
    });
    setKbModalOpen(true);
  };

  const openEditKbModal = (entry) => {
    setKbEditingId(entry._id);
    setKbForm({
      question: entry.question || '',
      keywords: Array.isArray(entry.keywords) ? entry.keywords.join(', ') : (entry.keywords || ''),
      role: entry.role || 'all',
      category: entry.category || 'General',
      answerEn: entry.answerEn || '',
      answerHi: entry.answerHi || '',
      answerHinglish: entry.answerHinglish || '',
      actionSuggestion: entry.actionSuggestion || '',
      priority: entry.priority ?? 20,
      isActive: entry.isActive !== false,
    });
    setKbModalOpen(true);
  };

  const handleSaveKbEntry = async (e) => {
    e.preventDefault();
    const form = kbForm();
    if (!form.question.trim() || !form.answerEn.trim()) {
      alert('Question and English Answer are required.');
      return;
    }
    try {
      setKbSaving(true);
      const payload = {
        ...form,
        actionSuggestion: form.actionSuggestion || null,
        priority: Number(form.priority) || 20,
      };
      if (kbEditingId()) {
        await api.put(`/support/knowledge-base/${kbEditingId()}`, payload);
        setKbToast('FAQ updated & synced live to AI Support Agent!');
      } else {
        await api.post('/support/knowledge-base', payload);
        setKbToast('New FAQ added & active in AI Support Agent!');
      }
      setKbModalOpen(false);
      await fetchKnowledgeBase();
      setTimeout(() => setKbToast(''), 4000);
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to save FAQ entry.');
    } finally {
      setKbSaving(false);
    }
  };

  const handleToggleKbActive = async (entry) => {
    try {
      await api.put(`/support/knowledge-base/${entry._id}`, { isActive: !entry.isActive });
      await fetchKnowledgeBase();
    } catch (err) {
      alert('Failed to update status.');
    }
  };

  const handleDeleteKbEntry = async (entry) => {
    if (!window.confirm(`Delete FAQ "${entry.question}"?`)) return;
    try {
      await api.delete(`/support/knowledge-base/${entry._id}`);
      await fetchKnowledgeBase();
    } catch (err) {
      alert('Failed to delete FAQ.');
    }
  };

  // Support desk configuration
  const supportHost = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost';

  // Play Audible Bell for Incoming Support & Emergency Tickets
  const playBellAlert = () => {
    if (!soundEnabled()) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(587.33, ctx.currentTime + 0.35);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      }
    } catch (_) { }
  };

  // Fetch Tickets & Dashboard Stats
  const fetchSupportData = async () => {
    try {
      const roleParam = activeTab() === 'all' ? '' : activeTab();
      const statusParam = statusFilter() === 'all' ? '' : statusFilter();
      const searchParam = encodeURIComponent(search());

      const [ticketsRes, statsRes] = await Promise.all([
        api.get(`/support/tickets?role=${roleParam}&status=${statusParam}&search=${searchParam}`),
        api.get('/support/dashboard')
      ]);

      if (ticketsRes.data?.success) {
        const tList = ticketsRes.data.tickets || ticketsRes.data.cases || [];
        setTickets(tList);
        const sel = selectedTicket();
        if (tList.length > 0 && !sel) {
          setSelectedTicket(tList[0]);
        } else if (sel) {
          const updated = tList.find(t => (t.ticketId === sel.ticketId || t._id === sel._id));
          if (updated) setSelectedTicket(updated);
        }
      }

      if (statsRes.data?.success) {
        setStats(statsRes.data.stats);
      }
    } catch (err) {
      console.error('Failed to fetch support tickets:', err);
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    fetchSupportData();
    const interval = setInterval(fetchSupportData, 20000);

    const socket = io(SERVER_BASE_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socket.on('connect', () => {
      socket.emit('join_room', 'support_admin_room');
      socket.emit('join_admin_support', { role: 'admin' });
    });

    socket.on('new_support_ticket', () => {
      playBellAlert();
      fetchSupportData();
    });
    socket.on('support_ticket_created', () => {
      playBellAlert();
      fetchSupportData();
    });
    socket.on('support_case_created', () => {
      playBellAlert();
      fetchSupportData();
    });
    socket.on('support_emergency_created', () => {
      playBellAlert();
      fetchSupportData();
    });
    socket.on('support_stats_updated', () => fetchSupportData());

    onCleanup(() => {
      clearInterval(interval);
      socket.disconnect();
    });
  });

  const handleSendReply = async (e) => {
    if (e) e.preventDefault();
    const text = replyMessage().trim();
    const cur = selectedTicket();
    if (!text || !cur) return;

    try {
      setSendingReply(true);
      const caseId = cur.ticketId || cur._id;
      const res = await api.post(`/support/cases/${caseId}/message`, {
        text,
        message: text,
        senderRole: 'agent',
        senderName: 'Admin Support',
      });

      if (res.data?.success) {
        setReplyMessage('');
        fetchSupportData();
      }
    } catch (err) {
      console.error('Failed to send reply:', err);
      alert('Failed to send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    const cur = selectedTicket();
    if (!cur) return;
    try {
      const caseId = cur.ticketId || cur._id;
      await api.put(`/support/cases/${caseId}/status`, {
        status: newStatus,
        reason: `Status changed to ${newStatus} by Admin`,
      });
      fetchSupportData();
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  const filteredTickets = createMemo(() => {
    const tab = activeTab();
    const stFilter = statusFilter();
    const q = search().toLowerCase().trim();

    return tickets().filter(t => {
      const role = (t.requesterRole || t.requester_role || '').toLowerCase();
      if (tab !== 'all') {
        if (tab === 'customer' && role !== 'customer') return false;
        if (tab === 'rider' && role !== 'rider') return false;
        if (tab === 'supplier' && (role !== 'supplier' && role !== 'restaurant' && role !== 'store')) return false;
      }
      if (stFilter !== 'all') {
        const st = (t.status || '').toUpperCase();
        if (stFilter === 'OPEN' && !['OPEN', 'NEW', 'ASSIGNED', 'IN_PROGRESS', 'WAITING'].includes(st)) return false;
        if (stFilter !== 'OPEN' && st !== stFilter.toUpperCase()) return false;
      }
      if (q) {
        const match = (
          (t.ticketId || t.caseNumber || t.case_number || '').toLowerCase().includes(q) ||
          (t.requesterName || t.requester_name || '').toLowerCase().includes(q) ||
          (t.requesterPhone || t.requester_phone || '').toLowerCase().includes(q) ||
          (t.issueTitle || t.issue_title || t.category || '').toLowerCase().includes(q) ||
          (t.orderRef || t.bookingId || t.order_ref || '').toLowerCase().includes(q)
        );
        if (!match) return false;
      }
      return true;
    });
  });

  return (
    <div class="space-y-6">
      {/* Header Banner */}
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-sm">
            <Headphones size={20} />
          </div>
          <div>
            <h1 class="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              Help & Support Command Center
              <span class="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                Live Socket Stream
              </span>
            </h1>
            <p class="text-xs text-slate-500 font-medium">
              Real-time ticket queue, interactive live chat, and issue resolution engine
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div class="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('inbox')}
              class={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${viewMode() === 'inbox'
                ? 'bg-white text-indigo-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              📥 Ticket Desk
            </button>
            <button
              type="button"
              onClick={() => setViewMode('knowledge_base')}
              class={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${viewMode() === 'knowledge_base'
                ? 'bg-white text-indigo-600 shadow-sm'
                : 'text-slate-600 hover:text-indigo-600'
                }`}
            >
              <BookOpen size={13} />
              Knowledge Base (AI & FAQ)
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (viewMode() === 'knowledge_base') {
                fetchKnowledgeBase();
              } else {
                fetchSupportData();
              }
            }}
            class="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-sm transition-all"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      <Show when={viewMode() === 'knowledge_base'}>
        <div class="space-y-4">
          <Show when={kbToast()}>
            <div class="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between">
              <span>✅ {kbToast()}</span>
              <button onClick={() => setKbToast('')} class="text-emerald-600 hover:text-emerald-900">
                <X size={14} />
              </button>
            </div>
          </Show>

          {/* KB Header & Controls */}
          <div class="glass-panel rounded-3xl p-5 border border-white/90 bg-white/85 backdrop-blur-xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="flex flex-wrap items-center gap-2.5 flex-1">
              <div class="relative flex-1 min-w-[220px] max-w-sm">
                <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={kbSearch()}
                  onInput={(e) => setKbSearch(e.currentTarget.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchKnowledgeBase()}
                  placeholder="Search questions, keywords, answers..."
                  class="glass-input w-full pl-9 pr-3 py-2 rounded-xl text-xs font-medium"
                />
              </div>
              <select
                value={kbRoleFilter()}
                onChange={(e) => setKbRoleFilter(e.target.value)}
                class="glass-input px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                <option value="all">All Roles</option>
                <option value="customer">Customer FAQs</option>
                <option value="supplier">Supplier / Store FAQs</option>
                <option value="rider">Delivery Partner FAQs</option>
              </select>
              <select
                value={kbCategoryFilter()}
                onChange={(e) => setKbCategoryFilter(e.target.value)}
                class="glass-input px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                <option value="all">All Categories</option>
                <option value="Orders">Orders</option>
                <option value="Payments">Payments</option>
                <option value="Refunds">Refunds</option>
                <option value="Delivery">Delivery</option>
                <option value="Store Setup">Store Setup</option>
                <option value="Catalog">Catalog</option>
                <option value="Payouts">Payouts</option>
                <option value="GPS & App">GPS & App</option>
                <option value="Account">Account</option>
                <option value="General">General</option>
              </select>
              <button
                type="button"
                onClick={fetchKnowledgeBase}
                class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Search
              </button>
            </div>

            <button
              type="button"
              onClick={openAddKbModal}
              class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-600/20"
            >
              <Plus size={14} />
              <span>Add Knowledge Base FAQ</span>
            </button>
          </div>

          {/* KB Entries Grid */}
          <div class="glass-panel rounded-3xl border border-white/90 bg-white/85 backdrop-blur-xl shadow-sm overflow-hidden">
            <Show when={!kbLoading()} fallback={
              <div class="p-10 text-center text-xs text-slate-500 font-bold">Loading Knowledge Base FAQs...</div>
            }>
              <Show when={kbEntries().length > 0} fallback={
                <div class="p-10 text-center text-xs text-slate-500 font-semibold">
                  No Knowledge Base FAQs found matching your filters.
                </div>
              }>
                <div class="divide-y divide-slate-100">
                  <For each={kbEntries()}>
                    {(entry) => (
                      <div class={`p-4 hover:bg-slate-50/70 transition-colors ${!entry.isActive ? 'opacity-60 bg-slate-50' : ''}`}>
                        <div class="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div class="space-y-1.5 flex-1">
                            <div class="flex flex-wrap items-center gap-2">
                              <span class={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${entry.role === 'customer' ? 'bg-emerald-100 text-emerald-700' :
                                entry.role === 'supplier' ? 'bg-amber-100 text-amber-700' :
                                  entry.role === 'rider' ? 'bg-blue-100 text-blue-700' :
                                    'bg-indigo-100 text-indigo-700'
                                }`}>
                                {entry.role || 'all'}
                              </span>
                              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                {entry.category || 'General'}
                              </span>
                              <span class="text-[10px] font-bold text-slate-400">
                                Priority: {entry.priority ?? 10}
                              </span>
                              <Show when={!entry.isActive}>
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-700">
                                  DISABLED
                                </span>
                              </Show>
                            </div>
                            <h4 class="text-sm font-black text-slate-900">{entry.question}</h4>
                            <p class="text-xs text-slate-600 whitespace-pre-line leading-relaxed">{entry.answerEn}</p>
                            <Show when={entry.answerHi}>
                              <p class="text-xs text-slate-500 bg-slate-50 p-2 rounded-xl border border-slate-100">
                                <strong class="text-slate-700">HI:</strong> {entry.answerHi}
                              </p>
                            </Show>
                            <Show when={entry.answerHinglish}>
                              <p class="text-xs text-slate-500 bg-slate-50 p-2 rounded-xl border border-slate-100">
                                <strong class="text-slate-700">Hinglish:</strong> {entry.answerHinglish}
                              </p>
                            </Show>
                            <Show when={Array.isArray(entry.keywords) && entry.keywords.length > 0}>
                              <div class="flex flex-wrap gap-1 pt-1">
                                <For each={entry.keywords.slice(0, 8)}>
                                  {(kw) => (
                                    <span class="text-[10px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold">
                                      #{kw}
                                    </span>
                                  )}
                                </For>
                              </div>
                            </Show>
                          </div>

                          <div class="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleKbActive(entry)}
                              title={entry.isActive ? 'Disable FAQ' : 'Enable FAQ'}
                              class={`p-2 rounded-xl border text-xs font-bold flex items-center gap-1 ${entry.isActive ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500'
                                }`}
                            >
                              <Show when={entry.isActive} fallback={<ToggleLeft size={15} />}>
                                <ToggleRight size={15} />
                              </Show>
                              <span>{entry.isActive ? 'Active' : 'Off'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditKbModal(entry)}
                              class="p-2 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 text-indigo-600"
                              title="Edit FAQ"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteKbEntry(entry)}
                              class="p-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600"
                              title="Delete FAQ"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </Show>
            </Show>
          </div>

          {/* Add / Edit KB Entry Modal */}
          <Show when={kbModalOpen()}>
            <div class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
              <div class="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-4">
                <div class="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 class="text-base font-black text-slate-900">
                    {kbEditingId() ? 'Edit Support FAQ Entry' : 'Add Support FAQ Entry'}
                  </h3>
                  <button onClick={() => setKbModalOpen(false)} class="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500">
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleSaveKbEntry} class="space-y-3.5 text-xs">
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Question *</label>
                    <input
                      type="text"
                      required
                      value={kbForm().question}
                      onInput={(e) => setKbForm({ ...kbForm(), question: e.currentTarget.value })}
                      placeholder="e.g. How to check refund settlement timing?"
                      class="glass-input w-full px-3 py-2 rounded-xl"
                    />
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label class="block font-bold text-slate-700 mb-1">Role</label>
                      <select
                        value={kbForm().role}
                        onChange={(e) => setKbForm({ ...kbForm(), role: e.target.value })}
                        class="glass-input w-full px-3 py-2 rounded-xl font-bold"
                      >
                        <option value="all">All Roles</option>
                        <option value="customer">Customer</option>
                        <option value="supplier">Supplier</option>
                        <option value="rider">Delivery Partner</option>
                      </select>
                    </div>
                    <div>
                      <label class="block font-bold text-slate-700 mb-1">Category</label>
                      <input
                        type="text"
                        value={kbForm().category}
                        onInput={(e) => setKbForm({ ...kbForm(), category: e.currentTarget.value })}
                        placeholder="Orders, Payments, GPS & App..."
                        class="glass-input w-full px-3 py-2 rounded-xl"
                      />
                    </div>
                    <div>
                      <label class="block font-bold text-slate-700 mb-1">Priority</label>
                      <input
                        type="number"
                        value={kbForm().priority}
                        onInput={(e) => setKbForm({ ...kbForm(), priority: Number(e.currentTarget.value) })}
                        class="glass-input w-full px-3 py-2 rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Keywords / Variations (comma-separated)</label>
                    <input
                      type="text"
                      value={kbForm().keywords}
                      onInput={(e) => setKbForm({ ...kbForm(), keywords: e.currentTarget.value })}
                      placeholder="refund timing, paise kab aayenge, refund policy..."
                      class="glass-input w-full px-3 py-2 rounded-xl"
                    />
                  </div>

                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Answer (English) *</label>
                    <textarea
                      required
                      rows={3}
                      value={kbForm().answerEn}
                      onInput={(e) => setKbForm({ ...kbForm(), answerEn: e.currentTarget.value })}
                      placeholder="Clear official English answer..."
                      class="glass-input w-full px-3 py-2 rounded-xl"
                    />
                  </div>

                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Answer (Hindi Devanagari)</label>
                    <textarea
                      rows={2}
                      value={kbForm().answerHi}
                      onInput={(e) => setKbForm({ ...kbForm(), answerHi: e.currentTarget.value })}
                      placeholder="सटीक हिंदी उत्तर..."
                      class="glass-input w-full px-3 py-2 rounded-xl"
                    />
                  </div>

                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Answer (Hinglish)</label>
                    <textarea
                      rows={2}
                      value={kbForm().answerHinglish}
                      onInput={(e) => setKbForm({ ...kbForm(), answerHinglish: e.currentTarget.value })}
                      placeholder="Aasaan Hinglish jawab..."
                      class="glass-input w-full px-3 py-2 rounded-xl"
                    />
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label class="block font-bold text-slate-700 mb-1">Action Button Suggestion</label>
                      <select
                        value={kbForm().actionSuggestion}
                        onChange={(e) => setKbForm({ ...kbForm(), actionSuggestion: e.target.value })}
                        class="glass-input w-full px-3 py-2 rounded-xl font-bold"
                      >
                        <option value="">None</option>
                        <option value="TRANSFER_SUPPORT">Connect with Human Support</option>
                        <option value="CANCEL_REQUEST">Send Cancel Request</option>
                        <option value="INITIATE_ORDER_TRANSFER">Initiate Order Transfer</option>
                      </select>
                    </div>
                    <label class="flex items-center gap-2 font-bold text-slate-700 pt-4 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={kbForm().isActive}
                        onChange={(e) => setKbForm({ ...kbForm(), isActive: e.target.checked })}
                        class="rounded"
                      />
                      <span>Active (Served instantaneously without LLM cost)</span>
                    </label>
                  </div>

                  <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setKbModalOpen(false)}
                      class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={kbSaving()}
                      class="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold shadow-md disabled:opacity-50"
                    >
                      {kbSaving() ? 'Saving...' : (kbEditingId() ? 'Save Changes' : 'Create FAQ')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </Show>
        </div>
      </Show>

      <Show when={viewMode() === 'inbox'}>
        {/* Stats Cards */}
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div class="glass-panel rounded-3xl p-5 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm">
            <span class="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Total Tickets</span>
            <p class="text-2xl font-black text-slate-900 mt-1">{stats()?.totalCases || tickets().length}</p>
          </div>
          <div class="glass-panel rounded-3xl p-5 border border-blue-100 bg-blue-50/40 backdrop-blur-xl shadow-sm">
            <span class="text-[11px] font-extrabold text-blue-700 uppercase tracking-wider flex items-center gap-1">
              <Bike class="w-3.5 h-3.5" /> Rider Requests
            </span>
            <p class="text-2xl font-black text-blue-700 mt-1">{stats()?.riderRequests || 0}</p>
          </div>
          <div class="glass-panel rounded-3xl p-5 border border-emerald-100 bg-emerald-50/40 backdrop-blur-xl shadow-sm">
            <span class="text-[11px] font-extrabold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
              <ShoppingBag class="w-3.5 h-3.5" /> Customer Cases
            </span>
            <p class="text-2xl font-black text-emerald-700 mt-1">{stats()?.customerRequests || 0}</p>
          </div>
          <div class="glass-panel rounded-3xl p-5 border border-amber-100 bg-amber-50/40 backdrop-blur-xl shadow-sm">
            <span class="text-[11px] font-extrabold text-amber-700 uppercase tracking-wider flex items-center gap-1">
              <Store class="w-3.5 h-3.5" /> Store Inquiries
            </span>
            <p class="text-2xl font-black text-amber-700 mt-1">{stats()?.supplierRequests || 0}</p>
          </div>
        </div>

        {/* Main Grid: Left Ticket Queue & Right Ticket Detail */}
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[600px]">
          {/* Left Column: Tickets Queue */}
          <div class="lg:col-span-5 glass-panel rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl flex flex-col overflow-hidden shadow-sm">
            {/* Tabs Filter */}
            <div class="p-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
              <div class="flex gap-1">
                <For each={[
                  { id: 'all', label: 'All' },
                  { id: 'rider', label: 'Riders 🛵' },
                  { id: 'customer', label: 'Customers 🛍️' },
                  { id: 'supplier', label: 'Stores 🏪' },
                ]}>
                  {(tab) => (
                    <button
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      class={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${activeTab() === tab.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                        }`}
                    >
                      {tab.label}
                    </button>
                  )}
                </For>
              </div>
            </div>

            {/* Search Bar */}
            <div class="p-3 border-b border-slate-100">
              <div class="relative">
                <Search class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search ticket #, user name, phone or issue..."
                  value={search()}
                  onInput={(e) => setSearch(e.currentTarget.value)}
                  class="glass-input w-full pl-9 pr-3 py-2 rounded-xl text-xs font-medium"
                />
              </div>
            </div>

            {/* Ticket List */}
            <div class="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[500px]">
              <Show when={filteredTickets().length > 0} fallback={
                <div class="p-8 text-center text-slate-400 font-semibold text-xs">
                  No tickets in this queue.
                </div>
              }>
                <For each={filteredTickets()}>
                  {(ticket) => {
                    const isSelected = () => {
                      const sel = selectedTicket();
                      return sel && (sel.ticketId === ticket.ticketId || sel._id === ticket._id);
                    };
                    const role = (ticket.requesterRole || ticket.requester_role || 'user').toLowerCase();
                    const st = (ticket.status || 'OPEN').toUpperCase();

                    return (
                      <div
                        onClick={() => setSelectedTicket(ticket)}
                        class={`p-4 cursor-pointer transition-all ${isSelected()
                          ? 'bg-indigo-50/80 border-l-4 border-indigo-600'
                          : 'hover:bg-slate-50/60'
                          }`}
                      >
                        <div class="flex items-start justify-between gap-2">
                          <div class="space-y-1 min-w-0">
                            <div class="flex items-center gap-2">
                              <span class="text-xs font-black text-slate-900">
                                #{ticket.ticketId || ticket.caseNumber || ticket.case_number || 'TICKET'}
                              </span>
                              <span class={`text-[10px] font-bold px-2 py-0.5 rounded-full ${role === 'rider' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                role === 'customer' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                  'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}>
                                {role.toUpperCase()}
                              </span>
                            </div>
                            <p class="text-xs font-bold text-slate-700 truncate">
                              {ticket.issueTitle || ticket.issue_title || ticket.category || 'Support Request'}
                            </p>
                            <p class="text-[11px] text-slate-400 truncate">
                              {ticket.requesterName || ticket.requester_name || 'User'} • {ticket.requesterPhone || ticket.requester_phone || 'No phone'}
                            </p>
                          </div>

                          <span class={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${st === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800' :
                            st === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-800' :
                              'bg-amber-100 text-amber-800'
                            }`}>
                            {st}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                </For>
              </Show>
            </div>
          </div>

          {/* Right Column: Ticket Live Conversation & Resolution */}
          <div class="lg:col-span-7 glass-panel rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl flex flex-col overflow-hidden shadow-sm">
            <Show when={selectedTicket()} fallback={
              <div class="flex-1 flex flex-col items-center justify-center p-12 text-center text-slate-400 space-y-2">
                <MessageSquare size={36} class="text-slate-300" />
                <p class="text-sm font-bold text-slate-600">Select a ticket from the left queue</p>
                <p class="text-xs text-slate-400">View customer notes, chat in real-time, and update resolution status.</p>
              </div>
            }>
              {(curTicket) => (
                <div class="flex flex-col h-full">
                  {/* Header Details */}
                  <div class="p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="space-y-0.5">
                      <div class="flex items-center gap-2">
                        <h3 class="font-black text-slate-900 text-base">
                          #{curTicket().ticketId || curTicket().caseNumber || 'TICKET'}
                        </h3>
                        <span class="text-xs font-bold text-slate-500">
                          • {curTicket().issueTitle || curTicket().issue_title || 'General Support'}
                        </span>
                      </div>
                      <p class="text-xs text-slate-500 font-medium">
                        Requester: <strong class="text-slate-800">{curTicket().requesterName || 'User'}</strong> ({curTicket().requesterPhone || 'N/A'})
                      </p>
                    </div>

                    <div class="flex items-center gap-2">
                      <select
                        value={curTicket().status || 'OPEN'}
                        onChange={(e) => handleUpdateStatus(e.target.value)}
                        class="glass-input px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        <option value="NEW">Status: NEW</option>
                        <option value="ACCEPTED">Status: ACCEPTED</option>
                        <option value="IN_PROGRESS">Status: IN PROGRESS</option>
                        <option value="WAITING">Status: WAITING</option>
                        <option value="ESCALATED">Status: ESCALATED</option>
                        <option value="RESOLVED">Status: RESOLVED</option>
                        <option value="CLOSED">Status: CLOSED</option>
                      </select>
                    </div>
                  </div>

                  {/* Operational Context */}
                  <div class="px-5 py-3 bg-slate-100/70 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                    <div class="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                      <span class="text-[10px] font-bold text-slate-400 uppercase">Related Order</span>
                      <p class="font-mono font-bold text-slate-800 mt-0.5 truncate">
                        {curTicket().orderRef || curTicket().bookingId || curTicket().requestSnapshot?.bookingId ? (
                          `#${curTicket().orderRef || curTicket().bookingId || curTicket().requestSnapshot?.bookingId}`
                        ) : (
                          <span class="text-slate-400 font-normal italic">No Active Order</span>
                        )}
                      </p>
                    </div>
                    <div class="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                      <span class="text-[10px] font-bold text-slate-400 uppercase">Order / Payment Status</span>
                      <p class="font-bold text-slate-800 mt-0.5 truncate">
                        {curTicket().orderStatus || curTicket().requestSnapshot?.orderStatus || 'N/A'} • {curTicket().paymentStatus || 'Verified'}
                      </p>
                    </div>
                    <div class="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                      <span class="text-[10px] font-bold text-slate-400 uppercase">Live GPS Coordinates</span>
                      <p class="font-mono font-bold text-slate-800 mt-0.5 truncate">
                        {curTicket().gpsLat && curTicket().gpsLng ? (
                          `📍 ${curTicket().gpsLat.toFixed(4)}, ${curTicket().gpsLng.toFixed(4)}`
                        ) : curTicket().requestSnapshot?.gpsLat && curTicket().requestSnapshot?.gpsLng ? (
                          `📍 ${curTicket().requestSnapshot.gpsLat.toFixed(4)}, ${curTicket().requestSnapshot.gpsLng.toFixed(4)}`
                        ) : (
                          <span class="text-amber-600 font-medium">GPS Unavailable</span>
                        )}
                      </p>
                    </div>
                    <div class="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                      <span class="text-[10px] font-bold text-slate-400 uppercase">Store / Rider Partner</span>
                      <p class="font-bold text-slate-800 mt-0.5 truncate">
                        {curTicket().storeName || curTicket().restaurantName || 'N/A'} • {curTicket().riderName || 'No Rider'}
                      </p>
                    </div>
                  </div>

                  {/* Chat Thread */}
                  <div class="flex-1 p-5 overflow-y-auto space-y-3.5 max-h-[380px] bg-slate-50/30">
                    {/* Initial Description */}
                    <div class="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm max-w-[85%] space-y-1">
                      <p class="text-[10px] font-bold text-slate-400">INITIAL ISSUE DETAILS</p>
                      <p class="text-xs text-slate-800 font-medium leading-relaxed">
                        {curTicket().description || curTicket().issue_description || 'No description entered.'}
                      </p>
                    </div>

                    {/* Messages Array */}
                    <For each={curTicket().messages || []}>
                      {(msg) => {
                        const isAgent = msg.senderRole === 'agent' || msg.sender_role === 'agent' || msg.senderRole === 'admin';
                        return (
                          <div class={`flex flex-col ${isAgent ? 'items-end' : 'items-start'}`}>
                            <div
                              class={`p-3 rounded-2xl text-xs max-w-[80%] shadow-sm ${isAgent
                                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-medium rounded-tr-none'
                                : 'bg-white border border-slate-200 text-slate-800 font-medium rounded-tl-none'
                                }`}
                            >
                              <p class={`text-[10px] font-bold mb-0.5 ${isAgent ? 'text-indigo-200' : 'text-slate-400'}`}>
                                {msg.senderName || (isAgent ? 'Support Agent' : 'User')}
                              </p>
                              <p class="leading-relaxed">{msg.text || msg.message || msg.content}</p>
                            </div>
                          </div>
                        );
                      }}
                    </For>
                  </div>

                  {/* Reply Box */}
                  <form onSubmit={handleSendReply} class="p-3.5 border-t border-slate-100 bg-white flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Type a support reply to user..."
                      value={replyMessage()}
                      onInput={(e) => setReplyMessage(e.currentTarget.value)}
                      class="glass-input flex-1 px-4 py-2.5 rounded-xl text-xs font-medium"
                    />
                    <button
                      type="submit"
                      disabled={sendingReply() || !replyMessage().trim()}
                      class="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-600/20 disabled:opacity-50 transition-all"
                    >
                      <Send size={13} />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              )}
            </Show>
          </div>
        </div>
      </Show>
    </div>
  );
};

export default SupportDesk;

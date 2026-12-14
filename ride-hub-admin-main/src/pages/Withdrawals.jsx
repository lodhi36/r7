import { createSignal, onMount, createMemo, For, Show } from 'solid-js';
import {
  CreditCard,
  Check,
  X,
  Clock,
  IndianRupee,
  ShieldCheck,
  UserCheck,
  AlertCircle,
  Search,
  Filter,
  Eye,
  Store,
  Bike,
  User,
  History,
  CheckCircle2,
  XCircle,
  Phone,
  MapPin,
  Calendar,
  Sparkles,
  ArrowRight,
  Printer,
  Share2,
  FileText,
  Download,
  AlertTriangle
} from 'lucide-solid';
import api from '../services/api';
import { adminWithdrawals, adminWithdrawalsLoaded, setAdminWithdrawals, fetchWithdrawalsCached } from '../services/adminStore';

const Withdrawals = () => {
  // ── REQUIREMENT 10: THREE STRICTLY SEPARATE SECTIONS ──
  // 'supplier' | 'rider' | 'customer'
  const [sectionRole, setSectionRole] = createSignal('supplier');

  // Status Filter: 'ALL' | 'pending' | 'approved' | 'paid' | 'rejected'
  const [statusFilter, setStatusFilter] = createSignal('ALL');
  const [searchQuery, setSearchQuery] = createSignal('');

  // Data State
  const [withdrawals, setWithdrawals] = createSignal(adminWithdrawals());
  const [loading, setLoading] = createSignal(!adminWithdrawalsLoaded());
  const [actionLoading, setActionLoading] = createSignal(null);

  // Modals State
  const [selectedWithdrawal, setSelectedWithdrawal] = createSignal(null);
  const [decisionModal, setDecisionModal] = createSignal({
    open: false,
    action: 'approved',
    withdrawal: null,
    reason: '',
    paymentMode: 'UPI',
    utrNumber: '',
  });

  const fetchWithdrawals = async (force = false) => {
    try {
      if (!adminWithdrawalsLoaded() || force) {
        setLoading(true);
      }
      const data = await fetchWithdrawalsCached(force);
      setWithdrawals(data || []);
    } catch (err) {
      console.error('Error fetching withdrawals data', err);
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    if (adminWithdrawalsLoaded()) {
      setWithdrawals(adminWithdrawals());
      setLoading(false);
    }
    fetchWithdrawals(false);
  });

  const handleOpenDecisionModal = (withdrawal, action) => {
    setDecisionModal({
      open: true,
      action,
      withdrawal,
      reason: action === 'approved' ? 'Eligible earnings verified and approved.' : '',
      paymentMode: 'UPI',
      utrNumber: action === 'paid' ? `UTR-${Date.now().toString().slice(-8)}` : '',
    });
  };

  const handleConfirmDecision = async () => {
    const { withdrawal, action, reason, paymentMode, utrNumber } = decisionModal();
    if (!withdrawal) return;

    if (action === 'rejected' && !reason.trim()) {
      alert('Please enter a rejection reason.');
      return;
    }

    if (action === 'paid' && !utrNumber.trim()) {
      alert('Please enter the bank UTR or UPI transaction confirmation reference.');
      return;
    }

    try {
      setActionLoading(withdrawal._id);
      const res = await api.post(`/admin/withdrawals/${withdrawal._id}/status`, {
        status: action === 'paid' ? 'approved' : action,
        payoutStatus: action === 'paid' ? 'paid' : (action === 'approved' ? 'processing' : 'failed'),
        decisionReason: reason.trim() || (action === 'paid' ? `Paid via ${paymentMode} Ref: ${utrNumber}` : 'Processed by Admin'),
        approvedBy: 'Super Administrator',
        paymentMode: paymentMode || 'UPI',
        utrNumber: utrNumber || `UTR-${Date.now().toString().slice(-8)}`,
      });

      if (res.data?.success) {
        setWithdrawals((prev) =>
          prev.map((w) =>
            w._id === withdrawal._id
              ? {
                ...w,
                status: action === 'paid' ? 'approved' : action,
                payoutStatus: action === 'paid' ? 'paid' : (action === 'approved' ? 'processing' : 'failed'),
                decisionReason: reason.trim() || w.decisionReason,
                utrNumber: utrNumber || w.utrNumber,
                paymentMode: paymentMode || w.paymentMode,
              }
              : w
          )
        );
        setAdminWithdrawals(withdrawals());
        setDecisionModal({ open: false, action: 'approved', withdrawal: null, reason: '', paymentMode: 'UPI', utrNumber: '' });
      } else {
        alert(res.data?.message || 'Failed to update withdrawal status');
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Operation failed');
    } finally {
      setActionLoading(null);
    }
  };

  // Filter Data with Strict Isolation Between Supplier, Rider, and Customer
  const filteredWithdrawals = createMemo(() => {
    const list = withdrawals();
    const currentSectionRole = sectionRole();
    const currentStatusFilter = statusFilter();
    const currentSearchQuery = searchQuery().toLowerCase().trim();

    return list.filter((w) => {
      const u = w.userId || {};
      const uRole = (w.userRole || u.role || '').toLowerCase();
      const isSupplier = uRole === 'supplier' || uRole === 'restaurant' || uRole === 'store' || Boolean(w.storeName);
      const isRider = uRole === 'rider' || uRole === 'delivery_partner' || uRole === 'driver';

      if (currentSectionRole === 'supplier' && !isSupplier) return false;
      if (currentSectionRole === 'rider' && !isRider) return false;
      if (currentSectionRole === 'customer' && (isSupplier || isRider)) return false;

      // Status filter
      if (currentStatusFilter !== 'ALL') {
        const curStatus = (w.status || 'pending').toLowerCase();
        const isPaid = w.payoutStatus === 'paid';

        if (currentStatusFilter === 'pending' && curStatus !== 'pending') return false;
        if (currentStatusFilter === 'approved' && curStatus !== 'approved') return false;
        if (currentStatusFilter === 'rejected' && curStatus !== 'rejected') return false;
        if (currentStatusFilter === 'paid' && !isPaid) return false;
      }

      // Search Query
      if (currentSearchQuery) {
        const idMatch = String(w._id || '').toLowerCase().includes(currentSearchQuery);
        const nameMatch = String(u.name || u.username || '').toLowerCase().includes(currentSearchQuery);
        const storeMatch = String(w.storeName || '').toLowerCase().includes(currentSearchQuery);
        const phoneMatch = String(w.contactNumber || u.phoneNumber || u.phone || '').includes(currentSearchQuery);
        const upiMatch = String(w.upiId || w.bankDetails || '').toLowerCase().includes(currentSearchQuery);
        if (!idMatch && !nameMatch && !storeMatch && !phoneMatch && !upiMatch) return false;
      }

      return true;
    });
  });

  // Section Metrics
  const metrics = createMemo(() => {
    const list = withdrawals();
    const isSupplier = (w) => {
      const r = (w.userRole || w.userId?.role || '').toLowerCase();
      return r === 'supplier' || r === 'restaurant' || Boolean(w.storeName);
    };
    const isRider = (w) => {
      const r = (w.userRole || w.userId?.role || '').toLowerCase();
      return r === 'rider' || r === 'delivery_partner';
    };

    const supplierList = list.filter(isSupplier);
    const riderList = list.filter(isRider);
    const customerList = list.filter(w => !isSupplier(w) && !isRider(w));

    return {
      supplier: {
        total: supplierList.length,
        pending: supplierList.filter(w => (w.status || 'pending').toLowerCase() === 'pending').length,
        approved: supplierList.filter(w => (w.status || '').toLowerCase() === 'approved').length,
        paid: supplierList.filter(w => w.payoutStatus === 'paid').length,
      },
      rider: {
        total: riderList.length,
        pending: riderList.filter(w => (w.status || 'pending').toLowerCase() === 'pending').length,
        approved: riderList.filter(w => (w.status || '').toLowerCase() === 'approved').length,
        paid: riderList.filter(w => w.payoutStatus === 'paid').length,
      },
      customer: {
        total: customerList.length,
        pending: customerList.filter(w => (w.status || 'pending').toLowerCase() === 'pending').length,
        approved: customerList.filter(w => (w.status || '').toLowerCase() === 'approved').length,
        paid: customerList.filter(w => w.payoutStatus === 'paid').length,
      }
    };
  });

  // Export CSV
  const exportCSV = () => {
    const list = filteredWithdrawals();
    if (list.length === 0) {
      alert('No records to export.');
      return;
    }
    const headers = ['Request ID', 'User ID', 'Name', 'Phone', 'Requested Amount', 'UPI ID', 'Date', 'Time', 'Payment Status'];
    const rows = list.map(w => {
      const u = w.userId || {};
      const date = new Date(w.createdAt);
      return [
        `"${w._id}"`,
        `"${u._id || ''}"`,
        `"${(u.name || u.username || 'User').replace(/"/g, '""')}"`,
        `"${w.contactNumber || u.phoneNumber || u.phone || ''}"`,
        `"${w.withdrawAmount || 0}"`,
        `"${w.upiId || w.bankDetails || ''}"`,
        `"${date.toLocaleDateString('en-IN')}"`,
        `"${date.toLocaleTimeString('en-IN')}"`,
        `"${w.payoutStatus === 'paid' ? 'PAID' : (w.status || 'PENDING')}"`
      ];
    });

    const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.href = encodeURI(csv);
    link.download = `withdrawals_${sectionRole()}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  const sectionTabs = () => [
    { id: 'supplier', label: '🏪 Supplier Withdrawal', badge: metrics().supplier.pending },
    { id: 'rider', label: '🏍️ Delivery Partner Withdrawal', badge: metrics().rider.pending },
    { id: 'customer', label: '👤 Customer Payment / Refund', badge: metrics().customer.pending },
  ];

  const statusSubFilters = [
    { id: 'ALL', label: 'All' },
    { id: 'pending', label: 'Pending' },
    { id: 'approved', label: 'Approved' },
    { id: 'paid', label: 'Paid' },
    { id: 'rejected', label: 'Rejected' },
  ];

  return (
    <div class="space-y-6 animate-fade-in max-w-7xl mx-auto pb-16">
      {/* ── HEADER ── */}
      <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-black text-slate-900 flex items-center gap-2.5">
            <CreditCard class="text-cyan-600" size={24} />
            <span>Withdrawals & Payout Settlements</span>
          </h1>
          <p class="text-xs text-slate-500 font-medium mt-0.5">
            Role-segregated settlement requests. Supplier, Rider, and Customer refund accounts are strictly separated.
          </p>
        </div>

        {/* ── 3 SEPARATE SECTION TABS (Requirement 10) ── */}
        <div class="bg-slate-100 p-1.5 rounded-2xl flex flex-wrap gap-1 shadow-inner self-start sm:self-center">
          <For each={sectionTabs()}>
            {(tab) => {
              const isActive = () => sectionRole() === tab.id;
              return (
                <button
                  onClick={() => setSectionRole(tab.id)}
                  class={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${isActive()
                    ? 'bg-cyan-600 text-white shadow-md shadow-cyan-500/25 scale-[1.02]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                >
                  <span>{tab.label}</span>
                  <Show when={tab.badge > 0}>
                    <span class={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${isActive() ? 'bg-white text-cyan-700' : 'bg-amber-100 text-amber-800'
                      }`}>
                      {tab.badge}
                    </span>
                  </Show>
                </button>
              );
            }}
          </For>
        </div>
      </div>

      {/* ── TOP METRICS CARDS FOR SELECTED ROLE ── */}
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-3.5">
          <div class="p-3 bg-slate-100 rounded-2xl text-slate-600">
            <CreditCard size={20} />
          </div>
          <div>
            <p class="text-[10px] text-slate-400 font-extrabold uppercase">Total Requests</p>
            <h3 class="text-xl font-black text-slate-900 mt-0.5">{metrics()[sectionRole()].total}</h3>
          </div>
        </div>

        <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-3.5">
          <div class="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-600">
            <Clock size={20} />
          </div>
          <div>
            <p class="text-[10px] text-slate-400 font-extrabold uppercase">Pending Verification</p>
            <h3 class="text-xl font-black text-amber-700 mt-0.5">{metrics()[sectionRole()].pending}</h3>
          </div>
        </div>

        <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-3.5">
          <div class="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-blue-600">
            <Check size={20} />
          </div>
          <div>
            <p class="text-[10px] text-slate-400 font-extrabold uppercase">Approved</p>
            <h3 class="text-xl font-black text-blue-700 mt-0.5">{metrics()[sectionRole()].approved}</h3>
          </div>
        </div>

        <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-3.5">
          <div class="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-600">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <p class="text-[10px] text-slate-400 font-extrabold uppercase">Settled & Paid</p>
            <h3 class="text-xl font-black text-emerald-700 mt-0.5">{metrics()[sectionRole()].paid}</h3>
          </div>
        </div>
      </div>

      {/* ── CONTROLS & FILTER ROW ── */}
      <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div class="relative flex-1 max-w-md">
          <Search class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Search Request ID, Name, Phone, UPI ID..."
            value={searchQuery()}
            onInput={(e) => setSearchQuery(e.currentTarget.value)}
            class="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          {/* Status Sub-filter */}
          <div class="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <For each={statusSubFilters}>
              {(s) => (
                <button
                  onClick={() => setStatusFilter(s.id)}
                  class={`px-3 py-1 rounded-lg transition-all cursor-pointer ${statusFilter() === s.id
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {s.label}
                </button>
              )}
            </For>
          </div>

          <button
            onClick={exportCSV}
            class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* ── WITHDRAWALS TABLE (Requirement 10) ── */}
      <div class="glass-panel rounded-3xl border border-white/90 bg-white/80 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm whitespace-nowrap">
            <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] font-extrabold tracking-wider border-b border-slate-200">
              <tr>
                <th class="px-5 py-3.5">Name & User ID</th>
                <th class="px-5 py-3.5">Phone Number</th>
                <th class="px-5 py-3.5">Request ID</th>
                <th class="px-5 py-3.5">Requested Amount</th>
                <th class="px-5 py-3.5">UPI ID / Bank</th>
                <th class="px-5 py-3.5">Request Date & Time</th>
                <th class="px-5 py-3.5 text-center">Payment Status</th>
                <th class="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-slate-700 font-medium">
              <Show when={loading()}>
                <tr>
                  <td colSpan={8} class="px-6 py-16 text-center text-slate-400 font-semibold">
                    <div class="w-8 h-8 border-3 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Fetching settlement records...
                  </td>
                </tr>
              </Show>

              <Show when={!loading() && filteredWithdrawals().length === 0}>
                <tr>
                  <td colSpan={8} class="px-6 py-16 text-center text-slate-400 font-semibold">
                    <CreditCard size={36} class="mx-auto mb-2 opacity-40 text-slate-300" />
                    No withdrawal requests under {sectionRole()} ({statusFilter()}).
                  </td>
                </tr>
              </Show>

              <Show when={!loading() && filteredWithdrawals().length > 0}>
                <For each={filteredWithdrawals()}>
                  {(w) => {
                    const u = w.userId || {};
                    const isPaid = w.payoutStatus === 'paid';
                    const st = (w.status || 'pending').toLowerCase();
                    const upi = w.upiId || (typeof w.bankDetails === 'string' ? w.bankDetails : (w.bankDetails?.upiId || 'N/A'));
                    const date = new Date(w.createdAt);

                    return (
                      <tr class="hover:bg-slate-50/80 transition-colors">
                        <td class="px-5 py-4">
                          <div class="font-extrabold text-slate-900 text-xs">
                            {u.name || u.username || w.storeName || 'User'}
                          </div>
                          <div class="font-mono text-[10px] text-slate-400 select-all">
                            UID: {u._id ? String(u._id).slice(-8).toUpperCase() : 'N/A'}
                          </div>
                        </td>

                        <td class="px-5 py-4 font-mono text-xs font-bold text-slate-700">
                          {w.contactNumber || u.phoneNumber || u.phone || 'N/A'}
                        </td>

                        <td class="px-5 py-4 font-mono text-xs text-slate-800 font-bold">
                          #{String(w._id).slice(-8).toUpperCase()}
                        </td>

                        <td class="px-5 py-4">
                          <div class="font-black text-slate-900 text-sm">
                            ₹{w.withdrawAmount || 0}
                          </div>
                        </td>

                        <td class="px-5 py-4 font-mono text-xs text-indigo-700 font-bold select-all">
                          {upi}
                        </td>

                        <td class="px-5 py-4 text-xs text-slate-500">
                          {date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                          <div class="text-[10px] text-slate-400">
                            {date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </td>

                        <td class="px-5 py-4 text-center">
                          <span class={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${isPaid ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            st === 'approved' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                              st === 'rejected' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                            {isPaid ? 'PAID' : st}
                          </span>
                        </td>

                        <td class="px-5 py-4 text-right space-x-1.5">
                          <Show when={st === 'pending'}>
                            <button
                              onClick={() => handleOpenDecisionModal(w, 'approved')}
                              class="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              Approve
                            </button>
                          </Show>

                          <Show when={!isPaid && st !== 'rejected'}>
                            <button
                              onClick={() => handleOpenDecisionModal(w, 'paid')}
                              class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              Mark as Paid
                            </button>
                          </Show>

                          <Show when={st !== 'rejected' && !isPaid}>
                            <button
                              onClick={() => handleOpenDecisionModal(w, 'rejected')}
                              class="px-2.5 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              Reject
                            </button>
                          </Show>

                          <button
                            onClick={() => setSelectedWithdrawal(w)}
                            class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-all cursor-pointer"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    );
                  }}
                </For>
              </Show>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── ACTION CONFIRMATION MODAL ── */}
      <Show when={decisionModal().open}>
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div class="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 border border-slate-100">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <div class="flex items-center gap-2">
                <CreditCard size={20} class={decisionModal().action === 'paid' ? 'text-emerald-600' : 'text-blue-600'} />
                <h3 class="text-base font-black text-slate-900">
                  {decisionModal().action === 'paid' ? 'Confirm Payment & Mark as Paid' : decisionModal().action === 'approved' ? 'Approve Settlement' : 'Reject Settlement'}
                </h3>
              </div>
              <button
                onClick={() => setDecisionModal({ open: false, action: 'approved', withdrawal: null, reason: '', paymentMode: 'UPI', utrNumber: '' })}
                class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-400 font-bold uppercase text-[10px]">Beneficiary Name</span>
                <span class="font-bold text-slate-900">{decisionModal().withdrawal?.userId?.name || decisionModal().withdrawal?.storeName || 'User'}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400 font-bold uppercase text-[10px]">Payout Amount</span>
                <span class="font-black text-emerald-700 text-sm">₹{decisionModal().withdrawal?.withdrawAmount}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400 font-bold uppercase text-[10px]">Target UPI ID</span>
                <span class="font-mono font-bold text-indigo-700">{decisionModal().withdrawal?.upiId || decisionModal().withdrawal?.bankDetails}</span>
              </div>
            </div>

            <Show when={decisionModal().action === 'paid'}>
              <div class="space-y-3">
                <div class="space-y-1">
                  <label class="text-xs font-bold text-slate-700">Payment Confirmation Reference (UTR Number): <span class="text-rose-600">*</span></label>
                  <input
                    type="text"
                    value={decisionModal().utrNumber}
                    onInput={(e) => setDecisionModal(prev => ({ ...prev, utrNumber: e.currentTarget.value }))}
                    placeholder="Enter 12-digit UTR or Transaction ID..."
                    class="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div class="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-[11px] font-semibold">
                  ⚠️ By confirming, you verify that this amount was genuinely transferred to the recipient's UPI/Account.
                </div>
              </div>
            </Show>

            <Show when={decisionModal().action === 'rejected'}>
              <div class="space-y-1">
                <label class="text-xs font-bold text-slate-700">Rejection Reason: <span class="text-rose-600">*</span></label>
                <textarea
                  rows={3}
                  value={decisionModal().reason}
                  onInput={(e) => setDecisionModal(prev => ({ ...prev, reason: e.currentTarget.value }))}
                  placeholder="Reason for rejecting this payout request..."
                  class="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-rose-500"
                />
              </div>
            </Show>

            <Show when={decisionModal().action === 'approved'}>
              <p class="text-xs text-slate-600 font-medium">
                Approve this request to queue for disbursement.
              </p>
            </Show>

            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDecisionModal({ open: false, action: 'approved', withdrawal: null, reason: '', paymentMode: 'UPI', utrNumber: '' })}
                class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={actionLoading()}
                onClick={handleConfirmDecision}
                class={`px-5 py-2 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer ${decisionModal().action === 'paid'
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/25'
                  : decisionModal().action === 'approved'
                    ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/25'
                    : 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/25'
                  }`}
              >
                {actionLoading() ? 'Processing...' : decisionModal().action === 'paid' ? 'Confirm & Mark Paid' : decisionModal().action === 'approved' ? 'Confirm Approval' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      </Show>

      {/* ── DETAILS MODAL ── */}
      <Show when={selectedWithdrawal()}>
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div class="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 border border-slate-100 text-xs">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <div class="flex items-center gap-2">
                <FileText size={20} class="text-cyan-600" />
                <h3 class="text-base font-black text-slate-900">Settlement Voucher Details</h3>
              </div>
              <button
                onClick={() => setSelectedWithdrawal(null)}
                class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div class="space-y-2.5">
              <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span class="text-[10px] text-slate-400 font-bold uppercase">Transaction ID</span>
                <p class="font-mono font-bold text-slate-800 select-all">{selectedWithdrawal()._id}</p>
              </div>
              <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span class="text-[10px] text-slate-400 font-bold uppercase">Requested Amount</span>
                <p class="font-black text-emerald-700 text-base">₹{selectedWithdrawal().withdrawAmount}</p>
              </div>
              <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span class="text-[10px] text-slate-400 font-bold uppercase">Destination Account / UPI</span>
                <p class="font-mono font-bold text-indigo-700 select-all">{selectedWithdrawal().upiId || selectedWithdrawal().bankDetails}</p>
              </div>
              <Show when={selectedWithdrawal().utrNumber}>
                <div class="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                  <span class="text-[10px] text-emerald-700 font-bold uppercase">Bank UTR / Confirmation Reference</span>
                  <p class="font-mono font-bold text-emerald-900 select-all">{selectedWithdrawal().utrNumber}</p>
                </div>
              </Show>
            </div>

            <div class="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedWithdrawal(null)}
                class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
};

export default Withdrawals;

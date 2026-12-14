import { createSignal, createMemo, createEffect, onMount, onCleanup, For, Show } from 'solid-js';
import { useSearchParams } from '@solidjs/router';
import {
  Search,
  Filter,
  ShieldCheck,
  ShieldAlert,
  Shield,
  Ban,
  Trash2,
  Check,
  X,
  Coins,
  MapPin,
  UserCheck,
  Eye,
  Bike,
  Store,
  Users as UsersIcon,
  Radio,
  CheckCircle2,
  Clock,
  Phone,
  RefreshCw,
  Sparkles,
  ArrowRight,
  FileText,
  AlertTriangle,
  UserX,
  FileCheck,
  Award,
  Globe,
  HelpCircle,
  Download,
  ExternalLink,
  Lock,
  Unlock,
  ShoppingBag,
  CheckCircle,
  XCircle,
  AlertCircle,
  Calendar,
  ChevronRight
} from 'lucide-solid';
import { io } from 'socket.io-client';
import api, { SERVER_BASE_URL, getUploadUrl } from '../services/api';
import { adminUsers, adminUsersLoaded, fetchUsersCached, setAdminUsers } from '../services/adminStore';

const Users = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [users, setUsers] = createSignal(adminUsers() || []);
  const [loading, setLoading] = createSignal(!adminUsersLoaded());
  const [refreshingStatus, setRefreshingStatus] = createSignal(false);

  // Primary View Modes: 'approvals' | 'stores' | 'directory' | 'supplier_search'
  const [viewMode, setViewMode] = createSignal(searchParams.view || 'approvals');

  // Approval Management State
  const [approvalRoleTarget, setApprovalRoleTarget] = createSignal(searchParams.approvalRole || 'all');
  const [approvalStatusTarget, setApprovalStatusTarget] = createSignal(searchParams.approvalStatus || 'pending');

  // Store Management Sub-Filter
  const [storeFilter, setStoreFilter] = createSignal(searchParams.storeFilter || 'all');

  // Directory Users Role
  const [directoryRole, setDirectoryRole] = createSignal(searchParams.role || 'customers');
  const [directoryOnlineFilter, setDirectoryOnlineFilter] = createSignal('ALL');

  // Supplier Phone Search State
  const [searchPhoneInput, setSearchPhoneInput] = createSignal(searchParams.searchPhone || '');
  const [supplierSearchResult, setSupplierSearchResult] = createSignal(null);
  const [supplierSearching, setSupplierSearching] = createSignal(false);
  const [supplierSearchError, setSupplierSearchError] = createSignal('');
  const [supplierDisambiguationList, setSupplierDisambiguationList] = createSignal([]);
  const [activeSupplierDetailTab, setActiveSupplierDetailTab] = createSignal('overview');

  // Partner Performance & KYC Search State (Delivery Partner & Supplier)
  const [partnerPhoneInput, setPartnerPhoneInput] = createSignal('');
  const [partnerRoleFilter, setPartnerRoleFilter] = createSignal('');
  const [partnerData, setPartnerData] = createSignal(null);
  const [partnerSearching, setPartnerSearching] = createSignal(false);
  const [partnerSearchError, setPartnerSearchError] = createSignal('');
  const [revealedDocs, setRevealedDocs] = createSignal(null);
  const [revealingDocs, setRevealingDocs] = createSignal(false);
  const [zoomedDoc, setZoomedDoc] = createSignal(null);
  const [docReviewModal, setDocReviewModal] = createSignal({ open: false, userId: '', docType: '', action: 'REJECT' });
  const [docReviewReason, setDocReviewReason] = createSignal('');
  const [docReviewSubmitting, setDocReviewSubmitting] = createSignal(false);

  const handlePartnerPerformanceSearch = async () => {
    const cleanPhone = partnerPhoneInput().trim();
    if (!cleanPhone) {
      setPartnerSearchError('Please enter a registered mobile number.');
      return;
    }
    setPartnerSearching(true);
    setPartnerSearchError('');
    setRevealedDocs(null);
    try {
      const qs = new URLSearchParams({ phone: cleanPhone });
      if (partnerRoleFilter()) qs.append('role', partnerRoleFilter());
      const res = await api.get(`/admin/partner-performance?${qs.toString()}`);
      if (res.data?.success) {
        setPartnerData(res.data);
      } else {
        setPartnerData(null);
        setPartnerSearchError(res.data?.message || 'Partner not found.');
      }
    } catch (err) {
      setPartnerData(null);
      setPartnerSearchError(err?.response?.data?.message || err?.message || 'Failed to search partner.');
    } finally {
      setPartnerSearching(false);
    }
  };

  const handleRevealPartnerDocs = async (userId) => {
    setRevealingDocs(true);
    try {
      const res = await api.post(`/admin/partner-documents/${userId}/reveal`);
      if (res.data?.success) {
        setRevealedDocs(res.data);
      }
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to reveal documents.');
    } finally {
      setRevealingDocs(false);
    }
  };

  const handleReviewDocument = async (userId, docType, action, reason = '') => {
    if (action === 'REJECT' && !reason.trim()) {
      alert('Rejection reason is required.');
      return;
    }
    setDocReviewSubmitting(true);
    try {
      const res = await api.post(`/admin/partner-documents/${userId}/review`, {
        docType,
        action,
        reason: reason.trim(),
      });
      if (res.data?.success) {
        setPartnerData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            partner: {
              ...prev.partner,
              documentsVerified: Boolean(res.data.documentsVerified),
              documentVerification: res.data.documentVerification || prev.partner.documentVerification,
            },
          };
        });
        setDocReviewModal({ open: false, userId: '', docType: '', action: 'REJECT' });
        setDocReviewReason('');
      }
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to update document status.');
    } finally {
      setDocReviewSubmitting(false);
    }
  };

  // Common Search & Date Filter
  const [universalSearch, setUniversalSearch] = createSignal('');
  const [dateRangeFilter, setDateRangeFilter] = createSignal('all');
  const [customStartDate, setCustomStartDate] = createSignal('');
  const [customEndDate, setCustomEndDate] = createSignal('');

  // Action Modals State
  const [actionModal, setActionModal] = createSignal({
    open: false,
    type: 'APPROVE',
    user: null,
  });
  const [actionReason, setActionReason] = createSignal('');
  const [actionSubmitting, setActionSubmitting] = createSignal(false);

  // Detail Inspection Modals
  const [selectedUserDetail, setSelectedUserDetail] = createSignal(null);
  const [selectedStoreDetail, setSelectedStoreDetail] = createSignal(null);
  const [latestSupplierAlert, setLatestSupplierAlert] = createSignal(null);

  createEffect(() => {
    const v = searchParams.view;
    const ar = searchParams.approvalRole;
    const as = searchParams.approvalStatus;
    const sf = searchParams.storeFilter;
    const dr = searchParams.role;
    const sp = searchParams.searchPhone;

    if (v) setViewMode(v);
    if (ar) setApprovalRoleTarget(ar);
    if (as) setApprovalStatusTarget(as);
    if (sf) setStoreFilter(sf);
    if (dr) setDirectoryRole(dr);
    if (sp) {
      setSearchPhoneInput(sp);
      handleSupplierSearch(sp);
    }
  });

  const updateNavigation = (updates) => {
    const current = { ...searchParams };
    Object.entries(updates).forEach(([key, val]) => {
      if (val === null || val === undefined || val === '') {
        delete current[key];
      } else {
        current[key] = val;
      }
    });
    setSearchParams(current);
  };

  const isUserOnline = (u) => {
    if (!u) return false;
    const role = String(u.role || '').toLowerCase();
    if (role === 'rider' || role === 'delivery_partner' || role === 'provider' || role === 'driver') {
      return (u.rider_status === 'online' && u.isOnline !== false) || (u.isOnline === true && u.rider_status !== 'offline');
    }
    if (role === 'supplier' || role === 'restaurant' || role === 'seller_partner' || role === 'store' || role === 'merchant' || Boolean(u.restaurantName)) {
      return (u.restaurant_status === 'online' && u.isOnline !== false) || (u.isOnline === true && u.restaurant_status !== 'offline');
    }
    return Boolean(u.isOnline);
  };

  const syncUserRecordAcrossState = (updaterFn) => {
    setUsers(updaterFn);
    setAdminUsers(updaterFn);
    const selStore = selectedStoreDetail();
    if (selStore) {
      const updated = updaterFn([selStore])[0];
      if (updated) setSelectedStoreDetail(updated);
    }
    const selUser = selectedUserDetail();
    if (selUser) {
      const updated = updaterFn([selUser])[0];
      if (updated) setSelectedUserDetail(updated);
    }
  };

  const fetchUsers = async (force = false) => {
    try {
      if (!adminUsersLoaded()) setLoading(true);
      if (force) setRefreshingStatus(true);
      const list = await fetchUsersCached(force);
      setUsers(list);
      const selStore = selectedStoreDetail();
      if (selStore) {
        const freshStore = list.find((u) => String(u._id) === String(selStore._id));
        if (freshStore) setSelectedStoreDetail(freshStore);
      }
      const selUser = selectedUserDetail();
      if (selUser) {
        const freshUser = list.find((u) => String(u._id) === String(selUser._id));
        if (freshUser) setSelectedUserDetail(freshUser);
      }
    } catch (err) {
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
      setRefreshingStatus(false);
    }
  };

  onMount(() => {
    fetchUsers(true);

    const pollTimer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchUsers(true);
      }
    }, 10000);

    const handleWindowFocus = () => fetchUsers(true);
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleWindowFocus);
    }

    const socket = io(SERVER_BASE_URL, {
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      socket.emit('join_admin_tracking');
      socket.emit('join_room', 'admin_tracking');
    });

    const handleRiderStatusEvent = (data, explicitOnline) => {
      const rId = String(data?.riderId || data?.userId || data?._id || data?.id || '');
      if (!rId) return;
      const resolvedOnline = explicitOnline !== undefined
        ? explicitOnline
        : (data?.isOnline !== undefined ? Boolean(data.isOnline) : String(data?.rider_status || data?.status || '').toLowerCase() === 'online');
      syncUserRecordAcrossState(prev => prev.map(u => {
        if (String(u._id) === rId || String(u.partnerId || '') === rId) {
          const role = String(u.role || '').toLowerCase();
          if (role === 'rider' || role === 'delivery_partner' || role === 'provider' || role === 'driver') {
            return {
              ...u,
              isOnline: resolvedOnline,
              rider_status: resolvedOnline ? 'online' : 'offline',
              lastSeen: resolvedOnline ? u.lastSeen : new Date()
            };
          }
        }
        return u;
      }));
    };

    const handleSupplierStatus = (data, explicitOnline) => {
      const sId = String(
        data?.supplierId ||
        data?.restaurantId ||
        data?.storeId ||
        data?.userId ||
        data?._id ||
        data?.id ||
        data?.user?._id ||
        ''
      );
      if (!sId) return;
      const rawStatus = String(data?.restaurant_status || data?.status || data?.user?.restaurant_status || '').toLowerCase();
      const isOnline = explicitOnline !== undefined
        ? explicitOnline
        : (data?.isOnline !== undefined
          ? Boolean(data.isOnline)
          : (rawStatus ? rawStatus === 'online' : Boolean(data?.user?.isOnline)));

      syncUserRecordAcrossState(prev => prev.map(u => {
        if (String(u._id) === sId || String(u.partnerId || '') === sId || String(u.supplierId || '') === sId) {
          return {
            ...u,
            isOnline,
            restaurant_status: isOnline ? 'online' : 'offline',
            lastSeen: isOnline ? u.lastSeen : new Date()
          };
        }
        return u;
      }));
    };

    const handleUserStatusChange = (data) => {
      if (!data?.userId) return;
      const targetId = String(data.userId);
      syncUserRecordAcrossState(prev => prev.map(u => {
        if (String(u._id) === targetId || String(u.partnerId || '') === targetId) {
          const role = String(data.role || u.role || '').toLowerCase();
          const isOnline = Boolean(data.isOnline);
          if (role === 'rider' || role === 'delivery_partner' || role === 'provider' || role === 'driver') {
            const riderOnline = data.rider_status !== undefined ? data.rider_status === 'online' && isOnline !== false : isOnline;
            return { ...u, isOnline: riderOnline, rider_status: riderOnline ? 'online' : 'offline' };
          } else if (role === 'supplier' || role === 'seller_partner' || role === 'restaurant' || role === 'store' || role === 'merchant' || Boolean(u.restaurantName)) {
            const storeOnline = data.restaurant_status !== undefined ? data.restaurant_status === 'online' && isOnline !== false : isOnline;
            return { ...u, isOnline: storeOnline, restaurant_status: storeOnline ? 'online' : 'offline' };
          } else {
            return { ...u, isOnline, rider_status: 'offline', restaurant_status: 'offline' };
          }
        }
        return u;
      }));
    };

    const handleNewRegistration = (data) => {
      const rawUser = data?.user && typeof data.user === 'object' ? data.user : data;
      const incomingId = rawUser?._id || data?.supplierId || data?.restaurantId;
      if (incomingId) {
        const merged = {
          ...data,
          ...rawUser,
          _id: String(incomingId),
          role: rawUser?.role || data?.role || (data?.supplierId ? 'supplier' : 'customer'),
        };
        const updater = (prev) => {
          const list = Array.isArray(prev) ? prev : [];
          const exists = list.some((u) => String(u._id) === String(merged._id));
          return exists
            ? list.map((u) => (String(u._id) === String(merged._id) ? { ...u, ...merged } : u))
            : [merged, ...list];
        };
        setUsers(updater);
        setAdminUsers(updater);
        if (merged.role === 'supplier' || merged.role === 'seller_partner') {
          setLatestSupplierAlert(merged);
        }
      }
      fetchUsers(true);
    };

    socket.on('rider_online', (d) => handleRiderStatusEvent(d, true));
    socket.on('rider_online_admin', (d) => handleRiderStatusEvent(d, true));
    socket.on('rider_status_admin', (d) => handleRiderStatusEvent(d));
    socket.on('rider_online_status', (d) => handleRiderStatusEvent(d));
    socket.on('rider_offline', (d) => handleRiderStatusEvent(d, false));
    socket.on('rider_offline_admin', (d) => handleRiderStatusEvent(d, false));
    socket.on('supplier_status_admin', (d) => handleSupplierStatus(d));
    socket.on('RESTAURANT_UPDATED', (d) => handleSupplierStatus(d));
    socket.on('supplier_status_changed', (d) => handleSupplierStatus(d));
    socket.on('restaurant_status_changed', (d) => handleSupplierStatus(d));
    socket.on('restaurant_status_updated', (d) => handleSupplierStatus(d));
    socket.on('SUPPLIER_ONLINE', (d) => handleSupplierStatus(d, true));
    socket.on('supplier_online', (d) => handleSupplierStatus(d, true));
    socket.on('STORE_ONLINE', (d) => handleSupplierStatus(d, true));
    socket.on('SUPPLIER_OFFLINE', (d) => handleSupplierStatus(d, false));
    socket.on('supplier_offline', (d) => handleSupplierStatus(d, false));
    socket.on('STORE_OFFLINE', (d) => handleSupplierStatus(d, false));
    socket.on('STORE_WENT_OFFLINE', (d) => handleSupplierStatus(d, false));
    socket.on('user_status_change', handleUserStatusChange);
    socket.on('NEW_SUPPLIER', handleNewRegistration);
    socket.on('RESTAURANT_CREATED', handleNewRegistration);
    socket.on('NEW_USER', handleNewRegistration);
    socket.on('admin_approval_request', handleNewRegistration);
    socket.on('new_profile_active', handleNewRegistration);
    socket.on('approval_status_changed', (ev) => {
      const changedId = String(ev?.userId || '');
      const nextStatus = ev?.approvalStatus ? String(ev.approvalStatus).toUpperCase() : null;
      if (changedId && nextStatus) {
        syncUserRecordAcrossState(prev => prev.map(u => String(u._id) === changedId ? {
          ...u,
          approvalStatus: nextStatus,
          verificationStatus: nextStatus === 'APPROVED' ? 'verified' : (nextStatus === 'REJECTED' ? 'rejected' : u.verificationStatus),
          isActive: nextStatus === 'APPROVED' ? true : u.isActive,
          isVerified: nextStatus === 'APPROVED' ? true : u.isVerified,
        } : u));
      }
      fetchUsers(true);
    });

    onCleanup(() => {
      clearInterval(pollTimer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleWindowFocus);
      }
      socket.disconnect();
    });
  });

  const isSupplierRole = (u) => {
    const r = String(u.role || '').toLowerCase();
    return r === 'supplier' || r === 'restaurant' || r === 'seller_partner' || r === 'store' || Boolean(u.restaurantName);
  };
  const isRiderRole = (u) => {
    const r = String(u.role || '').toLowerCase();
    return r === 'rider' || r === 'delivery_partner' || r === 'provider' || r === 'driver';
  };
  const isCustomerRole = (u) => {
    return !isSupplierRole(u) && !isRiderRole(u);
  };

  const getCleanApprovalStatus = (u) => {
    const st = String(u.approvalStatus || '').toUpperCase();
    if (st === 'APPROVED') return 'APPROVED';
    if (st === 'REJECTED') return 'REJECTED';
    return 'PENDING';
  };

  const matchesDateRange = (itemDate) => {
    const f = dateRangeFilter();
    if (!itemDate || f === 'all') return true;
    const date = new Date(itemDate);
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

  const submitApprovalAction = async () => {
    const modal = actionModal();
    if (!modal.user) return;
    const targetId = modal.user._id;

    if (modal.type === 'REJECT' && !actionReason().trim()) {
      alert('कृपया अस्वीकरण का कारण (Hindi/English Rejection Reason) दर्ज करें।');
      return;
    }

    try {
      setActionSubmitting(true);
      await api.post(`/admin/approvals/${targetId}`, {
        action: modal.type,
        reason: actionReason().trim(),
        note: actionReason().trim(),
      });

      const updatedStatus = modal.type === 'APPROVE' ? 'APPROVED' : (modal.type === 'REJECT' ? 'REJECTED' : 'ADDITIONAL_DOCS_REQUESTED');

      setUsers(prev => prev.map(u => {
        if (String(u._id) === String(targetId)) {
          return {
            ...u,
            approvalStatus: updatedStatus,
            rejectionReason: modal.type === 'REJECT' ? actionReason().trim() : u.rejectionReason,
            verificationStatus: modal.type === 'APPROVE' ? 'verified' : (modal.type === 'REJECT' ? 'rejected' : u.verificationStatus),
            isSuspended: false,
            isActive: modal.type === 'APPROVE' ? true : u.isActive,
            isVerified: modal.type === 'APPROVE' ? true : u.isVerified,
          };
        }
        return u;
      }));
      const selStore = selectedStoreDetail();
      if (selStore && String(selStore._id) === String(targetId)) {
        setSelectedStoreDetail(prev => ({
          ...prev,
          approvalStatus: updatedStatus,
          verificationStatus: modal.type === 'APPROVE' ? 'verified' : (modal.type === 'REJECT' ? 'rejected' : prev.verificationStatus),
          isActive: modal.type === 'APPROVE' ? true : prev.isActive,
          isVerified: modal.type === 'APPROVE' ? true : prev.isVerified,
        }));
      }
      setAdminUsers(users());

      setActionModal({ open: false, type: 'APPROVE', user: null });
      setActionReason('');
    } catch (err) {
      alert(err.response?.data?.message || 'Approval action failed');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleToggleUserBlock = async (user, suspendAction) => {
    const isBlocking = suspendAction === 'suspend';
    const confirmMsg = isBlocking
      ? `Are you sure you want to suspend/block "${user.restaurantName || user.name || 'this account'}"? They will not be able to accept orders.`
      : `Reactivate account "${user.restaurantName || user.name || 'this account'}"?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      const action = isBlocking ? 'block' : 'unblock';
      await api.put(`/admin/users/${user._id}/status`, { action });
      setUsers(prev => prev.map(u => u._id === user._id ? { ...u, isSuspended: isBlocking } : u));
      const selStore = selectedStoreDetail();
      if (selStore && selStore._id === user._id) {
        setSelectedStoreDetail(prev => ({ ...prev, isSuspended: isBlocking }));
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Status change failed');
    }
  };

  const handleSupplierSearch = async (phoneToSearch) => {
    const queryPhone = phoneToSearch || searchPhoneInput();
    if (!queryPhone || !String(queryPhone).trim()) {
      setSupplierSearchError('Please enter a supplier mobile number or user ID to search.');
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

  const stats = createMemo(() => {
    const uList = users();
    const suppliers = uList.filter(isSupplierRole);
    const riders = uList.filter(isRiderRole);
    const customers = uList.filter(isCustomerRole);

    const isPending = (u) => getCleanApprovalStatus(u) === 'PENDING';
    const isApproved = (u) => getCleanApprovalStatus(u) === 'APPROVED';
    const isRejected = (u) => getCleanApprovalStatus(u) === 'REJECTED';

    return {
      approvals: {
        pendingSuppliers: suppliers.filter(isPending).length,
        approvedSuppliers: suppliers.filter(isApproved).length,
        rejectedSuppliers: suppliers.filter(isRejected).length,

        pendingStores: suppliers.filter(isPending).length,
        approvedStores: suppliers.filter(isApproved).length,
        rejectedStores: suppliers.filter(isRejected).length,

        pendingRiders: riders.filter(isPending).length,
        approvedRiders: riders.filter(isApproved).length,
        rejectedRiders: riders.filter(isRejected).length,
      },
      stores: {
        total: suppliers.length,
        pending: suppliers.filter(isPending).length,
        approved: suppliers.filter(isApproved).length,
        rejected: suppliers.filter(isRejected).length,
        suspended: suppliers.filter(u => u.isSuspended).length,
        online: suppliers.filter(isUserOnline).length,
        offline: suppliers.filter(u => !isUserOnline(u)).length,
      },
      directory: {
        customers: {
          total: customers.length,
          online: customers.filter(isUserOnline).length,
          offline: customers.filter(u => !isUserOnline(u)).length,
        },
        suppliers: {
          total: suppliers.length,
          online: suppliers.filter(isUserOnline).length,
          offline: suppliers.filter(u => !isUserOnline(u)).length,
        },
        riders: {
          total: riders.length,
          online: riders.filter(isUserOnline).length,
          offline: riders.filter(u => !isUserOnline(u)).length,
        },
      }
    };
  });

  const exportToCSV = (dataList, filename) => {
    if (!dataList || dataList.length === 0) {
      alert('No records available to export.');
      return;
    }

    const headers = ['ID', 'Name', 'Phone', 'Role', 'Store Name', 'Address', 'Approval Status', 'Online Status', 'Registered Date'];
    const rows = dataList.map(u => [
      `"${u._id || ''}"`,
      `"${(u.name || u.username || '').replace(/"/g, '""')}"`,
      `"${u.phoneNumber || u.phone || ''}"`,
      `"${u.role || ''}"`,
      `"${(u.restaurantName || '').replace(/"/g, '""')}"`,
      `"${(u.businessAddress || u.address || u.location || '').replace(/"/g, '""')}"`,
      `"${getCleanApprovalStatus(u)}"`,
      `"${isUserOnline(u) ? 'ONLINE' : 'OFFLINE'}"`,
      `"${u.createdAt ? new Date(u.createdAt).toISOString() : ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${filename || 'ridehub_records'}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const activeRecords = createMemo(() => {
    const uList = users();
    const mode = viewMode();
    const appRole = approvalRoleTarget();
    const appSt = approvalStatusTarget();
    const sf = storeFilter();
    const dirRole = directoryRole();
    const dirOnline = directoryOnlineFilter();
    const q = universalSearch().toLowerCase().trim();

    let list = [];

    if (mode === 'approvals') {
      list = uList.filter(u => !isCustomerRole(u));

      if (appRole === 'suppliers' || appRole === 'stores') {
        list = list.filter(isSupplierRole);
      } else if (appRole === 'riders') {
        list = list.filter(isRiderRole);
      }

      if (appSt === 'pending') {
        list = list.filter(u => getCleanApprovalStatus(u) === 'PENDING');
      } else if (appSt === 'approved') {
        list = list.filter(u => getCleanApprovalStatus(u) === 'APPROVED');
      } else if (appSt === 'rejected') {
        list = list.filter(u => getCleanApprovalStatus(u) === 'REJECTED');
      }
    } else if (mode === 'stores') {
      list = uList.filter(isSupplierRole);

      if (sf === 'pending') list = list.filter(u => getCleanApprovalStatus(u) === 'PENDING');
      else if (sf === 'approved') list = list.filter(u => getCleanApprovalStatus(u) === 'APPROVED');
      else if (sf === 'rejected') list = list.filter(u => getCleanApprovalStatus(u) === 'REJECTED');
      else if (sf === 'suspended') list = list.filter(u => u.isSuspended);
      else if (sf === 'online') list = list.filter(isUserOnline);
      else if (sf === 'offline') list = list.filter(u => !isUserOnline(u));
    } else if (mode === 'directory') {
      if (dirRole === 'customers') list = uList.filter(isCustomerRole);
      else if (dirRole === 'suppliers') list = uList.filter(isSupplierRole);
      else if (dirRole === 'riders') list = uList.filter(isRiderRole);
      else list = uList;

      if (dirOnline === 'online') list = list.filter(isUserOnline);
      if (dirOnline === 'offline') list = list.filter(u => !isUserOnline(u));
    }

    if (q) {
      list = list.filter(u => {
        const name = (u.name || '').toLowerCase();
        const storeName = (u.restaurantName || '').toLowerCase();
        const phone = String(u.phoneNumber || u.phone || '');
        const id = String(u._id || '').toLowerCase();
        const email = (u.email || '').toLowerCase();
        const addr = (u.businessAddress || u.address || u.location || '').toLowerCase();
        return name.includes(q) || storeName.includes(q) || phone.includes(q) || id.includes(q) || email.includes(q) || addr.includes(q);
      });
    }

    list = list.filter(u => matchesDateRange(u.createdAt));
    return list;
  });

  return (
    <div class="space-y-6 animate-fade-in max-w-7xl mx-auto pb-16">
      {/* TOP MASTER NAVIGATION BAR */}
      <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-black text-slate-900 flex items-center gap-2.5">
            <ShieldCheck class="text-blue-600" size={24} />
            <span>Platform Governance & Partner Management</span>
          </h1>
          <p class="text-xs text-slate-500 font-medium mt-0.5">
            Official approval workflows, store lifecycle control, role-isolated directories, and live status verification.
          </p>
        </div>

        {/* View Switcher Pills */}
        <div class="bg-slate-100 p-1.5 rounded-2xl flex flex-wrap gap-1 shadow-inner self-start md:self-center">
          <For each={[
            { id: 'approvals', label: 'Approval Management', icon: ShieldCheck, badge: () => stats().approvals.pendingSuppliers + stats().approvals.pendingRiders },
            { id: 'stores', label: 'Store Management', icon: Store, badge: () => stats().stores.online },
            { id: 'directory', label: 'All Users Directory', icon: UsersIcon },
            { id: 'supplier_search', label: 'Supplier Phone Search', icon: Phone },
            { id: 'partner_search', label: 'Partner & KYC Audit', icon: FileCheck },
          ]}>
            {(tab) => {
              const Icon = tab.icon;
              const isActive = () => viewMode() === tab.id;
              return (
                <button
                  type="button"
                  onClick={() => {
                    setViewMode(tab.id);
                    updateNavigation({ view: tab.id });
                  }}
                  class={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all duration-200 ${isActive()
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 scale-[1.02]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                >
                  <Icon size={14} class={isActive() ? 'text-white' : 'text-slate-500'} />
                  <span>{tab.label}</span>
                  <Show when={tab.badge !== undefined}>
                    <span class={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${isActive() ? 'bg-white text-blue-700' : 'bg-slate-200 text-slate-700'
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

      {/* SECTION 1: APPROVAL MANAGEMENT */}
      <Show when={viewMode() === 'approvals'}>
        <div class="space-y-6">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1. Suppliers Matrix Card */}
            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-3">
              <div class="flex items-center justify-between pb-2 border-b border-slate-100">
                <span class="text-xs font-extrabold text-slate-800 flex items-center gap-2">
                  <Store size={16} class="text-amber-600" /> Suppliers (सप्लायर)
                </span>
                <span class="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  {stats().approvals.pendingSuppliers} Pending
                </span>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center">
                <button
                  type="button"
                  onClick={() => { setApprovalRoleTarget('suppliers'); setApprovalStatusTarget('pending'); }}
                  class={`p-2 rounded-xl text-xs font-bold transition-all ${approvalRoleTarget() === 'suppliers' && approvalStatusTarget() === 'pending'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                >
                  <div class="text-[10px] uppercase font-bold text-slate-400">Pending</div>
                  <div class="text-sm font-black mt-0.5">{stats().approvals.pendingSuppliers}</div>
                </button>
                <button
                  type="button"
                  onClick={() => { setApprovalRoleTarget('suppliers'); setApprovalStatusTarget('approved'); }}
                  class={`p-2 rounded-xl text-xs font-bold transition-all ${approvalRoleTarget() === 'suppliers' && approvalStatusTarget() === 'approved'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                >
                  <div class="text-[10px] uppercase font-bold text-slate-400">Approved</div>
                  <div class="text-sm font-black mt-0.5">{stats().approvals.approvedSuppliers}</div>
                </button>
                <button
                  type="button"
                  onClick={() => { setApprovalRoleTarget('suppliers'); setApprovalStatusTarget('rejected'); }}
                  class={`p-2 rounded-xl text-xs font-bold transition-all ${approvalRoleTarget() === 'suppliers' && approvalStatusTarget() === 'rejected'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                >
                  <div class="text-[10px] uppercase font-bold text-slate-400">Rejected</div>
                  <div class="text-sm font-black mt-0.5">{stats().approvals.rejectedSuppliers}</div>
                </button>
              </div>
            </div>

            {/* 2. Stores Matrix Card */}
            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-3">
              <div class="flex items-center justify-between pb-2 border-b border-slate-100">
                <span class="text-xs font-extrabold text-slate-800 flex items-center gap-2">
                  <ShoppingBag size={16} class="text-indigo-600" /> Stores (दुकानें)
                </span>
                <span class="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                  {stats().approvals.pendingStores} Pending
                </span>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center">
                <button
                  type="button"
                  onClick={() => { setApprovalRoleTarget('stores'); setApprovalStatusTarget('pending'); }}
                  class={`p-2 rounded-xl text-xs font-bold transition-all ${approvalRoleTarget() === 'stores' && approvalStatusTarget() === 'pending'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                >
                  <div class="text-[10px] uppercase font-bold text-slate-400">Pending</div>
                  <div class="text-sm font-black mt-0.5">{stats().approvals.pendingStores}</div>
                </button>
                <button
                  type="button"
                  onClick={() => { setApprovalRoleTarget('stores'); setApprovalStatusTarget('approved'); }}
                  class={`p-2 rounded-xl text-xs font-bold transition-all ${approvalRoleTarget() === 'stores' && approvalStatusTarget() === 'approved'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                >
                  <div class="text-[10px] uppercase font-bold text-slate-400">Approved</div>
                  <div class="text-sm font-black mt-0.5">{stats().approvals.approvedStores}</div>
                </button>
                <button
                  type="button"
                  onClick={() => { setApprovalRoleTarget('stores'); setApprovalStatusTarget('rejected'); }}
                  class={`p-2 rounded-xl text-xs font-bold transition-all ${approvalRoleTarget() === 'stores' && approvalStatusTarget() === 'rejected'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                >
                  <div class="text-[10px] uppercase font-bold text-slate-400">Rejected</div>
                  <div class="text-sm font-black mt-0.5">{stats().approvals.rejectedStores}</div>
                </button>
              </div>
            </div>

            {/* 3. Delivery Partners Matrix Card */}
            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-3">
              <div class="flex items-center justify-between pb-2 border-b border-slate-100">
                <span class="text-xs font-extrabold text-slate-800 flex items-center gap-2">
                  <Bike size={16} class="text-blue-600" /> Delivery Partners (राइडर)
                </span>
                <span class="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                  {stats().approvals.pendingRiders} Pending
                </span>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center">
                <button
                  type="button"
                  onClick={() => { setApprovalRoleTarget('riders'); setApprovalStatusTarget('pending'); }}
                  class={`p-2 rounded-xl text-xs font-bold transition-all ${approvalRoleTarget() === 'riders' && approvalStatusTarget() === 'pending'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                >
                  <div class="text-[10px] uppercase font-bold text-slate-400">Pending</div>
                  <div class="text-sm font-black mt-0.5">{stats().approvals.pendingRiders}</div>
                </button>
                <button
                  type="button"
                  onClick={() => { setApprovalRoleTarget('riders'); setApprovalStatusTarget('approved'); }}
                  class={`p-2 rounded-xl text-xs font-bold transition-all ${approvalRoleTarget() === 'riders' && approvalStatusTarget() === 'approved'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                >
                  <div class="text-[10px] uppercase font-bold text-slate-400">Approved</div>
                  <div class="text-sm font-black mt-0.5">{stats().approvals.approvedRiders}</div>
                </button>
                <button
                  type="button"
                  onClick={() => { setApprovalRoleTarget('riders'); setApprovalStatusTarget('rejected'); }}
                  class={`p-2 rounded-xl text-xs font-bold transition-all ${approvalRoleTarget() === 'riders' && approvalStatusTarget() === 'rejected'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                >
                  <div class="text-[10px] uppercase font-bold text-slate-400">Rejected</div>
                  <div class="text-sm font-black mt-0.5">{stats().approvals.rejectedRiders}</div>
                </button>
              </div>
            </div>
          </div>

          {/* Controls & Filter Bar */}
          <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div class="flex items-center gap-2 flex-1">
              <div class="relative flex-1 max-w-md">
                <Search class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="Search name, phone, store, registration ID..."
                  value={universalSearch()}
                  onInput={(e) => setUniversalSearch(e.currentTarget.value)}
                  class="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>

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
              </select>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportToCSV(activeRecords(), `approvals_${approvalRoleTarget()}_${approvalStatusTarget()}`)}
                class="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all"
              >
                <Download size={14} /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => fetchUsers(true)}
                class="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-all"
                title="Refresh Records"
              >
                <RefreshCw size={15} />
              </button>
            </div>
          </div>

          {/* Active Approvals Table */}
          <div class="glass-panel rounded-3xl border border-white/90 bg-white/80 shadow-sm overflow-hidden">
            <div class="p-4 border-b border-slate-100 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
                <h3 class="text-sm font-extrabold text-slate-800 capitalize">
                  {approvalRoleTarget()} • {approvalStatusTarget()} Requests
                </h3>
              </div>
              <span class="text-xs text-slate-500 font-bold">
                Count: <span class="text-blue-600 font-black">{activeRecords().length}</span>
              </span>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm whitespace-nowrap">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] font-extrabold tracking-wider border-b border-slate-200">
                  <tr>
                    <th class="px-5 py-3.5">Applicant / Entity</th>
                    <th class="px-5 py-3.5">Role</th>
                    <th class="px-5 py-3.5">Store / Vehicle Details</th>
                    <th class="px-5 py-3.5">Registered Address</th>
                    <th class="px-5 py-3.5">Submission Date</th>
                    <th class="px-5 py-3.5 text-center">Status</th>
                    <th class="px-5 py-3.5 text-right">Approval Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-slate-700 font-medium">
                  <Show when={!loading()} fallback={
                    <tr>
                      <td colSpan={7} class="px-6 py-16 text-center text-slate-400 font-semibold">
                        <div class="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Fetching real database approval applications...
                      </td>
                    </tr>
                  }>
                    <Show when={activeRecords().length > 0} fallback={
                      <tr>
                        <td colSpan={7} class="px-6 py-16 text-center text-slate-400 font-semibold">
                          <CheckCircle2 size={36} class="mx-auto mb-2 text-emerald-500 opacity-80" />
                          No applications found under {approvalRoleTarget()} ({approvalStatusTarget()}).
                        </td>
                      </tr>
                    }>
                      <For each={activeRecords()}>
                        {(item) => {
                          const cleanSt = getCleanApprovalStatus(item);
                          const isSupplier = isSupplierRole(item);
                          const isRider = isRiderRole(item);

                          return (
                            <tr class="hover:bg-slate-50/80 transition-colors">
                              <td class="px-5 py-4">
                                <div class="flex items-center gap-3">
                                  <div class="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 overflow-hidden shrink-0">
                                    <Show when={item.profilePicture} fallback={item.name?.slice(0, 2).toUpperCase() || 'ID'}>
                                      <img src={getUploadUrl(item.profilePicture)} alt="" class="w-full h-full object-cover" />
                                    </Show>
                                  </div>
                                  <div>
                                    <p class="font-extrabold text-slate-900 text-xs">{item.name || item.username || 'Applicant'}</p>
                                    <p class="text-[11px] text-slate-500 font-mono mt-0.5">{item.phoneNumber || item.phone || 'N/A'}</p>
                                  </div>
                                </div>
                              </td>

                              <td class="px-5 py-4">
                                <span class={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${isSupplier ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                  isRider ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                    'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  }`}>
                                  {isSupplier ? 'STORE / SUPPLIER' : isRider ? 'DELIVERY PARTNER' : 'CUSTOMER'}
                                </span>
                              </td>

                              <td class="px-5 py-4 text-xs">
                                <p class="font-bold text-slate-800">{item.restaurantName || item.vehicleModel || item.vehicleType || 'Store / Partner'}</p>
                                <p class="text-[11px] text-slate-400 font-mono">ID: {item.partnerId || item._id.slice(-6).toUpperCase()}</p>
                              </td>

                              <td class="px-5 py-4 text-xs text-slate-600 max-w-[200px] truncate" title={item.businessAddress || item.address || item.location}>
                                {item.businessAddress || item.address || item.location || 'Location Not Specified'}
                              </td>

                              <td class="px-5 py-4 text-xs text-slate-500">
                                {new Date(item.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                <div class="text-[10px] text-slate-400">
                                  {new Date(item.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </td>

                              <td class="px-5 py-4 text-center">
                                <span class={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${cleanSt === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                  cleanSt === 'REJECTED' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                    'bg-amber-50 text-amber-700 border-amber-200 animate-pulse'
                                  }`}>
                                  {cleanSt}
                                </span>
                              </td>

                              <td class="px-5 py-4 text-right space-x-1.5">
                                <Show when={cleanSt !== 'APPROVED'}>
                                  <button
                                    type="button"
                                    onClick={() => setActionModal({ open: true, type: 'APPROVE', user: item })}
                                    class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all inline-flex items-center gap-1"
                                  >
                                    <Check size={13} /> Approve
                                  </button>
                                </Show>

                                <Show when={cleanSt !== 'REJECTED'}>
                                  <button
                                    type="button"
                                    onClick={() => setActionModal({ open: true, type: 'REJECT', user: item })}
                                    class="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1"
                                  >
                                    <X size={13} /> Reject
                                  </button>
                                </Show>

                                <button
                                  type="button"
                                  onClick={() => (item.role === 'supplier' || item.role === 'seller_partner') ? setSelectedStoreDetail(item) : setSelectedUserDetail(item)}
                                  class="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                                >
                                  Details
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

      {/* SECTION 2: COMPLETE STORE MANAGEMENT & REAL-TIME PRESENCE */}
      <Show when={viewMode() === 'stores'}>
        <div class="space-y-6">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-4">
              <div class="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-600">
                <Radio size={20} class="animate-pulse" />
              </div>
              <div>
                <p class="text-[11px] text-slate-400 font-extrabold uppercase">Total Online Stores</p>
                <h3 class="text-xl font-black text-emerald-700 mt-0.5">{stats().stores.online}</h3>
              </div>
            </div>

            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-4">
              <div class="p-3 bg-slate-100 border border-slate-200 rounded-2xl text-slate-600">
                <Store size={20} />
              </div>
              <div>
                <p class="text-[11px] text-slate-400 font-extrabold uppercase">Total Offline Stores</p>
                <h3 class="text-xl font-black text-slate-800 mt-0.5">{stats().stores.offline}</h3>
              </div>
            </div>

            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-4">
              <div class="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-600">
                <Clock size={20} />
              </div>
              <div>
                <p class="text-[11px] text-slate-400 font-extrabold uppercase">Pending Approvals</p>
                <h3 class="text-xl font-black text-amber-700 mt-0.5">{stats().stores.pending}</h3>
              </div>
            </div>

            <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex items-center gap-4">
              <div class="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-600">
                <Ban size={20} />
              </div>
              <div>
                <p class="text-[11px] text-slate-400 font-extrabold uppercase">Suspended Stores</p>
                <h3 class="text-xl font-black text-rose-700 mt-0.5">{stats().stores.suspended}</h3>
              </div>
            </div>
          </div>

          {/* Sub-Filters */}
          <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-1.5">
                <For each={[
                  { id: 'all', label: `All Stores (${stats().stores.total})` },
                  { id: 'online', label: `🟢 Online (${stats().stores.online})` },
                  { id: 'offline', label: `⚪ Offline (${stats().stores.offline})` },
                  { id: 'pending', label: `⏳ Pending (${stats().stores.pending})` },
                  { id: 'approved', label: `✅ Approved (${stats().stores.approved})` },
                  { id: 'rejected', label: `❌ Rejected (${stats().stores.rejected})` },
                  { id: 'suspended', label: `🚫 Suspended (${stats().stores.suspended})` },
                ]}>
                  {(f) => (
                    <button
                      type="button"
                      onClick={() => { setStoreFilter(f.id); updateNavigation({ storeFilter: f.id }); }}
                      class={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${storeFilter() === f.id
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                    >
                      {f.label}
                    </button>
                  )}
                </For>
              </div>

              <div class="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchUsers(true)}
                  disabled={refreshingStatus()}
                  class="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-xl flex items-center gap-1.5 border border-blue-200 transition-all"
                >
                  <RefreshCw size={14} class={refreshingStatus() ? 'animate-spin' : ''} />
                  {refreshingStatus() ? 'Refreshing...' : 'Refresh Status'}
                </button>
                <button
                  type="button"
                  onClick={() => exportToCSV(activeRecords(), `stores_${storeFilter()}`)}
                  class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5"
                >
                  <Download size={14} /> Export Stores
                </button>
              </div>
            </div>
          </div>

          {/* Stores Master Grid */}
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <Show when={!loading()} fallback={
              <div class="col-span-full py-16 text-center text-slate-400 font-semibold">
                <div class="w-8 h-8 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                Loading registered stores...
              </div>
            }>
              <Show when={activeRecords().length > 0} fallback={
                <div class="col-span-full py-16 text-center text-slate-400 font-semibold glass-panel rounded-3xl border border-white/90 bg-white/80">
                  <Store size={40} class="mx-auto mb-2 opacity-40 text-slate-300" />
                  No stores found matching filter "{storeFilter()}".
                </div>
              }>
                <For each={activeRecords()}>
                  {(store) => {
                    const online = isUserOnline(store);
                    const cleanSt = getCleanApprovalStatus(store);
                    const storeLat = Number(store.latitude || store.businessLatitude || store.locationCoords?.latitude || 0);
                    const storeLon = Number(store.longitude || store.businessLongitude || store.locationCoords?.longitude || 0);

                    return (
                      <div class="glass-panel p-5 rounded-3xl border border-white/90 bg-white/80 shadow-sm hover:shadow-md transition-all space-y-4">
                        <div class="flex items-start justify-between gap-3">
                          <div class="flex items-center gap-3">
                            <div class="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center font-black text-amber-700 overflow-hidden shrink-0 shadow-sm">
                              <Show when={store.profilePicture || store.restaurantImage || store.storeLogo} fallback={'🏪'}>
                                <img src={getUploadUrl(store.storeLogo || store.profilePicture || store.restaurantImage)} alt="" class="w-full h-full object-cover" />
                              </Show>
                            </div>
                            <div>
                              <h4 class="font-extrabold text-slate-900 text-sm">{store.restaurantName || store.name || 'Store'}</h4>
                              <p class="text-[11px] text-slate-500 font-semibold mt-0.5">
                                Supplier: <span class="text-slate-800">{store.name || store.username}</span>
                              </p>
                            </div>
                          </div>

                          <div class="flex flex-col items-end gap-1">
                            <span class={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${online ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}>
                              ● {online ? 'ONLINE' : 'OFFLINE'}
                            </span>
                            <span class={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${cleanSt === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                              cleanSt === 'REJECTED' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                'bg-amber-50 text-amber-700 border-amber-200'
                              }`}>
                              {cleanSt}
                            </span>
                          </div>
                        </div>

                        <div class="grid grid-cols-2 gap-2 text-xs">
                          <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                            <span class="text-[10px] text-slate-400 font-bold uppercase">Store Category</span>
                            <p class="font-bold text-slate-800 truncate mt-0.5">
                              {store.categoryName || store.businessCategoryName || store.partnerType || 'General Retail'}
                            </p>
                          </div>

                          <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                            <span class="text-[10px] text-slate-400 font-bold uppercase">Registered Phone</span>
                            <p class="font-mono font-bold text-slate-800 mt-0.5">
                              {store.phoneNumber || store.phone || 'N/A'}
                            </p>
                          </div>

                          <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-100 col-span-2">
                            <span class="text-[10px] text-slate-400 font-bold uppercase">Complete Address</span>
                            <p class="font-medium text-slate-700 truncate mt-0.5">
                              {store.businessAddress || store.address || store.location || 'Bhopal Central'}
                            </p>
                          </div>

                          <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-100 col-span-2 flex items-center justify-between">
                            <div>
                              <span class="text-[10px] text-slate-400 font-bold uppercase">Permanent GPS Location</span>
                              <p class="font-mono text-xs font-bold text-blue-700 mt-0.5">
                                {storeLat ? `${storeLat.toFixed(4)}, ${storeLon.toFixed(4)}` : 'Coordinates Pending'}
                              </p>
                            </div>
                            <span class="text-[10px] text-slate-400 font-medium">
                              Active Orders: <span class="font-bold text-slate-900">{store.completedOrdersCount || 0}</span>
                            </span>
                          </div>
                        </div>

                        <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedStoreDetail(store)}
                            class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all"
                          >
                            View Details
                          </button>

                          <div class="flex items-center gap-1.5">
                            <Show when={cleanSt !== 'APPROVED'}>
                              <button
                                type="button"
                                onClick={() => setActionModal({ open: true, type: 'APPROVE', user: store })}
                                class="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
                              >
                                Approve
                              </button>
                            </Show>

                            <Show when={cleanSt !== 'REJECTED'}>
                              <button
                                type="button"
                                onClick={() => setActionModal({ open: true, type: 'REJECT', user: store })}
                                class="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-bold text-xs rounded-xl transition-all"
                              >
                                Reject
                              </button>
                            </Show>

                            <Show when={store.isSuspended} fallback={
                              <button
                                type="button"
                                onClick={() => handleToggleUserBlock(store, 'suspend')}
                                class="px-2.5 py-1.5 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 font-bold text-xs rounded-xl transition-all"
                                title="Suspend Store"
                              >
                                Suspend
                              </button>
                            }>
                              <button
                                type="button"
                                onClick={() => handleToggleUserBlock(store, 'reactivate')}
                                class="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 font-bold text-xs rounded-xl transition-all"
                              >
                                Reactivate
                              </button>
                            </Show>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                </For>
              </Show>
            </Show>
          </div>
        </div>
      </Show>

      {/* SECTION 3: ALL USERS DIRECTORY */}
      <Show when={viewMode() === 'directory'}>
        <div class="space-y-6">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Customers Card */}
            <div
              onClick={() => { setDirectoryRole('customers'); updateNavigation({ role: 'customers' }); }}
              class={`glass-panel p-5 rounded-3xl border transition-all cursor-pointer ${directoryRole() === 'customers'
                ? 'border-emerald-500 bg-emerald-50/40 shadow-md ring-2 ring-emerald-400/20'
                : 'border-white/90 bg-white/80 hover:bg-slate-50'
                }`}
            >
              <div class="flex items-center justify-between">
                <span class="text-xs font-black text-slate-800 flex items-center gap-2">
                  <UserCheck size={16} class="text-emerald-600" /> Customers
                </span>
                <span class="text-xs font-black text-emerald-700 bg-emerald-100/60 px-2.5 py-0.5 rounded-full">
                  {stats().directory.customers.total} Total
                </span>
              </div>
              <div class="grid grid-cols-2 gap-2 mt-4 text-xs font-bold">
                <div class="p-2 bg-white rounded-xl border border-slate-200">
                  <span class="text-[10px] text-slate-400 uppercase">Online</span>
                  <p class="text-emerald-700 font-black text-sm">{stats().directory.customers.online}</p>
                </div>
                <div class="p-2 bg-white rounded-xl border border-slate-200">
                  <span class="text-[10px] text-slate-400 uppercase">Offline</span>
                  <p class="text-slate-600 font-black text-sm">{stats().directory.customers.offline}</p>
                </div>
              </div>
            </div>

            {/* Suppliers Card */}
            <div
              onClick={() => { setDirectoryRole('suppliers'); updateNavigation({ role: 'suppliers' }); }}
              class={`glass-panel p-5 rounded-3xl border transition-all cursor-pointer ${directoryRole() === 'suppliers'
                ? 'border-amber-500 bg-amber-50/40 shadow-md ring-2 ring-amber-400/20'
                : 'border-white/90 bg-white/80 hover:bg-slate-50'
                }`}
            >
              <div class="flex items-center justify-between">
                <span class="text-xs font-black text-slate-800 flex items-center gap-2">
                  <Store size={16} class="text-amber-600" /> Suppliers
                </span>
                <span class="text-xs font-black text-amber-700 bg-amber-100/60 px-2.5 py-0.5 rounded-full">
                  {stats().directory.suppliers.total} Total
                </span>
              </div>
              <div class="grid grid-cols-2 gap-2 mt-4 text-xs font-bold">
                <div class="p-2 bg-white rounded-xl border border-slate-200">
                  <span class="text-[10px] text-slate-400 uppercase">Online</span>
                  <p class="text-amber-700 font-black text-sm">{stats().directory.suppliers.online}</p>
                </div>
                <div class="p-2 bg-white rounded-xl border border-slate-200">
                  <span class="text-[10px] text-slate-400 uppercase">Offline</span>
                  <p class="text-slate-600 font-black text-sm">{stats().directory.suppliers.offline}</p>
                </div>
              </div>
            </div>

            {/* Delivery Partners Card */}
            <div
              onClick={() => { setDirectoryRole('riders'); updateNavigation({ role: 'riders' }); }}
              class={`glass-panel p-5 rounded-3xl border transition-all cursor-pointer ${directoryRole() === 'riders'
                ? 'border-blue-500 bg-blue-50/40 shadow-md ring-2 ring-blue-400/20'
                : 'border-white/90 bg-white/80 hover:bg-slate-50'
                }`}
            >
              <div class="flex items-center justify-between">
                <span class="text-xs font-black text-slate-800 flex items-center gap-2">
                  <Bike size={16} class="text-blue-600" /> Delivery Partners
                </span>
                <span class="text-xs font-black text-blue-700 bg-blue-100/60 px-2.5 py-0.5 rounded-full">
                  {stats().directory.riders.total} Total
                </span>
              </div>
              <div class="grid grid-cols-2 gap-2 mt-4 text-xs font-bold">
                <div class="p-2 bg-white rounded-xl border border-slate-200">
                  <span class="text-[10px] text-slate-400 uppercase">Online</span>
                  <p class="text-blue-700 font-black text-sm">{stats().directory.riders.online}</p>
                </div>
                <div class="p-2 bg-white rounded-xl border border-slate-200">
                  <span class="text-[10px] text-slate-400 uppercase">Offline</span>
                  <p class="text-slate-600 font-black text-sm">{stats().directory.riders.offline}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Directory Filter Bar */}
          <div class="glass-panel p-4 rounded-3xl border border-white/90 bg-white/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div class="flex items-center gap-2 flex-1">
              <div class="relative flex-1 max-w-md">
                <Search class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="Search user name, phone, email, user ID..."
                  value={universalSearch()}
                  onInput={(e) => setUniversalSearch(e.currentTarget.value)}
                  class="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Online Filter Switcher */}
              <div class="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <For each={['ALL', 'online', 'offline']}>
                  {(opt) => (
                    <button
                      type="button"
                      onClick={() => setDirectoryOnlineFilter(opt)}
                      class={`px-2.5 py-1 rounded-lg capitalize transition-all ${directoryOnlineFilter() === opt ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                        }`}
                    >
                      {opt}
                    </button>
                  )}
                </For>
              </div>
            </div>

            <button
              type="button"
              onClick={() => exportToCSV(activeRecords(), `directory_${directoryRole()}`)}
              class="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5"
            >
              <Download size={14} /> Export Directory
            </button>
          </div>

          {/* Directory Users Table */}
          <div class="glass-panel rounded-3xl border border-white/90 bg-white/80 shadow-sm overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm whitespace-nowrap">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] font-extrabold tracking-wider border-b border-slate-200">
                  <tr>
                    <th class="px-5 py-3.5">User Profile</th>
                    <th class="px-5 py-3.5">Contact Number</th>
                    <th class="px-5 py-3.5">User ID</th>
                    <th class="px-5 py-3.5">Role</th>
                    <th class="px-5 py-3.5 text-center">Online Status</th>
                    <th class="px-5 py-3.5">Last Seen / Active</th>
                    <th class="px-5 py-3.5">Registration Date</th>
                    <th class="px-5 py-3.5 text-center">Approval Status</th>
                    <th class="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-slate-700 font-medium">
                  <Show when={!loading()} fallback={
                    <tr>
                      <td colSpan={9} class="px-6 py-16 text-center text-slate-400 font-semibold">
                        <div class="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Fetching user records...
                      </td>
                    </tr>
                  }>
                    <Show when={activeRecords().length > 0} fallback={
                      <tr>
                        <td colSpan={9} class="px-6 py-16 text-center text-slate-400 font-semibold">
                          <UsersIcon size={36} class="mx-auto mb-2 opacity-40 text-slate-300" />
                          No users found in this directory slice.
                        </td>
                      </tr>
                    }>
                      <For each={activeRecords()}>
                        {(usr) => {
                          const online = isUserOnline(usr);
                          const cleanSt = getCleanApprovalStatus(usr);

                          return (
                            <tr class="hover:bg-slate-50/80 transition-colors">
                              <td class="px-5 py-4">
                                <div class="flex items-center gap-3">
                                  <div class="w-9 h-9 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 overflow-hidden shrink-0">
                                    <Show when={usr.profilePicture} fallback={usr.name?.slice(0, 2).toUpperCase() || 'U'}>
                                      <img src={getUploadUrl(usr.profilePicture)} alt="" class="w-full h-full object-cover" />
                                    </Show>
                                  </div>
                                  <div>
                                    <p class="font-extrabold text-slate-900 text-xs">{usr.name || usr.username || 'User'}</p>
                                    <p class="text-[11px] text-slate-400 font-medium">{usr.email || 'No email'}</p>
                                  </div>
                                </div>
                              </td>

                              <td class="px-5 py-4 font-mono text-xs font-bold text-slate-700">
                                {usr.phoneNumber || usr.phone || 'N/A'}
                              </td>

                              <td class="px-5 py-4 font-mono text-xs text-slate-400">
                                {usr._id}
                              </td>

                              <td class="px-5 py-4">
                                <span class="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700">
                                  {usr.role || 'customer'}
                                </span>
                              </td>

                              <td class="px-5 py-4 text-center">
                                <span class={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${online ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'
                                  }`}>
                                  ● {online ? 'ONLINE' : 'OFFLINE'}
                                </span>
                              </td>

                              <td class="px-5 py-4 text-xs text-slate-500">
                                {usr.lastSeen ? new Date(usr.lastSeen).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                              </td>

                              <td class="px-5 py-4 text-xs text-slate-500">
                                {new Date(usr.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                              </td>

                              <td class="px-5 py-4 text-center">
                                <span class={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${cleanSt === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                  cleanSt === 'REJECTED' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                    'bg-amber-50 text-amber-700 border-amber-200'
                                  }`}>
                                  {cleanSt}
                                </span>
                              </td>

                              <td class="px-5 py-4 text-right space-x-1.5">
                                <button
                                  type="button"
                                  onClick={() => (usr.role === 'supplier' || usr.role === 'seller_partner') ? setSelectedStoreDetail(usr) : setSelectedUserDetail(usr)}
                                  class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-all"
                                >
                                  Profile
                                </button>

                                <Show when={usr.isSuspended} fallback={
                                  <button
                                    type="button"
                                    onClick={() => handleToggleUserBlock(usr, 'suspend')}
                                    class="px-2.5 py-1 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200 font-bold text-xs rounded-lg transition-all"
                                  >
                                    Block
                                  </button>
                                }>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleUserBlock(usr, 'reactivate')}
                                    class="px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200 font-bold text-xs rounded-lg transition-all"
                                  >
                                    Unblock
                                  </button>
                                </Show>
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

      {/* SECTION 4: SUPPLIER PHONE SEARCH */}
      <Show when={viewMode() === 'supplier_search'}>
        <div class="space-y-6">
          <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-4">
            <div>
              <h2 class="text-lg font-black text-slate-900 flex items-center gap-2">
                <Store class="text-blue-600" size={22} /> Supplier Contact Phone Lookup
              </h2>
              <p class="text-xs text-slate-500 font-medium mt-1">
                Search suppliers by registered contact number or partner ID to inspect complete business card, location, and sales metrics.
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
                <AlertCircle size={16} class="shrink-0" />
                <span>{supplierSearchError()}</span>
              </div>
            </Show>
          </div>

          {/* Disambiguation List */}
          <Show when={supplierDisambiguationList().length > 0}>
            <div class="space-y-3">
              <div class="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-900 text-xs font-bold">
                ⚠️ Multiple accounts match this mobile number. Please choose the exact store:
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <For each={supplierDisambiguationList()}>
                  {(sup) => (
                    <div class="glass-panel p-4 rounded-2xl border border-slate-200 bg-white/90 shadow-sm space-y-2">
                      <div class="flex justify-between items-start">
                        <div>
                          <h4 class="font-black text-slate-900 text-sm">{sup.storeName}</h4>
                          <p class="text-xs text-slate-500 font-medium">{sup.name}</p>
                        </div>
                        <span class="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {sup.restaurant_status}
                        </span>
                      </div>
                      <p class="text-[11px] text-slate-600 truncate">{sup.businessAddress}</p>
                      <div class="flex justify-between items-center pt-2 border-t border-slate-100 text-xs">
                        <span class="font-mono text-slate-500">{sup.phoneNumber}</span>
                        <button
                          type="button"
                          onClick={() => handleSupplierSearch(sup._id || sup.phoneNumber)}
                          class="px-3 py-1 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700"
                        >
                          Inspect Store →
                        </button>
                      </div>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </Show>

          {/* Supplier Search Card */}
          <Show when={supplierSearchResult()}>
            {(res) => (
              <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-5">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div class="flex items-center gap-3.5">
                    <div class="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-3xl shrink-0 shadow-sm">
                      🏪
                    </div>
                    <div>
                      <div class="flex items-center gap-2">
                        <h3 class="text-xl font-black text-slate-900">{res().supplier.storeName}</h3>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                          {res().supplier.accountStatus}
                        </span>
                      </div>
                      <p class="text-xs text-slate-500 font-semibold mt-0.5">
                        Proprietor: <span class="text-slate-800 font-bold">{res().supplier.name}</span> • ID: <span class="font-mono text-slate-400">{res().supplier.supplierId}</span>
                      </p>
                    </div>
                  </div>

                  <div class="flex items-center gap-2">
                    <div class="text-right">
                      <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Live Operating Status</span>
                      <p class={`text-xs font-black capitalize ${res().supplier.restaurant_status === 'online' ? 'text-emerald-600' : 'text-slate-500'}`}>
                        ● {res().supplier.restaurant_status}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Profile Details Grid */}
                <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Registered Phone</span>
                    <p class="font-mono font-bold text-slate-800 mt-1">{res().supplier.phoneNumber}</p>
                  </div>
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Registered UPI / Bank</span>
                    <p class="font-mono font-bold text-indigo-700 mt-1">{res().supplier.upiId}</p>
                  </div>
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 col-span-2">
                    <span class="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Store Registered Address</span>
                    <p class="font-bold text-slate-800 mt-1 truncate">{res().supplier.storeAddress}</p>
                  </div>
                </div>

                {/* Metrics */}
                <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 text-center">
                  <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                    <span class="text-[10px] font-bold text-slate-400 uppercase">Total Orders</span>
                    <p class="text-base font-black text-slate-900 mt-0.5">{res().metrics.totalOrders}</p>
                  </div>
                  <div class="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200">
                    <span class="text-[10px] font-bold text-emerald-700 uppercase">Completed</span>
                    <p class="text-base font-black text-emerald-800 mt-0.5">{res().metrics.completedOrders}</p>
                  </div>
                  <div class="p-3.5 bg-rose-50 rounded-2xl border border-rose-200">
                    <span class="text-[10px] font-bold text-rose-700 uppercase">Cancelled</span>
                    <p class="text-base font-black text-rose-800 mt-0.5">{res().metrics.cancelledOrders}</p>
                  </div>
                  <div class="p-3.5 bg-blue-50 rounded-2xl border border-blue-200">
                    <span class="text-[10px] font-bold text-blue-700 uppercase">Total Earnings</span>
                    <p class="text-base font-black text-blue-800 mt-0.5">₹{res().metrics.totalEarnings}</p>
                  </div>
                  <div class="p-3.5 bg-amber-50 rounded-2xl border border-amber-200">
                    <span class="text-[10px] font-bold text-amber-700 uppercase">Pending Settlement</span>
                    <p class="text-base font-black text-amber-800 mt-0.5">₹{res().metrics.pendingSettlement}</p>
                  </div>
                  <div class="p-3.5 bg-purple-50 rounded-2xl border border-purple-200">
                    <span class="text-[10px] font-bold text-purple-700 uppercase">Catalog Items</span>
                    <p class="text-base font-black text-purple-800 mt-0.5">{res().metrics.totalProducts}</p>
                  </div>
                </div>

                {/* Sub-tabs: Catalog Items / Orders / Withdrawals */}
                <div class="flex border-b border-slate-200 gap-4 text-xs font-bold pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveSupplierDetailTab('overview')}
                    class={`pb-2.5 transition-all ${activeSupplierDetailTab() === 'overview' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-slate-500'}`}
                  >
                    Menu / Catalog Items ({res().products.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSupplierDetailTab('orders')}
                    class={`pb-2.5 transition-all ${activeSupplierDetailTab() === 'orders' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-slate-500'}`}
                  >
                    Recent Store Orders ({res().orders.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSupplierDetailTab('withdrawals')}
                    class={`pb-2.5 transition-all ${activeSupplierDetailTab() === 'withdrawals' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-slate-500'}`}
                  >
                    Withdrawals History ({res().withdrawals.length})
                  </button>
                </div>

                <Show when={activeSupplierDetailTab() === 'overview'}>
                  <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                    <Show when={res().products.length > 0} fallback={
                      <p class="col-span-full py-8 text-center text-slate-400 font-semibold text-xs">
                        No products added to catalog yet.
                      </p>
                    }>
                      <For each={res().products}>
                        {(p) => (
                          <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center gap-3">
                            <div class="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                              <Show when={p.image} fallback={<span class="text-xl">🍲</span>}>
                                <img src={p.image} alt="" class="w-full h-full object-cover" />
                              </Show>
                            </div>
                            <div class="min-w-0 flex-1">
                              <h5 class="font-extrabold text-slate-900 text-xs truncate">{p.name}</h5>
                              <p class="text-xs font-black text-emerald-700 mt-0.5">₹{p.price}</p>
                              <span class={`text-[9px] font-black uppercase ${p.isAvailable !== false ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {p.isAvailable !== false ? 'In Stock' : 'Out of Stock'}
                              </span>
                            </div>
                          </div>
                        )}
                      </For>
                    </Show>
                  </div>
                </Show>

                <Show when={activeSupplierDetailTab() === 'orders'}>
                  <div class="space-y-2">
                    <Show when={res().orders.length > 0} fallback={
                      <p class="py-8 text-center text-slate-400 font-semibold text-xs">No orders placed at this store yet.</p>
                    }>
                      <For each={res().orders}>
                        {(ord) => (
                          <div class="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                            <div>
                              <span class="font-mono font-bold text-slate-700">#{ord.bookingId || ord._id}</span>
                              <p class="text-slate-500 text-[11px] font-medium">{new Date(ord.createdAt).toLocaleString('en-IN')} • Customer: {ord.customerName}</p>
                            </div>
                            <div class="text-right">
                              <span class="font-black text-slate-900">₹{ord.price}</span>
                              <p class="text-[10px] font-black uppercase text-emerald-600">{ord.status}</p>
                            </div>
                          </div>
                        )}
                      </For>
                    </Show>
                  </div>
                </Show>

                <Show when={activeSupplierDetailTab() === 'withdrawals'}>
                  <div class="space-y-2">
                    <Show when={res().withdrawals.length > 0} fallback={
                      <p class="py-8 text-center text-slate-400 font-semibold text-xs">No withdrawal requests submitted yet.</p>
                    }>
                      <For each={res().withdrawals}>
                        {(w) => (
                          <div class="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                            <div>
                              <span class="font-mono font-bold text-slate-700">#{w._id}</span>
                              <p class="text-slate-500 text-[11px] font-medium">{new Date(w.createdAt).toLocaleString('en-IN')}</p>
                            </div>
                            <div class="text-right">
                              <span class="font-black text-slate-900">₹{w.withdrawAmount}</span>
                              <p class="text-[10px] font-black uppercase text-indigo-600">{w.status}</p>
                            </div>
                          </div>
                        )}
                      </For>
                    </Show>
                  </div>
                </Show>
              </div>
            )}
          </Show>
        </div>
      </Show>

      {/* SECTION 5: PARTNER PERFORMANCE & KYC DOCUMENT AUDIT */}
      <Show when={viewMode() === 'partner_search'}>
        <div class="space-y-6">
          <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-4">
            <div>
              <h2 class="text-lg font-black text-slate-900 flex items-center gap-2">
                <FileCheck class="text-indigo-600" size={22} /> Partner Performance, Wallet & KYC Document Audit
              </h2>
              <p class="text-xs text-slate-500 font-medium mt-1">
                Search any Delivery Partner or Supplier by mobile number to inspect order stats, rejection rate, IST earnings, masked KYC & verify uploaded documents.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handlePartnerPerformanceSearch();
              }}
              class="flex flex-wrap items-center gap-3"
            >
              <select
                value={partnerRoleFilter()}
                onChange={(e) => setPartnerRoleFilter(e.currentTarget.value)}
                class="px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-600"
              >
                <option value="">All Partners</option>
                <option value="rider">Delivery Partner</option>
                <option value="supplier">Supplier</option>
              </select>
              <div class="relative flex-1 min-w-[220px]">
                <Phone class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="text"
                  placeholder="Enter partner registered mobile number..."
                  value={partnerPhoneInput()}
                  onInput={(e) => setPartnerPhoneInput(e.currentTarget.value)}
                  class="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-600 focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={partnerSearching()}
                class="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-indigo-500/25 transition-all"
              >
                {partnerSearching() ? 'Searching...' : 'Inspect Partner'}
              </button>
            </form>

            <Show when={partnerSearchError()}>
              <div class="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle size={16} class="shrink-0" />
                <span>{partnerSearchError()}</span>
              </div>
            </Show>
          </div>

          <Show when={partnerData()}>
            {(pd) => (
              <div class="space-y-6">
                {/* Partner Summary Card */}
                <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-5">
                  <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <div class="flex items-center gap-2 flex-wrap">
                        <h3 class="text-xl font-black text-slate-900">{pd().partner.name}</h3>
                        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-100 text-indigo-800">
                          {pd().partner.role}
                        </span>
                        <span class={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${pd().partner.documentsVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {pd().partner.documentsVerified ? 'KYC Verified' : 'KYC Pending'}
                        </span>
                      </div>
                      <p class="text-xs text-slate-500 font-semibold mt-1">
                        Phone: <span class="font-mono text-slate-800">{pd().partner.phone}</span> • UPI: <span class="font-mono text-indigo-700">{pd().partner.upiId || 'Not Set'}</span>
                      </p>
                      <p class="text-[11px] text-slate-500 mt-0.5">{pd().partner.address || 'No address saved'}</p>
                    </div>
                    <div class="text-right">
                      <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Live Status</span>
                      <p class={`text-xs font-black uppercase ${pd().partner.isOnline ? 'text-emerald-600' : 'text-slate-500'}`}>
                        ● {pd().partner.isOnline ? 'Online' : 'Offline'} ({pd().partner.approvalStatus})
                      </p>
                    </div>
                  </div>

                  {/* Performance Stats */}
                  <div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
                    <div class="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200">
                      <span class="text-[10px] font-bold text-emerald-700 uppercase">Completed Orders</span>
                      <p class="text-lg font-black text-emerald-900 mt-0.5">{pd().stats.totalCompletedOrders}</p>
                    </div>
                    <div class="p-3.5 bg-amber-50 rounded-2xl border border-amber-200">
                      <span class="text-[10px] font-bold text-amber-700 uppercase">Rejected Orders</span>
                      <p class="text-lg font-black text-amber-900 mt-0.5">{pd().stats.totalRejectedOrders}</p>
                    </div>
                    <div class="p-3.5 bg-rose-50 rounded-2xl border border-rose-200">
                      <span class="text-[10px] font-bold text-rose-700 uppercase">Cancelled Orders</span>
                      <p class="text-lg font-black text-rose-900 mt-0.5">{pd().stats.totalCancelledOrders}</p>
                    </div>
                    <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                      <span class="text-[10px] font-bold text-slate-600 uppercase">Rejection Rate</span>
                      <p class="text-lg font-black text-slate-900 mt-0.5">{pd().stats.rejectionPercentage}%</p>
                    </div>
                  </div>

                  {/* Wallet & Earnings Breakdown */}
                  <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 text-center">
                    <div class="p-3 bg-blue-50 rounded-2xl border border-blue-200">
                      <span class="text-[10px] font-bold text-blue-700 uppercase">Wallet Balance</span>
                      <p class="text-sm font-black text-blue-900 mt-0.5">₹{pd().wallet.currentWalletBalance}</p>
                    </div>
                    <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                      <span class="text-[10px] font-bold text-slate-500 uppercase">Daily</span>
                      <p class="text-sm font-black text-slate-900 mt-0.5">₹{pd().wallet.dailyEarnings}</p>
                    </div>
                    <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                      <span class="text-[10px] font-bold text-slate-500 uppercase">Weekly</span>
                      <p class="text-sm font-black text-slate-900 mt-0.5">₹{pd().wallet.weeklyEarnings}</p>
                    </div>
                    <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                      <span class="text-[10px] font-bold text-slate-500 uppercase">Monthly</span>
                      <p class="text-sm font-black text-slate-900 mt-0.5">₹{pd().wallet.monthlyEarnings}</p>
                    </div>
                    <div class="p-3 bg-amber-50 rounded-2xl border border-amber-200">
                      <span class="text-[10px] font-bold text-amber-700 uppercase">Pending W/D</span>
                      <p class="text-sm font-black text-amber-900 mt-0.5">₹{pd().wallet.pendingWithdrawals}</p>
                    </div>
                    <div class="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
                      <span class="text-[10px] font-bold text-emerald-700 uppercase">Approved W/D</span>
                      <p class="text-sm font-black text-emerald-900 mt-0.5">₹{pd().wallet.approvedWithdrawals}</p>
                    </div>
                    <div class="p-3 bg-rose-50 rounded-2xl border border-rose-200">
                      <span class="text-[10px] font-bold text-rose-700 uppercase">Rejected W/D</span>
                      <p class="text-sm font-black text-rose-900 mt-0.5">₹{pd().wallet.rejectedWithdrawals}</p>
                    </div>
                  </div>
                </div>

                {/* Masked KYC & Document Verification */}
                <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 class="text-sm font-black text-slate-900 flex items-center gap-2">
                        <Lock size={16} class="text-indigo-600" /> KYC & Sensitive Document Review
                      </h4>
                      <p class="text-[11px] text-slate-500">
                        Aadhaar & PAN are masked by default. Revealing sensitive KYC records an audit log entry.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={revealingDocs()}
                      onClick={() => handleRevealPartnerDocs(pd().partner._id)}
                      class="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                    >
                      <Eye size={14} />
                      <span>{revealingDocs() ? 'Auditing...' : revealedDocs() ? 'Re-Sync Revealed KYC' : 'Reveal & Audit KYC'}</span>
                    </button>
                  </div>

                  <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                      <span class="text-[10px] font-bold text-slate-400 uppercase">Aadhaar Number</span>
                      <p class="font-mono font-bold text-slate-900 mt-1">
                        {revealedDocs() ? (revealedDocs().aadhaarNumber || 'Not Uploaded') : pd().partner.maskedAadhaar}
                      </p>
                    </div>
                    <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                      <span class="text-[10px] font-bold text-slate-400 uppercase">PAN Number</span>
                      <p class="font-mono font-bold text-slate-900 mt-1">
                        {revealedDocs() ? (revealedDocs().panNumber || 'Not Uploaded') : pd().partner.maskedPan}
                      </p>
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <For each={[
                      { key: 'selfie', label: 'Verified Selfie' },
                      { key: 'aadhaar', label: 'Aadhaar Document' },
                      { key: 'pan', label: 'PAN Document' },
                      { key: 'drivingLicense', label: 'Driving License' },
                    ]}>
                      {(doc) => {
                        const docState = () => pd().partner.documentVerification?.[doc.key] || { status: 'pending', rejectionReason: '' };
                        const docPath = () => revealedDocs()?.documents?.[doc.key] || '';
                        return (
                          <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5 flex flex-col justify-between">
                            <div>
                              <div class="flex items-center justify-between gap-2">
                                <span class="text-xs font-extrabold text-slate-900">{doc.label}</span>
                                <span class={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${docState().status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : docState().status === 'rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                  }`}>
                                  {docState().status || 'pending'}
                                </span>
                              </div>
                              <Show when={docState().rejectionReason}>
                                <p class="text-[10px] text-rose-700 font-semibold mt-1">
                                  Reason: {docState().rejectionReason}
                                </p>
                              </Show>
                            </div>

                            <Show when={docPath()} fallback={
                              <p class="text-[11px] text-slate-400 italic py-4 text-center bg-white rounded-xl border border-dashed border-slate-200">
                                {revealedDocs() ? 'Not uploaded' : 'Click Reveal KYC to preview'}
                              </p>
                            }>
                              <button
                                type="button"
                                onClick={() => setZoomedDoc({ url: getUploadUrl(docPath()), label: doc.label })}
                                class="w-full h-24 rounded-xl overflow-hidden border border-slate-200 bg-white hover:opacity-90 transition"
                              >
                                <img src={getUploadUrl(docPath())} alt={doc.label} class="w-full h-full object-cover" />
                              </button>
                            </Show>

                            <div class="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleReviewDocument(pd().partner._id, doc.key, 'APPROVE')}
                                class="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-xl"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDocReviewReason('');
                                  setDocReviewModal({ open: true, userId: pd().partner._id, docType: doc.key, action: 'REJECT' });
                                }}
                                class="flex-1 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-xl"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        );
                      }}
                    </For>
                  </div>
                </div>

                {/* Order History & Routes */}
                <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-3">
                  <h4 class="text-sm font-black text-slate-900">Recent Order History & Payouts ({pd().orders.length})</h4>
                  <Show when={pd().orders.length > 0} fallback={
                    <p class="text-xs text-slate-400 py-6 text-center">No orders found for this partner.</p>
                  }>
                    <div class="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                      <For each={pd().orders}>
                        {(ord) => (
                          <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
                            <div class="space-y-0.5 min-w-0">
                              <div class="flex items-center gap-2">
                                <span class="font-mono font-bold text-slate-800">#{ord.bookingId}</span>
                                <span class="text-[10px] text-slate-500">{new Date(ord.date).toLocaleString('en-IN')}</span>
                                <Show when={ord.storeName}>
                                  <span class="text-[10px] font-bold text-indigo-700">• {ord.storeName}</span>
                                </Show>
                              </div>
                              <p class="text-[11px] text-slate-600 truncate">
                                {ord.pickupAddress || 'Store'} ➔ {ord.deliveryAddress || 'Customer'}
                              </p>
                            </div>
                            <div class="flex items-center gap-3 shrink-0">
                              <span class="font-black text-emerald-700">₹{ord.payout}</span>
                              <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-200 text-slate-800">
                                {ord.status}
                              </span>
                            </div>
                          </div>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
                <div class="glass-panel p-6 rounded-3xl border border-white/90 bg-white/80 shadow-sm space-y-3">
                  <h4 class="text-sm font-black text-slate-900">Order Wallet Transactions</h4>
                  <Show when={(pd().wallet.ledgerTransactions || []).length > 0} fallback={
                    <p class="text-xs text-slate-400 py-4 text-center">No order-related wallet transactions.</p>
                  }>
                    <div class="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                      <For each={pd().wallet.ledgerTransactions || []}>
                        {(tx) => {
                          const amount = Number(tx.netEarning || 0);
                          return (
                            <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 text-xs">
                              <div class="min-w-0">
                                <p class="font-bold text-slate-800 truncate">
                                  {tx.description || tx.serviceName || 'Order wallet transaction'}
                                </p>
                                <p class="text-[10px] text-slate-500">
                                  Order #{tx.bookingId} · {tx.createdAt ? new Date(tx.createdAt).toLocaleString('en-IN') : tx.date}
                                </p>
                              </div>
                              <span class={`font-black shrink-0 ${amount < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                                {amount < 0 ? '-' : '+'}₹{Math.abs(amount)}
                              </span>
                            </div>
                          );
                        }}
                      </For>
                    </div>
                  </Show>
                </div>
              </div>
            )}
          </Show>
        </div>
      </Show>
      <Show when={actionModal().open}>
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div class="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 border border-slate-100">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <div class="flex items-center gap-2">
                <ShieldCheck size={20} class={actionModal().type === 'APPROVE' ? 'text-emerald-600' : 'text-rose-600'} />
                <h3 class="text-base font-black text-slate-900">
                  {actionModal().type === 'APPROVE' ? 'Approve Application' : 'Reject Application'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActionModal({ open: false, type: 'APPROVE', user: null })}
                class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <p class="text-xs text-slate-600 font-medium">
              Target Applicant: <strong class="text-slate-900">{actionModal().user?.name || actionModal().user?.restaurantName || 'User'}</strong> ({actionModal().user?.phoneNumber || actionModal().user?.phone})
            </p>

            <Show when={actionModal().type === 'APPROVE'} fallback={
              <div class="space-y-2">
                <label class="text-xs font-bold text-slate-700">
                  Rejection Reason (अस्वीकरण का कारण - दिखाई देगा): <span class="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  value={actionReason()}
                  onInput={(e) => setActionReason(e.currentTarget.value)}
                  placeholder="उदा. दस्तावेज़ स्पष्ट नहीं हैं या दुकान का पता सत्यापित नहीं हो सका..."
                  class="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-none focus:border-rose-500"
                />
              </div>
            }>
              <div class="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-semibold space-y-1">
                <p>✅ By approving, this account will immediately be marked as <strong>APPROVED</strong> in the database.</p>
                <p>The partner app will receive real-time notification to access the store/rider dashboard.</p>
              </div>
            </Show>

            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActionModal({ open: false, type: 'APPROVE', user: null })}
                class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionSubmitting()}
                onClick={submitApprovalAction}
                class={`px-5 py-2 text-white font-bold text-xs rounded-xl shadow-md transition-all ${actionModal().type === 'APPROVE'
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/25'
                  : 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/25'
                  }`}
              >
                {actionSubmitting() ? 'Updating...' : actionModal().type === 'APPROVE' ? 'Confirm Approval' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      </Show>

      {/* USER PROFILE INSPECTION MODAL */}
      <Show when={selectedUserDetail()}>
        {(user) => (
          <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
            <div class="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto border border-slate-100">
              <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                <div class="flex items-center gap-2.5">
                  <UserCheck size={20} class="text-blue-600" />
                  <h3 class="text-base font-black text-slate-900">User Profile Record</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUserDetail(null)}
                  class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center"
                >
                  ✕
                </button>
              </div>

              <div class="space-y-3.5 text-xs">
                <div class="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <div class="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center font-black text-slate-700 text-lg overflow-hidden shrink-0">
                    <Show when={user().profilePicture} fallback={user().name?.slice(0, 2).toUpperCase() || 'U'}>
                      <img src={getUploadUrl(user().profilePicture)} alt="" class="w-full h-full object-cover" />
                    </Show>
                  </div>
                  <div>
                    <h4 class="font-extrabold text-slate-900 text-sm">{user().name || user().username}</h4>
                    <p class="text-slate-500 font-mono text-[11px] mt-0.5">{user().phoneNumber || user().phone || 'N/A'}</p>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <div class="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Role</span>
                    <p class="font-extrabold text-slate-900 uppercase mt-0.5">{user().role || 'customer'}</p>
                  </div>
                  <div class="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Approval Status</span>
                    <p class="font-extrabold text-slate-900 uppercase mt-0.5">{getCleanApprovalStatus(user())}</p>
                  </div>
                  <div class="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Online Presence</span>
                    <p class={`font-black uppercase mt-0.5 ${isUserOnline(user()) ? 'text-emerald-600' : 'text-slate-500'}`}>
                      ● {isUserOnline(user()) ? 'Online' : 'Offline'}
                    </p>
                  </div>
                  <div class="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Total Completed Orders</span>
                    <p class="font-black text-slate-900 mt-0.5">{user().completedOrdersCount || 0}</p>
                  </div>
                </div>

                <div class="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span class="text-[10px] text-slate-400 font-bold uppercase">Database User ID</span>
                  <p class="font-mono text-slate-700 font-bold mt-0.5 select-all">{user()._id}</p>
                </div>

                <Show when={user().rejectionReason}>
                  <div class="p-3 bg-rose-50 rounded-xl border border-rose-200">
                    <span class="text-[10px] text-rose-700 font-bold uppercase">Recorded Rejection Reason</span>
                    <p class="font-bold text-rose-950 mt-0.5">{user().rejectionReason}</p>
                  </div>
                </Show>
              </div>

              <div class="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedUserDetail(null)}
                  class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Show>

      {/* STORE DETAIL INSPECTION MODAL */}
      <Show when={selectedStoreDetail()}>
        {(store) => (
          <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
            <div class="bg-white rounded-3xl w-full max-w-xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto border border-slate-100">
              <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                <div class="flex items-center gap-2.5">
                  <Store size={20} class="text-amber-600" />
                  <h3 class="text-base font-black text-slate-900">{store().restaurantName || store().name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStoreDetail(null)}
                  class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center"
                >
                  ✕
                </button>
              </div>

              <div class="space-y-4 text-xs">
                <div class="grid grid-cols-2 gap-3">
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Proprietor / Owner</span>
                    <p class="font-extrabold text-slate-900 text-sm mt-0.5">{store().ownerName || store().name || store().username}</p>
                    <p class="font-mono text-slate-600 font-bold mt-0.5">{store().phoneNumber || store().phone || 'N/A'}</p>
                    <Show when={store().email}>
                      <p class="text-[11px] text-slate-500 truncate mt-0.5">{store().email}</p>
                    </Show>
                  </div>

                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Business Type & Category</span>
                    <p class="font-extrabold text-slate-900 text-sm mt-0.5">
                      {store().categoryName || store().businessType || store().partnerType || 'General Retail'}
                    </p>
                    <Show when={store().businessType}>
                      <p class="text-[11px] text-slate-500 uppercase font-semibold mt-0.5">Type: {store().businessType}</p>
                    </Show>
                    <p class={`font-black text-[11px] uppercase mt-0.5 ${isUserOnline(store()) ? 'text-emerald-600' : 'text-slate-500'}`}>
                      ● {isUserOnline(store()) ? 'Online Operating' : 'Offline'}
                    </p>
                  </div>
                </div>

                <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                  <span class="text-[10px] text-slate-400 font-bold uppercase">Store Address & GPS Location</span>
                  <p class="font-bold text-slate-800">{store().fullAddress || store().businessAddress || store().address || store().location || 'Address not specified'}</p>
                  <Show when={store().city || store().state || store().pincode}>
                    <p class="text-slate-600 font-semibold">
                      {[store().city, store().state, store().pincode].filter(Boolean).join(', ')}
                    </p>
                  </Show>
                  <p class="font-mono text-blue-700 font-bold">
                    Lat: {store().latitude || store().businessLatitude || 'Pending'} • Lng: {store().longitude || store().businessLongitude || 'Pending'}
                  </p>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">FSSAI License</span>
                    <p class="font-mono font-bold text-slate-800 mt-0.5">{store().fssaiNumber || 'Not Provided'}</p>
                  </div>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">GST Number</span>
                    <p class="font-mono font-bold text-slate-800 mt-0.5">{store().gstNumber || 'Not Provided'}</p>
                  </div>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">PAN Number</span>
                    <p class="font-mono font-bold text-slate-800 mt-0.5">{store().panNumber || store().panCard || 'Not Provided'}</p>
                  </div>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">UPI ID (Payout)</span>
                    <p class="font-mono font-bold text-emerald-700 mt-0.5">{store().upiId || 'Not Provided'}</p>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Store Timings</span>
                    <p class="font-bold text-slate-800 mt-0.5">
                      {store().openingTime || '09:00 AM'} — {store().closingTime || '10:00 PM'}
                    </p>
                  </div>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Registered At</span>
                    <p class="font-bold text-slate-800 mt-0.5">
                      {store().createdAt ? new Date(store().createdAt).toLocaleString('en-IN') : 'Just Now'}
                    </p>
                  </div>
                </div>

                <Show when={(Array.isArray(store().photos) && store().photos.length > 0) || store().profilePicture}>
                  <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Uploaded Store Photos</span>
                    <div class="flex flex-wrap gap-2">
                      <For each={
                        Array.isArray(store().photos) && store().photos.length > 0
                          ? store().photos
                          : (store().profilePicture ? [store().profilePicture] : [])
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

                <div class="grid grid-cols-3 gap-2 text-center">
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Approval</span>
                    <p class="font-extrabold text-slate-900 mt-0.5">{getCleanApprovalStatus(store())}</p>
                  </div>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Store ID</span>
                    <p class="font-mono font-bold text-slate-700 mt-0.5">{store().partnerId || String(store()._id || '').slice(-6).toUpperCase()}</p>
                  </div>
                  <div class="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span class="text-[10px] text-slate-400 font-bold uppercase">Completed Orders</span>
                    <p class="font-black text-slate-900 mt-0.5">{store().completedOrdersCount || 0}</p>
                  </div>
                </div>
              </div>

              <div class="flex items-center justify-between pt-3 border-t border-slate-100">
                <div>
                  <Show when={store().isSuspended} fallback={
                    <button
                      type="button"
                      onClick={() => handleToggleUserBlock(store(), 'suspend')}
                      class="px-3 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold hover:bg-rose-600 hover:text-white"
                    >
                      Suspend Store
                    </button>
                  }>
                    <button
                      type="button"
                      onClick={() => handleToggleUserBlock(store(), 'reactivate')}
                      class="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold"
                    >
                      Reactivate Store
                    </button>
                  </Show>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedStoreDetail(null)}
                  class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Show>
      {/* ZOOMABLE DOCUMENT VIEWER MODAL */}
      <Show when={zoomedDoc()}>
        {(zd) => (
          <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <div class="bg-white rounded-3xl w-full max-w-2xl p-4 shadow-2xl space-y-3">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-black text-slate-900">{zd().label}</h3>
                <button
                  type="button"
                  onClick={() => setZoomedDoc(null)}
                  class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
                >
                  ✕
                </button>
              </div>
              <div class="max-h-[75vh] overflow-auto bg-slate-100 rounded-2xl flex items-center justify-center p-2">
                <img src={zd().url} alt={zd().label} class="max-w-full max-h-[70vh] object-contain rounded-xl" />
              </div>
            </div>
          </div>
        )}
      </Show>

      {/* DOCUMENT REJECTION REASON MODAL */}
      <Show when={docReviewModal().open}>
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div class="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h3 class="text-base font-black text-slate-900">Reject Document ({docReviewModal().docType})</h3>
            <textarea
              rows={3}
              value={docReviewReason()}
              onInput={(e) => setDocReviewReason(e.currentTarget.value)}
              placeholder="Enter mandatory rejection reason (e.g. blurred image, expired license)..."
              class="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-none focus:border-rose-500"
            />
            <div class="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDocReviewModal({ open: false, userId: '', docType: '', action: 'REJECT' })}
                class="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={docReviewSubmitting()}
                onClick={() => handleReviewDocument(docReviewModal().userId, docReviewModal().docType, 'REJECT', docReviewReason())}
                class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold"
              >
                {docReviewSubmitting() ? 'Saving...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      </Show>

      {/* REAL-TIME NEW SUPPLIER ALERT */}
      <Show when={latestSupplierAlert()}>
        {(sup) => (
          <div class="fixed bottom-5 right-5 z-50 max-w-sm w-full bg-white border-2 border-amber-400 rounded-2xl shadow-2xl p-4 space-y-2.5 animate-fade-in">
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black uppercase">
                  ● Live New Supplier
                </span>
                <h4 class="font-black text-slate-900 text-sm mt-1">
                  {sup().restaurantName || sup().name || 'New Store'}
                </h4>
                <p class="text-xs text-slate-600 font-semibold">
                  Owner: {sup().ownerName || sup().name || 'N/A'} • {sup().phoneNumber || 'N/A'}
                </p>
                <p class="text-[11px] text-slate-500 truncate">
                  {sup().categoryName || sup().businessType || 'Store'} • {sup().fullAddress || sup().city || 'Location captured'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLatestSupplierAlert(null)}
                class="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 text-xs font-bold flex items-center justify-center shrink-0"
              >
                ✕
              </button>
            </div>
            <div class="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedStoreDetail(sup());
                  setLatestSupplierAlert(null);
                }}
                class="flex-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold"
              >
                View Full Details
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('approvals');
                  setApprovalRoleTarget('suppliers');
                  setApprovalStatusTarget('pending');
                  setLatestSupplierAlert(null);
                }}
                class="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold"
              >
                Approvals
              </button>
            </div>
          </div>
        )}
      </Show>
    </div>
  );
};

export default Users;

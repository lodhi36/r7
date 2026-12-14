import React, { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from '../components/PngIcon';
import { AuthContext } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useAppLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { rideStore } from '../services/rideStore';
import api from '../services/api';
import { resolveRiderDeliveryEarning } from '../utils/orderStage';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$/;

const getIstTodayKey = (): string => {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().split('T')[0];
};

const getEarningDateKey = (item: any): string => {
  if (item?.date && /^\d{4}-\d{2}-\d{2}$/.test(String(item.date))) return String(item.date);
  const dateValue = item?.completedAt || item?.date || item?.createdAt;
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  // Convert to IST (+05:30) date key
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().split('T')[0];
};

const getEarningAmount = (item: any, isSupplierView: boolean): number => {
  const isWalletAdjustment =
    item?.isOrderAcceptBonus ||
    item?.isCancellationCompensation ||
    item?.isCancellationPenalty;
  if (!isSupplierView && isWalletAdjustment) {
    const netAmount = Number(item?.netEarning ?? 0);
    return Number.isFinite(netAmount) ? netAmount : 0;
  }
  const amount = isSupplierView
    ? Number(item?.netEarning ?? item?.price ?? item?.amount ?? 0)
    : resolveRiderDeliveryEarning(item);
  return Number.isFinite(amount) ? amount : 0;
};

const countUniqueOrders = (items: any[]): number =>
  new Set(items.map((item) => String(item?.bookingId || item?.orderId || item?.id || ''))).size;

const formatSignedEarning = (amount: number): string =>
  `${amount < 0 ? '-': '+'}₹${Math.abs(amount)}`;

const EarningsScreen = ({ navigation, route }: any) => {
  const { user } = useContext(AuthContext);
  const { socket } = useSocket();
  const { language, isHindi, t } = useAppLanguage();
  const { isDark, currentColors } = useTheme('supplier');
  const isSupplierView = route?.name === 'Earnings';

  const providerId = (user?._id || user?.id || user?.partnerId || rideStore.getRiderId() || '').toString();

  const [filterPeriod, setFilterPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'all'>('daily');
  const [loading, setLoading] = useState(true);
  const [isCalendarModalVisible, setIsCalendarModalVisible] = useState<boolean>(false);

  // Real Database Earning States (Single Authoritative Backend Source)
  const [todaysEarnings, setTodaysEarnings] = useState<number>(0);
  const [totalServiceEarnings, setTotalServiceEarnings] = useState<number>(0);
  const [totalEarnings, setTotalEarnings] = useState<number>(0);
  const [totalWithdrawn, setTotalWithdrawn] = useState<number>(0);
  const [pocketBalance, setPocketBalance] = useState<number>(0);
  const withdrawableAmount = Math.max(0, pocketBalance);
  const [completedServicesCount, setCompletedServicesCount] = useState<number>(0);
  const [averageEarning, setAverageEarning] = useState<number>(0);
  const [earningsList, setEarningsList] = useState<any[]>([]);
  const [withdrawalsList, setWithdrawalsList] = useState<any[]>([]);
  const [backendPeriodSummary, setBackendPeriodSummary] = useState<any>(null);
  const withdrawInFlightRef = useRef<boolean>(false);

  const DAYS_OF_WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const todayIso = useMemo(() => getIstTodayKey(), []);
  const [selectedDate, setSelectedDate] = useState<string>('All Time');
  const [tempSelectedDate, setTempSelectedDate] = useState<string>('All Time');
  const [isDateEarningsLoading, setIsDateEarningsLoading] = useState<boolean>(false);
  const [dateTotalOrders, setDateTotalOrders] = useState<number>(0);
  const [dateTotalEarnings, setDateTotalEarnings] = useState<number>(0);
  const [dateOrders, setDateOrders] = useState<any[]>([]);
  const [dateErrorMessage, setDateErrorMessage] = useState<string | null>(null);
  const latestDateReqId = useRef<number>(0);
  const [calYear, setCalYear] = useState<number>(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState<number>(new Date().getMonth());
  const [isCalendarExpanded, setIsCalendarExpanded] = useState<boolean>(!isSupplierView);

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear(prev => prev - 1);
    } else {
      setCalMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear(prev => prev + 1);
    } else {
      setCalMonth(prev => prev + 1);
    }
  };

  // User selects day in calendar; updates temporary state and triggers API only when user confirms via "Done" button
  const handleSelectDay = (day: number) => {
    const mm = String(calMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    const isoDate = `${calYear}-${mm}-${dd}`;
    setTempSelectedDate(isoDate);
  };

  // Apply selected date and fetch date-wise real completed orders from backend API
  const applyDateSelection = useCallback(async (chosenDate: string) => {
    setSelectedDate(chosenDate);
    setTempSelectedDate(chosenDate);

    if (chosenDate === 'All Time') {
      setDateOrders([]);
      setDateTotalOrders(0);
      setDateTotalEarnings(0);
      setDateErrorMessage(null);
      setIsDateEarningsLoading(false);
      return;
    }

    // Trigger loading states in Earnings Summary, Completed Orders Count, and Orders Breakdown List
    setIsDateEarningsLoading(true);
    setDateErrorMessage(null);
    setDateOrders([]);
    setDateTotalOrders(0);
    setDateTotalEarnings(0);

    const reqId = ++latestDateReqId.current;

    try {
      const res = isSupplierView
        ? await api.get(`/partner/earnings-by-date?date=${encodeURIComponent(chosenDate)}`)
        : await api.get('/bookings/earnings', {
          params: { providerId, date: chosenDate, role: 'rider' },
          headers: { 'X-Role': 'rider' },
        });

      // Prevent stale responses from overwriting the result of a newer date selection
      if (reqId !== latestDateReqId.current) {
        return;
      }

      if (res.data?.success && isSupplierView) {
        setDateTotalOrders(res.data.totalOrders ?? 0);
        setDateTotalEarnings(res.data.totalEarnings ?? 0);
        setDateOrders(Array.isArray(res.data.orders) ? res.data.orders : []);
        setDateErrorMessage(null);
      } else if (res.data?.success) {
        const returnedOrders = Array.isArray(res.data.earningsList)
          ? res.data.earningsList
          : Array.isArray(res.data.orders)
            ? res.data.orders
            : [];
        const matchingOrders = returnedOrders.filter((order: any) => {
          const dateKey = getEarningDateKey(order);
          return !dateKey || dateKey === chosenDate;
        });
        const calculatedTotal = matchingOrders.reduce(
          (sum: number, order: any) => sum + getEarningAmount(order, false),
          0
        );
        setDateTotalOrders(matchingOrders.length);
        setDateTotalEarnings(calculatedTotal);
        setDateOrders(matchingOrders);
        setDateErrorMessage(null);
      } else {
        setDateErrorMessage(res.data?.message || 'Could not load date earnings');
      }
    } catch (err: any) {
      if (reqId !== latestDateReqId.current) {
        return;
      }
      console.log('Error fetching earnings by date:', err?.response?.data || err.message);
      setDateErrorMessage(err?.response?.data?.message || err?.message || 'Network error fetching date earnings');
    } finally {
      if (reqId === latestDateReqId.current) {
        setIsDateEarningsLoading(false);
      }
    }
  }, [isSupplierView, providerId]);

  const handleQuickFilter = (type: 'all' | 'today' | 'yesterday' | 'this_month') => {
    if (type === 'today') {
      setTempSelectedDate(todayIso);
      setCalYear(new Date().getFullYear());
      setCalMonth(new Date().getMonth());
      applyDateSelection(todayIso);
    } else if (type === 'yesterday') {
      const yest = new Date();
      yest.setDate(yest.getDate() - 1);
      const yIso = yest.toISOString().split('T')[0];
      setTempSelectedDate(yIso);
      setCalYear(yest.getFullYear());
      setCalMonth(yest.getMonth());
      applyDateSelection(yIso);
    } else if (type === 'this_month') {
      const now = new Date();
      setCalYear(now.getFullYear());
      setCalMonth(now.getMonth());
      setTempSelectedDate('All Time');
      applyDateSelection('All Time');
    } else {
      setTempSelectedDate('All Time');
      applyDateSelection('All Time');
    }
  };

  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayIndex; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calYear, calMonth]);

  const earningsDateMap = useMemo(() => {
    const map = new Map<string, { count: number; total: number; orderIds: Set<string> }>();
    earningsList.forEach((e: any) => {
      const d = getEarningDateKey(e);
      if (!d) return;
      const current = map.get(d) || { count: 0, total: 0, orderIds: new Set<string>() };
      const orderIds = new Set(current.orderIds);
      orderIds.add(String(e.bookingId || e.orderId || e.id || ''));
      map.set(d, {
        count: orderIds.size,
        total: current.total + getEarningAmount(e, isSupplierView),
        orderIds,
      });
    });
    return map;
  }, [earningsList, isSupplierView]);

  const filteredEarningsList = useMemo(() => {
    if (selectedDate === 'All Time' || selectedDate === 'this_month' || selectedDate === 'all') {
      if (filterPeriod === 'all') return earningsList;
      const todayStr = getIstTodayKey();
      const weekStart = new Date(`${todayStr}T00:00:00.000Z`);
      weekStart.setUTCDate(weekStart.getUTCDate() - 6);
      const weekStartStr = weekStart.toISOString().split('T')[0];
      const monthPrefix = todayStr.slice(0, 7);

      return earningsList.filter((e) => {
        const date = getEarningDateKey(e);
        if (filterPeriod === 'daily') return date === todayStr;
        if (filterPeriod === 'weekly') return date >= weekStartStr && date <= todayStr;
        return date.startsWith(monthPrefix) && date <= todayStr;
      });
    }
    const targetDate = selectedDate === 'Today' ? todayIso : selectedDate;
    return earningsList.filter(e => getEarningDateKey(e) === targetDate);
  }, [selectedDate, earningsList, todayIso, filterPeriod]);

  const filteredTotalEarning = useMemo(() => {
    return filteredEarningsList.reduce((sum: number, e: any) => sum + getEarningAmount(e, isSupplierView), 0);
  }, [filteredEarningsList, isSupplierView]);

  const filteredOrdersCount = countUniqueOrders(filteredEarningsList);

  const periodCalculations = useMemo(() => {
    const todayStr = getIstTodayKey();
    const weekStart = new Date(`${todayStr}T00:00:00.000Z`);
    weekStart.setUTCDate(weekStart.getUTCDate() - 6);
    const weekStartStr = weekStart.toISOString().split('T')[0];
    const monthPrefix = todayStr.slice(0, 7);

    let dailySum = 0;
    const dailyOrderIds = new Set<string>();
    let weeklySum = 0;
    const weeklyOrderIds = new Set<string>();
    let monthlySum = 0;
    const monthlyOrderIds = new Set<string>();

    earningsList.forEach((e: any) => {
      const dStr = getEarningDateKey(e);
      if (!dStr) return;
      const amt = getEarningAmount(e, isSupplierView);

      if (dStr === todayStr) {
        dailySum += amt;
        dailyOrderIds.add(String(e.bookingId || e.orderId || e.id || ''));
      }
      if (dStr >= weekStartStr && dStr <= todayStr) {
        weeklySum += amt;
        weeklyOrderIds.add(String(e.bookingId || e.orderId || e.id || ''));
      }
      if (dStr.startsWith(monthPrefix) && dStr <= todayStr) {
        monthlySum += amt;
        monthlyOrderIds.add(String(e.bookingId || e.orderId || e.id || ''));
      }
    });

    if (dailySum === 0 && todaysEarnings > 0) {
      dailySum = todaysEarnings;
    }

    return {
      daily: { sum: dailySum, count: dailyOrderIds.size },
      weekly: { sum: weeklySum, count: weeklyOrderIds.size },
      monthly: { sum: monthlySum, count: monthlyOrderIds.size },
    };
  }, [earningsList, todaysEarnings, isSupplierView]);

  const dynamicPeriodEarnings = useMemo(() => {
    if (selectedDate && selectedDate !== 'All Time') {
      return {
        label: `Selected Date (${selectedDate}) Earnings`,
        amount: dateTotalEarnings,
        count: dateTotalOrders,
      };
    }
    if (filterPeriod === 'all') {
      return {
        label: 'All Time Earnings',
        amount: totalEarnings,
        count: completedServicesCount || countUniqueOrders(earningsList),
      };
    }
    if (backendPeriodSummary) {
      if (filterPeriod === 'weekly' && backendPeriodSummary.weekly) {
        return {
          label: "This Week's Earnings",
          amount: Number(backendPeriodSummary.weekly.amount || 0),
          count: Number(backendPeriodSummary.weekly.count || 0),
        };
      }
      if (filterPeriod === 'monthly' && backendPeriodSummary.monthly) {
        return {
          label: "This Month's Earnings",
          amount: Number(backendPeriodSummary.monthly.amount || 0),
          count: Number(backendPeriodSummary.monthly.count || 0),
        };
      }
      if (backendPeriodSummary.daily) {
        return {
          label: "Today's Earnings (Daily)",
          amount: Number(backendPeriodSummary.daily.amount || 0),
          count: Number(backendPeriodSummary.daily.count || 0),
        };
      }
    }
    if (filterPeriod === 'weekly') {
      return {
        label: "This Week's Earnings",
        amount: periodCalculations.weekly.sum,
        count: periodCalculations.weekly.count,
      };
    }
    if (filterPeriod === 'monthly') {
      return {
        label: "This Month's Earnings",
        amount: periodCalculations.monthly.sum,
        count: periodCalculations.monthly.count,
      };
    }
    return {
      label: "Today's Earnings (Daily)",
      amount: periodCalculations.daily.sum || todaysEarnings,
      count: periodCalculations.daily.count,
    };
  }, [selectedDate, filterPeriod, dateTotalEarnings, dateTotalOrders, periodCalculations, todaysEarnings, backendPeriodSummary, totalEarnings, completedServicesCount, earningsList.length]);



  // UPI & Withdrawal Modal States
  const [savedUpiId, setSavedUpiId] = useState<string>('');
  const [upiInput, setUpiInput] = useState<string>('');
  const [isUpiModalVisible, setIsUpiModalVisible] = useState<boolean>(false);
  const [isWithdrawModalVisible, setIsWithdrawModalVisible] = useState<boolean>(false);
  const [withdrawAmountInput, setWithdrawAmountInput] = useState<string>('');
  const [isSubmittingWithdraw, setIsSubmittingWithdraw] = useState<boolean>(false);

  // Load Saved UPI ID from Storage
  useEffect(() => {
    const loadUpi = async () => {
      try {
        const uId = providerId || 'default';
        const upi = await AsyncStorage.getItem(`saved_resto_upi_id_${uId}`);
        if (upi) {
          setSavedUpiId(upi);
          setUpiInput(upi);
        }
      } catch (e) {}
    };
    loadUpi();
  }, [providerId]);

  // Fetch Real Earnings from Backend API
  const fetchEarningsData = useCallback(async (
    silent: boolean = false,
    period: 'daily' | 'weekly' | 'monthly' | 'all' = filterPeriod
  ) => {
    if (!providerId) return;
    try {
      if (!silent) setLoading(true);
      const periodParams: { startDate?: string; endDate?: string } = {};
      if (selectedDate === 'All Time' && period !== 'all') {
        const todayStr = getIstTodayKey();
        const end = new Date(`${todayStr}T00:00:00.000Z`);
        const start = new Date(end);
        if (period === 'weekly') {
          start.setUTCDate(start.getUTCDate() - 6);
        } else if (period === 'monthly') {
          start.setUTCDate(1);
        }
        periodParams.startDate = start.toISOString().split('T')[0];
        periodParams.endDate = todayStr;
      }
      const res = await api.get('/bookings/earnings', {
        params: { providerId, date: selectedDate, period, role: isSupplierView ? 'supplier' : 'rider', ...periodParams },
        headers: { 'X-Role': isSupplierView ? 'supplier' : 'rider' },
      });
      const data = res.data;
      if (data && data.success) {
        setTodaysEarnings(Number(data.todaysEarnings || 0));
        setTotalServiceEarnings(Number(data.totalServiceEarnings || 0));
        setTotalEarnings(Number(data.totalEarnings || 0));
        setTotalWithdrawn(Number(data.totalWithdrawn || 0));
        // Authoritative backend wallet balance (no independent frontend calculation)
        const authBalance = Number(data.availableBalance ?? data.pocketBalance ?? 0);
        setPocketBalance(Number.isFinite(authBalance) ? authBalance : 0);
        setCompletedServicesCount(Number(data.completedServicesCount || 0));
        setAverageEarning(Number(data.averageEarning || 0));
        setEarningsList(Array.isArray(data.earningsList) ? data.earningsList : []);
        setWithdrawalsList(Array.isArray(data.withdrawals) ? data.withdrawals : []);
        if (data.periodSummary) setBackendPeriodSummary(data.periodSummary);
        if (data.upiId) {
          setSavedUpiId(String(data.upiId));
          setUpiInput(String(data.upiId));
        }
      }
    } catch (e) {
      console.log('Error fetching earnings:', e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [providerId, selectedDate, filterPeriod, isSupplierView]);

  useEffect(() => {
    fetchEarningsData();
  }, [fetchEarningsData]);

  const handledOpenWithdrawRef = useRef<boolean>(false);
  useEffect(() => {
    if (!route?.params?.openWithdraw) {
      handledOpenWithdrawRef.current = false;
      return;
    }
    if (loading || handledOpenWithdrawRef.current) return;
    handledOpenWithdrawRef.current = true;

    const amt = withdrawableAmount >= 1
      ? withdrawableAmount
      : Math.max(0, Number(route?.params?.autoFillAmount || 0));

    if (amt >= 1) {
      setWithdrawAmountInput(String(amt));
      if (!savedUpiId || !UPI_REGEX.test(savedUpiId)) {
        setUpiInput(savedUpiId);
        setIsUpiModalVisible(true);
      } else {
        setIsWithdrawModalVisible(true);
      }
    }
  }, [loading, route?.params?.openWithdraw, route?.params?.autoFillAmount, withdrawableAmount, savedUpiId]);

  const handlePeriodChange = (period: 'daily' | 'weekly' | 'monthly' | 'all') => {
    if (period === filterPeriod) {
      fetchEarningsData(true, period);
      return;
    }
    setFilterPeriod(period);
  };

  // Listen to real-time socket events for completed orders and withdrawals
  useEffect(() => {
    if (!socket) return;
    const onEarningsUpdate = (_data: any) => {
      console.log('ðŸ’° [EARNINGS_SCREEN] Real-time earnings update received:', _data);
      fetchEarningsData(true);
      if (selectedDate !== 'All Time') {
        applyDateSelection(selectedDate);
      }
    };
    socket.on('earnings_updated', onEarningsUpdate);
    socket.on('service_completed', onEarningsUpdate);
    socket.on('order_status_updated', onEarningsUpdate);
    return () => {
      socket.off('earnings_updated', onEarningsUpdate);
      socket.off('service_completed', onEarningsUpdate);
      socket.off('order_status_updated', onEarningsUpdate);
    };
  }, [socket, fetchEarningsData, applyDateSelection, selectedDate]);

  // Save UPI ID Handler (Validates regex & persists on Backend + AsyncStorage)
  const handleSaveUpi = async () => {
    const trimmed = upiInput.trim();
    if (!UPI_REGEX.test(trimmed)) {
      Alert.alert('Invalid UPI ID', 'Please enter a valid UPI ID (example: name@bank or 9876543210@paytm)');
      return;
    }
    try {
      const res = await api.put('/bookings/upi', { upiId: trimmed });
      if (res.data?.success) {
        const saved = res.data.upiId || trimmed;
        const uId = providerId || 'default';
        await AsyncStorage.setItem(`saved_resto_upi_id_${uId}`, saved).catch(() => {});
        setSavedUpiId(saved);
        setIsUpiModalVisible(false);
        Alert.alert('UPI ID Saved ✅', `Your payout UPI ID (${saved}) has been saved securely.`);
      } else {
        Alert.alert('Error', res.data?.message || 'Could not save UPI ID.');
      }
    } catch (e: any) {
      Alert.alert('Invalid UPI ID', e.response?.data?.message || e.message || 'Could not save UPI ID.');
    }
  };

  // Submit Withdrawal Request Handler (Auto-uses full available balance or auto-filled amount + Idempotency + Double-tap lock)
  const handleConfirmWithdraw = async () => {
    if (withdrawInFlightRef.current || isSubmittingWithdraw) return;
    const parsedInput = Number(withdrawAmountInput);
    const requestedAmount = Number.isFinite(parsedInput) && parsedInput > 0 ? parsedInput : withdrawableAmount;
    if (withdrawableAmount < 1 || requestedAmount < 1) {
      Alert.alert(
        'No Balance',
        'You need at least ₹1 in your wallet to withdraw.'
      );
      return;
    }
    if (requestedAmount > withdrawableAmount) {
      Alert.alert(
        'Insufficient Balance',
        `You can withdraw up to ₹${withdrawableAmount}.`
      );
      return;
    }
    if (!savedUpiId || !UPI_REGEX.test(savedUpiId)) {
      Alert.alert('UPI ID Required', 'Please add a valid UPI ID first before withdrawing.', [
        { text: 'Add UPI ID', onPress: () => { setIsWithdrawModalVisible(false); setIsUpiModalVisible(true); } },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }

    const reqId = `wd_${providerId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      withdrawInFlightRef.current = true;
      setIsSubmittingWithdraw(true);
      const res = await api.post('/bookings/withdraw', {
        providerId,
        userId: providerId,
        role: isSupplierView ? 'supplier' : 'rider',
        upiId: savedUpiId,
        amount: requestedAmount,
        requestId: reqId,
      }, {
        headers: { 'X-Role': isSupplierView ? 'supplier' : 'rider' },
      });

      if (res.data?.success) {
        setIsWithdrawModalVisible(false);
        setWithdrawAmountInput('');
        if (res.data.availableBalance !== undefined || res.data.pocketBalance !== undefined) {
          setPocketBalance(Number(res.data.availableBalance ?? res.data.pocketBalance ?? 0));
        }
        await fetchEarningsData(true);
        Alert.alert(
          'Withdrawal Request Sent! 💸',
          `Withdrawal request for ₹${res.data.withdrawal?.withdrawAmount || withdrawableAmount} to ${savedUpiId} has been submitted. Admin will review and transfer the amount.`
        );
      } else {
        Alert.alert('Withdrawal Failed', res.data?.message || 'Could not process withdrawal request.');
      }
    } catch (e: any) {
      Alert.alert('Withdrawal Error', e.response?.data?.message || e.message || 'Server error submitting payout request.');
      fetchEarningsData(true);
    } finally {
      withdrawInFlightRef.current = false;
      setIsSubmittingWithdraw(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, isDark && { backgroundColor: '#0B0F19' }]}>
      <StatusBar hidden={false} barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={isDark ? '#0F172A' : '#FFFFFF'} />

      {/* Header */}
      <View style={[styles.header, isDark && { backgroundColor: '#0F172A', borderBottomColor: '#1E293B' }]}>
        <TouchableOpacity style={[styles.backBtn, isDark && { backgroundColor: '#1E293B' }]} onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={22} color={isDark ? '#F8FAFC' : '#0F172A'} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, isDark && { color: '#F8FAFC' }]}>
          Partner Earnings & Wallet
        </Text>
        <TouchableOpacity style={[styles.backBtn, isDark && { backgroundColor: '#1E293B' }]} onPress={() => fetchEarningsData()}>
          <Icon name="refresh-outline" size={20} color="#0066FF" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* TOTAL WALLET BALANCE CARD (ORANGE THEME) */}
        <View style={[styles.totalEarningsCard, isSupplierView && styles.supplierCompactEarningsCard]}>
          <View style={styles.walletHeaderRow}>
            <Text style={[styles.totalLabel, isSupplierView && styles.supplierCompactTotalLabel]}>
              AVAILABLE WALLET BALANCE
            </Text>
            <TouchableOpacity
              style={[styles.walletCalendarBtn, isSupplierView && styles.supplierCompactWalletCalendarBtn]}
              onPress={() => {
                setTempSelectedDate(selectedDate);
                setIsCalendarModalVisible(true);
              }}
              activeOpacity={0.8}
            >
              <Text style={[{ fontSize: 16 }, isSupplierView && styles.supplierCompactWalletCalendarIcon]}>📅</Text>
              <Text style={[styles.walletCalendarText, isSupplierView && styles.supplierCompactWalletCalendarText]}>
                Calendar
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.totalValue, isSupplierView && styles.supplierCompactTotalValue]}>₹{pocketBalance}</Text>
          <Text style={[styles.totalSub, isSupplierView && styles.supplierCompactTotalSub]}>
            {`Withdrawable Balance • Total Lifetime: ₹${totalEarnings}`}
          </Text>

          {/* DYNAMIC FILTERED PERIOD EARNINGS BANNER */}
          <View style={[styles.dynamicPeriodBanner, isSupplierView && styles.supplierCompactDynamicPeriodBanner]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.dynamicPeriodLabel, isSupplierView && styles.supplierCompactDynamicPeriodLabel]}>
                {dynamicPeriodEarnings.label}
              </Text>
              <Text style={[styles.dynamicPeriodAmount, isSupplierView && styles.supplierCompactDynamicPeriodAmount]}>
                ₹{dynamicPeriodEarnings.amount}
              </Text>
            </View>
            <View style={[styles.dynamicPeriodCountBadge, isSupplierView && styles.supplierCompactDynamicPeriodCountBadge]}>
              <Text style={[styles.dynamicPeriodCountText, isSupplierView && styles.supplierCompactDynamicPeriodCountText]}>
                {dynamicPeriodEarnings.count} Orders
              </Text>
            </View>
          </View>

          {/* Action Buttons on Wallet Card */}
          <View style={[styles.walletActionsRow, isSupplierView && styles.supplierCompactWalletActionsRow]}>
            <TouchableOpacity
              style={[styles.withdrawMainBtn, isSupplierView && styles.supplierCompactWithdrawMainBtn]}
              onPress={() => {
                if (!savedUpiId || !UPI_REGEX.test(savedUpiId)) {
                  setUpiInput(savedUpiId);
                  setIsUpiModalVisible(true);
                  return;
                }
                if (withdrawableAmount < 1) {
                  Alert.alert(
                    'No Balance',
                    'You currently do not have any available balance to withdraw. Complete orders to earn payout balance!'
                  );
                  return;
                }
                setWithdrawAmountInput(String(withdrawableAmount));
                setIsWithdrawModalVisible(true);
              }}
              activeOpacity={0.85}
            >
              <Text style={[styles.withdrawBtnIcon, isSupplierView && styles.supplierCompactWithdrawBtnIcon]}>⚡</Text>
              <Text style={[styles.withdrawMainBtnText, isSupplierView && styles.supplierCompactWithdrawMainBtnText]}>
                Withdraw Funds
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.upiManageBtn, isSupplierView && styles.supplierCompactUpiManageBtn]}
              onPress={() => {
                setUpiInput(savedUpiId);
                setIsUpiModalVisible(true);
              }}
              activeOpacity={0.85}
            >
              <Text style={[styles.upiManageBtnText, isSupplierView && styles.supplierCompactUpiManageBtnText]}>
                {savedUpiId ? '📱 Manage UPI' : '➕ Add UPI ID'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ACTIVE UPI ID INFO BANNER */}
        <View style={[styles.upiStatusCard, isSupplierView && styles.supplierCompactUpiStatusCard]}>
          <View style={[styles.upiIconCircle, isSupplierView && styles.supplierCompactUpiIconCircle]}>
            <Text style={{ fontSize: isSupplierView ? 14 : 18 }}>📱</Text>
          </View>
          <View style={{ flex: 1, marginRight: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.upiStatusLabel, isSupplierView && styles.supplierCompactUpiStatusLabel]}>
                Payout UPI ID
              </Text>
              {savedUpiId ? (
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedText}>✓ ACTIVE</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.upiStatusValue, isSupplierView && styles.supplierCompactUpiStatusValue]} numberOfLines={1}>
              {savedUpiId || 'No UPI ID Added Yet'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.upiChangeBtn, isSupplierView && styles.supplierCompactUpiChangeBtn]}
            onPress={() => {
              setUpiInput(savedUpiId);
              setIsUpiModalVisible(true);
            }}
            activeOpacity={0.75}
          >
            <Text style={[styles.upiChangeBtnText, isSupplierView && styles.supplierCompactUpiChangeBtnText]}>
              {savedUpiId ? 'Change' : 'Add Now'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Filter Period Selector: Daily | Weekly | Monthly */}
        <View style={[styles.filterTabsRow, isSupplierView && styles.supplierCompactFilterTabsRow]}>
          <TouchableOpacity
            style={[styles.filterTab, isSupplierView && styles.supplierCompactFilterTab, filterPeriod === 'daily' && styles.filterTabActive]}
            onPress={() => handlePeriodChange('daily')}
          >
            <Text style={[styles.filterTabText, isSupplierView && styles.supplierCompactFilterTabText, filterPeriod === 'daily' && styles.filterTabTextActive]}>
              DAILY
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterTab, isSupplierView && styles.supplierCompactFilterTab, filterPeriod === 'weekly' && styles.filterTabActive]}
            onPress={() => handlePeriodChange('weekly')}
          >
            <Text style={[styles.filterTabText, isSupplierView && styles.supplierCompactFilterTabText, filterPeriod === 'weekly' && styles.filterTabTextActive]}>
              WEEKLY
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterTab, isSupplierView && styles.supplierCompactFilterTab, filterPeriod === 'monthly' && styles.filterTabActive]}
            onPress={() => handlePeriodChange('monthly')}
          >
            <Text style={[styles.filterTabText, isSupplierView && styles.supplierCompactFilterTabText, filterPeriod === 'monthly' && styles.filterTabTextActive]}>
              MONTHLY
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterTab, isSupplierView && styles.supplierCompactFilterTab, filterPeriod === 'all' && styles.filterTabActive]}
            onPress={() => handlePeriodChange('all')}
          >
            <Text style={[styles.filterTabText, isSupplierView && styles.supplierCompactFilterTabText, filterPeriod === 'all' && styles.filterTabTextActive]}>
              ALL TIME
            </Text>
          </TouchableOpacity>
        </View>

        {/* Completed Orders Card (10% more compact on Supplier view) */}
        <View style={{
          backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
          borderRadius: isSupplierView ? 13 : 16,
          padding: isSupplierView ? 9 : 16,
          marginBottom: isSupplierView ? 10 : 18,
          borderWidth: 1,
          borderColor: isDark ? '#334155' : '#E2E8F0',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: isSupplierView ? 8 : 12 }}>
            <View style={{ width: isSupplierView ? 31 : 44, height: isSupplierView ? 31 : 44, borderRadius: isSupplierView ? 16 : 22, backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center' }}>
              <Icon name="calendar-check" size={isSupplierView ? 17 : 24} color="#0066FF" />
            </View>
            <View>
              <Text style={{ fontSize: isSupplierView ? 9 : 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '600' }}>
                {selectedDate !== 'All Time'
                  ? `Orders for ${selectedDate}`
                  : 'Completed Orders'}
              </Text>
              {isDateEarningsLoading ? (
                <ActivityIndicator size="small" color="#0066FF" style={{ marginTop: 4, alignSelf: 'flex-start' }} />
              ) : (
                <Text style={{ fontSize: isSupplierView ? 14.5 : 20, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 1 }}>
                  {dynamicPeriodEarnings.count}
                </Text>
              )}
            </View>
          </View>
          <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: isSupplierView ? 7 : 10, paddingVertical: isSupplierView ? 3 : 5, borderRadius: 20 }}>
            <Text style={{ color: '#166534', fontSize: isSupplierView ? 8.5 : 11, fontWeight: '700' }}>
              ✓ Verified
            </Text>
          </View>
        </View>

        <View style={[styles.calendarCard, isSupplierView && styles.supplierCompactCalendarCard]}>
          <View style={[styles.calendarHeaderRow, isSupplierView && styles.supplierCompactCalendarHeaderRow]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[{ fontSize: 20 }, isSupplierView && styles.supplierCompactCalendarIcon]}>📅</Text>
              <View>
                <Text style={[styles.calendarTitle, isSupplierView && styles.supplierCompactCalendarTitle]}>Earnings Calendar</Text>
                <Text style={[styles.calendarSubTitle, isSupplierView && styles.supplierCompactCalendarSubTitle]}>Filter daily orders & payouts</Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.calendarToggleBtn, isSupplierView && styles.supplierCompactCalendarToggleBtn]}
              onPress={() => setIsCalendarExpanded(!isCalendarExpanded)}
              activeOpacity={0.7}
            >
              <Text style={[styles.calendarToggleText, isSupplierView && styles.supplierCompactCalendarToggleText]}>
                {isCalendarExpanded ? 'Collapse ▲' : 'Open Calendar ▼'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Quick Date Filter Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.quickChipsScroll, isSupplierView && styles.supplierCompactQuickChipsScroll]}>
            <TouchableOpacity
              style={[styles.quickChip, isSupplierView && styles.supplierCompactQuickChip, selectedDate === 'All Time' && styles.quickChipActive]}
              onPress={() => handleQuickFilter('all')}
            >
              <Text style={[styles.quickChipText, isSupplierView && styles.supplierCompactQuickChipText, selectedDate === 'All Time' && styles.quickChipTextActive]}>
                {`All in ${MONTH_NAMES[calMonth].slice(0, 3)}`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickChip, isSupplierView && styles.supplierCompactQuickChip, selectedDate === todayIso && styles.quickChipActive]}
              onPress={() => handleQuickFilter('today')}
            >
              <Text style={[styles.quickChipText, isSupplierView && styles.supplierCompactQuickChipText, selectedDate === todayIso && styles.quickChipTextActive]}>
                Today
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickChip, isSupplierView && styles.supplierCompactQuickChip, selectedDate !== 'All Time' && selectedDate !== todayIso && selectedDate.includes(new Date(Date.now() - 86400000).toISOString().split('T')[0]) && styles.quickChipActive]}
              onPress={() => handleQuickFilter('yesterday')}
            >
              <Text style={[styles.quickChipText, isSupplierView && styles.supplierCompactQuickChipText, selectedDate !== 'All Time' && selectedDate !== todayIso && selectedDate.includes(new Date(Date.now() - 86400000).toISOString().split('T')[0]) && styles.quickChipTextActive]}>
                Yesterday
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickChip, isSupplierView && styles.supplierCompactQuickChip, selectedDate === 'All Time' && calMonth === new Date().getMonth() && calYear === new Date().getFullYear() && styles.quickChipOutline]}
              onPress={() => handleQuickFilter('this_month')}
            >
              <Text style={[styles.quickChipText, isSupplierView && styles.supplierCompactQuickChipText]}>
                {`Current Month (${MONTH_NAMES[new Date().getMonth()].slice(0, 3)})`}
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {isCalendarExpanded && (
            <View style={[styles.calendarBody, isSupplierView && styles.supplierCompactCalendarBody]}>
              {/* Month & Year Navigation Header */}
              <View style={[styles.monthNavRow, isSupplierView && styles.supplierCompactMonthNavRow]}>
                <TouchableOpacity style={[styles.monthNavBtn, isSupplierView && styles.supplierCompactMonthNavBtn]} onPress={handlePrevMonth} activeOpacity={0.7}>
                  <Text style={[styles.monthNavBtnText, isSupplierView && styles.supplierCompactMonthNavBtnText]}>◀</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.monthNavLabelBox} activeOpacity={0.7} onPress={() => setSelectedDate('All Time')}>
                  <Text style={[styles.monthNavMonthText, isSupplierView && styles.supplierCompactMonthNavMonthText]}>
                    {MONTH_NAMES[calMonth]} {calYear}
                  </Text>
                  <Text style={[styles.monthNavHintText, isSupplierView && styles.supplierCompactMonthNavHintText]}>
                    Tap to view all orders for this month
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.monthNavBtn, isSupplierView && styles.supplierCompactMonthNavBtn]} onPress={handleNextMonth} activeOpacity={0.7}>
                  <Text style={[styles.monthNavBtnText, isSupplierView && styles.supplierCompactMonthNavBtnText]}>▶</Text>
                </TouchableOpacity>
              </View>

              {/* Day of Week Labels */}
              <View style={[styles.dayOfWeekRow, isSupplierView && styles.supplierCompactDayOfWeekRow]}>
                {DAYS_OF_WEEK.map((d, i) => (
                  <View key={i} style={styles.dayOfWeekCell}>
                    <Text style={[styles.dayOfWeekText, isSupplierView && styles.supplierCompactDayOfWeekText, (i === 0 || i === 6) && { color: '#E11D48' }]}>
                      {d}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Calendar Days Matrix */}
              <View style={styles.daysGrid}>
                {calendarDays.map((day, idx) => {
                  if (day === null) {
                    return <View key={`empty-${idx}`} style={styles.dayCell} />;
                  }

                  const mm = String(calMonth + 1).padStart(2, '0');
                  const dd = String(day).padStart(2, '0');
                  const dayIso = `${calYear}-${mm}-${dd}`;
                  const isSelected = (tempSelectedDate || selectedDate) === dayIso;
                  const isToday = dayIso === todayIso;
                  const dayData = earningsDateMap.get(dayIso);
                  const hasEarnings = !!dayData && dayData.count > 0;

                  return (
                    <TouchableOpacity
                      key={`day-${day}`}
                      style={[
                        styles.dayCell,
                        isSupplierView && styles.supplierCompactDayCell,
                        isToday && styles.dayCellToday,
                        isSelected && styles.dayCellSelected,
                        hasEarnings && !isSelected && styles.dayCellHasEarnings,
                      ]}
                      onPress={() => handleSelectDay(day)}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.dayNumberText,
                          isSupplierView && styles.supplierCompactDayNumberText,
                          isToday && styles.dayNumberTextToday,
                          isSelected && styles.dayNumberTextSelected,
                          hasEarnings && !isSelected && styles.dayNumberTextHasEarnings,
                        ]}
                      >
                        {day}
                      </Text>

                      {hasEarnings && (
                        <View style={[styles.earningBadgeDot, isSupplierView && styles.supplierCompactEarningBadgeDot, isSelected && { backgroundColor: '#FFFFFF' }]}>
                          <Text style={[styles.earningBadgeDotText, isSupplierView && styles.supplierCompactEarningBadgeDotText, isSelected && { color: '#0066FF' }]}>
                            ₹{dayData.total > 999 ? `${Math.round(dayData.total / 1000)}k` : dayData.total}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {tempSelectedDate !== selectedDate && tempSelectedDate !== 'All Time' && (
                <TouchableOpacity
                  style={[styles.applyInlineDateBtn, isSupplierView && styles.supplierCompactApplyInlineDateBtn]}
                  onPress={() => applyDateSelection(tempSelectedDate)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.applyInlineDateBtnText, isSupplierView && styles.supplierCompactApplyInlineDateBtnText]}>
                    {`Apply Date (${tempSelectedDate}) ✓`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Active Filter Summary Strip */}
          <View style={[styles.filterSummaryStrip, isSupplierView && styles.supplierCompactFilterSummaryStrip]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.filterSummaryLabel, isSupplierView && styles.supplierCompactFilterSummaryLabel]}>
                {selectedDate === 'All Time'
                  ? 'Showing: All Time History'
                  : `📅 Date: ${selectedDate}`}
              </Text>
              {isDateEarningsLoading ? (
                <Text style={[styles.filterSummaryValues, isSupplierView && styles.supplierCompactFilterSummaryValues]}>
                  Loading date earnings...
                </Text>
              ) : (
                <Text style={[styles.filterSummaryValues, isSupplierView && styles.supplierCompactFilterSummaryValues]}>
                  Earned:{' '}
                  <Text style={{ color: '#16A34A', fontWeight: '900' }}>
                    ₹{selectedDate !== 'All Time' ? dateTotalEarnings : filteredTotalEarning}
                  </Text> • Orders:{' '}
                  <Text style={{ color: '#0F172A', fontWeight: '900' }}>
                    {selectedDate !== 'All Time' ? dateTotalOrders : filteredOrdersCount}
                  </Text>
                </Text>
              )}
            </View>

            {selectedDate !== 'All Time' && (
              <TouchableOpacity
                style={[styles.clearDateBtn, isSupplierView && styles.supplierCompactClearDateBtn]}
                onPress={() => applyDateSelection('All Time')}
                activeOpacity={0.7}
              >
                <Text style={[styles.clearDateBtnText, isSupplierView && styles.supplierCompactClearDateBtnText]}>
                  Clear Filter ✕
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Completed Services & Orders Earnings List */}
        <Text style={styles.sectionTitle}>
          {selectedDate === 'All Time'
            ? 'Completed Orders Breakdown'
            : `Orders Breakdown (${selectedDate})`}
        </Text>

        {selectedDate !== 'All Time' ? (
          isDateEarningsLoading ? (
            <View style={[styles.emptyCard, isSupplierView && styles.supplierCompactEmptyCard]}>
              <ActivityIndicator size="large" color="#0066FF" style={{ marginBottom: 10 }} />
              <Text style={styles.emptyTitle}>
                {`Loading completed orders for ${selectedDate}...`}
              </Text>
            </View>
          ) : dateErrorMessage ? (
            <View style={[styles.emptyCard, isSupplierView && styles.supplierCompactEmptyCard]}>
              <Text style={{ fontSize: isSupplierView ? 26 : 32, marginBottom: isSupplierView ? 6 : 8 }}>⚠️</Text>
              <Text style={[styles.emptyTitle, isSupplierView && styles.supplierCompactEmptyTitle, { color: '#DC2626' }]}>
                Failed to Load
              </Text>
              <Text style={[styles.emptySubText, isSupplierView && styles.supplierCompactEmptySubText]}>{dateErrorMessage}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => applyDateSelection(selectedDate)}
              >
                <Text style={styles.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : dateTotalOrders === 0 ? (
            <View style={[styles.emptyCard, isSupplierView && styles.supplierCompactEmptyCard]}>
              <Text style={{ fontSize: isSupplierView ? 29 : 36, marginBottom: isSupplierView ? 6 : 8 }}>📋</Text>
              <Text style={[styles.emptyTitle, isSupplierView && styles.supplierCompactEmptyTitle]}>
                0 Completed Orders on this date
              </Text>
              <Text style={[styles.emptySubText, isSupplierView && styles.supplierCompactEmptySubText]}>
                {`No completed orders found for ${selectedDate}. Total earnings: ₹0`}
              </Text>
            </View>
          ) : (
            dateOrders.map((item: any, idx: number) => {
              const completedTimeStr = item.completedAt
                ? new Date(item.completedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
                : '';
              const completedDateStr = item.completedAt
                ? new Date(item.completedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                : selectedDate;

              return (
                <View key={item.orderId || idx} style={[styles.earningItemCard, isSupplierView && styles.supplierCompactEarningItemCard]}>
                  <View style={[styles.itemHeader, isSupplierView && styles.supplierCompactItemHeader]}>
                    <Text style={[styles.itemServiceName, isSupplierView && styles.supplierCompactItemServiceName]} numberOfLines={2}>
                      {item.itemSummary || 'Store Order'}
                    </Text>
                    <Text style={[
                      styles.itemPrice,
                      isSupplierView && styles.supplierCompactItemPrice,
                      getEarningAmount(item, isSupplierView) < 0 && { color: '#DC2626' },
                    ]}>
                      {formatSignedEarning(getEarningAmount(item, isSupplierView))}
                    </Text>
                  </View>
                  <Text style={[styles.itemAddress, isSupplierView && styles.supplierCompactItemAddress]}>
                    📦 Order ID: #{String(item.orderId || '').slice(-8)}
                  </Text>
                  <Text style={[styles.itemMeta, isSupplierView && styles.supplierCompactItemMeta]}>
                    📅 {completedDateStr} • {completedTimeStr} • Status: {item.orderStatus || 'COMPLETED'}
                  </Text>
                </View>
              );
            })
          )
        ) : (
          loading ? (
            <ActivityIndicator size="large" color="#0066FF" style={{ marginVertical: 20 }} />
          ) : filteredEarningsList.length === 0 ? (
            <View style={[styles.emptyCard, isSupplierView && styles.supplierCompactEmptyCard]}>
              <Icon name="cash-remove" size={isSupplierView ? 29 : 36} color="#94A3B8" />
              <Text style={[styles.emptyTitle, isSupplierView && styles.supplierCompactEmptyTitle]}>
                No Completed Order Payouts Yet
              </Text>
              <Text style={[styles.emptySubText, isSupplierView && styles.supplierCompactEmptySubText]}>
                Complete customer orders to earn payout amounts credited directly to your wallet.
              </Text>
            </View>
          ) : (
            filteredEarningsList.map((item: any, idx: number) => (
              <View key={item.bookingId || idx} style={[styles.earningItemCard, isSupplierView && styles.supplierCompactEarningItemCard]}>
                <View style={[styles.itemHeader, isSupplierView && styles.supplierCompactItemHeader]}>
                  <Text style={[styles.itemServiceName, isSupplierView && styles.supplierCompactItemServiceName]}>{item.serviceName || 'Food Delivery'}</Text>
                  <Text style={[
                    styles.itemPrice,
                    isSupplierView && styles.supplierCompactItemPrice,
                    getEarningAmount(item, isSupplierView) < 0 && { color: '#DC2626' },
                  ]}>
                    {formatSignedEarning(getEarningAmount(item, isSupplierView))}
                  </Text>
                </View>
                <Text style={[styles.itemAddress, isSupplierView && styles.supplierCompactItemAddress]}>👤 {item.customerName || 'Customer'} • #{String(item.bookingId || '').slice(-6)}</Text>
                <Text style={[styles.itemMeta, isSupplierView && styles.supplierCompactItemMeta]}>📅 {item.date} • {item.time} • Status: {item.status || 'COMPLETED'}</Text>
              </View>
            ))
          )
        )}

        {/* Withdrawal History Section */}
        <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
          Withdrawal History
        </Text>
        {withdrawalsList.length === 0 ? (
          <View style={[styles.emptyBox, isSupplierView && styles.supplierCompactEmptyBox]}>
            <Text style={[styles.emptyIcon, isSupplierView && styles.supplierCompactEmptyIcon]}>🏦</Text>
            <Text style={[styles.emptyText, isSupplierView && styles.supplierCompactEmptyText]}>No withdrawal requests yet</Text>
            <Text style={[styles.emptySubText, isSupplierView && styles.supplierCompactEmptySubText]}>
              Your withdrawal requests and admin payout statuses will appear here.
            </Text>
          </View>
        ) : (
          withdrawalsList.map((w: any, wIdx: number) => {
            const st = String(w.status || 'pending').toLowerCase();
            const isApproved = st === 'approved';
            const isRejected = st === 'rejected';
            const statusLabel = isApproved ? 'Approved' : isRejected ? 'Rejected' : 'Pending';
            const statusColor = isApproved ? '#16A34A' : isRejected ? '#DC2626' : '#D97706';
            return (
              <View key={w._id || wIdx} style={[styles.earningItemCard, isSupplierView && styles.supplierCompactEarningItemCard]}>
                <View style={[styles.itemHeader, isSupplierView && styles.supplierCompactItemHeader]}>
                  <Text style={[styles.itemServiceName, isSupplierView && styles.supplierCompactItemServiceName, { color: statusColor }]}>{statusLabel}</Text>
                  <Text style={[styles.itemPrice, isSupplierView && styles.supplierCompactItemPrice, { color: '#DC2626' }]}>-₹{Number(w.withdrawAmount || 0)}</Text>
                </View>
                <Text style={[styles.itemAddress, isSupplierView && styles.supplierCompactItemAddress]}>📱 UPI: {w.upiId || w.bankDetails || 'N/A'}</Text>
                <Text style={[styles.itemMeta, isSupplierView && styles.supplierCompactItemMeta]}>📅 {w.date || ''} • 🕒 {w.time || ''}</Text>
                {isRejected && Boolean(w.decisionReason) && (
                  <Text style={[{ fontSize: 12, color: '#DC2626', fontWeight: '700', marginTop: 4 }, isSupplierView && styles.supplierCompactWithdrawalReason]}>
                    Reason: {w.decisionReason}
                  </Text>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ──── WITHDRAWAL CONFIRMATION MODAL (Auto Full Available Balance) ──── */}
      <Modal visible={isWithdrawModalVisible} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Confirm Withdrawal</Text>
                <Text style={styles.modalSubtitle}>
                  Full available balance will be requested to your saved UPI ID
                </Text>
              </View>
              <TouchableOpacity onPress={() => setIsWithdrawModalVisible(false)} style={styles.closeModalBtn}>
                <Text style={{ fontSize: 18, color: '#64748B' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Auto-Filled Withdrawal Amount Input */}
            <View style={styles.modalBalanceBanner}>
              <Text style={styles.modalBalanceLabel}>
                {`Available Balance: ₹${withdrawableAmount}`}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, paddingVertical: 6 }}>
                <Text style={{ fontSize: 20, fontWeight: '800', color: '#0F172A', marginRight: 6 }}>₹</Text>
                <TextInput
                  value={withdrawAmountInput}
                  onChangeText={(txt) => setWithdrawAmountInput(txt.replace(/[^0-9.]/g, ''))}
                  keyboardType="numeric"
                  placeholder={String(withdrawableAmount)}
                  placeholderTextColor="#94A3B8"
                  style={{ flex: 1, fontSize: 22, fontWeight: '800', color: '#0F172A', paddingVertical: 2 }}
                />
              </View>
            </View>

            {/* Payout Destination Info */}
            <View style={styles.payoutDestinationBox}>
              <Text style={styles.payoutDestLabel}>Saved UPI ID:</Text>
              <Text style={styles.payoutDestValue}>{savedUpiId || 'No UPI ID saved'}</Text>
            </View>

            {/* Submit Withdrawal Button */}
            <TouchableOpacity
              style={[styles.confirmWithdrawBtn, isSubmittingWithdraw && { opacity: 0.7 }]}
              onPress={handleConfirmWithdraw}
              disabled={isSubmittingWithdraw}
              activeOpacity={0.85}
            >
              {isSubmittingWithdraw ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.confirmWithdrawBtnText}>
                  {`Confirm Withdraw ₹${withdrawAmountInput || withdrawableAmount}`}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ──── ADD / MANAGE UPI ID MODAL ──── */}
      <Modal visible={isUpiModalVisible} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Add / Manage UPI ID</Text>
                <Text style={styles.modalSubtitle}>
                  Enter the UPI ID where payout money will be sent
                </Text>
              </View>
              <TouchableOpacity onPress={() => setIsUpiModalVisible(false)} style={styles.closeModalBtn}>
                <Text style={{ fontSize: 18, color: '#64748B' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Payment Provider Badges (PhonePe, Google Pay, Paytm) */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <View style={{ flex: 1, backgroundColor: '#F3E8FF', borderRadius: 10, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#D8B4FE' }}>
                <Text style={{ fontSize: 16 }}>🟣</Text>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B21A8', marginTop: 2 }}>PhonePe</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#EFF6FF', borderRadius: 10, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#BFDBFE' }}>
                <Text style={{ fontSize: 16 }}>🔵</Text>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#1D4ED8', marginTop: 2 }}>Google Pay</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#ECFEFF', borderRadius: 10, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#A5F3FC' }}>
                <Text style={{ fontSize: 16 }}>💠</Text>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#0E7490', marginTop: 2 }}>Paytm</Text>
              </View>
            </View>

            <Text style={styles.inputLabel}>UPI Address (VPA)</Text>
            <TextInput
              style={styles.textInput}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="e.g. mobile@paytm, name@okhdfcbank"
              placeholderTextColor="#94A3B8"
              value={upiInput}
              onChangeText={setUpiInput}
            />
            <Text style={styles.helperText}>
              Supported: PhonePe (@ybl), Google Pay (@okaxis, @okhdfcbank), Paytm (@paytm), BHIM (@upi)
            </Text>

            <TouchableOpacity
              style={styles.confirmWithdrawBtn}
              onPress={handleSaveUpi}
              activeOpacity={0.85}
            >
              <Text style={styles.confirmWithdrawBtnText}>Save UPI ID</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ──── DEDICATED CALENDAR POPUP MODAL (Triggered by 📅 on Wallet) ──── */}
      <Modal visible={isCalendarModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdropCenter}>
          <View style={[styles.calendarModalBox, isSupplierView && styles.supplierCompactCalendarModalBox]}>
            <View style={[styles.calendarModalHeader, isSupplierView && styles.supplierCompactCalendarModalHeader]}>
              <View>
                <Text style={[styles.calendarModalTitle, isSupplierView && styles.supplierCompactCalendarModalTitle]}>
                  📅 Earnings Calendar
                </Text>
                <Text style={[styles.calendarModalSub, isSupplierView && styles.supplierCompactCalendarModalSub]}>
                  View daily earnings & completed orders
                </Text>
              </View>
              <TouchableOpacity onPress={() => setIsCalendarModalVisible(false)} style={styles.closeModalBtn}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#64748B' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Quick Filter Buttons inside Modal */}
            <View style={[styles.modalQuickFilterRow, isSupplierView && styles.supplierCompactModalQuickFilterRow]}>
              <TouchableOpacity
                style={[styles.modalQuickBtn, isSupplierView && styles.supplierCompactModalQuickBtn, tempSelectedDate === 'All Time' && styles.modalQuickBtnActive]}
                onPress={() => setTempSelectedDate('All Time')}
              >
                <Text style={[styles.modalQuickBtnText, isSupplierView && styles.supplierCompactModalQuickBtnText, tempSelectedDate === 'All Time' && styles.modalQuickBtnTextActive]}>
                  All Time
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalQuickBtn, isSupplierView && styles.supplierCompactModalQuickBtn, tempSelectedDate === todayIso && styles.modalQuickBtnActive]}
                onPress={() => setTempSelectedDate(todayIso)}
              >
                <Text style={[styles.modalQuickBtnText, isSupplierView && styles.supplierCompactModalQuickBtnText, tempSelectedDate === todayIso && styles.modalQuickBtnTextActive]}>
                  Today
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalQuickBtn, isSupplierView && styles.supplierCompactModalQuickBtn, tempSelectedDate !== 'All Time' && tempSelectedDate !== todayIso && styles.modalQuickBtnActive]}
                onPress={() => {
                  const yest = new Date();
                  yest.setDate(yest.getDate() - 1);
                  setTempSelectedDate(yest.toISOString().split('T')[0]);
                }}
              >
                <Text style={[styles.modalQuickBtnText, isSupplierView && styles.supplierCompactModalQuickBtnText, tempSelectedDate !== 'All Time' && tempSelectedDate !== todayIso && styles.modalQuickBtnTextActive]}>
                  Yesterday
                </Text>
              </TouchableOpacity>
            </View>

            {/* Month & Year Navigation */}
            <View style={[styles.monthNavRow, isSupplierView && styles.supplierCompactMonthNavRow]}>
              <TouchableOpacity style={[styles.monthNavBtn, isSupplierView && styles.supplierCompactMonthNavBtn]} onPress={handlePrevMonth}>
                <Text style={[styles.monthNavBtnText, isSupplierView && styles.supplierCompactMonthNavBtnText]}>◀</Text>
              </TouchableOpacity>
              <View style={styles.monthNavLabelBox}>
                <Text style={[styles.monthNavMonthText, isSupplierView && styles.supplierCompactMonthNavMonthText]}>
                  {MONTH_NAMES[calMonth]} {calYear}
                </Text>
              </View>
              <TouchableOpacity style={[styles.monthNavBtn, isSupplierView && styles.supplierCompactMonthNavBtn]} onPress={handleNextMonth}>
                <Text style={[styles.monthNavBtnText, isSupplierView && styles.supplierCompactMonthNavBtnText]}>▶</Text>
              </TouchableOpacity>
            </View>

            {/* Day of Week Row */}
            <View style={[styles.dayOfWeekRow, isSupplierView && styles.supplierCompactDayOfWeekRow]}>
              {DAYS_OF_WEEK.map((d, i) => (
                <View key={i} style={styles.dayOfWeekCell}>
                  <Text style={[styles.dayOfWeekText, isSupplierView && styles.supplierCompactDayOfWeekText, (i === 0 || i === 6) && { color: '#E11D48' }]}>
                    {d}
                  </Text>
                </View>
              ))}
            </View>

            {/* Days Grid in Modal */}
            <View style={styles.daysGrid}>
              {calendarDays.map((day, idx) => {
                if (day === null) {
                  return <View key={`m-empty-${idx}`} style={styles.dayCell} />;
                }
                const mm = String(calMonth + 1).padStart(2, '0');
                const dd = String(day).padStart(2, '0');
                const dayIso = `${calYear}-${mm}-${dd}`;
                const isSelected = tempSelectedDate === dayIso;
                const isToday = dayIso === todayIso;
                const dayData = earningsDateMap.get(dayIso);
                const hasEarnings = !!dayData && dayData.count > 0;

                return (
                  <TouchableOpacity
                    key={`m-day-${day}`}
                    style={[
                      styles.dayCell,
                      isSupplierView && styles.supplierCompactDayCell,
                      isToday && styles.dayCellToday,
                      isSelected && styles.dayCellSelected,
                      hasEarnings && !isSelected && styles.dayCellHasEarnings,
                    ]}
                    onPress={() => {
                      handleSelectDay(day);
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.dayNumberText,
                        isSupplierView && styles.supplierCompactDayNumberText,
                        isToday && styles.dayNumberTextToday,
                        isSelected && styles.dayNumberTextSelected,
                        hasEarnings && !isSelected && styles.dayNumberTextHasEarnings,
                      ]}
                    >
                      {day}
                    </Text>
                    {hasEarnings && (
                      <View style={[styles.earningBadgeDot, isSupplierView && styles.supplierCompactEarningBadgeDot, isSelected && { backgroundColor: '#FFFFFF' }]}>
                        <Text style={[styles.earningBadgeDotText, isSupplierView && styles.supplierCompactEarningBadgeDotText, isSelected && { color: '#0066FF' }]}>
                          ₹{dayData.total > 999 ? `${Math.round(dayData.total / 1000)}k` : dayData.total}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.closeCalendarModalBtn, isSupplierView && styles.supplierCompactCloseCalendarModalBtn]}
              onPress={() => {
                setIsCalendarModalVisible(false);
                applyDateSelection(tempSelectedDate);
              }}
            >
              <Text style={[styles.closeCalendarModalBtnText, isSupplierView && styles.supplierCompactCloseCalendarModalBtnText]}>
                {`Done (${tempSelectedDate})`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFBFD',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: '16%',
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  scrollContent: {
    padding: 16,
  },
  bonusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16A34A',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },
  bonusIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  bonusBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#DCFCE7',
  },
  bonusTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  bonusSubText: {
    fontSize: 11,
    color: '#DCFCE7',
  },
  totalEarningsCard: {
    backgroundColor: '#0066FF',
    borderRadius: 22,
    padding: 20,
    marginBottom: 14,
    elevation: 4,
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  supplierCompactEarningsCard: {
    borderRadius: 14,
    padding: 7.5,
    marginBottom: 8,
  },
  walletHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 11,
    color: '#DBEAFE',
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  supplierCompactTotalLabel: {
    fontSize: 8,
    letterSpacing: 0.4,
  },
  supplierCompactWalletCalendarBtn: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 8,
  },
  supplierCompactWalletCalendarIcon: {
    fontSize: 10,
  },
  supplierCompactWalletCalendarText: {
    fontSize: 8,
  },
  liveSyncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#86EFAC',
    marginRight: 5,
  },
  liveSyncText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  totalValue: {
    fontSize: 36,
    fontWeight: '900',
    color: '#FFFFFF',
    marginVertical: 4,
  },
  supplierCompactTotalValue: {
    fontSize: 21,
    marginVertical: 1.5,
  },
  totalSub: {
    fontSize: 11,
    color: '#EFF6FF',
    lineHeight: 15,
    marginBottom: 16,
  },
  supplierCompactTotalSub: {
    fontSize: 8,
    lineHeight: 10,
    marginBottom: 4.5,
  },
  dynamicPeriodBanner: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  supplierCompactDynamicPeriodBanner: {
    borderRadius: 8,
    padding: 4.5,
    marginTop: 3,
    marginBottom: 2,
  },
  dynamicPeriodLabel: {
    color: '#E0F2FE',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  supplierCompactDynamicPeriodLabel: {
    fontSize: 8,
  },
  dynamicPeriodAmount: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  supplierCompactDynamicPeriodAmount: {
    fontSize: 11,
    marginTop: 0.75,
  },
  dynamicPeriodCountBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  supplierCompactDynamicPeriodCountBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  dynamicPeriodCountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  supplierCompactDynamicPeriodCountText: {
    fontSize: 8,
  },
  walletActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  supplierCompactWalletActionsRow: {
    gap: 6,
  },
  withdrawMainBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderRadius: 14,
    elevation: 2,
  },
  supplierCompactWithdrawMainBtn: {
    paddingVertical: 6,
    borderRadius: 8,
  },
  withdrawBtnIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  supplierCompactWithdrawBtnIcon: {
    fontSize: 9,
    marginRight: 3,
  },
  withdrawMainBtnText: {
    color: '#0066FF',
    fontSize: 14,
    fontWeight: '900',
  },
  supplierCompactWithdrawMainBtnText: {
    fontSize: 9,
  },
  upiManageBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  supplierCompactUpiManageBtn: {
    paddingVertical: 6,
    borderRadius: 8,
  },
  upiManageBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  supplierCompactUpiManageBtnText: {
    fontSize: 9,
  },
  upiStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
  },
  supplierCompactUpiStatusCard: {
    borderRadius: 11,
    padding: 8,
    marginBottom: 11,
  },
  supplierCompactUpiIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
  },
  supplierCompactUpiStatusLabel: {
    fontSize: 9,
  },
  supplierCompactUpiStatusValue: {
    fontSize: 10,
    marginTop: 1.5,
  },
  supplierCompactUpiChangeBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  supplierCompactUpiChangeBtnText: {
    fontSize: 9,
  },
  upiIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  upiStatusLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '700',
  },
  verifiedBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  verifiedText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#166534',
  },
  upiStatusValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  upiChangeBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  upiChangeBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0066FF',
  },
  filterTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  supplierCompactFilterTabsRow: {
    borderRadius: 12,
    padding: 2.5,
    marginBottom: 11,
  },
  supplierCompactFilterTab: {
    paddingVertical: 8,
    borderRadius: 8,
  },
  supplierCompactFilterTabText: {
    fontSize: 9.5,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  filterTabActive: {
    backgroundColor: '#0066FF',
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748B',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  summaryCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  summaryLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 6,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 8,
  },
  emptySubText: {
    fontSize: 11.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  earningItemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  supplierCompactEarningItemCard: {
    borderRadius: 11,
    padding: 10,
    marginBottom: 6,
  },
  supplierCompactItemHeader: {
    marginBottom: 3,
  },
  supplierCompactItemServiceName: {
    fontSize: 10.8,
  },
  supplierCompactItemPrice: {
    fontSize: 12,
  },
  supplierCompactItemAddress: {
    fontSize: 9.5,
  },
  supplierCompactItemMeta: {
    fontSize: 8.5,
  },
  supplierCompactWithdrawalReason: {
    fontSize: 9.5,
    marginTop: 3,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  itemServiceName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  itemPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: '#16A34A',
  },
  itemAddress: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 2,
  },
  itemMeta: {
    fontSize: 10.5,
    color: '#94A3B8',
  },

  /* MODAL STYLES */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 28,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  closeModalBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBalanceBanner: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  modalBalanceLabel: {
    fontSize: 11,
    color: '#9A3412',
    fontWeight: '700',
  },
  modalBalanceAmount: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0066FF',
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 10,
  },
  quickAmountsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  quickAmountChip: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  quickAmountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  payoutDestinationBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  payoutDestLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  payoutDestValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  helperText: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 16,
    lineHeight: 16,
  },
  confirmWithdrawBtn: {
    backgroundColor: '#0066FF',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmWithdrawBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },

  /* ──── CALENDAR CARD STYLES ──── */
  calendarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  supplierCompactCalendarCard: {
    borderRadius: 12,
    padding: 9,
    marginBottom: 11,
  },
  supplierCompactCalendarIcon: {
    fontSize: 14,
  },
  supplierCompactCalendarHeaderRow: {
    marginBottom: 7,
  },
  supplierCompactCalendarTitle: {
    fontSize: 11,
  },
  supplierCompactCalendarSubTitle: {
    fontSize: 8.5,
  },
  supplierCompactCalendarToggleBtn: {
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  supplierCompactCalendarToggleText: {
    fontSize: 8.5,
  },
  supplierCompactQuickChipsScroll: {
    gap: 5,
    paddingVertical: 2,
    marginBottom: 6,
  },
  supplierCompactQuickChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  supplierCompactQuickChipText: {
    fontSize: 8.5,
  },
  supplierCompactCalendarBody: {
    marginTop: 4,
    paddingTop: 8,
  },
  supplierCompactMonthNavRow: {
    marginBottom: 9,
    paddingHorizontal: 3,
  },
  supplierCompactMonthNavBtn: {
    width: 27,
    height: 27,
    borderRadius: 8,
  },
  supplierCompactMonthNavBtnText: {
    fontSize: 10,
  },
  supplierCompactMonthNavMonthText: {
    fontSize: 12,
  },
  supplierCompactMonthNavHintText: {
    fontSize: 8,
  },
  supplierCompactDayOfWeekRow: {
    marginBottom: 4,
    paddingBottom: 4,
  },
  supplierCompactDayOfWeekText: {
    fontSize: 9,
  },
  supplierCompactDayCell: {
    height: 35,
    borderRadius: 8,
    marginVertical: 1,
  },
  supplierCompactDayNumberText: {
    fontSize: 10,
  },
  supplierCompactEarningBadgeDot: {
    bottom: 1,
    paddingHorizontal: 3,
  },
  supplierCompactEarningBadgeDotText: {
    fontSize: 6,
  },
  supplierCompactApplyInlineDateBtn: {
    paddingVertical: 8,
  },
  supplierCompactApplyInlineDateBtnText: {
    fontSize: 10.5,
  },
  supplierCompactFilterSummaryStrip: {
    borderRadius: 10,
    padding: 8,
    paddingHorizontal: 10,
    marginTop: 8,
  },
  supplierCompactFilterSummaryLabel: {
    fontSize: 9,
  },
  supplierCompactFilterSummaryValues: {
    fontSize: 8.5,
  },
  supplierCompactClearDateBtn: {
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  supplierCompactClearDateBtnText: {
    fontSize: 8.5,
  },
  supplierCompactEmptyCard: {
    borderRadius: 14,
    padding: 19,
  },
  supplierCompactEmptyTitle: {
    fontSize: 12,
    marginTop: 6,
  },
  supplierCompactEmptySubText: {
    fontSize: 9,
    marginTop: 3,
  },
  supplierCompactEmptyBox: {
    borderRadius: 13,
    padding: 19,
    marginTop: 6,
  },
  supplierCompactEmptyIcon: {
    fontSize: 26,
    marginBottom: 6,
  },
  supplierCompactEmptyText: {
    fontSize: 12,
    marginBottom: 3,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  calendarTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  calendarSubTitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  calendarToggleBtn: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  calendarToggleText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0066FF',
  },
  quickChipsScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
    marginBottom: 10,
  },
  quickChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  quickChipActive: {
    backgroundColor: '#0066FF',
    borderColor: '#0066FF',
  },
  quickChipOutline: {
    borderColor: '#93C5FD',
    backgroundColor: '#F0F9FF',
  },
  quickChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  quickChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  calendarBody: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  monthNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  monthNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  monthNavBtnText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '900',
  },
  monthNavLabelBox: {
    alignItems: 'center',
  },
  monthNavMonthText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  monthNavHintText: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 1,
  },
  dayOfWeekRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 6,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  dayOfWeekCell: {
    width: '14.28%',
    alignItems: 'center',
  },
  dayOfWeekText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    marginVertical: 2,
    position: 'relative',
  },
  dayCellToday: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  dayCellSelected: {
    backgroundColor: '#0066FF',
    borderWidth: 0,
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  dayCellHasEarnings: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  dayNumberText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  dayNumberTextToday: {
    color: '#16A34A',
    fontWeight: '900',
  },
  dayNumberTextSelected: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  dayNumberTextHasEarnings: {
    color: '#0066FF',
    fontWeight: '900',
  },
  earningBadgeDot: {
    position: 'absolute',
    bottom: 2,
    backgroundColor: '#0066FF',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  earningBadgeDotText: {
    fontSize: 7.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  filterSummaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    paddingHorizontal: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterSummaryLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  filterSummaryValues: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  clearDateBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  clearDateBtnText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  walletCalendarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  walletCalendarIcon: {
    fontSize: 14,
  },
  walletCalendarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalBackdropCenter: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  calendarModalBox: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 8,
  },
  supplierCompactCalendarModalBox: {
    maxWidth: 320,
    borderRadius: 18,
    padding: 14,
  },
  calendarModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  supplierCompactCalendarModalHeader: {
    marginBottom: 9,
  },
  calendarModalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  supplierCompactCalendarModalTitle: {
    fontSize: 13,
  },
  calendarModalSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  supplierCompactCalendarModalSub: {
    fontSize: 9,
  },
  modalQuickFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  supplierCompactModalQuickFilterRow: {
    gap: 6,
    marginBottom: 9,
  },
  modalQuickBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  supplierCompactModalQuickBtn: {
    paddingVertical: 6,
  },
  modalQuickBtnActive: {
    backgroundColor: '#0066FF',
    borderColor: '#0066FF',
  },
  modalQuickBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  supplierCompactModalQuickBtnText: {
    fontSize: 9,
  },
  modalQuickBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  closeCalendarModalBtn: {
    backgroundColor: '#0066FF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  supplierCompactCloseCalendarModalBtn: {
    paddingVertical: 9,
    marginTop: 10,
  },
  closeCalendarModalBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  supplierCompactCloseCalendarModalBtnText: {
    fontSize: 11,
  },
  applyInlineDateBtn: {
    backgroundColor: '#0066FF',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  applyInlineDateBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  retryBtn: {
    backgroundColor: '#0066FF',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 4,
  },
});

export default EarningsScreen;

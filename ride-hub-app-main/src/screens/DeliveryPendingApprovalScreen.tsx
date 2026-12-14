import React, { useState, useEffect, useContext, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api, { clearApiCachedAuth } from '../services/api';
import FastStorage from '../services/FastStorage';
import RoleBannerCarousel from '../components/RoleBannerCarousel';

const isRiderRole = (role?: string) =>
  ['rider', 'delivery', 'delivery_partner', 'provider'].includes(String(role || '').toLowerCase());

const isRiderApprovedRecord = (candidate: any): boolean => {
  if (!candidate || typeof candidate !== 'object') return false;
  const approvalUpper = String(candidate.approvalStatus || '').trim().toUpperCase();
  const statusUpper = String(candidate.status || '').trim().toUpperCase();
  return candidate.isApproved === true || approvalUpper === 'APPROVED' || statusUpper === 'APPROVED';
};

export default function DeliveryPendingApprovalScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { user: authUser, updateUser, logout } = useContext(AuthContext);
  const { socket } = useSocket();

  const initialRider = isRiderRole(route?.params?.user?.role)
    ? route.params.user
    : isRiderRole(authUser?.role)
      ? authUser
      : {};
  const [riderData, setRiderData] = useState<any>(initialRider);
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<string>(
    isRiderApprovedRecord(initialRider)
      ? 'APPROVED'
      : String(initialRider.approvalStatus || 'PENDING').toUpperCase()
  );

  const riderId = riderData?._id || riderData?.id ||
    (isRiderRole(authUser?.role) ? authUser?._id || authUser?.id : undefined);
  const isNavigatingRef = useRef(false);

  const navigateToRiderHome = useCallback((userData: any) => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    const rId = userData?._id || userData?.id || riderId;
    const rName = userData?.name || 'Delivery Partner';

    navigation.reset({
      index: 0,
      routes: [
        {
          name: 'DeliveryRiderHomeScreen',
          params: {
            riderName: rName,
            riderId: rId,
            user: userData,
            initialTab: 'feed',
          },
        },
      ],
    });
  }, [navigation, riderId]);

  const persistApprovedRiderAndEnter = useCallback(async (rawUser: any) => {
    const approvedUser = {
      ...rawUser,
      approvalStatus: 'APPROVED',
      isApproved: true,
    };
    setRiderData(approvedUser);
    setStatus('APPROVED');
    await AsyncStorage.removeItem('userData').catch(() => {});
    await AsyncStorage.setItem('deliveryUser', JSON.stringify(approvedUser));
    await AsyncStorage.setItem('rider_data', JSON.stringify(approvedUser));
    await AsyncStorage.setItem('activeRole', 'DELIVERY');
    FastStorage.removeItem('userData');
    FastStorage.removeItem('deliveryUser');
    FastStorage.removeItem('rider_data');
    if (updateUser) updateUser(approvedUser);
    navigateToRiderHome(approvedUser);
  }, [navigateToRiderHome, updateUser]);

  const verifyAndNavigate = useCallback(async (silent = true) => {
    if (isNavigatingRef.current) return;
    try {
      if (!silent) setChecking(true);
      let deliveryToken = await AsyncStorage.getItem('deliveryToken');
      if (!deliveryToken) {
        const activeRole = String((await AsyncStorage.getItem('activeRole')) || '').toUpperCase();
        const fallbackToken = await AsyncStorage.getItem('userToken');
        if (activeRole === 'DELIVERY' && fallbackToken) {
          deliveryToken = fallbackToken;
          await AsyncStorage.setItem('deliveryToken', fallbackToken);
        }
      }
      if (!deliveryToken) {
        throw new Error('No delivery partner session was found. Please sign in again.');
      }

      // Bypass stale local/API caches before querying live backend approval state
      await AsyncStorage.setItem('activeRole', 'DELIVERY');
      await AsyncStorage.setItem('userToken', deliveryToken);
      await AsyncStorage.removeItem('userData').catch(() => {});
      FastStorage.removeItem('userData');
      FastStorage.removeItem('deliveryUser');
      FastStorage.removeItem('rider_data');
      clearApiCachedAuth();

      const res = await api.get(`/auth/me?_t=${Date.now()}`, {
        headers: {
          Authorization: `Bearer ${deliveryToken}`,
          'X-Role': 'delivery',
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      });
      if (res.data?.success && res.data.user) {
        const latestUser = res.data.user;
        if (!isRiderRole(latestUser.role)) {
          throw new Error('The active delivery session did not return a rider profile.');
        }

        const approved = isRiderApprovedRecord(latestUser);
        const approvalUpper = String(latestUser.approvalStatus || '').trim().toUpperCase();
        const statusUpper = String(latestUser.status || '').trim().toUpperCase();
        const rejected = !approved && (approvalUpper === 'REJECTED' || statusUpper === 'REJECTED');
        const currentApproval = approved ? 'APPROVED' : rejected ? 'REJECTED' : (approvalUpper || 'PENDING');

        if (approved) {
          await persistApprovedRiderAndEnter(latestUser);
          return;
        }

        setRiderData(latestUser);
        setStatus(currentApproval);
        await AsyncStorage.setItem('deliveryUser', JSON.stringify(latestUser));
        await AsyncStorage.setItem('rider_data', JSON.stringify(latestUser));
        if (updateUser) updateUser(latestUser);

        if (rejected) {
          if (!silent) {
            Alert.alert('Application Rejected', latestUser.rejectionReason || 'Your application was rejected by Admin.');
          }
        } else if (!silent) {
          Alert.alert('In Review', 'Your documents are currently under review by Admin.');
        }
      }
    } catch (err: any) {
      if (!silent) {
        Alert.alert('Check Failed', err?.response?.data?.message || err?.message || 'Could not refresh status. Please check your internet connection.');
      }
    } finally {
      if (!silent) setChecking(false);
    }
  }, [persistApprovedRiderAndEnter, updateUser]);

  useEffect(() => {
    if (!socket) return;

    const handleApprovalEvent = async (data: any) => {
      const incomingId = String(
        data?.riderId || data?.userId || data?.user?._id || data?.user?.id || ''
      );
      const myId = String(riderId || riderData?._id || riderData?.id || authUser?._id || authUser?.id || '');
      if (!incomingId || !myId || incomingId === myId) {
        const targetStatus = String(data?.approvalStatus || data?.status || '').toUpperCase();
        const eventApproved =
          targetStatus === 'APPROVED' ||
          data?.isApproved === true ||
          data?.user?.isApproved === true ||
          String(data?.user?.approvalStatus || '').toUpperCase() === 'APPROVED';

        if (eventApproved) {
          if (data?.user && isRiderRole(data.user.role)) {
            await persistApprovedRiderAndEnter(data.user);
            return;
          }
          await verifyAndNavigate(true);
        } else if (!targetStatus) {
          await verifyAndNavigate(true);
        } else if (targetStatus === 'REJECTED') {
          setStatus('REJECTED');
          if (data?.user) setRiderData(data.user);
        }
      }
    };

    const approvalEvents = [
      'RIDER_APPROVED',
      'rider_approved',
      'approval_status_updated',
      'user_status_changed',
      'verification_status_updated',
      'approval_status_changed',
    ];

    approvalEvents.forEach((evt) => socket.on(evt, handleApprovalEvent));
    if (riderId) {
      socket.emit('register_user', { userId: String(riderId), activeRole: 'rider' });
      socket.emit('join_room', `user_${riderId}`);
      socket.emit('join_room', `rider_${riderId}`);
    }

    return () => {
      approvalEvents.forEach((evt) => socket.off(evt, handleApprovalEvent));
    };
  }, [socket, riderId, riderData?._id, riderData?.id, authUser?._id, authUser?.id, persistApprovedRiderAndEnter, verifyAndNavigate]);

  useFocusEffect(
    useCallback(() => {
      isNavigatingRef.current = false;
      const onBackPress = () => {
        navigation.navigate('RoleSelection');
        return true;
      };
      const backSub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      const appStateSub = AppState.addEventListener('change', (nextState) => {
        if (nextState === 'active') verifyAndNavigate(true);
      });
      verifyAndNavigate(true);
      const timer = setInterval(() => verifyAndNavigate(true), 10000);

      return () => {
        backSub.remove();
        appStateSub.remove();
        clearInterval(timer);
      };
    }, [navigation, verifyAndNavigate])
  );

  const handleLogout = async () => {
    try {
      await AsyncStorage.multiRemove(['deliveryToken', 'deliveryUser', 'deliveryRefreshToken', 'activeRole']);
      if (logout) await logout();
    } catch (_) {}
    navigation.reset({
      index: 0,
      routes: [{ name: 'RoleSelection' }],
    });
  };

  const fullName = riderData?.name || 'Delivery Partner';
  const vehicleType = riderData?.vehicleType || 'Bike';
  const vehicleNumber = riderData?.vehicleNumber || 'Pending';
  const isRejected = status === 'REJECTED';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0066FF" />

      <View style={[styles.header, { paddingTop: insets.top + 12, position: 'relative' }]}>
        <TouchableOpacity
          onPress={() => navigation.navigate('RoleSelection')}
          activeOpacity={0.7}
          style={{
            position: 'absolute',
            left: 14,
            top: insets.top + 12,
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: 'rgba(255,255,255,0.2)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#FFFFFF' }}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isRejected ? 'Application Rejected' : 'Verification Pending'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <RoleBannerCarousel
          target="DELIVERY_PENDING"
          containerMarginHorizontal={0}
          containerMarginTop={0}
          containerMarginBottom={10}
          borderRadius={14}
          aspectRatio={2.3}
        />
        <View style={[styles.statusCard, isRejected && styles.rejectedCard]}>
          <Text style={styles.statusEmoji}>{isRejected ? '❌' : '⏳'}</Text>
          <Text style={[styles.statusTitle, isRejected && { color: '#DC2626' }]}>
            {isRejected ? 'Application Rejected' : 'Your Application is Under Review'}
          </Text>
          <Text style={styles.statusSubtitle}>
            {isRejected
              ? (riderData?.rejectionReason || 'Your application was rejected by Admin. Please contact support or re-apply.')
              : 'Our verification team is reviewing your documents. You will be automatically redirected once approved.'}
          </Text>
        </View>

        <View style={styles.detailCard}>
          <Text style={styles.detailHeader}>Partner Details</Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Name</Text>
            <Text style={styles.detailValue}>{fullName}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Vehicle Type</Text>
            <Text style={styles.detailValue}>{vehicleType}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Vehicle Number</Text>
            <Text style={styles.detailValue}>{vehicleNumber}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Status</Text>
            <Text style={[styles.detailValue, { color: isRejected ? '#DC2626' : '#D97706', fontWeight: '800' }]}>
              {status}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.checkBtn}
          onPress={() => verifyAndNavigate(false)}
          disabled={checking}
          activeOpacity={0.85}
        >
          {checking ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.checkBtnText}>Check Approval Status</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.supportBtn}
          onPress={() => Linking.openURL('tel:9039978452').catch(() => {})}
          activeOpacity={0.85}
        >
          <Text style={styles.supportBtnText}>📞 Support Helpline: 9039978452</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
          <Text style={styles.logoutBtnText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    backgroundColor: '#0066FF',
    paddingBottom: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  scrollContent: { padding: 16, paddingBottom: 40, gap: 14 },
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rejectedCard: {
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  statusEmoji: { fontSize: 40, marginBottom: 8 },
  statusTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A', textAlign: 'center', marginBottom: 6 },
  statusSubtitle: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19 },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  detailHeader: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailLabel: { fontSize: 13, color: '#64748B', fontWeight: '600' },
  detailValue: { fontSize: 13, color: '#0F172A', fontWeight: '700' },
  checkBtn: {
    backgroundColor: '#0066FF',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  supportBtn: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  supportBtnText: { color: '#1D4ED8', fontSize: 13.5, fontWeight: '700' },
  logoutBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  logoutBtnText: { color: '#DC2626', fontSize: 14, fontWeight: '700' },
});

import React, { useContext, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeContext } from '../context/ThemeContext';
import api from '../services/api';

const DeleteAccountScreen = ({ navigation }: any) => {
  const { currentColors } = useContext(ThemeContext);
  const [step, setStep] = useState<'request' | 'confirm'>('request');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async () => {
    setLoading(true);
    try {
      const res = await api.post('auth/delete/request');
      if (res.data?.success) {
        setStep('confirm');
        Alert.alert(
          'Verification Requested',
          res.data?.verificationCode
            ? `Verification code: ${res.data.verificationCode}`
            : res.data?.message || 'Verification code sent to your registered device.'
        );
      } else {
        Alert.alert('Error', res.data?.message || 'Unable to start account deletion.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to request verification.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE') {
      Alert.alert('Confirmation Required', 'Please type DELETE in the confirmation box.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('auth/delete/confirm', {
        otp: otp.trim(),
        password: password.trim(),
        confirmationText: confirmText.trim().toUpperCase(),
      });
      if (res.data?.success) {
        await AsyncStorage.multiRemove(['userToken', 'authToken', 'userData', 'userRole', 'activeRole']);
        Alert.alert('Account Deleted', 'Your account has been deleted and personal data anonymized.');
        navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
      } else {
        Alert.alert('Failed', res.data?.message || 'Could not delete account.');
      }
    } catch (err: any) {
      Alert.alert('Failed', err?.response?.data?.message || 'Could not delete account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: currentColors.background }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0F172A' }}>←</Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: currentColors.text, marginBottom: 0 }]}>Delete Account</Text>
        </View>
        <View style={styles.warningBox}>
          <Text style={styles.warningTitle}>Permanent Action</Text>
          <Text style={styles.warningText}>
            Deleting your account removes your personal profile, address, KYC images, UPI ID, and signs you out of all devices. Financial/order ledger records are retained as required by law. Accounts with pending withdrawals cannot be deleted until settled.
          </Text>
        </View>

        {step === 'request' ? (
          <TouchableOpacity
            style={styles.dangerBtn}
            onPress={handleRequestCode}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>Request Account Deletion</Text>}
          </TouchableOpacity>
        ) : (
          <View style={styles.formBox}>
            <Text style={[styles.label, { color: currentColors.text }]}>Verification Code (if sent)</Text>
            <TextInput
              style={styles.input}
              placeholder="6-digit code"
              keyboardType="number-pad"
              value={otp}
              onChangeText={setOtp}
              maxLength={6}
            />

            <Text style={[styles.label, { color: currentColors.text }]}>Password (if set)</Text>
            <TextInput
              style={styles.input}
              placeholder="Account password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <Text style={[styles.label, { color: currentColors.text }]}>Type DELETE to confirm</Text>
            <TextInput
              style={styles.input}
              placeholder="DELETE"
              autoCapitalize="characters"
              value={confirmText}
              onChangeText={setConfirmText}
            />

            <TouchableOpacity
              style={styles.dangerBtn}
              onPress={handleConfirmDelete}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>Confirm Permanent Deletion</Text>}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, gap: 16 },
  title: { fontSize: 22, fontWeight: '800' },
  warningBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  warningTitle: { color: '#991B1B', fontWeight: '800', fontSize: 15 },
  warningText: { color: '#7F1D1D', fontSize: 13, lineHeight: 19 },
  formBox: { gap: 10 },
  label: { fontSize: 13, fontWeight: '700' },
  input: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#0F172A',
  },
  dangerBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  btnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
});

export default DeleteAccountScreen;

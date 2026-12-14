import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  StatusBar,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Image,
  ImageBackground,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';
import Icon from '../components/PngIcon';
import { fetchCurrentGpsPosition, reverseGeocodeCoords } from '../services/LocationAddressService';
import HindiTermsModal from '../components/HindiTermsModal';
import { LottieAnimation } from '../components/LottieAnimation';
import RoleBannerCarousel from '../components/RoleBannerCarousel';
import { resolveUploadUrl } from '../config/apiConfig';
import { IS_SINGLE_ROLE_APP } from '../config/appRole';
import { useKeyboardAutoAdjust } from '../hooks/useKeyboardAutoAdjust';

const { width, height } = Dimensions.get('window');

const CITY_HERO_BG = 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1200&auto=format&fit=crop&q=80';

export default function CustomerRegistrationScreen({ route, navigation }: any) {
  const { login } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);
  const {
    scrollViewRef: kbScrollViewRef,
    containerRef: kbContainerRef,
    extraBottomPadding,
    onContainerLayout: onKbContainerLayout,
    onScroll: onKbScroll,
    onTouchEnd: onKbTouchEnd,
  } = useKeyboardAutoAdjust(40);

  let socket: any = null;
  try {
    const sockCtx = useSocket();
    socket = sockCtx?.socket;
  } catch (_) {}

  const initialMode = route?.params?.initialMode;
  const [isLogin, setIsLogin] = useState(initialMode !== 'signup');

  // Input fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [usePasswordLogin, setUsePasswordLogin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Address & Location fields
  const [fullAddress, setFullAddress] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  // OTP Authentication State
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpTimer, setOtpTimer] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');

  // Terms Modal State
  const [termsModalVisible, setTermsModalVisible] = useState<boolean>(false);
  const [agreedToTerms, setAgreedToTerms] = useState<boolean>(false);

  // General Loading State
  const [loading, setLoading] = useState(false);

  // Dynamic Media & Animations from Admin Panel (CUSTOMER_SIGNUP)
  const [signupMedia, setSignupMedia] = useState<any>(null);
  const [mediaAspectRatio, setMediaAspectRatio] = useState<number>(2.78);

  // Dynamic Categories from Backend & Continuous Auto-Slide
  const [categoriesList, setCategoriesList] = useState<any[]>([]);
  const catScrollRef = useRef<ScrollView>(null);
  const scrollOffsetRef = useRef<number>(0);

  const DEFAULT_FALLBACK_CATS = [
    { id: 'food', name: 'Food', icon: '🍔', bg: '#FFEDD5' },
    { id: 'grocery', name: 'Grocery', icon: '🧺', bg: '#DCFCE7' },
    { id: 'fashion', name: 'Fashion', icon: '👕', bg: '#EDE9FE' },
    { id: 'beauty', name: 'Beauty', icon: '💄', bg: '#FCE7F3' },
    { id: 'kirana', name: 'Kirana', icon: '🏪', bg: '#FEF3C7' },
    { id: 'fast_delivery', name: 'Fast Delivery', icon: '🛵', bg: '#E0F2FE' },
  ];

  useEffect(() => {
    const raw = signupMedia?.imageUrl || signupMedia?.mediaUrl;
    if (!raw || signupMedia?.lottieUrl) return;
    const uri = resolveUploadUrl(raw);
    if (!uri) return;
    Image.getSize(uri, (w, h) => {
      if (w > 0 && h > 0) {
        setMediaAspectRatio(Math.max(1.6, Math.min(3.5, w / h)));
      }
    }, () => {});
  }, [signupMedia]);

  // Fetch CUSTOMER_SIGNUP media from Admin + Live Socket Listener
  useEffect(() => {
    let mounted = true;
    const fetchMedia = () => {
      api.get('/screen-media/CUSTOMER_SIGNUP')
        .then((res) => {
          if (!mounted) return;
          if (res.data?.success && res.data?.screen) {
            setSignupMedia(res.data.screen);
          }
        })
        .catch(() => {});
    };
    fetchMedia();

    if (socket) {
      const handleMediaUpdate = (data: any) => {
        if (!mounted || !data) return;
        const sid = String(data.screenId || '').toUpperCase();
        if (sid === 'CUSTOMER_SIGNUP' || sid === 'CUSTOMER_LOGIN') {
          setSignupMedia(data);
        }
      };
      socket.on('screen_media_updated', handleMediaUpdate);
      socket.on('screen_media_customer_signup', handleMediaUpdate);
      return () => {
        mounted = false;
        socket.off('screen_media_updated', handleMediaUpdate);
        socket.off('screen_media_customer_signup', handleMediaUpdate);
      };
    }
    return () => { mounted = false; };
  }, [socket]);

  // Fetch real categories from Backend /api/categories
  useEffect(() => {
    let mounted = true;
    api.get('/categories')
      .then((res) => {
        if (!mounted) return;
        const raw = res.data?.categories || (Array.isArray(res.data) ? res.data : []);
        if (raw && raw.length > 0) {
          // Strict: ONLY categories with genuine uploaded images (No dummy categories)
          const formatted = raw
            .filter((c: any) => c.isActive !== false && c.image && typeof c.image === 'string' && c.image.trim() !== '')
            .map((c: any) => ({
              id: c._id || c.id,
              name: c.name ? c.name.charAt(0).toUpperCase() + c.name.slice(1) : 'Item',
              image: c.image ? resolveUploadUrl(c.image) : null,
              icon:
                c.name?.toLowerCase().includes('food') ? '🍔' :
                c.name?.toLowerCase().includes('groc') ? '🧺' :
                c.name?.toLowerCase().includes('fash') ? '👕' :
                c.name?.toLowerCase().includes('veg') ? '🥦' :
                c.name?.toLowerCase().includes('beaut') ? '💄' :
                c.name?.toLowerCase().includes('kiran') ? '🏪' : '🛍️',
              bg: c.bgColor || '#F1F5F9',
            }));
          setCategoriesList(formatted);
        }
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  // Smooth Auto-Slide Categories Carousel
  useEffect(() => {
    const list = categoriesList.length > 0 ? categoriesList : DEFAULT_FALLBACK_CATS;
    if (list.length <= 1) return;

    const interval = setInterval(() => {
      if (!catScrollRef.current) return;
      const cardStep = 82;
      const maxScroll = list.length * cardStep - (width - 40);
      let nextOffset = scrollOffsetRef.current + cardStep;
      if (nextOffset > Math.max(0, maxScroll + 30)) {
        nextOffset = 0;
      }
      scrollOffsetRef.current = nextOffset;
      catScrollRef.current.scrollTo({ x: nextOffset, animated: true });
    }, 2200);

    return () => clearInterval(interval);
  }, [categoriesList]);

  useEffect(() => {
    if (route?.params?.initialMode === 'signup') {
      setIsLogin(false);
      setOtpSent(false);
      setOtp('');
    } else if (route?.params?.initialMode === 'login') {
      setIsLogin(true);
      setOtpSent(false);
      setOtp('');
    }
  }, [route?.params?.initialMode]);

  // Resend Timer Countdown
  useEffect(() => {
    let interval: any = null;
    if (otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [otpTimer]);

  // Check persistent session on mount
  useEffect(() => {
    const checkSession = async () => {
      try {
        const custToken = (await AsyncStorage.getItem('customerToken')) || (await AsyncStorage.getItem('userToken'));
        const custUserStr = await AsyncStorage.getItem('customerUser');
        const activeRole = await AsyncStorage.getItem('activeRole');
        if (custToken && activeRole === 'CUSTOMER') {
          navigation.replace('CustomerHomeScreen');
        }
      } catch (e) {}
    };
    checkSession();
  }, []);

  const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);

  // 1-Tap Real-Time GPS Detection & Reverse Geocoding
  const handleDetectGps = async () => {
    try {
      setDetectingGps(true);
      const pos = await fetchCurrentGpsPosition(false);
      if (pos) {
        setLatitude(pos.latitude);
        setLongitude(pos.longitude);
        const geo = await reverseGeocodeCoords(pos.latitude, pos.longitude);
        if (geo) {
          const formatted = geo.fullAddress || `${geo.area}, ${geo.city}`;
          setFullAddress(formatted);
          setCity(geo.city || 'Bhopal');
          setArea(geo.area || '');
          Alert.alert(
            'Location Detected ✅',
            `Area: ${geo.area || geo.city}\nAddress: ${formatted}\n\nAddress has been auto-filled!`
          );
        }
      } else {
        Alert.alert('GPS Notice', 'Could not detect device GPS. You can manually enter your address.');
      }
    } catch (e) {
      Alert.alert('GPS Notice', 'Unable to detect device GPS. You can manually enter your address.');
    } finally {
      setDetectingGps(false);
    }
  };

  // Send OTP to Mobile Number
  const handleSendOtp = async (purposeOverride?: 'login' | 'signup') => {
    if (!cleanPhone || cleanPhone.length !== 10) {
      Alert.alert('Invalid Mobile', 'Please enter a valid 10-digit mobile number.');
      return;
    }

    const purpose = purposeOverride || (isLogin ? 'login' : 'signup');

    if (purpose === 'signup') {
      if (!fullName.trim()) {
        Alert.alert('Required Field', 'Please enter your Full Name.');
        return;
      }
      if (!fullAddress.trim() && !latitude) {
        Alert.alert('Required Field', 'Please enter your Delivery Address or auto-detect GPS location.');
        return;
      }
      if (!agreedToTerms) {
        Alert.alert('Terms Agreement Required', 'Please accept Ride Hub Terms & Conditions to proceed.');
        return;
      }
    }

    try {
      setSendingOtp(true);
      const res = await api.post('/auth/otp/send', {
        phoneNumber: cleanPhone,
        purpose,
        role: 'customer',
      });

      if (res.data.success) {
        setOtpSent(true);
        setOtpTimer(45);
        Alert.alert('OTP Sent 📲', `A 6-digit verification code has been sent to +91 ${cleanPhone}.`);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to send OTP. Please try again.';
      if (err.response?.data?.notFound && isLogin) {
        Alert.alert('Account Not Found', 'No customer account found with this number. Please Sign Up to continue.', [
          {
            text: 'Sign Up',
            onPress: () => {
              setIsLogin(false);
              setOtpSent(false);
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]);
      } else if (err.response?.data?.alreadyRegistered && !isLogin) {
        Alert.alert('Already Registered', 'This mobile number is already registered. Please Login.', [
          {
            text: 'Login',
            onPress: () => {
              setIsLogin(true);
              setOtpSent(false);
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]);
      } else {
        Alert.alert('Notice', msg);
      }
    } finally {
      setSendingOtp(false);
    }
  };

  // Verify OTP and Login
  const handleVerifyOtpLogin = async () => {
    const cleanOtp = otp.trim();
    if (!cleanOtp || cleanOtp.length !== 6) {
      Alert.alert('Invalid OTP', 'Please enter the 6-digit OTP sent to your phone.');
      return;
    }

    try {
      setVerifyingOtp(true);
      const res = await api.post('/auth/otp/login', {
        phoneNumber: cleanPhone,
        otp: cleanOtp,
        role: 'customer',
      });

      if (res.data.success) {
        const { token, refreshToken, user } = res.data;

        await AsyncStorage.setItem('customerToken', token);
        await AsyncStorage.setItem('registeredCustomerId', user._id || user.id);
        await AsyncStorage.setItem('registeredCustomerName', user.name || user.username || 'Customer');
        await AsyncStorage.setItem('customerUser', JSON.stringify(user));
        await AsyncStorage.setItem('activeRole', 'CUSTOMER');
        await AsyncStorage.setItem('userToken', token);
        if (refreshToken) {
          await AsyncStorage.setItem('refreshToken', refreshToken);
        }

        await login(token, refreshToken || '', user);
        Alert.alert('Welcome Back! 🎉', `Logged in as ${user.name || 'Customer'}`);
        navigation.replace('CustomerHomeScreen');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Invalid or expired OTP. Please try again.';
      Alert.alert('Verification Failed', msg);
    } finally {
      setVerifyingOtp(false);
    }
  };

  // Direct Registration with Phone & Password (No OTP)
  const handleDirectRegister = async () => {
    const cleanName = fullName.trim();
    if (!cleanName) {
      Alert.alert('Required Field', 'Please enter your Full Name.');
      return;
    }
    if (!cleanPhone || cleanPhone.length !== 10) {
      Alert.alert('Invalid Number', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    const cleanPwd = password.trim();
    if (!cleanPwd || cleanPwd.length < 4) {
      Alert.alert('Password Required', 'Please create a password (minimum 4 characters).');
      return;
    }
    const cleanAddr = fullAddress.trim();
    if (!cleanAddr) {
      Alert.alert('Address Required', 'Please enter your delivery address or auto-detect via GPS.');
      return;
    }
    if (!agreedToTerms) {
      Alert.alert('Terms Agreement Required', 'Please accept Ride Hub Terms & Conditions to proceed.');
      return;
    }

    try {
      setLoading(true);
      let sendLat = latitude;
      let sendLon = longitude;
      if (!sendLat || !sendLon) {
        const freshGps = await fetchCurrentGpsPosition(false);
        if (freshGps?.latitude && freshGps?.longitude) {
          sendLat = freshGps.latitude;
          sendLon = freshGps.longitude;
        }
      }

      const regRes = await api.post('/auth/register', {
        name: cleanName,
        phoneNumber: cleanPhone,
        password: cleanPwd,
        role: 'customer',
        fullAddress: cleanAddr,
        city: city || 'Bhopal',
        area: area || '',
        latitude: sendLat || null,
        longitude: sendLon || null,
        termsConsent: {
          accepted: true,
          version: '1.0',
          signedName: cleanName,
          acceptedAt: new Date(),
        },
      });

      if (regRes.data.success) {
        const { token, refreshToken, user } = regRes.data;

        await AsyncStorage.setItem('customerToken', token);
        await AsyncStorage.setItem('registeredCustomerId', user._id || user.id);
        await AsyncStorage.setItem('registeredCustomerName', user.name || user.username || cleanName);
        await AsyncStorage.setItem('customerUser', JSON.stringify(user));
        await AsyncStorage.setItem('activeRole', 'CUSTOMER');
        await AsyncStorage.setItem('userToken', token);
        if (refreshToken) {
          await AsyncStorage.setItem('refreshToken', refreshToken);
        }

        await login(token, refreshToken || '', user);
        Alert.alert('Welcome to Ride Hub! 🎉', 'Your customer account has been created successfully!');
        navigation.replace('CustomerHomeScreen');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Registration failed. Please try again.';
      Alert.alert('Registration Error', msg);
    } finally {
      setLoading(false);
    }
  };

  // Fallback Password Login
  const handlePasswordLogin = async () => {
    if (!cleanPhone || cleanPhone.length !== 10) {
      Alert.alert('Invalid Number', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    const cleanPwd = password.trim();
    if (!cleanPwd) {
      Alert.alert('Password Required', 'Please enter your password.');
      return;
    }

    try {
      setLoading(true);
      const res = await api.post('/auth/login', {
        phoneNumber: cleanPhone,
        password: cleanPwd,
        role: 'customer',
      });

      if (res.data.success) {
        const { token, refreshToken, user } = res.data;

        await AsyncStorage.setItem('customerToken', token);
        await AsyncStorage.setItem('registeredCustomerId', user._id || user.id);
        await AsyncStorage.setItem('registeredCustomerName', user.name || user.username || 'Customer');
        await AsyncStorage.setItem('customerUser', JSON.stringify(user));
        await AsyncStorage.setItem('activeRole', 'CUSTOMER');
        await AsyncStorage.setItem('userToken', token);
        if (refreshToken) {
          await AsyncStorage.setItem('refreshToken', refreshToken);
        }

        await login(token, refreshToken || '', user);
        navigation.replace('CustomerHomeScreen');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Login failed. Please check your mobile number and password.';
      Alert.alert('Login Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleHelpSupportPress = () => {
    Alert.alert(
      'Help / Support',
      'Contact Number: 9039978452',
      [
        { text: 'Call 9039978452', onPress: () => Linking.openURL('tel:9039978452').catch(() => {}) },
        { text: 'Close', style: 'cancel' },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar hidden={false} translucent={false} barStyle="light-content" backgroundColor="#0066FF" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
      >
        <View ref={kbContainerRef} onLayout={onKbContainerLayout} style={{ flex: 1 }}>
          <ScrollView
            ref={kbScrollViewRef}
            style={styles.scrollContainer}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: extraBottomPadding }]}
            bounces={true}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onScroll={onKbScroll}
            scrollEventThrottle={16}
            onTouchEnd={onKbTouchEnd}
          >
          {/* Top Hero Header with Real-Time Dynamic Admin Banner / Animation */}
          <View style={styles.topHeaderContainer}>
            {signupMedia && signupMedia.isActive && (signupMedia.lottieUrl || signupMedia.imageUrl || signupMedia.mediaUrl) ? (
              <View style={styles.animationLiveContainer}>
                {signupMedia.lottieUrl ? (
                  <LottieAnimation
                    source={{ uri: resolveUploadUrl(signupMedia.lottieUrl) }}
                    height={90}
                    speed={signupMedia.lottieConfig?.speed || 1.0}
                    loop={signupMedia.lottieConfig?.loop !== false}
                    autoplay={true}
                  />
                ) : (
                  <Image
                    source={{ uri: resolveUploadUrl(signupMedia.imageUrl || signupMedia.mediaUrl) }}
                    style={[styles.animationLiveImage, { aspectRatio: mediaAspectRatio }]}
                    resizeMode="cover"
                  />
                )}
              </View>
            ) : (
              <RoleBannerCarousel
                target="CUSTOMER_SIGNUP"
                aspectRatio={2.78}
                borderRadius={14}
                resizeMode="cover"
                containerMarginHorizontal={14}
                containerMarginTop={0}
                containerMarginBottom={0}
              />
            )}
          </View>

          {/* Main Card */}
          <View style={styles.bottomSection}>
            <Text style={styles.headline}>
              India's <Text style={styles.headlineBlue}>#1</Text> Multi Vendor App
            </Text>
            <Text style={styles.subHeadline}>
              Food, Grocery, Fashion, Pharmacy & Fast Delivery
            </Text>

            {/* Horizontal Multi-Vendor Category Strip - Dynamic & Auto-Sliding (Real Images Only) */}
            {categoriesList.length > 0 && (
              <View style={styles.categoriesOuterWrap}>
                <ScrollView
                  ref={catScrollRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.customerCatsRow}
                >
                  {categoriesList.map((c) => (
                    <View key={String(c.id)} style={[styles.customerCatCard, { backgroundColor: c.bg || '#F8FAFC' }]}>
                      {c.image ? (
                        <Image source={{ uri: c.image }} style={styles.customerCatImg} resizeMode="contain" />
                      ) : (
                        <Text style={styles.customerCatIcon}>{c.icon || '🛍️'}</Text>
                      )}
                      <Text style={styles.customerCatName} numberOfLines={1}>{c.name}</Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {isLogin ? (
              /* ── 1. CUSTOMER LOGIN WITH MOBILE OTP ── */
              <View style={styles.authCardContainer}>
                <View style={styles.titleSupportRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    {(!IS_SINGLE_ROLE_APP || navigation.canGoBack()) && (
                      <TouchableOpacity
                        onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('RoleSelection'))}
                        activeOpacity={0.7}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E2E8F0' }}
                      >
                        <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A' }}>←</Text>
                      </TouchableOpacity>
                    )}
                    <Text style={styles.formSectionTitle}>Customer Login</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.helpSupportBtn}
                    onPress={handleHelpSupportPress}
                    activeOpacity={0.75}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="help-circle-outline" size={16} color="#0066FF" />
                    <Text style={styles.helpSupportText}>Help / Support</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.formSectionSub}>
                  Log in with your mobile number and password
                </Text>

                {/* Mobile Number Input */}
                <View style={[styles.inputContainer, { marginBottom: 10 }]}>
                  <View style={[styles.countryCodeBox, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                    <Image source={require('../assets/icons/auth_mobile.png')} style={{ width: 18, height: 18, borderRadius: 5 }} />
                    <Text style={styles.countryCodeText}>+91</Text>
                  </View>
                  <TextInput
                    style={styles.input}
                    placeholder="10-digit Mobile Number"
                    placeholderTextColor="#9CA3AF"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    maxLength={10}
                  />
                </View>

                {/* Password Input */}
                <View style={[styles.inputContainer, { marginBottom: 6 }]}>
                  <TextInput
                    style={styles.input}
                    placeholder="Password"
                    placeholderTextColor="#9CA3AF"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 8 }}>
                    <Icon name={showPassword ? 'eye-outline' : 'eye-off-outline'} size={18} color="#475569" />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={handlePasswordLogin}
                  disabled={loading}
                  activeOpacity={0.88}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Sign In ➔</Text>
                  )}
                </TouchableOpacity>

                {/* Switch to Signup */}
                <View style={styles.toggleRow}>
                  <Text style={{ color: '#64748B', fontSize: 13 }}>Don't have an account? </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setIsLogin(false);
                    }}
                  >
                    <Text style={styles.toggleLink}>Register New Account</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              /* ── 2. CUSTOMER SIGN UP WITH OTP ── */
              <View style={styles.authCardContainer}>
                <View style={styles.titleSupportRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    {(!IS_SINGLE_ROLE_APP || navigation.canGoBack()) && (
                      <TouchableOpacity
                        onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('RoleSelection'))}
                        activeOpacity={0.7}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E2E8F0' }}
                      >
                        <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A' }}>←</Text>
                      </TouchableOpacity>
                    )}
                    <Text style={styles.formSectionTitle}>Customer Registration</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.helpSupportBtn}
                    onPress={handleHelpSupportPress}
                    activeOpacity={0.75}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="help-circle-outline" size={16} color="#0066FF" />
                    <Text style={styles.helpSupportText}>Help / Support</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.formSectionSub}>
                  Create your profile to order food, groceries, rides & more
                </Text>

                {/* Full Name Input */}
                <View style={[styles.inputContainer, { marginBottom: 7 }]}>
                  <Image source={require('../assets/icons/auth_user.png')} style={{ width: 20, height: 20, borderRadius: 5, marginLeft: 4, marginRight: 8 }} />
                  <TextInput
                    style={styles.input}
                    placeholder="Full Name *"
                    placeholderTextColor="#9CA3AF"
                    value={fullName}
                    onChangeText={setFullName}
                    autoCapitalize="words"
                    editable={!otpSent}
                  />
                </View>

                {/* Mobile Number Input */}
                <View style={[styles.inputContainer, { marginBottom: 7 }]}>
                  <View style={[styles.countryCodeBox, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                    <Image source={require('../assets/icons/auth_mobile.png')} style={{ width: 18, height: 18, borderRadius: 5 }} />
                    <Text style={styles.countryCodeText}>+91</Text>
                  </View>
                  <TextInput
                    style={styles.input}
                    placeholder="10-digit Mobile Number *"
                    placeholderTextColor="#9CA3AF"
                    value={phone}
                    onChangeText={(txt) => {
                      setPhone(txt);
                      if (otpSent) setOtpSent(false);
                    }}
                    keyboardType="phone-pad"
                    maxLength={10}
                    editable={!otpSent}
                  />
                </View>

                {/* Delivery Location & Address (1-Tap GPS Auto-Detect) */}
                <View style={{ marginBottom: 7 }}>
                  <TouchableOpacity
                    style={styles.gpsAutoBtn}
                    onPress={handleDetectGps}
                    disabled={detectingGps || otpSent}
                    activeOpacity={0.8}
                  >
                    {detectingGps ? (
                      <ActivityIndicator size="small" color="#0066FF" />
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        <Image source={require('../assets/icons/auth_gps.png')} style={{ width: 18, height: 18, borderRadius: 5 }} />
                        <Text style={styles.gpsAutoBtnText}>
                          {latitude ? 'Location Detected (Tap to update)' : 'Auto-Detect Delivery Location (GPS)'}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>

                  {(area || city) ? (
                    <View style={styles.detectedAreaBanner}>
                      <Text style={styles.detectedAreaText}>
                        {`✓ Detected Area: ${area ? area + ', ' : ''}${city}`}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Full Address Input */}
                <View style={[styles.inputContainer, { marginBottom: 8 }]}>
                  <Image source={require('../assets/icons/auth_address.png')} style={{ width: 20, height: 20, borderRadius: 5, marginLeft: 4, marginRight: 8 }} />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Delivery Address / House No, Street, Landmark *"
                    placeholderTextColor="#9CA3AF"
                    value={fullAddress}
                    onChangeText={setFullAddress}
                    editable={!otpSent}
                  />
                </View>

                {/* Password Input */}
                <View style={[styles.inputContainer, { marginBottom: 7 }]}>
                  <TextInput
                    style={styles.input}
                    placeholder="Create Password (min 4 chars) *"
                    placeholderTextColor="#9CA3AF"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 8 }}>
                    <Icon name={showPassword ? 'eye-outline' : 'eye-off-outline'} size={18} color="#475569" />
                  </TouchableOpacity>
                </View>

                {/* Terms Agreement Checkbox */}
                <View style={styles.termsBox}>
                  <TouchableOpacity
                    style={styles.termsCheckRow}
                    activeOpacity={0.8}
                    onPress={() => setAgreedToTerms(!agreedToTerms)}
                  >
                    <View style={[styles.termsBoxCheck, agreedToTerms && styles.termsBoxCheckActive]}>
                      {agreedToTerms && <Text style={styles.termsBoxCheckmark}>✓</Text>}
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.termsBoxText}>
                        I agree to Ride Hub{' '}
                        <Text style={styles.termsBoxLink} onPress={() => setTermsModalVisible(true)}>
                          Terms & Conditions
                        </Text>
                        {' '}and{' '}
                        <Text style={styles.termsBoxLink} onPress={() => navigation.navigate('Privacy', { role: 'CUSTOMER' })}>
                          Privacy Policy
                        </Text>
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Register Button (Direct Phone + Password, No OTP) */}
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={handleDirectRegister}
                  disabled={loading}
                  activeOpacity={0.88}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Create Account ➔</Text>
                  )}
                </TouchableOpacity>

                {/* Toggle to Login */}
                <View style={styles.toggleRow}>
                  <Text style={{ color: '#64748B', fontSize: 13 }}>Already have an account? </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setIsLogin(true);
                    }}
                  >
                    <Text style={styles.toggleLink}>Login with Password</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

          </View>
        </ScrollView>
        </View>
      </KeyboardAvoidingView>

      {/* Terms & Conditions Modal */}
      <HindiTermsModal
        visible={termsModalVisible}
        onClose={() => setTermsModalVisible(false)}
        role="customer"
        onAccept={() => {
          setAgreedToTerms(true);
          setTermsModalVisible(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0066FF',
  },
  scrollContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: '#F8FAFC',
  },
  topHeaderContainer: {
    paddingTop: Platform.OS === 'ios' ? 6 : 10,
    paddingHorizontal: 0,
    paddingBottom: 10,
    backgroundColor: '#0066FF',
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  topLogoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bhopalPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bhopalPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  animationDashedCard: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.7)',
    borderStyle: 'dashed',
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  animationLiveContainer: {
    marginHorizontal: 14,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
  },
  animationLiveImage: {
    width: '100%',
    height: undefined,
    borderRadius: 14,
  },
  clapperIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  animationDashedTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 1,
  },
  animationDashedSub: {
    color: '#1E293B',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  heroBackground: {
    width: '100%',
    height: 160,
  },
  heroOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 50, 150, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandHeroContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  citySilhouetteBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 6,
  },
  buildingBar: {
    width: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
    marginHorizontal: 1.5,
  },
  speedArrowBadge: {
    backgroundColor: '#00E5FF',
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  speedArrowText: {
    color: '#003366',
    fontWeight: '900',
    fontSize: 14,
  },
  pinDotBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDotText: {
    fontSize: 12,
  },
  logoTextWrap: {
    flexDirection: 'row',
  },
  rideHubLogoText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  hubLogoText: {
    color: '#00E5FF',
  },
  bottomSection: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: 0,
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 18,
    flexGrow: 1,
  },
  headline: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  headlineBlue: {
    color: '#0066FF',
  },
  subHeadline: {
    fontSize: 11.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 8,
  },
  tabToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 10,
  },
  tabToggleBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabToggleBtnActive: {
    backgroundColor: '#0066FF',
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  tabToggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabToggleTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  authCardContainer: {
    backgroundColor: '#FFFFFF',
  },
  titleSupportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  helpSupportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  helpSupportText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0066FF',
  },
  formSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  formSectionSub: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
  },
  countryCodeBox: {
    paddingRight: 8,
    borderRightWidth: 1,
    borderRightColor: '#CBD5E1',
    marginRight: 8,
  },
  countryCodeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
  },
  editPhoneBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  editPhoneBtnText: {
    fontSize: 12,
    color: '#0066FF',
    fontWeight: '700',
  },
  otpSection: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  otpInputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E40AF',
    marginBottom: 8,
    textAlign: 'center',
  },
  otpInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#0066FF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 8,
    textAlign: 'center',
    height: 46,
    color: '#0F172A',
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  timerText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  resendLinkText: {
    fontSize: 13,
    color: '#0066FF',
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: '#0066FF',
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  switchAuthTypeBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  switchAuthTypeText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  toggleLink: {
    color: '#0066FF',
    fontWeight: '700',
    fontSize: 14,
  },
  gpsAutoBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsAutoBtnText: {
    color: '#0066FF',
    fontWeight: '700',
    fontSize: 11.5,
  },
  detectedAreaBanner: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 6,
  },
  detectedAreaText: {
    fontSize: 12,
    color: '#166534',
    fontWeight: '600',
  },
  termsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 8,
    marginBottom: 7,
  },
  termsCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  termsBoxCheck: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  termsBoxCheckActive: {
    backgroundColor: '#0066FF',
    borderColor: '#0066FF',
  },
  termsBoxCheckmark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  termsBoxText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
  },
  termsBoxLink: {
    color: '#0066FF',
    fontWeight: '700',
  },
  footerWrap: {
    marginTop: 30,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  footerNoteText: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 8,
  },
  footerLinkBold: {
    color: '#475569',
    fontWeight: '600',
  },
  footerLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerLinkBlue: {
    fontSize: 11,
    color: '#0066FF',
    fontWeight: '600',
  },
  footerDot: {
    fontSize: 11,
    color: '#94A3B8',
    marginHorizontal: 6,
  },
  categoriesOuterWrap: {
    marginTop: 2,
    marginBottom: 8,
    paddingVertical: 1,
  },
  customerCatsRow: {
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  customerCatCard: {
    width: 60,
    height: 58,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  customerCatImg: {
    width: 30,
    height: 30,
    borderRadius: 6,
    marginBottom: 2,
  },
  customerCatIcon: {
    fontSize: 20,
    marginBottom: 2,
  },
  customerCatName: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
  },
});

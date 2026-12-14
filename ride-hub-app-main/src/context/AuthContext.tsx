import React, { createContext, useState, useEffect, ReactNode, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { navigationRef } from '../services/NavigationService';
import api, { clearApiCachedAuth } from '../services/api';
import { ThemeContext } from './ThemeContext';
import { rideStore } from '../services/rideStore';
import { CartService } from '../services/CartService';
import { APP_ROLE, IS_SINGLE_ROLE_APP, getRoleLoginRoute } from '../config/appRole';

export interface User {
  _id?: string;
  id?: string;
  email?: string;
  username?: string;
  name?: string;
  fullName?: string;
  role?: string;
  phone?: string;
  phoneNumber?: string;
  photos?: any[];
  location?: any;
  fullAddress?: string;
  address?: string;
  categoryName?: string;
  businessCategoryName?: string;
  isOnline?: boolean;
  restaurant_status?: string;
  partnerId?: string;
  partnerType?: 'RESTAURANT' | 'BEAUTY' | 'FASHION' | 'GROCERY' | 'VEGETABLES' | 'TOYS' | 'SERVICES' | 'OTHER' | string;
  businessType?: string;
  businessId?: string;
  restaurantId?: string;
  profilePicture?: string;
  isProfileComplete?: boolean;
  theme?: 'light' | 'dark';
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  approvalStatus?: string;
  [key: string]: any;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (token: string, refreshToken: string, userData: User) => Promise<void>;
  logout: (targetRole?: 'CUSTOMER' | 'SUPPLIER' | 'DELIVERY' | 'ALL') => Promise<void>;
  updateUser: (userData: Partial<User>) => void;
  switchTestRole?: (role: 'CUSTOMER' | 'RESTAURANT' | 'DELIVERY', targetUser: User, token: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: async () => {},
  logout: async () => {},
  updateUser: () => {},
  switchTestRole: async () => {},
});

const normalizeStoredRole = (role?: string | null) => {
  const normalized = String(role || '').trim().toUpperCase();
  if (['DELIVERY', 'RIDER', 'DELIVERY_PARTNER', 'PROVIDER'].includes(normalized)) return 'DELIVERY';
  if (['SUPPLIER', 'RESTAURANT', 'SELLER_PARTNER'].includes(normalized)) return 'SUPPLIER';
  if (['CUSTOMER', 'USER'].includes(normalized)) return 'CUSTOMER';
  return '';
};

const userMatchesRole = (user: User | null | undefined, role: string) => {
  const userRole = normalizeStoredRole(user?.role);
  return Boolean(user && userRole && userRole === role);
};

const sanitizeUserForIsolatedRole = (user: User, role: 'CUSTOMER' | 'SUPPLIER' | 'DELIVERY'): User => {
  if (!user || typeof user !== 'object') return user;
  if (role === 'DELIVERY') {
    const clean: User = { ...user };
    delete clean.restaurantName;
    delete clean.restaurantId;
    delete clean.supplierId;
    delete clean.partnerType;
    delete clean.businessType;
    delete clean.business_type;
    delete clean.businessCategoryName;
    delete clean.businessCategoryId;
    delete clean.businessAddress;
    delete clean.businessLocation;
    delete clean.businessLatitude;
    delete clean.businessLongitude;
    delete clean.restaurant_status;
    delete clean.permanentStoreLocation;
    delete clean.storePhotos;
    delete clean.supplierPhotos;
    delete clean.supplierLottieAnimation;
    delete clean.categoryName;
    return clean;
  }
  if (role === 'CUSTOMER') {
    const clean: User = { ...user };
    delete clean.restaurantName;
    delete clean.restaurantId;
    delete clean.supplierId;
    delete clean.partnerId;
    delete clean.partnerType;
    delete clean.businessType;
    delete clean.business_type;
    delete clean.businessCategoryName;
    delete clean.businessCategoryId;
    delete clean.businessAddress;
    delete clean.businessLocation;
    delete clean.businessLatitude;
    delete clean.businessLongitude;
    delete clean.restaurant_status;
    delete clean.rider_status;
    delete clean.permanentStoreLocation;
    return clean;
  }
  return { ...user };
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { setTheme } = useContext(ThemeContext);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const activeRoleRaw = IS_SINGLE_ROLE_APP ? APP_ROLE : await AsyncStorage.getItem('activeRole');
        const activeRole = normalizeStoredRole(activeRoleRaw);
        const delivTok = await AsyncStorage.getItem('deliveryToken');
        const suppTok = await AsyncStorage.getItem('supplierToken');
        const custTok = await AsyncStorage.getItem('customerToken');
        const globalTok = await AsyncStorage.getItem('userToken');

        const cachedDeliv = (await AsyncStorage.getItem('deliveryUser')) || (await AsyncStorage.getItem('rider_data'));
        const cachedSupp = (await AsyncStorage.getItem('supplierUser')) || (await AsyncStorage.getItem('supplier_data'));
        const cachedCust = (await AsyncStorage.getItem('customerUser')) || (await AsyncStorage.getItem('customer_data'));

        const parseCachedUser = (raw: string | null): User | null => {
          if (!raw) return null;
          try {
            return JSON.parse(raw);
          } catch {
            return null;
          }
        };

        let resolvedToken: string | null = null;

        if (activeRole === 'DELIVERY' && (delivTok || cachedDeliv)) {
          resolvedToken = delivTok;
          if (resolvedToken) {
            await AsyncStorage.setItem('userToken', resolvedToken);
          } else {
            await AsyncStorage.removeItem('userToken');
          }
          await AsyncStorage.setItem('activeRole', 'DELIVERY');
          if (cachedDeliv) {
            try {
              const cachedUser = JSON.parse(cachedDeliv);
              if (userMatchesRole(cachedUser, 'DELIVERY')) {
                setUser(sanitizeUserForIsolatedRole(cachedUser, 'DELIVERY'));
              } else {
                await AsyncStorage.multiRemove(['deliveryUser', 'rider_data']);
              }
            } catch (e) {
              await AsyncStorage.multiRemove(['deliveryUser', 'rider_data']);
            }
          }
        } else if (activeRole === 'SUPPLIER' && (suppTok || cachedSupp)) {
          resolvedToken = suppTok;
          if (resolvedToken) {
            await AsyncStorage.setItem('userToken', resolvedToken);
          } else {
            await AsyncStorage.removeItem('userToken');
          }
          if (cachedSupp) {
            try {
              const cachedUser = JSON.parse(cachedSupp);
              if (userMatchesRole(cachedUser, 'SUPPLIER')) setUser(cachedUser);
              else await AsyncStorage.multiRemove(['supplierUser', 'supplier_data']);
            } catch (e) {
              await AsyncStorage.multiRemove(['supplierUser', 'supplier_data']);
            }
          }
        } else if (activeRole === 'CUSTOMER' && (custTok || cachedCust)) {
          resolvedToken = custTok;
          if (resolvedToken) {
            await AsyncStorage.setItem('userToken', resolvedToken);
          } else {
            await AsyncStorage.removeItem('userToken');
          }
          if (cachedCust) {
            try {
              const u = JSON.parse(cachedCust);
              if (userMatchesRole(u, 'CUSTOMER')) {
                setUser(sanitizeUserForIsolatedRole(u, 'CUSTOMER'));
                CartService.setUserId(u._id || u.id);
              } else {
                await AsyncStorage.multiRemove(['customerUser', 'customer_data']);
              }
            } catch (e) {
              await AsyncStorage.multiRemove(['customerUser', 'customer_data']);
            }
          }
        } else if (activeRole) {
          resolvedToken = null;
          await AsyncStorage.removeItem('userToken');
          setUser(null);
        } else {
          // Fallback priority when activeRole wasn't set
          const parsedDeliv = parseCachedUser(cachedDeliv);
          const parsedCust = parseCachedUser(cachedCust);
          const parsedSupp = parseCachedUser(cachedSupp);
          if (delivTok && userMatchesRole(parsedDeliv, 'DELIVERY')) {
            resolvedToken = delivTok;
            await AsyncStorage.setItem('activeRole', 'DELIVERY');
            await AsyncStorage.setItem('userToken', delivTok);
            setUser(parsedDeliv);
          } else if (custTok && userMatchesRole(parsedCust, 'CUSTOMER')) {
            resolvedToken = custTok;
            await AsyncStorage.setItem('activeRole', 'CUSTOMER');
            await AsyncStorage.setItem('userToken', custTok);
            setUser(parsedCust);
            CartService.setUserId(String(parsedCust?._id || parsedCust?.id || 'guest'));
          } else if (suppTok && userMatchesRole(parsedSupp, 'SUPPLIER')) {
            resolvedToken = suppTok;
            await AsyncStorage.setItem('activeRole', 'SUPPLIER');
            await AsyncStorage.setItem('userToken', suppTok);
            setUser(parsedSupp);
          } else {
            resolvedToken = null;
            if (globalTok) await AsyncStorage.removeItem('userToken');
          }
        }

        clearApiCachedAuth();

        if (resolvedToken) {
          // Non-blocking background revalidation with /auth/me (preserving cached offline/lifetime session)
          api.get('/auth/me').then(async (res) => {
            if (res.data?.success && res.data?.user) {
              const uRole = (res.data.user.role || '').toLowerCase();
              const currentActive = normalizeStoredRole(await AsyncStorage.getItem('activeRole'));
              const roleMatches = userMatchesRole(res.data.user, currentActive);
              if (!roleMatches) return;
              const sanitizedResUser = currentActive === 'DELIVERY'
                ? sanitizeUserForIsolatedRole(res.data.user, 'DELIVERY')
                : currentActive === 'CUSTOMER'
                  ? sanitizeUserForIsolatedRole(res.data.user, 'CUSTOMER')
                  : res.data.user;
              setUser(sanitizedResUser);
              if (uRole === 'supplier' || uRole === 'seller_partner') {
                await AsyncStorage.setItem('supplierUser', JSON.stringify(sanitizedResUser));
                await AsyncStorage.setItem('supplier_data', JSON.stringify(sanitizedResUser));
              } else if (['rider', 'delivery', 'delivery_partner', 'provider'].includes(uRole)) {
                await AsyncStorage.setItem('deliveryUser', JSON.stringify(sanitizedResUser));
                await AsyncStorage.setItem('rider_data', JSON.stringify(sanitizedResUser));
              } else if (uRole === 'customer') {
                await AsyncStorage.setItem('customerUser', JSON.stringify(sanitizedResUser));
                await AsyncStorage.setItem('customer_data', JSON.stringify(sanitizedResUser));
                CartService.setUserId(sanitizedResUser._id || sanitizedResUser.id);
              }
              if (res.data.user.theme) {
                setTheme(res.data.user.theme);
                await AsyncStorage.setItem('appTheme', res.data.user.theme);
              }
            }
          }).catch((apiErr: any) => {
            // NEVER logout on network errors, timeouts, or 401/offline states
            console.log('[AuthContext] Background token revalidation preserved:', apiErr?.message || 'Cached');
          });
        }
      } catch (error) {
        console.log('Failed to load user session', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadUser();
  }, []);

  const login = async (token: string, refreshToken: string, userData: User) => {
    clearApiCachedAuth();
    // Clear global & stale caches so Customer/Supplier/Rider state never leaks across sessions
    try {
      const FastStorage = require('../services/FastStorage').default;
      if (FastStorage?.clearUserSession) FastStorage.clearUserSession().catch(() => {});
    } catch (_) {}
    try {
      const { clearAllLocationMemoryCaches } = require('../services/LocationAddressService');
      if (clearAllLocationMemoryCaches) clearAllLocationMemoryCaches();
    } catch (_) {}
    await AsyncStorage.removeItem('userData').catch(() => {});

    const role = (userData.role || '').toLowerCase();
    const newId = String((userData as any)?._id || (userData as any)?.id || '');
    let isolatedUserData = userData;
    if (role === 'supplier' || role === 'seller_partner') {
      isolatedUserData = sanitizeUserForIsolatedRole(userData, 'SUPPLIER');
      try {
        const oldSuppRaw = await AsyncStorage.getItem('supplierUser');
        const oldSuppId = oldSuppRaw ? String(JSON.parse(oldSuppRaw)?._id || JSON.parse(oldSuppRaw)?.id || '') : '';
        if (oldSuppId && newId && oldSuppId !== newId) {
          const { clearSupplierLocationCache } = require('../services/LocationAddressService');
          await clearSupplierLocationCache();
        }
      } catch (_) {}
      await AsyncStorage.setItem('supplierToken', token);
      if (refreshToken) await AsyncStorage.setItem('supplierRefreshToken', refreshToken);
      await AsyncStorage.setItem('supplierUser', JSON.stringify(isolatedUserData));
      await AsyncStorage.setItem('supplier_data', JSON.stringify(isolatedUserData));
      await AsyncStorage.setItem('registeredSupplierId', newId);
      await AsyncStorage.setItem('activeRole', 'SUPPLIER');
      CartService.setUserId('guest');
    } else if (['rider', 'delivery', 'delivery_partner', 'provider'].includes(role)) {
      isolatedUserData = sanitizeUserForIsolatedRole(userData, 'DELIVERY');
      try {
        const oldDelivRaw = await AsyncStorage.getItem('deliveryUser');
        const oldDelivId = oldDelivRaw ? String(JSON.parse(oldDelivRaw)?._id || JSON.parse(oldDelivRaw)?.id || '') : '';
        if (oldDelivId && newId && oldDelivId !== newId) {
          const { clearRiderLocationCache } = require('../services/LocationAddressService');
          await clearRiderLocationCache();
        }
      } catch (_) {}
      await AsyncStorage.setItem('deliveryToken', token);
      if (refreshToken) await AsyncStorage.setItem('deliveryRefreshToken', refreshToken);
      await AsyncStorage.setItem('deliveryUser', JSON.stringify(isolatedUserData));
      await AsyncStorage.setItem('rider_data', JSON.stringify(isolatedUserData));
      await AsyncStorage.setItem('activeRole', 'DELIVERY');
      CartService.setUserId('guest');
    } else {
      isolatedUserData = sanitizeUserForIsolatedRole(userData, 'CUSTOMER');
      try {
        const oldCustRaw = await AsyncStorage.getItem('customerUser');
        const oldCustId = oldCustRaw ? String(JSON.parse(oldCustRaw)?._id || JSON.parse(oldCustRaw)?.id || '') : '';
        if (oldCustId && newId && oldCustId !== newId) {
          const { clearCustomerAddressCache } = require('../services/LocationAddressService');
          await clearCustomerAddressCache();
        }
      } catch (_) {}
      await AsyncStorage.setItem('customerToken', token);
      if (refreshToken) await AsyncStorage.setItem('customerRefreshToken', refreshToken);
      await AsyncStorage.setItem('customerUser', JSON.stringify(isolatedUserData));
      await AsyncStorage.setItem('customer_data', JSON.stringify(isolatedUserData));
      await AsyncStorage.setItem('registeredCustomerId', newId);
      await AsyncStorage.setItem('registeredCustomerName', String((isolatedUserData as any)?.name || 'Customer'));
      await AsyncStorage.setItem('activeRole', 'CUSTOMER');
      CartService.setUserId(isolatedUserData._id || (isolatedUserData as any).id);
    }

    await AsyncStorage.setItem('userToken', token);
    if (refreshToken) {
      await AsyncStorage.setItem('refreshToken', refreshToken);
    }
    clearApiCachedAuth();
    setUser(isolatedUserData);
    try {
      rideStore.clearRide();
    } catch (e) {}
    if (userData.theme) {
      setTheme(userData.theme);
      await AsyncStorage.setItem('appTheme', userData.theme);
    }
  };

  const logout = async (targetRoleParam?: 'CUSTOMER' | 'SUPPLIER' | 'DELIVERY' | 'ALL') => {
    try {
      // 1. Identify which role is logging out
      const activeRole = await AsyncStorage.getItem('activeRole');
      let targetRole = targetRoleParam;

      if (!targetRole) {
        if (IS_SINGLE_ROLE_APP) {
          targetRole = APP_ROLE as 'CUSTOMER' | 'SUPPLIER' | 'DELIVERY';
        } else if (activeRole === 'SUPPLIER' || user?.role === 'supplier' || user?.role === 'seller_partner') {
          targetRole = 'SUPPLIER';
        } else if (activeRole === 'DELIVERY' || user?.role === 'rider' || user?.role === 'delivery_partner' || user?.role === 'provider') {
          targetRole = 'DELIVERY';
        } else {
          targetRole = 'CUSTOMER';
        }
      }

      console.log(`[AuthContext] Logging out targetRole: ${targetRole} (current activeRole: ${activeRole})`);

      // 2. Safely notify backend without invalidating other devices
      try {
        await api.post('/auth/logout');
      } catch (err) {
        console.log('[Logout] Backend notification ignored/offline:', err);
      }

      // 3. Clear in-memory API token cache
      clearApiCachedAuth();

      // 4. Clear role-specific local cache
      if (targetRole === 'ALL') {
        await AsyncStorage.multiRemove([
          'userToken',
          'refreshToken',
          'customerToken',
          'supplierToken',
          'deliveryToken',
          'activeRole',
          'userData',
          'customerUser',
          'supplierUser',
          'deliveryUser',
          'customer_data',
          'supplier_data',
          'rider_data',
          'registeredCustomerId',
          'registeredCustomerName',
          'registeredSupplierId',
          'registeredSupplierName',
          'active_food_booking_id',
          '@cached_role_banners_USER',
          '@cached_role_banners_SUPPLIER',
          '@cached_role_banners_RIDER',
          '@prod_cache_restaurants_v4',
          '@prod_cache_dishes_v4',
        ]);
      } else if (targetRole === 'SUPPLIER') {
        await AsyncStorage.multiRemove([
          'supplierToken',
          'supplierUser',
          'supplier_data',
          'registeredSupplierId',
          'registeredSupplierName',
          'registeredSupplierCategory',
          'registeredSupplierPhoto',
          'registeredSupplierUpiId',
          'registeredSupplierBankName',
          'registeredSupplierAccountNumber',
          'registeredSupplierIfsc',
          'registeredSupplierPhone',
          'restaurant_menu',
          'restaurant_categories',
          'partnerType',
          'partnerId',
          'businessType',
          'businessId',
          '@cached_role_banners_SUPPLIER',
          '@prod_cache_restaurants_v4',
          '@prod_cache_dishes_v4',
          'userData',
        ]);
        if (activeRole === 'SUPPLIER') {
          await AsyncStorage.removeItem('activeRole');
          await AsyncStorage.removeItem('userToken');
        }
      } else if (targetRole === 'DELIVERY') {
        try {
          const { clearRiderLocationCache } = require('../services/LocationAddressService');
          await clearRiderLocationCache();
        } catch (_) {}
        await AsyncStorage.multiRemove([
          'deliveryToken',
          'deliveryRefreshToken',
          'deliveryUser',
          'rider_data',
          'delivery_is_online',
        ]);
        if (activeRole === 'DELIVERY') {
          await AsyncStorage.removeItem('activeRole');
          await AsyncStorage.removeItem('userToken');
        }
      } else {
        // Customer Logout
        try {
          await CartService.clearCart();
        } catch (cErr) {}
        CartService.setUserId('guest');

        await AsyncStorage.multiRemove([
          'customerToken',
          'customerUser',
          'customer_data',
          'registeredCustomerId',
          'registeredCustomerName',
          'active_food_booking_id',
          'last_known_customer_address',
          'saved_delivery_addresses',
        ]);

        try {
          const allKeys = await AsyncStorage.getAllKeys();
          const cartKeys = allKeys.filter(k => k.startsWith('@customer_cart_'));
          if (cartKeys.length > 0) {
            await AsyncStorage.multiRemove(cartKeys);
          }
        } catch (kErr) {}

        if (activeRole === 'CUSTOMER') {
          await AsyncStorage.removeItem('activeRole');
          await AsyncStorage.removeItem('userToken');
        }
      }
    } catch (e) {
      console.log('[AuthContext] Error during targeted logout:', e);
    }

    setUser(null);
    try {
      rideStore.clear();
    } catch (e) {}

    if (navigationRef.isReady()) {
      navigationRef.reset({
        index: 0,
        routes: [{ name: IS_SINGLE_ROLE_APP ? getRoleLoginRoute() : 'RoleSelection' }],
      });
    }
  };

  const updateUser = (userData: Partial<User>) => {
    setUser(prev => {
      const incomingId = String((userData as any)?._id || (userData as any)?.id || '');
      const prevId = String((prev as any)?._id || (prev as any)?.id || '');
      const incomingRole = normalizeStoredRole((userData as any)?.role);
      const prevRole = normalizeStoredRole((prev as any)?.role);
      // NEVER merge fields from a different user ID or a different role!
      const isDifferentUser = Boolean(prev && incomingId && prevId && incomingId !== prevId);
      const isDifferentRole = Boolean(prev && incomingRole && prevRole && incomingRole !== prevRole);
      const merged = (prev && !isDifferentUser && !isDifferentRole)
        ? { ...prev, ...userData }
        : (userData && (userData._id || userData.id) ? (userData as User) : null);
      if (merged) {
        const role = normalizeStoredRole((merged as any).role);
        if (role === 'SUPPLIER') {
          const clean = sanitizeUserForIsolatedRole(merged, 'SUPPLIER');
          AsyncStorage.setItem('supplierUser', JSON.stringify(clean)).catch(() => {});
          AsyncStorage.setItem('supplier_data', JSON.stringify(clean)).catch(() => {});
          return clean;
        } else if (role === 'DELIVERY') {
          const clean = sanitizeUserForIsolatedRole(merged, 'DELIVERY');
          AsyncStorage.setItem('deliveryUser', JSON.stringify(clean)).catch(() => {});
          AsyncStorage.setItem('rider_data', JSON.stringify(clean)).catch(() => {});
          return clean;
        } else {
          const clean = sanitizeUserForIsolatedRole(merged, 'CUSTOMER');
          AsyncStorage.setItem('customerUser', JSON.stringify(clean)).catch(() => {});
          AsyncStorage.setItem('customer_data', JSON.stringify(clean)).catch(() => {});
          return clean;
        }
      }
      return merged;
    });
  };

  const switchTestRole = async (role: 'CUSTOMER' | 'RESTAURANT' | 'DELIVERY', targetUser: User, token: string) => {
    try {
      clearApiCachedAuth();
      await AsyncStorage.removeItem('userData').catch(() => {});
      const storageRole = normalizeStoredRole(role);
      if (!userMatchesRole(targetUser, storageRole)) {
        throw new Error(`Test profile role does not match requested role ${storageRole}.`);
      }
      await AsyncStorage.setItem('activeRole', storageRole);
      await AsyncStorage.setItem('userToken', token);

      let cleanTarget = targetUser;
      if (storageRole === 'CUSTOMER') {
        cleanTarget = sanitizeUserForIsolatedRole(targetUser, 'CUSTOMER');
        await AsyncStorage.setItem('customerToken', token);
        await AsyncStorage.setItem('customerUser', JSON.stringify(cleanTarget));
        await AsyncStorage.setItem('customer_data', JSON.stringify(cleanTarget));
        CartService.setUserId(cleanTarget._id || (cleanTarget as any).id);
      } else if (storageRole === 'SUPPLIER') {
        cleanTarget = sanitizeUserForIsolatedRole(targetUser, 'SUPPLIER');
        await AsyncStorage.setItem('supplierToken', token);
        await AsyncStorage.setItem('supplierUser', JSON.stringify(cleanTarget));
        await AsyncStorage.setItem('supplier_data', JSON.stringify(cleanTarget));
      } else if (storageRole === 'DELIVERY') {
        cleanTarget = sanitizeUserForIsolatedRole(targetUser, 'DELIVERY');
        await AsyncStorage.setItem('deliveryToken', token);
        await AsyncStorage.setItem('deliveryUser', JSON.stringify(cleanTarget));
        await AsyncStorage.setItem('rider_data', JSON.stringify(cleanTarget));
      }

      try {
        const { clearAllLocationMemoryCaches } = require('../services/LocationAddressService');
        if (clearAllLocationMemoryCaches) clearAllLocationMemoryCaches();
      } catch (_) {}
      clearApiCachedAuth();
      setUser(cleanTarget);
      console.log(`✅ [AuthContext] Switched test role to: ${role} (${targetUser.name || targetUser.phoneNumber})`);
    } catch (e: any) {
      console.error('[AuthContext] switchTestRole error:', e.message);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, updateUser, switchTestRole }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

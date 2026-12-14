import { NativeModules } from 'react-native';

export type AppFlavorRole = 'CUSTOMER' | 'SUPPLIER' | 'DELIVERY' | 'MULTIVENDOR';

const rawRole = String(NativeModules?.AppRole?.APP_ROLE || '').trim().toUpperCase();

export const APP_ROLE: AppFlavorRole =
  rawRole === 'CUSTOMER' || rawRole === 'SUPPLIER' || rawRole === 'DELIVERY'
    ? rawRole
    : 'MULTIVENDOR';

export const IS_SINGLE_ROLE_APP = APP_ROLE !== 'MULTIVENDOR';

export const APP_APPLICATION_ID: string =
  NativeModules?.AppRole?.APPLICATION_ID || 'com.ridehub.multivendor';

export const getRoleLoginRoute = (): string => {
  if (APP_ROLE === 'CUSTOMER') return 'CustomerLogin';
  if (APP_ROLE === 'SUPPLIER') return 'SupplierLogin';
  if (APP_ROLE === 'DELIVERY') return 'DeliveryLogin';
  return 'RoleSelection';
};

export const getRoleSignupRoute = (): string => {
  if (APP_ROLE === 'CUSTOMER') return 'CustomerRegistration';
  if (APP_ROLE === 'SUPPLIER') return 'SupplierRegistration';
  if (APP_ROLE === 'DELIVERY') return 'DeliveryRegistration';
  return 'RoleSelection';
};

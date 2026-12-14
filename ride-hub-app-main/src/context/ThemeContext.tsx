import React, { createContext, useState, useEffect, ReactNode, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { io } from 'socket.io-client';
import { colors } from '../theme/colors';
import api from '../services/api';
import { SOCKET_URL } from '../config/apiConfig';

export type Theme = 'light' | 'dark';
export type RoleThemeKey = 'customer' | 'supplier' | 'delivery';

export const normalizeRoleKey = (r?: string | null): RoleThemeKey => {
  const str = String(r || '').toLowerCase().trim();
  if (str.includes('supp') || str.includes('resto') || str.includes('store') || str.includes('partner')) {
    return 'supplier';
  }
  if (str.includes('deliv') || str.includes('rider') || str.includes('driver')) {
    return 'delivery';
  }
  return 'customer';
};

interface ThemeContextType {
  theme: Theme;
  isDark: boolean;
  currentColors: typeof colors.light;
  activeRole: RoleThemeKey;
  setActiveRole: (role: RoleThemeKey) => void;
  rolesTheme: Record<RoleThemeKey, Theme>;
  roleTextColors: Record<RoleThemeKey, string>;
  roleTextColor: string;
  toggleTheme: (role?: string) => Promise<void>;
  setIsDark: (val: boolean, role?: string) => Promise<void>;
  setTheme: (theme: Theme, role?: string) => Promise<void>;
  getThemeForRole: (role?: string) => Theme;
  isDarkForRole: (role?: string) => boolean;
}

export const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  isDark: false,
  currentColors: colors.light,
  activeRole: 'customer',
  setActiveRole: () => {},
  rolesTheme: { customer: 'light', supplier: 'light', delivery: 'light' },
  roleTextColors: { customer: '#0F172A', supplier: '#0F172A', delivery: '#0F172A' },
  roleTextColor: '#0F172A',
  toggleTheme: async () => {},
  setIsDark: async () => {},
  setTheme: async () => {},
  getThemeForRole: () => 'light',
  isDarkForRole: () => false,
});

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [rolesTheme, setRolesTheme] = useState<Record<RoleThemeKey, Theme>>({
    customer: 'light',
    supplier: 'light',
    delivery: 'light',
  });
  const [roleTextColors, setRoleTextColors] = useState<Record<RoleThemeKey, string>>({
    customer: '#0F172A',
    supplier: '#0F172A',
    delivery: '#0F172A',
  });
  const [activeRole, setActiveRoleState] = useState<RoleThemeKey>('customer');

  useEffect(() => {
    const loadThemes = async () => {
      try {
        const [gTheme, cTheme, sTheme, dTheme, storedActiveRole, storedRoleColors] = await Promise.all([
          AsyncStorage.getItem('appTheme_global'),
          AsyncStorage.getItem('appTheme_customer'),
          AsyncStorage.getItem('appTheme_supplier'),
          AsyncStorage.getItem('appTheme_delivery'),
          AsyncStorage.getItem('activeRole'),
          AsyncStorage.getItem('roleTextColors_v1'),
        ]);

        const normRole = normalizeRoleKey(storedActiveRole);
        setActiveRoleState(normRole);

        const defaultOrGlobal = (gTheme as Theme) || 'light';

        setRolesTheme({
          customer: (cTheme as Theme) || defaultOrGlobal,
          supplier: (sTheme as Theme) || defaultOrGlobal,
          delivery: (dTheme as Theme) || defaultOrGlobal,
        });

        if (storedRoleColors) {
          try {
            const parsed = JSON.parse(storedRoleColors);
            setRoleTextColors((prev) => ({ ...prev, ...parsed }));
          } catch {}
        }

        // Fetch authoritative role text colors from backend
        api.get('settings/text-colors').then((res) => {
          const rc = res?.data?.roleTextColors;
          if (rc) {
            const mapped: Record<RoleThemeKey, string> = {
              customer: rc.customer || '#0F172A',
              supplier: rc.supplier || '#0F172A',
              delivery: rc.rider || '#0F172A',
            };
            setRoleTextColors(mapped);
            AsyncStorage.setItem('roleTextColors_v1', JSON.stringify(mapped)).catch(() => {});
          }
        }).catch(() => {});
      } catch (e) {}
    };
    loadThemes();

    const s = io(SOCKET_URL, { transports: ['websocket'], reconnection: true });
    s.on('role_text_color_updated', (payload: any) => {
      const rc = payload?.roleTextColors || payload;
      if (rc) {
        const mapped: Record<RoleThemeKey, string> = {
          customer: rc.customer || '#0F172A',
          supplier: rc.supplier || '#0F172A',
          delivery: rc.rider || '#0F172A',
        };
        setRoleTextColors(mapped);
        AsyncStorage.setItem('roleTextColors_v1', JSON.stringify(mapped)).catch(() => {});
      }
    });
    return () => {
      s.disconnect();
    };
  }, []);

  const setActiveRole = (role: RoleThemeKey) => {
    setActiveRoleState(role);
    AsyncStorage.setItem('activeRole', role).catch(() => {});
  };

  const getThemeForRole = (role?: string): Theme => {
    const key = normalizeRoleKey(role || activeRole);
    return rolesTheme[key] || 'light';
  };

  const isDarkForRole = (role?: string): boolean => {
    return getThemeForRole(role) === 'dark';
  };

  const toggleTheme = async (role?: string) => {
    const key = normalizeRoleKey(role || activeRole);
    const current = rolesTheme[key] || 'light';
    const next: Theme = current === 'light' ? 'dark' : 'light';

    setRolesTheme((prev) => ({
      ...prev,
      [key]: next,
      // If toggled without specific role or to dark, sync globally
      ...(!role ? { customer: next, supplier: next, delivery: next } : {}),
    }));

    await AsyncStorage.setItem(`appTheme_${key}`, next);
    if (!role || next === 'dark') {
      await AsyncStorage.setItem('appTheme_global', next);
    }
  };

  const setIsDark = async (val: boolean, role?: string) => {
    const key = normalizeRoleKey(role || activeRole);
    const next: Theme = val ? 'dark' : 'light';

    setRolesTheme((prev) => ({
      ...prev,
      [key]: next,
      ...(!role ? { customer: next, supplier: next, delivery: next } : {}),
    }));

    await AsyncStorage.setItem(`appTheme_${key}`, next);
    if (!role || next === 'dark') {
      await AsyncStorage.setItem('appTheme_global', next);
    }
  };

  const setTheme = async (newTheme: Theme, role?: string) => {
    const key = normalizeRoleKey(role || activeRole);
    setRolesTheme((prev) => ({
      ...prev,
      [key]: newTheme,
      ...(!role ? { customer: newTheme, supplier: newTheme, delivery: newTheme } : {}),
    }));
    await AsyncStorage.setItem(`appTheme_${key}`, newTheme);
    if (!role || newTheme === 'dark') {
      await AsyncStorage.setItem('appTheme_global', newTheme);
    }
  };

  // Default theme based on current active role
  const defaultTheme = rolesTheme[activeRole] || 'light';
  const isDark = defaultTheme === 'dark';
  const activeTextColor = roleTextColors[activeRole] || '#0F172A';
  const baseColors = isDark ? colors.dark : colors.light;
  const currentColors = isDark ? baseColors : { ...baseColors, text: activeTextColor };

  return (
    <ThemeContext.Provider
      value={{
        theme: defaultTheme,
        isDark,
        currentColors,
        activeRole,
        setActiveRole,
        rolesTheme,
        roleTextColors,
        roleTextColor: activeTextColor,
        toggleTheme,
        setIsDark,
        setTheme,
        getThemeForRole,
        isDarkForRole,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (specificRole?: string) => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }

  const targetRole = specificRole ? normalizeRoleKey(specificRole) : context.activeRole;
  const currentTheme = context.rolesTheme[targetRole] || 'light';
  const isDark = currentTheme === 'dark';
  const roleTextColor = context.roleTextColors[targetRole] || '#0F172A';
  const baseColors = isDark ? colors.dark : colors.light;
  const currentColors = isDark ? baseColors : { ...baseColors, text: roleTextColor };

  const toggleTheme = async () => {
    await context.toggleTheme(targetRole);
  };

  const setIsDark = async (val: boolean) => {
    await context.setIsDark(val, targetRole);
  };

  const setTheme = async (val: Theme) => {
    await context.setTheme(val, targetRole);
  };

  return {
    ...context,
    theme: currentTheme,
    isDark,
    currentColors,
    roleTextColor,
    role: targetRole,
    toggleTheme,
    setIsDark,
    setTheme,
  };
};

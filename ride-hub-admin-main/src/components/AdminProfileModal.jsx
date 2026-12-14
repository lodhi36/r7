import { createSignal, onMount, For, Show } from 'solid-js';
import { 
  User, 
  ShieldCheck, 
  Mail, 
  Key, 
  Moon, 
  Sun, 
  Palette, 
  Globe, 
  Check, 
  X, 
  LogOut, 
  Lock, 
  Sparkles,
  Server,
  Clock,
  Laptop
} from 'lucide-solid';
import { themeMode, toggleThemeMode, accentColor, setAccentColor, ACCENT_COLORS } from '../services/themeStore';
import { currentLang, toggleLanguage, setLanguage, t } from '../services/i18n';
import api from '../services/api';

const AdminProfileModal = (props) => {
  const [activeTab, setActiveTab] = createSignal('profile'); // 'profile' | 'password' | 'appearance'
  const [adminName, setAdminName] = createSignal('Super Administrator');
  const [adminEmail, setAdminEmail] = createSignal('admin@ridehub.com');
  const [oldPassword, setOldPassword] = createSignal('');
  const [newPassword, setNewPassword] = createSignal('');
  const [confirmPassword, setConfirmPassword] = createSignal('');
  const [savingPassword, setSavingPassword] = createSignal(false);
  const [passwordMsg, setPasswordMsg] = createSignal(null);
  const [passwordError, setPasswordError] = createSignal(null);

  onMount(() => {
    try {
      const stored = localStorage.getItem('adminUser');
      if (stored) {
        const u = JSON.parse(stored);
        if (u.name || u.username) setAdminName(u.name || u.username);
        if (u.email) setAdminEmail(u.email);
      }
    } catch (_) {}
  });

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordError(null);

    if (!oldPassword().trim()) {
      setPasswordError(t('errCurrentPass'));
      return;
    }
    if (newPassword().length < 6) {
      setPasswordError(t('errNewPassLen'));
      return;
    }
    if (newPassword() !== confirmPassword()) {
      setPasswordError(t('errPassMismatch'));
      return;
    }

    try {
      setSavingPassword(true);
      const res = await api.put('/admin/settings/password', {
        oldPassword: oldPassword(),
        newPassword: newPassword(),
      });
      if (res.data?.success) {
        setPasswordMsg(t('passwordSuccessMsg'));
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPasswordError(res.data?.message || 'Failed to update password');
      }
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Error communicating with authentication server.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <Show when={props.isOpen}>
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md animate-fade-in">
        <div class="relative w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl overflow-hidden transition-all duration-300">
          
          {/* Top Banner Gradient */}
          <div class={`h-28 bg-gradient-to-r ${ACCENT_COLORS[accentColor()]?.gradient || 'from-blue-600 to-indigo-600'} p-6 flex items-center justify-between text-white relative`}>
            <div class="flex items-center gap-4 z-10">
              <div class="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white font-black text-xl shadow-lg ring-4 ring-white/20">
                SA
              </div>
              <div>
                <h3 class="text-lg font-black tracking-tight">{adminName()}</h3>
                <p class="text-xs text-white/80 font-medium flex items-center gap-1.5 mt-0.5">
                  <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {t('superAdmin')} • {t('serverOnline')}
                </p>
              </div>
            </div>

            <button
              onClick={props.onClose}
              class="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-sm flex items-center justify-center text-white transition-colors cursor-pointer z-10"
              title={t('closeModal')}
            >
              <X size={18} />
            </button>

            {/* Subtle decorative circle */}
            <div class="absolute -right-10 -bottom-10 w-40 h-40 rounded-full bg-white/10 blur-xl pointer-events-none" />
          </div>

          {/* Navigation Tabs */}
          <div class="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-6 pt-2">
            <button
              onClick={() => setActiveTab('profile')}
              class={`px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                activeTab() === 'profile'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <User size={15} />
              <span>{t('profileOverview')}</span>
            </button>

            <button
              onClick={() => setActiveTab('appearance')}
              class={`px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                activeTab() === 'appearance'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Palette size={15} />
              <span>{t('themeAndLanguage')}</span>
            </button>

            <button
              onClick={() => setActiveTab('password')}
              class={`px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                activeTab() === 'password'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Key size={15} />
              <span>{t('securityAndPassword')}</span>
            </button>
          </div>

          {/* Content Area */}
          <div class="p-6 max-h-[70vh] overflow-y-auto space-y-5">
            {/* TAB 1: Profile Overview */}
            <Show when={activeTab() === 'profile'}>
              <div class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                    <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {t('adminRole')}
                    </span>
                    <p class="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-0.5 flex items-center gap-1.5">
                      <ShieldCheck size={16} class="text-emerald-500" />
                      {t('superAdminOwner')}
                    </p>
                  </div>

                  <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                    <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {t('adminEmail')}
                    </span>
                    <p class="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-0.5 flex items-center gap-1.5">
                      <Mail size={16} class="text-blue-500" />
                      {adminEmail()}
                    </p>
                  </div>

                  <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                    <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {t('activeSession')}
                    </span>
                    <p class="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-0.5 flex items-center gap-1.5">
                      <Laptop size={16} class="text-indigo-500" />
                      {t('jwtVerifiedSession')}
                    </p>
                  </div>

                  <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                    <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {t('securityStatus')}
                    </span>
                    <p class="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center gap-1.5">
                      <Lock size={16} />
                      {t('rootPrivileges')}
                    </p>
                  </div>
                </div>

                <div class="p-4 rounded-2xl bg-gradient-to-r from-blue-50/70 to-indigo-50/70 dark:from-slate-800 dark:to-slate-800/80 border border-blue-100 dark:border-slate-700">
                  <h4 class="text-xs font-extrabold text-blue-900 dark:text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles size={14} class="text-blue-600" />
                    {t('masterPermissions')}
                  </h4>
                  <ul class="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300 font-medium">
                    <li>{t('perm1')}</li>
                    <li>{t('perm2')}</li>
                    <li>{t('perm3')}</li>
                    <li>{t('perm4')}</li>
                  </ul>
                </div>
              </div>
            </Show>

            {/* TAB 2: Theme & Appearance */}
            <Show when={activeTab() === 'appearance'}>
              <div class="space-y-5">
                {/* Dark Mode / Light Mode Switcher */}
                <div class="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                  <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-blue-100 dark:bg-slate-700 flex items-center justify-center text-blue-600 dark:text-amber-400">
                      {themeMode() === 'dark' ? <Moon size={20} /> : <Sun size={20} />}
                    </div>
                    <div>
                      <h4 class="text-xs font-black text-slate-800 dark:text-slate-100">
                        {themeMode() === 'dark' ? t('darkMode') : t('lightMode')}
                      </h4>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('themeModeToggleHint')}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={toggleThemeMode}
                    class="px-4 py-2 rounded-xl text-xs font-extrabold bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-600 shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    {themeMode() === 'dark' ? <Sun size={14} class="text-amber-400" /> : <Moon size={14} class="text-indigo-600" />}
                    <span>{themeMode() === 'dark' ? t('lightMode') : t('darkMode')}</span>
                  </button>
                </div>

                {/* Accent Color Palette Switcher */}
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3">
                  <div class="flex items-center justify-between">
                    <div>
                      <h4 class="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Palette size={15} class="text-indigo-500" />
                        {t('colorTheme')}
                      </h4>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('accentColorHint')}
                      </p>
                    </div>
                  </div>

                  <div class="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-1">
                    <For each={Object.values(ACCENT_COLORS)}>
                      {(color) => (
                        <button
                          type="button"
                          onClick={() => setAccentColor(color.id)}
                          class={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                            accentColor() === color.id
                              ? 'bg-white dark:bg-slate-700 border-blue-500 shadow-md ring-2 ring-blue-500/20'
                              : 'bg-white/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700'
                          }`}
                        >
                          <span
                            class="w-6 h-6 rounded-full shadow-inner flex items-center justify-center text-white"
                            style={{ "background-color": color.previewHex }}
                          >
                            <Show when={accentColor() === color.id}>
                              <Check size={12} stroke-width={3} />
                            </Show>
                          </span>
                          <span class="text-[10px] font-bold text-slate-700 dark:text-slate-300 truncate">
                            {color.name.split(' ')[0]}
                          </span>
                        </button>
                      )}
                    </For>
                  </div>
                </div>

                {/* Language Switcher */}
                <div class="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                  <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                      <Globe size={20} />
                    </div>
                    <div>
                      <h4 class="text-xs font-black text-slate-800 dark:text-slate-100">
                        {t('language')}
                      </h4>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('currentLanguageHint')}: {currentLang() === 'hi' ? 'हिन्दी' : 'English'}
                      </p>
                    </div>
                  </div>

                  <div class="flex items-center gap-1.5 bg-slate-200/80 dark:bg-slate-700 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      class={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                        currentLang() === 'en'
                          ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('hi')}
                      class={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                        currentLang() === 'hi'
                          ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                    >
                      हिन्दी
                    </button>
                  </div>
                </div>
              </div>
            </Show>

            {/* TAB 3: Change Password */}
            <Show when={activeTab() === 'password'}>
              <form onSubmit={handlePasswordSubmit} class="space-y-4">
                <Show when={passwordMsg()}>
                  <div class="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                    <Check size={16} />
                    <span>{passwordMsg()}</span>
                  </div>
                </Show>

                <Show when={passwordError()}>
                  <div class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                    <X size={16} />
                    <span>{passwordError()}</span>
                  </div>
                </Show>

                <div>
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {t('currentPassword')}
                  </label>
                  <input
                    type="password"
                    value={oldPassword()}
                    onInput={(e) => setOldPassword(e.currentTarget.value)}
                    placeholder="••••••••"
                    class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium outline-none focus:border-blue-500 dark:focus:border-blue-400 transition-all"
                  />
                </div>

                <div>
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {t('newPassword')}
                  </label>
                  <input
                    type="password"
                    value={newPassword()}
                    onInput={(e) => setNewPassword(e.currentTarget.value)}
                    placeholder={t('minSixChars')}
                    class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium outline-none focus:border-blue-500 dark:focus:border-blue-400 transition-all"
                  />
                </div>

                <div>
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {t('confirmNewPassword')}
                  </label>
                  <input
                    type="password"
                    value={confirmPassword()}
                    onInput={(e) => setConfirmPassword(e.currentTarget.value)}
                    placeholder="••••••••"
                    class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium outline-none focus:border-blue-500 dark:focus:border-blue-400 transition-all"
                  />
                </div>

                <div class="pt-2">
                  <button
                    type="submit"
                    disabled={savingPassword()}
                    class="w-full py-2.5 rounded-xl text-white font-extrabold text-xs bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md transition-all cursor-pointer disabled:opacity-50"
                  >
                    {savingPassword() ? t('loading') : t('updatePassword')}
                  </button>
                </div>
              </form>
            </Show>
          </div>

          {/* Footer Bar */}
          <div class="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex items-center justify-between">
            <span class="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
              RideHub Ecosystem © 2026
            </span>

            <div class="flex items-center gap-2">
              <button
                type="button"
                onClick={props.onClose}
                class="px-4 py-2 rounded-xl text-xs font-extrabold bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                {t('closeModal')}
              </button>
            </div>
          </div>

        </div>
      </div>
    </Show>
  );
};

export default AdminProfileModal;

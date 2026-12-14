import { createSignal } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import { Sparkles, Lock, Mail, ArrowRight, ShieldCheck, Sun, Moon, Globe } from 'lucide-solid';
import api from '../services/api';
import { themeMode, toggleThemeMode } from '../services/themeStore';
import { currentLang, toggleLanguage, t } from '../services/i18n';

const Login = () => {
  const [email, setEmail] = createSignal('');
  const [password, setPassword] = createSignal('');
  const [error, setError] = createSignal('');
  const [loading, setLoading] = createSignal(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/admin/login', { email: email(), password: password() });
      if (data.success) {
        localStorage.setItem('adminToken', data.token);
        localStorage.setItem('adminUser', JSON.stringify(data.user));
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid administrator credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div class="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden font-sans transition-colors duration-200">
      {/* Top right language & dark mode quick toggles */}
      <div class="absolute top-6 right-6 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={toggleLanguage}
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/80 dark:bg-slate-800/80 backdrop-blur-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-sm cursor-pointer"
        >
          <Globe size={14} class="text-emerald-500" />
          <span>{currentLang() === 'en' ? 'हिन्दी' : 'English'}</span>
        </button>
        <button
          type="button"
          onClick={toggleThemeMode}
          class="w-9 h-9 rounded-xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-amber-400 shadow-sm cursor-pointer"
        >
          {themeMode() === 'dark' ? <Sun size={16} /> : <Moon size={16} class="text-indigo-600" />}
        </button>
      </div>

      {/* Dynamic Background Glow Orbs */}
      <div class="absolute -top-32 -left-32 w-96 h-96 bg-rose-400/20 dark:bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
      <div class="absolute -bottom-32 -right-32 w-96 h-96 bg-indigo-400/20 dark:bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      <div class="glass-panel p-8 md:p-10 rounded-3xl border border-white/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/90 backdrop-blur-2xl shadow-2xl w-full max-w-md relative z-10 space-y-6">
        {/* Brand Header */}
        <div class="text-center space-y-2">
          <div class="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white mx-auto shadow-lg shadow-blue-500/25 ring-4 ring-white dark:ring-slate-800">
            <Sparkles size={24} />
          </div>
          <h1 class="text-2xl font-black text-slate-900 dark:text-white tracking-tight">RideHub Admin Portal</h1>
          <p class="text-xs text-slate-500 dark:text-slate-400 font-medium">Unified Operations & Super Admin Control Center</p>
        </div>

        {error() && (
          <div class="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold shadow-sm">
            {error()}
          </div>
        )}

        <form onSubmit={handleLogin} class="space-y-4 text-sm">
          <div>
            <label class="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              {currentLang() === 'hi' ? 'एडमिन यूज़रनेम / ईमेल' : 'Admin Username / Email'}
            </label>
            <div class="relative">
              <Mail size={16} class="absolute inset-y-0 left-3.5 my-auto text-slate-400" />
              <input 
                type="text" 
                required
                class="glass-input w-full pl-10 pr-4 py-3 rounded-2xl text-xs font-medium dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                placeholder="admin or admin@system.com"
                value={email()}
                onInput={(e) => setEmail(e.currentTarget.value)}
              />
            </div>
          </div>
          
          <div>
            <label class="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              {currentLang() === 'hi' ? 'पासवर्ड (Password)' : 'Secret Password'}
            </label>
            <div class="relative">
              <Lock size={16} class="absolute inset-y-0 left-3.5 my-auto text-slate-400" />
              <input 
                type="password" 
                required
                class="glass-input w-full pl-10 pr-4 py-3 rounded-2xl text-xs font-medium dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                placeholder="••••••••••••"
                value={password()}
                onInput={(e) => setPassword(e.currentTarget.value)}
              />
            </div>
          </div>

          <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700">
            <span>Default: <strong class="text-slate-800 dark:text-slate-200">admin</strong> / <strong class="text-slate-800 dark:text-slate-200">admin123</strong></span>
            <button
              type="button"
              onClick={() => { setEmail('admin'); setPassword('admin123'); }}
              class="text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline cursor-pointer"
            >
              {currentLang() === 'hi' ? 'ऑटो भरें' : 'Auto Fill'}
            </button>
          </div>

          <button 
            type="submit" 
            disabled={loading()}
            class="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold py-3.5 rounded-2xl transition-all shadow-lg shadow-blue-500/25 hover:shadow-xl hover:-translate-y-0.5 flex items-center justify-center gap-2 text-xs uppercase tracking-wider disabled:opacity-50 cursor-pointer"
          >
            {loading() ? (
              <div class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>{currentLang() === 'hi' ? 'डैशबोर्ड खोलें' : 'Access Command Dashboard'}</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </form>

        <div class="pt-2 text-center">
          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold border border-slate-200">
            <ShieldCheck size={12} class="text-emerald-500" />
            <span>256-Bit Encrypted Admin Session</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;

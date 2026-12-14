import { createSignal, onMount, For, Show } from 'solid-js';
import {
  Sparkles,
  Upload,
  RefreshCw,
  Save,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Palette,
  Clock,
  Image as ImageIcon,
  Trash2,
  Eye,
  X
} from 'lucide-solid';
import api, { getUploadUrl } from '../services/api';
import { adminSplashData, adminSplashLoaded, fetchSplashDataCached } from '../services/adminStore';
import AdminLottiePlayer from '../components/AdminLottiePlayer';

const COLOR_PRESETS = [
  { name: 'RideHub Blue (Default)', color: '#0066FF', text: '#FFFFFF' },
  { name: 'Midnight Slate', color: '#0F172A', text: '#FFFFFF' },
  { name: 'Deep Royal Navy', color: '#0A192F', text: '#FFFFFF' },
  { name: 'Emerald Express', color: '#059669', text: '#FFFFFF' },
  { name: 'Electric Hyper Blue', color: '#2563EB', text: '#FFFFFF' },
  { name: 'Dark Charcoal', color: '#18181B', text: '#FFFFFF' },
];

const DEFAULT_CONFIG = {
  backgroundColor: '#0066FF',
  splashImage: '',
  brandNamePrimary: 'RIDE',
  brandNameSecondary: 'HUB',
  brandTagline: 'EXPRESS ECOSYSTEM',
  superAppText: 'MULTI-ROLE UNIFIED SUPER APP',
  durationSeconds: 2.8,
};

const SplashScreenManager = () => {
  const initialConfig = () => {
    const s = adminSplashData();
    if (!s) return DEFAULT_CONFIG;
    return {
      backgroundColor: s.backgroundColor || '#0066FF',
      splashImage: s.splashImage || '',
      brandNamePrimary: s.brandNamePrimary || 'RIDE',
      brandNameSecondary: s.brandNameSecondary || 'HUB',
      brandTagline: s.brandTagline || 'EXPRESS ECOSYSTEM',
      superAppText: s.superAppText || 'MULTI-ROLE UNIFIED SUPER APP',
      durationSeconds: s.durationSeconds || 2.8,
    };
  };

  const [formData, setFormData] = createSignal(initialConfig());
  const [splashFile, setSplashFile] = createSignal(null);
  const [splashPreview, setSplashPreview] = createSignal(adminSplashData()?.splashImage ? getUploadUrl(adminSplashData().splashImage) : '');

  const [loading, setLoading] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const [message, setMessage] = createSignal(null);
  const [error, setError] = createSignal(null);
  const [zoomModal, setZoomModal] = createSignal(null);

  const applySplashData = (s) => {
    if (!s) return;
    const img = s.splashImage || s.imageUrl || s.mediaUrl || '';
    setFormData({
      backgroundColor: s.backgroundColor || '#0066FF',
      splashImage: img,
      brandNamePrimary: s.brandNamePrimary || 'RIDE',
      brandNameSecondary: s.brandNameSecondary || 'HUB',
      brandTagline: s.brandTagline || 'EXPRESS ECOSYSTEM',
      superAppText: s.superAppText || 'MULTI-ROLE UNIFIED SUPER APP',
      durationSeconds: s.durationSeconds || 2.8,
    });
    if (img) {
      setSplashPreview(getUploadUrl(img));
    } else {
      setSplashPreview('');
    }
  };

  const fetchSplashConfig = async (force = false) => {
    try {
      if (!adminSplashLoaded() || force) {
        setLoading(true);
      }
      setError(null);
      const data = await fetchSplashDataCached(force);
      if (data) {
        applySplashData(data);
      }
    } catch (err) {
      console.error('Error fetching splash screen config:', err);
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    if (adminSplashLoaded()) {
      applySplashData(adminSplashData());
      setLoading(false);
    }
    fetchSplashConfig(false);
  });

  const isAnimationFile = () => {
    const file = splashFile();
    if (file && file.name) {
      return file.name.toLowerCase().endsWith('.json') || file.name.toLowerCase().endsWith('.lottie');
    }
    const preview = splashPreview();
    if (typeof preview === 'object' && preview !== null) {
      return true;
    }
    const currentImg = formData().splashImage;
    if (currentImg) {
      return currentImg.toLowerCase().endsWith('.json') || currentImg.toLowerCase().endsWith('.lottie');
    }
    return false;
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSplashFile(file);
      const isJson = file.name.toLowerCase().endsWith('.json') || file.type === 'application/json';
      if (isJson) {
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const parsed = JSON.parse(event.target.result);
            setSplashPreview(parsed);
          } catch (_) {
            setSplashPreview(URL.createObjectURL(file));
          }
        };
        reader.readAsText(file);
      } else {
        setSplashPreview(URL.createObjectURL(file));
      }
    }
  };

  const handleRemoveImage = () => {
    setSplashFile(null);
    setSplashPreview('');
    setFormData(prev => ({ ...prev, splashImage: '' }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setMessage(null);
      setError(null);

      const currentForm = formData();
      const body = new FormData();
      body.append('backgroundColor', currentForm.backgroundColor);
      body.append('brandNamePrimary', currentForm.brandNamePrimary);
      body.append('brandNameSecondary', currentForm.brandNameSecondary);
      body.append('brandTagline', currentForm.brandTagline);
      body.append('superAppText', currentForm.superAppText);
      body.append('durationSeconds', currentForm.durationSeconds);

      if (splashFile()) {
        body.append('splashImage', splashFile());
      } else if (currentForm.splashImage && currentForm.splashImage.trim() !== '') {
        body.append('splashImageUrl', currentForm.splashImage);
      } else {
        body.append('removeSplashImage', 'true');
        body.append('splashImage', '');
        body.append('splashImageUrl', '');
      }

      const res = await api.post('/settings/splash', body);
      if (res.data && res.data.success) {
        setMessage('Splash Screen configuration saved and synced across all apps!');
        fetchSplashConfig(true);
      } else {
        setError(res.data?.message || 'Failed to save configuration');
      }
    } catch (err) {
      console.error('Error saving splash config:', err);
      setError('Network error while saving settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div class="space-y-6">
          {/* Header */}
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shadow-sm">
                <Sparkles size={20} />
              </div>
              <div>
                <h1 class="text-2xl font-black text-slate-900 tracking-tight">Splash Screen Master Controller</h1>
                <p class="text-xs text-slate-500 font-medium">Customize mobile launch background, artwork, brand typography, and animations</p>
              </div>
            </div>

            <button
              onClick={handleSave}
              disabled={saving()}
              class="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-rose-500/25 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Save size={15} />
              <span>{saving() ? 'Saving...' : 'Save & Publish Live'}</span>
            </button>
          </div>

          <Show when={message()}>
            <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center gap-3 text-xs font-bold shadow-sm">
              <CheckCircle2 class="w-5 h-5 text-emerald-500 shrink-0" />
              <span>{message()}</span>
            </div>
          </Show>
          <Show when={error()}>
            <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-3 text-xs font-bold shadow-sm">
              <AlertCircle class="w-5 h-5 text-rose-500 shrink-0" />
              <span>{error()}</span>
            </div>
          </Show>

          {/* Main Grid */}
          <div class="grid grid-cols-1 xl:grid-cols-12 gap-8">
            {/* Left Column: Form Settings */}
            <div class="xl:col-span-7 space-y-6">
              {/* Card 1: Full-Screen Splash Image Upload */}
              <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl shadow-sm space-y-4">
                <div class="flex items-center justify-between">
                  <h2 class="text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <ImageIcon class="w-4 h-4 text-indigo-600" />
                    Custom Splash Artwork
                  </h2>
                  <Show when={splashPreview()}>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      class="text-xs text-rose-600 hover:text-rose-700 flex items-center gap-1 bg-rose-50 hover:bg-rose-100 px-3 py-1 rounded-xl border border-rose-200 font-bold transition-all cursor-pointer"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                      Remove Image
                    </button>
                  </Show>
                </div>

                {/* Prominent Active Splash Image Showcase Card */}
                <Show when={splashPreview()}>
                  <div class="p-4 rounded-2xl bg-gradient-to-r from-blue-50/90 to-indigo-50/90 dark:from-slate-800 dark:to-slate-800/90 border border-blue-200 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-4 shadow-sm">
                    {/* Thumbnail */}
                    <div class="relative w-28 h-40 rounded-xl overflow-hidden shadow-md border-2 border-white dark:border-slate-700 shrink-0 bg-slate-900 group">
                      <Show
                        when={isAnimationFile()}
                        fallback={
                          <img
                            src={splashPreview()}
                            alt="Active Splash Live Preview"
                            class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        }
                      >
                        <AdminLottiePlayer src={splashPreview()} class="w-full h-full" loop autoplay />
                      </Show>
                      <button
                        type="button"
                        onClick={() => setZoomModal(splashPreview())}
                        class="absolute inset-0 bg-slate-950/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity cursor-pointer text-xs font-bold gap-1"
                      >
                        <Eye size={16} /> View
                      </button>
                    </div>

                    {/* Meta Details */}
                    <div class="flex-1 space-y-1.5 text-center sm:text-left min-w-0">
                      <div class="flex items-center justify-center sm:justify-start gap-2">
                        <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-white shadow-sm">
                          <span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          Live In Mobile Apps
                        </span>
                        <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          {isAnimationFile() ? 'Lottie Animation (.json)' : 'Static Full Splash Image'}
                        </span>
                      </div>

                      <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 truncate">
                        {formData().brandNamePrimary || 'RIDE'} {formData().brandNameSecondary || 'HUB'} Launch Splash
                      </h3>

                      <p class="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-sm">
                        {formData().splashImage || (splashFile()?.name ? `Selected: ${splashFile().name}` : 'Live Cloud Image')}
                      </p>

                      <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1.5">
                        <button
                          type="button"
                          onClick={() => setZoomModal(splashPreview())}
                          class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 shadow-sm transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Eye size={13} /> Full Image Preview
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          class="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 shadow-sm transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={13} /> Clear Image
                        </button>
                      </div>
                    </div>
                  </div>
                </Show>

                <p class="text-xs text-slate-500 font-medium">
                  Upload your custom splash image or Lottie animation (JPG, PNG, WebP, Lottie JSON). When uploaded, this graphic or animation will fill the mobile app launch screen smoothly.
                </p>

                <div class="relative border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl p-6 text-center transition-all bg-slate-50/60 dark:bg-slate-800/40">
                  <input
                    type="file"
                    accept="image/*,.json,.lottie,application/json"
                    onChange={handleFileChange}
                    class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                  <div class="flex flex-col items-center justify-center gap-2.5">
                    <div class="p-3 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 shadow-sm">
                      <Upload class="w-5 h-5" />
                    </div>
                    <div>
                      <p class="text-xs font-bold text-slate-800 dark:text-slate-200">Click or drag image or animation file here</p>
                      <p class="text-[11px] text-slate-400 mt-0.5 font-medium">PNG, JPG, WebP, Lottie JSON (up to 15MB)</p>
                    </div>
                    <Show when={splashPreview()}>
                      <span class="text-[11px] text-emerald-700 font-extrabold bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                        {isAnimationFile() ? '✓ Custom Splash Animation Active' : '✓ Custom Splash Image Active'}
                      </span>
                    </Show>
                  </div>
                </div>
              </div>

              {/* Card 2: Theme & Duration */}
              <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm space-y-4">
                <h2 class="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Palette class="w-4 h-4 text-indigo-600" />
                  Theme & Colors
                </h2>

                <div>
                  <label class="block text-[11px] font-extrabold text-slate-400 mb-2 uppercase tracking-wider">
                    Preset Color Themes
                  </label>
                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <For each={COLOR_PRESETS}>
                      {(preset) => {
                        const isSelected = () => formData().backgroundColor.toLowerCase() === preset.color.toLowerCase();
                        return (
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData(), backgroundColor: preset.color })}
                            class={`flex items-center gap-2.5 p-2.5 rounded-2xl border transition-all text-left cursor-pointer ${isSelected()
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold shadow-sm'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                          >
                            <span
                              class="w-4 h-4 rounded-full border border-slate-200 shrink-0 shadow-sm"
                              style={{ "background-color": preset.color }}
                            />
                            <span class="text-xs font-bold text-slate-700 truncate">{preset.name}</span>
                          </button>
                        );
                      }}
                    </For>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label class="block text-[11px] font-extrabold text-slate-400 mb-1.5 uppercase tracking-wider">
                      Custom Hex Color
                    </label>
                    <div class="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                      <input
                        type="color"
                        value={formData().backgroundColor}
                        onInput={(e) => setFormData({ ...formData(), backgroundColor: e.currentTarget.value })}
                        class="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                      />
                      <input
                        type="text"
                        value={formData().backgroundColor}
                        onInput={(e) => setFormData({ ...formData(), backgroundColor: e.currentTarget.value })}
                        class="bg-transparent text-xs text-slate-800 font-mono font-bold flex-1 outline-none uppercase"
                      />
                    </div>
                  </div>

                  <div>
                    <label class="block text-[11px] font-extrabold text-slate-400 mb-1.5 uppercase tracking-wider">
                      Duration (Seconds)
                    </label>
                    <div class="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                      <Clock class="w-4 h-4 text-indigo-600" />
                      <input
                        type="number"
                        step="0.1"
                        min="1.0"
                        max="10.0"
                        value={formData().durationSeconds}
                        onInput={(e) => setFormData({ ...formData(), durationSeconds: Number(e.currentTarget.value) })}
                        class="bg-transparent text-xs text-slate-800 font-bold flex-1 outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Smartphone Preview */}
            <div class="xl:col-span-5 flex flex-col items-center">
              <div class="sticky top-6 w-full max-w-sm">
                <div class="text-center mb-3">
                  <span class="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center justify-center gap-1.5">
                    <Smartphone class="w-3.5 h-3.5 text-indigo-600" />
                    Live Mobile Screen Preview
                  </span>
                </div>

                {/* Mobile Device Frame */}
                <div class="relative mx-auto rounded-[44px] p-3 bg-slate-900 border-4 border-slate-800 shadow-2xl">
                  <div class="absolute top-6 left-1/2 -translate-x-1/2 w-28 h-5 bg-slate-900 rounded-b-xl z-30" />

                  <div
                    class="relative rounded-[36px] h-[540px] w-full overflow-hidden flex flex-col items-center justify-between p-6 transition-colors duration-500 shadow-inner"
                    style={{ "background-color": formData().backgroundColor }}
                  >
                    <Show
                      when={splashPreview()}
                      fallback={
                        <>
                          <div class="w-full flex justify-between items-center text-white/60 text-[10px] font-medium pt-2">
                            <span>9:41</span>
                            <div class="flex items-center gap-1">
                              <span>5G</span>
                              <span>100%</span>
                            </div>
                          </div>

                          <div class="flex flex-col items-center justify-center flex-1 my-auto text-center z-10">
                            <div class="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center mb-4 border border-white/30 shadow-lg">
                              <span class="text-3xl font-black italic text-white">RH</span>
                            </div>

                            <div class="flex items-center justify-center text-3xl font-black italic tracking-tight">
                              <span class="text-white">{formData().brandNamePrimary || 'RIDE'}</span>
                              <span class="text-[#0B2B49] ml-1">{formData().brandNameSecondary || 'HUB'}</span>
                            </div>

                            <p class="text-white/80 font-extrabold italic text-xs tracking-wider mt-1 uppercase">
                              {formData().brandTagline || 'EXPRESS ECOSYSTEM'}
                            </p>
                          </div>

                          <div class="z-10 pb-2">
                            <div class="px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20">
                              <span class="text-[10px] font-bold text-white uppercase tracking-wider">
                                MULTI-ROLE UNIFIED SUPER APP
                              </span>
                            </div>
                          </div>
                        </>
                      }
                    >
                      <Show
                        when={isAnimationFile()}
                        fallback={
                          <img
                            src={splashPreview()}
                            alt="Custom Splash"
                            class="absolute inset-0 w-full h-full object-cover z-20"
                          />
                        }
                      >
                        <div class="absolute inset-0 w-full h-full flex items-center justify-center z-20">
                          <AdminLottiePlayer src={splashPreview()} class="w-full h-full" loop autoplay />
                        </div>
                      </Show>
                    </Show>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

      {/* Full-Screen Splash Artwork Zoom Modal */}
      <Show when={zoomModal()}>
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
          <div class="relative max-w-lg w-full rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden p-6 flex flex-col items-center">
            <button
              onClick={() => setZoomModal(null)}
              class="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer transition-colors z-30"
            >
              <X size={18} />
            </button>

            <h3 class="text-sm font-black text-white mb-4">
              Active Splash Screen Graphic
            </h3>

            <div
              class="relative rounded-2xl overflow-hidden w-full max-w-[280px] h-[480px] shadow-2xl flex items-center justify-center border-2 border-white/20"
              style={{ "background-color": formData().backgroundColor }}
            >
              <Show
                when={isAnimationFile()}
                fallback={
                  <img
                    src={zoomModal()}
                    alt="Active Splash Full"
                    class="w-full h-full object-cover"
                  />
                }
              >
                <AdminLottiePlayer src={zoomModal()} class="w-full h-full" loop autoplay />
              </Show>
            </div>

            <p class="text-xs text-slate-400 mt-4 font-mono truncate max-w-sm">
              {formData().splashImage || 'Custom Uploaded Artwork'}
            </p>
          </div>
        </div>
      </Show>
    </>
  );
};

export default SplashScreenManager;

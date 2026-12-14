import { createSignal, onMount, For, Show } from 'solid-js';
import api, { getUploadUrl } from '../services/api';
import { adminBanners, adminBannersLoaded, fetchBannersCached } from '../services/adminStore';
import { 
  Image, 
  Upload, 
  Trash2, 
  Edit3, 
  MoveUp, 
  MoveDown, 
  Check, 
  X, 
  AlertCircle, 
  Sparkles, 
  RefreshCw, 
  ExternalLink,
  Eye,
  CheckCircle2,
  RefreshCcw
} from 'lucide-solid';

const isTargetMatch = (bannerTarget, selectedTarget) => {
  if (!selectedTarget || selectedTarget === 'ALL') return true;
  const t = (bannerTarget || 'USER').toUpperCase();
  const sel = selectedTarget.toUpperCase();
  if (sel === 'USER' && (t === 'USER' || t === 'CUSTOMER')) return true;
  if (sel === 'RIDER' && t === 'RIDER') return true;
  if (sel === 'SUPPLIER' && (t === 'SUPPLIER' || t === 'RESTAURANT' || t === 'STORE')) return true;
  if (sel === 'FASHION' && (t === 'FASHION' || t === 'SUBCATEGORY')) return true;
  if (sel === 'FOOD' && t === 'FOOD') return true;
  if (sel === 'TOYS' && (t === 'TOYS' || t === 'TOY')) return true;
  if (sel === 'VEGETABLES' && (t === 'VEGETABLES' || t === 'VEGETABLE' || t === 'VEG')) return true;
  if (sel === 'BEAUTY' && t === 'BEAUTY') return true;
  if (sel === 'KIRANA' && (t === 'KIRANA' || t === 'GROCERY')) return true;
  if (sel === 'SPLASH' && (t === 'SPLASH' || t === 'SPLASH_SCREEN')) return true;
  if (sel === 'ROLE_SELECTION' && (t === 'ROLE_SELECTION' || t === 'ROLE')) return true;
  if (sel === 'CUSTOMER_SIGNUP' && (t === 'CUSTOMER_SIGNUP' || t === 'CUSTOMER_LOGIN')) return true;
  if (sel === 'SUPPLIER_SIGNUP' && (t === 'SUPPLIER_SIGNUP' || t === 'SUPPLIER_LOGIN')) return true;
  if (sel === 'DELIVERY_SIGNUP' && (t === 'DELIVERY_SIGNUP' || t === 'DELIVERY_LOGIN' || t === 'RIDER_SIGNUP')) return true;
  return t === sel;
};

const getTargetBadge = (target) => {
  const t = (target || 'USER').toUpperCase();
  switch (t) {
    case 'USER':
    case 'CUSTOMER':
      return { label: 'Customer Home', icon: '🏠', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    case 'FOOD':
      return { label: 'Food Banner', icon: '🍔', color: 'bg-orange-50 text-orange-700 border-orange-200' };
    case 'FASHION':
    case 'SUBCATEGORY':
      return { label: 'Fashion Banner', icon: '👗', color: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'TOYS':
    case 'TOY':
      return { label: 'Toys Banner', icon: '🧸', color: 'bg-purple-50 text-purple-700 border-purple-200' };
    case 'VEGETABLES':
    case 'VEG':
      return { label: 'Vegetables', icon: '🥦', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'BEAUTY':
      return { label: 'Beauty Banner', icon: '💄', color: 'bg-pink-50 text-pink-700 border-pink-200' };
    case 'KIRANA':
    case 'GROCERY':
      return { label: 'Kirana Banner', icon: '🛒', color: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'RIDER':
      return { label: 'Rider App', icon: '🛵', color: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'SUPPLIER':
    case 'RESTAURANT':
    case 'STORE':
      return { label: 'Store Partner', icon: '🏪', color: 'bg-teal-50 text-teal-700 border-teal-200' };
    case 'SPLASH':
    case 'SPLASH_SCREEN':
      return { label: 'Splash Screen', icon: '🚀', color: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200' };
    case 'ROLE_SELECTION':
    case 'ROLE':
      return { label: 'Role Screen', icon: '👋', color: 'bg-cyan-50 text-cyan-700 border-cyan-200' };
    case 'CUSTOMER_SIGNUP':
    case 'CUSTOMER_LOGIN':
      return { label: 'Customer SignUp', icon: '👤', color: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'SUPPLIER_SIGNUP':
    case 'SUPPLIER_LOGIN':
      return { label: 'Supplier SignUp', icon: '🏪', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'DELIVERY_SIGNUP':
    case 'DELIVERY_LOGIN':
      return { label: 'Delivery SignUp', icon: '🛵', color: 'bg-sky-50 text-sky-700 border-sky-200' };
    default:
      return { label: t, icon: '🖼️', color: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
};

const Banners = () => {
  const [banners, setBanners] = createSignal(adminBanners());
  const [loading, setLoading] = createSignal(!adminBannersLoaded());
  const [uploading, setUploading] = createSignal(false);
  const [deletingId, setDeletingId] = createSignal(null);
  const [replacingId, setReplacingId] = createSignal(null);
  const [error, setError] = createSignal(null);
  const [successMsg, setSuccessMsg] = createSignal(null);
  
  const [selectedFile, setSelectedFile] = createSignal(null);
  const [previewUrl, setPreviewUrl] = createSignal(null);
  let fileInputRef;
  const replaceInputRefs = {};
  const [activeTab, setActiveTab] = createSignal('ALL');
  const [uploadTarget, setUploadTarget] = createSignal('USER');
  const [zoomImage, setZoomImage] = createSignal(null);

  const fetchBanners = async (force = false) => {
    try {
      if (!adminBannersLoaded() || force) {
        setLoading(true);
      }
      setError(null);
      const data = await fetchBannersCached(force);
      setBanners(data || []);
    } catch (err) {
      console.error(err);
      setError('Failed to load images from server');
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    if (adminBannersLoaded()) {
      setBanners(adminBanners());
      setLoading(false);
    }
    fetchBanners(false);
  });

  const handleFileSelect = (e) => {
    setError(null);
    const file = e.target.files[0];
    if (!file) return;

    const isImg = file.type.startsWith('image/') || /\.(jpe?g|png|webp|jfif|avif|heic|heif|gif|bmp)$/i.test(file.name);
    if (!isImg) {
      setError('Please select a valid image file (JPG, PNG, WEBP, etc.)');
      return;
    }

    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  };

  const handleUploadSubmit = async () => {
    const file = selectedFile();
    if (!file) return;

    const targetBanners = banners().filter(b => isTargetMatch(b.target, uploadTarget()));
    if (targetBanners.length >= 15) {
      setError(`Maximum 15 banners allowed for ${uploadTarget()}`);
      return;
    }

    setUploading(true);
    setError(null);
    const formData = new FormData();
    formData.append('image', file);
    formData.append('order', targetBanners.length);
    formData.append('target', uploadTarget());

    try {
      const res = await api.post('/banner/upload', formData);
      if (res.data?.success && res.data.data) {
        setBanners(prev => [res.data.data, ...prev]);
        setSuccessMsg(`Image uploaded successfully for ${uploadTarget()}!`);
        cancelUpload();
        setTimeout(() => setSuccessMsg(null), 3500);
      }
    } catch (err) {
      console.error('Banner upload error:', err);
      const serverMsg = err.response?.data?.message || err.message || 'Failed to upload image';
      setError(serverMsg);
    } finally {
      setUploading(false);
    }
  };

  const cancelUpload = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setError(null);
    if (fileInputRef) fileInputRef.value = '';
  };

  const handleReplaceBanner = async (banner, file) => {
    if (!file) return;

    const isImg = file.type.startsWith('image/') || /\.(jpe?g|png|webp|jfif|avif|heic|heif|gif|bmp)$/i.test(file.name);
    if (!isImg) {
      setError('Please select a valid image file (JPG, PNG, WEBP, etc.)');
      return;
    }

    try {
      setReplacingId(banner._id);
      setError(null);

      const formData = new FormData();
      formData.append('image', file);
      formData.append('order', banner.order !== undefined ? banner.order : 0);
      formData.append('target', banner.target || 'USER');

      const res = await api.post('/banner/upload', formData);
      if (res.data?.success && res.data.data) {
        const newBanner = res.data.data;
        setBanners(prev => prev.map(b => b._id === banner._id ? newBanner : b));
        setSuccessMsg('इमेज सफलतापूर्वक बदल दी गई! (Image replaced successfully)');
        setTimeout(() => setSuccessMsg(null), 3500);

        api.delete(`/banner/${banner._id}`).catch(err => {
          console.warn('Note deleting replaced banner:', err.message);
        });
      } else {
        setError(res.data?.message || 'Failed to replace image');
      }
    } catch (err) {
      console.error('Replace error:', err);
      setError(err.response?.data?.message || err.message || 'Failed to replace image');
    } finally {
      setReplacingId(null);
    }
  };

  const handleDelete = async (id, targetLabel) => {
    const confirmDelete = window.confirm(`क्या आप यह इमेज (${targetLabel || 'Image'}) permanently हटाना चाहते हैं?\nAre you sure you want to delete this image?`);
    if (!confirmDelete) return;
    
    try {
      setDeletingId(id);
      setError(null);
      const res = await api.delete(`/banner/${id}`);
      if (res.data?.success) {
        setBanners(prev => prev.filter(b => b._id !== id));
        setSuccessMsg('इमेज सफलतापूर्वक हटा दी गई! (Image deleted successfully)');
        if (zoomImage()?._id === id) setZoomImage(null);
        setTimeout(() => setSuccessMsg(null), 3000);
      } else {
        setError(res.data?.message || 'Failed to delete banner');
      }
    } catch (err) {
      console.error('Delete error:', err);
      setError(err.response?.data?.message || err.message || 'Failed to delete banner');
    } finally {
      setDeletingId(null);
    }
  };

  const toggleStatus = async (banner) => {
    try {
      const newStatus = banner.status === 'Active' ? 'Inactive' : 'Active';
      const res = await api.put(`/banner/${banner._id}`, { status: newStatus });
      if (res.data?.success) {
        setBanners(banners().map(b => b._id === banner._id ? { ...b, status: newStatus } : b));
        setSuccessMsg(`Banner marked as ${newStatus}!`);
        setTimeout(() => setSuccessMsg(null), 2500);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to update banner status');
    }
  };

  const changeOrder = async (banner, newOrder) => {
    try {
      const res = await api.put(`/banner/${banner._id}`, { order: newOrder });
      if (res.data?.success) {
        fetchBanners();
      }
    } catch (err) {
      console.error(err);
      setError('Failed to update banner order');
    }
  };

  const userCount = () => banners().filter(b => isTargetMatch(b.target, 'USER')).length;
  const foodCount = () => banners().filter(b => isTargetMatch(b.target, 'FOOD')).length;
  const fashionCount = () => banners().filter(b => isTargetMatch(b.target, 'FASHION')).length;
  const toysCount = () => banners().filter(b => isTargetMatch(b.target, 'TOYS')).length;
  const vegCount = () => banners().filter(b => isTargetMatch(b.target, 'VEGETABLES')).length;
  const beautyCount = () => banners().filter(b => isTargetMatch(b.target, 'BEAUTY')).length;
  const kiranaCount = () => banners().filter(b => isTargetMatch(b.target, 'KIRANA')).length;
  const riderCount = () => banners().filter(b => isTargetMatch(b.target, 'RIDER')).length;
  const supplierCount = () => banners().filter(b => isTargetMatch(b.target, 'SUPPLIER')).length;
  const splashCount = () => banners().filter(b => isTargetMatch(b.target, 'SPLASH')).length;
  const roleCount = () => banners().filter(b => isTargetMatch(b.target, 'ROLE_SELECTION')).length;
  const custSignupCount = () => banners().filter(b => isTargetMatch(b.target, 'CUSTOMER_SIGNUP')).length;
  const suppSignupCount = () => banners().filter(b => isTargetMatch(b.target, 'SUPPLIER_SIGNUP')).length;
  const delivSignupCount = () => banners().filter(b => isTargetMatch(b.target, 'DELIVERY_SIGNUP')).length;

  const filteredBanners = () => banners().filter(b => isTargetMatch(b.target, activeTab()));

  const tabOptions = () => [
    { id: 'ALL', label: 'All', count: banners().length },
    { id: 'USER', label: '🏠 Customer', count: userCount() },
    { id: 'FOOD', label: '🍔 Food', count: foodCount() },
    { id: 'FASHION', label: '👗 Fashion', count: fashionCount() },
    { id: 'TOYS', label: '🧸 Toys', count: toysCount() },
    { id: 'VEGETABLES', label: '🥦 Vegetables', count: vegCount() },
    { id: 'BEAUTY', label: '💄 Beauty', count: beautyCount() },
    { id: 'KIRANA', label: '🛒 Kirana', count: kiranaCount() },
    { id: 'RIDER', label: '🛵 Rider', count: riderCount() },
    { id: 'SUPPLIER', label: '🏪 Store', count: supplierCount() },
    { id: 'SPLASH', label: '🚀 Splash', count: splashCount() },
    { id: 'ROLE_SELECTION', label: '👋 Role', count: roleCount() },
    { id: 'CUSTOMER_SIGNUP', label: '👤 Customer SignUp', count: custSignupCount() },
    { id: 'SUPPLIER_SIGNUP', label: '🏪 Supplier SignUp', count: suppSignupCount() },
    { id: 'DELIVERY_SIGNUP', label: '🛵 Delivery SignUp', count: delivSignupCount() },
  ];

  const targetUploadOptions = [
    { id: 'USER', label: '🏠 Customer Home' },
    { id: 'CUSTOMER_SIGNUP', label: '👤 Customer SignUp' },
    { id: 'SUPPLIER_SIGNUP', label: '🏪 Supplier SignUp' },
    { id: 'DELIVERY_SIGNUP', label: '🛵 Delivery SignUp' },
    { id: 'RIDER', label: '🛵 Rider App' },
    { id: 'SUPPLIER', label: '🏪 Store Partner' },
    { id: 'FOOD', label: '🍔 Food' },
    { id: 'FASHION', label: '👗 Fashion' },
    { id: 'TOYS', label: '🧸 Toys' },
    { id: 'VEGETABLES', label: '🥦 Vegetables' },
    { id: 'BEAUTY', label: '💄 Beauty' },
    { id: 'KIRANA', label: '🛒 Kirana' },
    { id: 'SPLASH', label: '🚀 Splash Screen' },
    { id: 'ROLE_SELECTION', label: '👋 Role Screen' },
  ];

  return (
    <div class="space-y-6 pb-12">
      {/* Page Header */}
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center text-white shadow-md shadow-pink-500/20">
            <Image size={24} />
          </div>
          <div>
            <h1 class="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              App Promotional Banners & Media Studio
            </h1>
            <p class="text-xs text-slate-500 font-medium">
              Admin panel par lagaye gaye sabhi images ko dekhein aur ek-ek image ko direct hatayein ya badlein (Real-time Replace)
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            onClick={() => fetchBanners(true)}
            disabled={loading()}
            class="px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
            title="Refresh list"
          >
            <RefreshCw size={14} class={loading() ? 'animate-spin text-indigo-600' : 'text-slate-500'} />
            <span>Refresh Images</span>
          </button>

          <div class="bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-sm text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Total Active Images: <strong class="text-indigo-600">{banners().length}</strong></span>
          </div>
        </div>
      </div>

      {/* Notifications */}
      <Show when={error()}>
        <div class="bg-rose-50 border border-rose-200 p-4 rounded-2xl flex items-center text-rose-700 text-sm font-bold shadow-sm">
          <AlertCircle size={20} class="mr-2.5 text-rose-500 shrink-0" />
          <span>{error()}</span>
          <button onClick={() => setError(null)} class="ml-auto text-rose-400 hover:text-rose-700 cursor-pointer">
            <X size={16} />
          </button>
        </div>
      </Show>

      <Show when={successMsg()}>
        <div class="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl flex items-center text-emerald-800 text-sm font-bold shadow-sm">
          <CheckCircle2 size={20} class="mr-2.5 text-emerald-600 shrink-0" />
          <span>{successMsg()}</span>
          <button onClick={() => setSuccessMsg(null)} class="ml-auto text-emerald-400 hover:text-emerald-700 cursor-pointer">
            <X size={16} />
          </button>
        </div>
      </Show>

      {/* Upload Section */}
      <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm space-y-4">
        <div class="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
          <div>
            <h3 class="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles size={18} class="text-amber-500" />
              Upload New Promotional Banner / Image
            </h3>
            <p class="text-xs text-slate-500 font-medium">High-resolution banner graphic with automatic WebP compression & mobile scaling</p>
          </div>
          
          <div class="flex flex-wrap gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
            <For each={targetUploadOptions}>
              {(t) => (
                <button
                  onClick={() => setUploadTarget(t.id)}
                  class={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    uploadTarget() === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              )}
            </For>
          </div>
        </div>
        
        <Show
          when={previewUrl()}
          fallback={
            <div class="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl p-8 bg-slate-50/60 hover:bg-slate-50 transition-colors">
              <Upload size={32} class="text-slate-400 mb-3" />
              <p class="text-slate-700 font-bold text-sm mb-1">
                Select an image file for <span class="text-rose-600 font-black">{uploadTarget()}</span>
              </p>
              <p class="text-slate-400 text-xs mb-4">Supported formats: JPG, PNG, WEBP, AVIF, JFIF (Max 15MB)</p>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/jpeg, image/png, image/webp, image/jfif, image/avif"
                class="hidden"
              />
              <button
                onClick={() => fileInputRef?.click()}
                class="px-5 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white shadow-md shadow-rose-500/25 transition-all cursor-pointer"
              >
                Choose Image File
              </button>
            </div>
          }
        >
          <div class="space-y-4">
            <div class="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 h-56 flex items-center justify-center p-2">
              <img src={previewUrl()} alt="Preview" class="max-h-full max-w-full object-contain rounded-xl shadow-sm" />
              <div class="absolute top-3 right-3 bg-white/95 backdrop-blur-sm px-3 py-1 rounded-lg text-xs font-bold text-slate-800 shadow-sm border border-slate-200">
                Target Section: <strong class="text-indigo-600">{uploadTarget()}</strong>
              </div>
            </div>
            <div class="flex space-x-3">
              <button
                onClick={handleUploadSubmit}
                disabled={uploading()}
                class="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white py-2.5 rounded-xl font-bold text-xs flex items-center justify-center transition-all disabled:opacity-50 shadow-md shadow-emerald-600/20 cursor-pointer"
              >
                {uploading() ? 'Compressing & Publishing...' : <><Check size={16} class="mr-1.5" /> Confirm & Upload Image for {uploadTarget()}</>}
              </button>
              <button
                onClick={cancelUpload}
                disabled={uploading()}
                class="px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center transition-all cursor-pointer"
              >
                <X size={16} class="mr-1" /> Cancel
              </button>
            </div>
          </div>
        </Show>
      </div>

      {/* Unified All Images List */}
      <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm space-y-5">
        <div class="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
          <div>
            <h3 class="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Image size={18} class="text-indigo-600" />
              Active Media Gallery & Manage Images
            </h3>
            <p class="text-xs text-slate-500 font-medium">Filter by app section, preview live graphics, replace instantly or delete permanently</p>
          </div>

          {/* Tab Filter */}
          <div class="flex flex-wrap gap-1 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
            <For each={tabOptions()}>
              {(tab) => (
                <button
                  onClick={() => setActiveTab(tab.id)}
                  class={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab() === tab.id
                      ? 'bg-white text-indigo-600 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span class={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    activeTab() === tab.id ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              )}
            </For>
          </div>
        </div>

        {/* Banners Grid */}
        <Show when={loading()}>
          <div class="flex flex-col items-center justify-center py-16 text-slate-400">
            <RefreshCw size={28} class="animate-spin mb-2 text-indigo-500" />
            <p class="text-xs font-bold">Loading media items...</p>
          </div>
        </Show>

        <Show when={!loading() && filteredBanners().length === 0}>
          <div class="text-center py-16 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-8">
            <Image size={36} class="mx-auto text-slate-300 mb-2" />
            <p class="text-slate-700 font-bold text-sm mb-1">
              No {activeTab() === 'ALL' ? '' : activeTab()} images found
            </p>
            <p class="text-slate-400 text-xs">Upload an image using the form above to activate it.</p>
          </div>
        </Show>

        <Show when={!loading() && filteredBanners().length > 0}>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <For each={filteredBanners()}>
              {(banner, index) => {
                const badge = () => getTargetBadge(banner.target);
                const imgUrl = () => getUploadUrl(banner.imageUrl);
                const isDeleting = () => deletingId() === banner._id;
                const isReplacing = () => replacingId() === banner._id;

                return (
                  <div class="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between shadow-sm hover:shadow-md hover:border-slate-300 transition-all group">
                    <div class="space-y-3">
                      {/* Top Row: Target Badge + Position + Active Status */}
                      <div class="flex items-center justify-between gap-2">
                        <span class={`text-xs px-2.5 py-1 rounded-xl font-black border flex items-center gap-1.5 ${badge().color}`}>
                          <span>{badge().icon}</span>
                          <span>{badge().label}</span>
                        </span>

                        <div class="flex items-center gap-1.5">
                          <button
                            onClick={() => toggleStatus(banner)}
                            class={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                              banner.status === 'Active' 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' 
                                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                            }`}
                          >
                            {banner.status === 'Active' ? '🟢 Active' : '⚪ Inactive'}
                          </button>
                        </div>
                      </div>

                      {/* Image Preview Container */}
                      <div 
                        onClick={() => setZoomImage(banner)}
                        class="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-44 flex items-center justify-center cursor-pointer group-hover:border-indigo-300 transition-all"
                      >
                        <img 
                          src={`${imgUrl()}?v=${new Date(banner.createdAt || Date.now()).getTime()}`} 
                          alt="Banner Preview" 
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = 'https://placehold.co/600x300/F1F5F9/475569?text=Image+Missing+or+Broken';
                          }}
                          class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" 
                        />
                        <div class="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span class="bg-white/95 text-slate-900 text-xs font-black px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-1.5">
                            <Eye size={14} /> Tap to Zoom
                          </span>
                        </div>
                      </div>

                      {/* Meta info */}
                      <div class="space-y-1">
                        <div class="text-[11px] font-bold text-slate-700 truncate" title={banner.imageUrl}>
                          📁 {banner.imageUrl ? banner.imageUrl.split('/').pop() : 'Direct URL'}
                        </div>
                        <div class="text-[10px] text-slate-400 font-medium">
                          Added: {banner.createdAt ? new Date(banner.createdAt).toLocaleString() : 'Recent'}
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons Row */}
                    <div class="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-slate-100">
                      {/* Order adjustment */}
                      <div class="flex border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                        <button 
                          onClick={() => changeOrder(banner, Math.max(0, (banner.order || 0) - 1))}
                          class="p-1.5 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                          title="Move Earlier"
                        >
                          <MoveUp size={13} />
                        </button>
                        <span class="px-2 text-[11px] font-black text-slate-600 flex items-center">
                          #{(banner.order || 0) + 1}
                        </span>
                        <button 
                          onClick={() => changeOrder(banner, (banner.order || 0) + 1)}
                          class="p-1.5 hover:bg-slate-200 border-l border-slate-200 text-slate-600 transition-colors cursor-pointer"
                          title="Move Later"
                        >
                          <MoveDown size={13} />
                        </button>
                      </div>

                      {/* Replace Button with File Input */}
                      <input
                        type="file"
                        ref={el => replaceInputRefs[banner._id] = el}
                        accept="image/*"
                        class="hidden"
                        onChange={(e) => {
                          const file = e.currentTarget.files?.[0];
                          if (file) handleReplaceBanner(banner, file);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => replaceInputRefs[banner._id]?.click()}
                        disabled={isReplacing() || isDeleting()}
                        class="py-1.5 px-3 bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-700 rounded-xl font-bold text-xs transition-all border border-blue-200 flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                        title="Replace image without page reload"
                      >
                        <Show
                          when={isReplacing()}
                          fallback={
                            <>
                              <RefreshCcw size={13} />
                              <span>बदलें / Replace</span>
                            </>
                          }
                        >
                          <div class="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                        </Show>
                      </button>

                      {/* Prominent Red Delete Button */}
                      <button 
                        onClick={() => handleDelete(banner._id, badge().label)}
                        disabled={isDeleting() || isReplacing()}
                        class="py-1.5 px-3 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 rounded-xl font-bold text-xs transition-all border border-rose-200 flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                        title="Delete this image"
                      >
                        <Show
                          when={isDeleting()}
                          fallback={
                            <>
                              <Trash2 size={13} />
                              <span>हटाएं / Delete</span>
                            </>
                          }
                        >
                          <div class="w-3.5 h-3.5 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
                        </Show>
                      </button>
                    </div>
                  </div>
                );
              }}
            </For>
          </div>
        </Show>
      </div>

      {/* Zoom / Lightbox Modal */}
      <Show when={zoomImage()}>
        <div
          class="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomImage(null)}
        >
          <div
            class="bg-white rounded-3xl max-w-3xl w-full p-6 shadow-2xl border border-white/20 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="text-sm font-black text-slate-900">
                  {getTargetBadge(zoomImage().target).icon} {getTargetBadge(zoomImage().target).label}
                </span>
                <span class="text-xs px-2.5 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700">
                  {zoomImage().status}
                </span>
              </div>
              <button
                onClick={() => setZoomImage(null)}
                class="p-2 hover:bg-slate-100 rounded-xl text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div class="rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 max-h-[70vh] flex items-center justify-center p-2">
              <img
                src={`${getUploadUrl(zoomImage().imageUrl)}?v=${new Date(zoomImage().createdAt || Date.now()).getTime()}`}
                alt="Enlarged Banner"
                class="max-h-[65vh] max-w-full object-contain rounded-xl"
              />
            </div>

            <div class="flex items-center justify-between text-xs text-slate-500">
              <span class="font-mono truncate max-w-xs">{zoomImage().imageUrl}</span>
              <div class="flex items-center gap-2">
                <a
                  href={getUploadUrl(zoomImage().imageUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold flex items-center gap-1 transition-all"
                >
                  <ExternalLink size={13} /> Open Original
                </a>
                <button
                  onClick={() => {
                    handleDelete(zoomImage()._id, getTargetBadge(zoomImage().target).label);
                  }}
                  class="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 rounded-xl font-bold border border-rose-200 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Trash2 size={13} /> Delete Image
                </button>
              </div>
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
};

export default Banners;

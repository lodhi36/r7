import { createSignal, createEffect, onMount, For, Show } from 'solid-js';
import {
  Monitor,
  Smartphone,
  Upload,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Eye,
  Trash2,
  Sparkles,
  Layers,
  Save,
  Check,
  X,
  FileCode,
  Image as ImageIcon,
  Zap,
  Sliders,
  ShieldAlert,
  ArrowRight
} from 'lucide-solid';
import api, { getUploadUrl } from '../services/api';
import { adminScreenMedia, adminScreenMediaLoaded, adminFashionDemographics, fetchScreenMediaCached } from '../services/adminStore';
import { AdminLottiePlayer } from '../components/AdminLottiePlayer';

const APPROVED_SCREENS = [
  {
    screenId: 'CUSTOMER_SPLASH',
    role: 'CUSTOMER',
    name: 'Customer App Splash Screen',
    category: 'Customer App • Launch',
    description: 'Dedicated launch splash image or Lottie animation for the Customer App (RideHub).',
    allowedTypes: ['IMAGE', 'LOTTIE'],
    icon: '🚀',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    isRestricted: false,
  },
  {
    screenId: 'CUSTOMER_SIGNUP',
    role: 'CUSTOMER',
    name: 'Customer Login & Signup Screen',
    category: 'Customer App • Onboarding',
    description: 'Top motion & animation card (Lottie / Banner) on Customer Registration & Login screen.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🎬',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    isRestricted: false,
  },
  {
    screenId: 'CUSTOMER_HOME',
    role: 'CUSTOMER',
    name: 'Customer Home',
    category: 'Customer App • Home Feed',
    description: 'Hero promotional carousel and dynamic Lottie spotlight on the main customer feed.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🏠',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    isRestricted: false,
  },
  {
    screenId: 'FOOD_BANNER',
    role: 'CUSTOMER',
    name: 'Food Screen Banner & Animation',
    category: 'Customer App • Food Category',
    description: 'Promotional hero banners and animations for food delivery, restaurants, and snack menus.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🍔',
    badgeColor: 'bg-orange-50 text-orange-700 border-orange-200',
    isRestricted: false,
  },
  {
    screenId: 'FASHION_BANNER',
    role: 'CUSTOMER',
    name: 'Fashion Screen Banner & Animation',
    category: 'Customer App • Fashion Category',
    description: 'Festival/sale banners, animations, and demographic cards (Men, Women, Kids) for Fashion.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '👗',
    badgeColor: 'bg-pink-50 text-pink-700 border-pink-200',
    isRestricted: false,
    hasDemographics: true,
  },
  {
    screenId: 'TOYS_BANNER',
    role: 'CUSTOMER',
    name: 'Toys Screen Banner & Animation',
    category: 'Customer App • Toys Category',
    description: 'Hero promotional banners and animations for Toys, Games, and Baby/Kids collection.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🧸',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    isRestricted: false,
  },
  {
    screenId: 'VEGETABLES_BANNER',
    role: 'CUSTOMER',
    name: 'Vegetables Screen Banner & Animation',
    category: 'Customer App • Vegetables Category',
    description: 'Farm-fresh promotional banners and animations for Vegetables, Greens & Fresh Fruits.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🥦',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    isRestricted: false,
  },
  {
    screenId: 'BEAUTY_BANNER',
    role: 'CUSTOMER',
    name: 'Beauty Screen Banner & Animation',
    category: 'Customer App • Beauty Category',
    description: 'Cosmetics, skincare, grooming essentials promotional banners and dynamic animations.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '💄',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
    isRestricted: false,
  },
  {
    screenId: 'KIRANA_BANNER',
    role: 'CUSTOMER',
    name: 'Kirana / Grocery Banner & Animation',
    category: 'Customer App • Kirana Category',
    description: 'Super-fast grocery deals, daily essentials banners and animations for Kirana.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🛒',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    isRestricted: false,
  },
  {
    screenId: 'CATEGORY_IMAGES',
    role: 'CUSTOMER',
    name: 'Category Catalog Media',
    category: 'Customer App • Catalog Media',
    description: 'Master category catalog visual assets for Food, Fashion, Groceries, Beauty, etc.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '📦',
    badgeColor: 'bg-slate-50 text-slate-700 border-slate-200',
    isRestricted: false,
  },
  {
    screenId: 'PRODUCT_PROMOTION',
    role: 'CUSTOMER',
    name: 'Product Promotion Banner',
    category: 'Customer App • Deals & Discounts',
    description: 'Special promotion banners and checkout discount cards.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🏷️',
    badgeColor: 'bg-teal-50 text-teal-700 border-teal-200',
    isRestricted: false,
  },
  {
    screenId: 'SUPPLIER_SPLASH',
    role: 'SUPPLIER',
    name: 'Supplier App Splash Screen',
    category: 'Supplier App • Launch',
    description: 'Dedicated launch splash image or Lottie animation for the Supplier Partner App (RideHub Partner).',
    allowedTypes: ['IMAGE', 'LOTTIE'],
    icon: '🏪',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    isRestricted: false,
  },
  {
    screenId: 'SUPPLIER_SIGNUP',
    role: 'SUPPLIER',
    name: 'Supplier Login & Signup Screen',
    category: 'Supplier App • Onboarding',
    description: 'Store registration animation, marketing graphics and merchant onboarding artwork.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '📝',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    isRestricted: false,
  },
  {
    screenId: 'SUPPLIER_PENDING',
    role: 'SUPPLIER',
    name: 'Supplier Verification Pending Screen',
    category: 'Supplier App • Pending Review',
    description: 'Dynamic banner or Lottie animation displayed while a Store Partner awaits Admin approval.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '⏳',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    isRestricted: false,
  },
  {
    screenId: 'SUPPLIER_HOME',
    role: 'SUPPLIER',
    name: 'Supplier Home Screen',
    category: 'Supplier App • Dashboard',
    description: 'Merchant dashboard banners, business guides, and supplier community posters.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🏬',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    isRestricted: false,
  },
  {
    screenId: 'DELIVERY_SPLASH',
    role: 'DELIVERY',
    name: 'Delivery App Splash Screen',
    category: 'Delivery App • Launch',
    description: 'Dedicated launch splash image or Lottie animation for the Delivery Partner App (RideHub Delivery).',
    allowedTypes: ['IMAGE', 'LOTTIE'],
    icon: '⚡',
    badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    isRestricted: false,
  },
  {
    screenId: 'DELIVERY_SIGNUP',
    role: 'DELIVERY',
    name: 'Delivery Login & Signup Screen',
    category: 'Delivery App • Onboarding',
    description: 'Hero artwork, motion animations and partner banners on Delivery Partner Registration & Login.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🛵',
    badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    isRestricted: false,
  },
  {
    screenId: 'DELIVERY_PENDING',
    role: 'DELIVERY',
    name: 'Delivery Verification Pending Screen',
    category: 'Delivery App • Pending Review',
    description: 'Dynamic banner or Lottie animation displayed while a Delivery Rider awaits Admin approval.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🛡️',
    badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    isRestricted: false,
  },
  {
    screenId: 'RIDER_HOME',
    role: 'DELIVERY',
    name: 'Delivery Rider Home Screen',
    category: 'Delivery App • Rider Feed',
    description: 'Incentive announcements, safety notices, and bonus posters for Delivery Partners.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '🏁',
    badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    isRestricted: false,
  },
  {
    screenId: 'LIVE_TRACKING',
    role: 'DELIVERY',
    name: 'Live Order Tracking Screen',
    category: 'Delivery & Customer • Live Tracking',
    description: 'Promotional banners and dynamic Lottie animations displayed on the Live Order Tracking screen.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '📍',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    isRestricted: false,
    restrictionReason: '',
  },
  {
    screenId: 'SPLASH_SCREEN',
    role: 'SHARED',
    name: 'Default / Fallback Splash Screen',
    category: 'Shared Fallback • Launch',
    description: 'Global fallback splash screen used if a role-specific splash has no upload yet.',
    allowedTypes: ['IMAGE', 'LOTTIE'],
    icon: '✨',
    badgeColor: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    isRestricted: false,
  },
  {
    screenId: 'ROLE_SELECTION',
    role: 'SHARED',
    name: 'Legacy Role Selection Screen',
    category: 'Shared • Multivendor Fallback',
    description: 'Hero artwork for legacy combined Role Selection screen.',
    allowedTypes: ['IMAGE', 'BANNER', 'LOTTIE'],
    icon: '👥',
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    isRestricted: false,
  },
];

const ROLE_TABS = [
  { id: 'ALL', label: 'All Apps', icon: '📱' },
  { id: 'CUSTOMER', label: 'Customer App', icon: '🛒' },
  { id: 'SUPPLIER', label: 'Supplier App', icon: '🏪' },
  { id: 'DELIVERY', label: 'Delivery App', icon: '🛵' },
];

const INITIAL_SCREENS_STATE = APPROVED_SCREENS.map((s) => ({
  screenId: s.screenId,
  screenName: s.name,
  allowedMediaTypes: s.allowedTypes || ['IMAGE', 'BANNER', 'LOTTIE'],
  currentMediaType: s.allowedTypes?.includes('IMAGE') && s.allowedTypes?.includes('LOTTIE') ? 'BOTH' : (s.allowedTypes?.[0] || 'NONE'),
  displayMode: 'BOTH',
  mediaUrl: '',
  imageUrl: '',
  lottieUrl: '',
  isActive: !s.isRestricted,
  isRestricted: Boolean(s.isRestricted),
  restrictionReason: s.restrictionReason || '',
  title: s.name,
  description: s.description,
  lottieConfig: { speed: 1.0, loop: true, autoplay: true },
}));

const ScreenMediaManager = () => {
  const getInitialScreens = () => {
    const cached = adminScreenMedia();
    if (adminScreenMediaLoaded() && Array.isArray(cached) && cached.length > 0) {
      const serverMap = new Map(cached.map((s) => [s.screenId, s]));
      return APPROVED_SCREENS.map((meta) => {
        const serverDoc = serverMap.get(meta.screenId);
        return serverDoc || {
          screenId: meta.screenId,
          screenName: meta.name,
          allowedMediaTypes: meta.allowedTypes,
          currentMediaType: 'BOTH',
          displayMode: 'BOTH',
          isActive: !meta.isRestricted,
          isRestricted: Boolean(meta.isRestricted),
          restrictionReason: meta.restrictionReason || '',
          title: meta.name,
          description: meta.description,
          lottieConfig: { speed: 1.0, loop: true, autoplay: true },
        };
      });
    }
    return INITIAL_SCREENS_STATE;
  };

  const [screensData, setScreensData] = createSignal(getInitialScreens());
  const [selectedRoleTab, setSelectedRoleTab] = createSignal('ALL');
  const [selectedScreenId, setSelectedScreenId] = createSignal('CUSTOMER_HOME');
  const filteredScreens = () => {
    const role = selectedRoleTab();
    if (role === 'ALL') return APPROVED_SCREENS;
    return APPROVED_SCREENS.filter((s) => s.role === role || (role === 'CUSTOMER' && s.screenId === 'LIVE_TRACKING'));
  };
  const handleSelectRoleTab = (roleId) => {
    setSelectedRoleTab(roleId);
    const list = roleId === 'ALL'
      ? APPROVED_SCREENS
      : APPROVED_SCREENS.filter((s) => s.role === roleId || (roleId === 'CUSTOMER' && s.screenId === 'LIVE_TRACKING'));
    if (list.length > 0 && !list.some((s) => s.screenId === selectedScreenId())) {
      setSelectedScreenId(list[0].screenId);
    }
  };
  const [loading, setLoading] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const [successMsg, setSuccessMsg] = createSignal(null);
  const [errorMsg, setErrorMsg] = createSignal(null);

  // Separate states for Image upload & Lottie upload
  const [selectedImageFile, setSelectedImageFile] = createSignal(null);
  const [imagePreview, setImagePreview] = createSignal(null);

  const [selectedLottieFile, setSelectedLottieFile] = createSignal(null);
  const [lottiePreview, setLottiePreview] = createSignal(null);
  const [lottieSpeed, setLottieSpeed] = createSignal(1.0);
  const [lottieLoop, setLottieLoop] = createSignal(true);
  const [lottieAutoplay, setLottieAutoplay] = createSignal(true);
  const [lottieJsonError, setLottieJsonError] = createSignal(null);

  // Screen meta fields
  const [mediaTitle, setMediaTitle] = createSignal('');
  const [mediaDescription, setMediaDescription] = createSignal('');
  const [displayMode, setDisplayMode] = createSignal('BOTH');

  // Fashion Demographics State
  const [fashionDemographics, setFashionDemographics] = createSignal(adminFashionDemographics() || {
    men: '',
    women: '',
    kids: '',
  });
  const [demographicUploading, setDemographicUploading] = createSignal({
    men: false,
    women: false,
    kids: false,
  });

  let imageInputRef;
  let lottieInputRef;

  // Fetch all screen media configurations
  const fetchScreenMedia = async (force = false) => {
    try {
      setErrorMsg(null);
      const data = await fetchScreenMediaCached(force);
      if (data?.screens && Array.isArray(data.screens)) {
        const serverMap = new Map(data.screens.map((s) => [s.screenId, s]));
        setScreensData((prev) =>
          APPROVED_SCREENS.map((meta) => {
            const serverDoc = serverMap.get(meta.screenId);
            return serverDoc || prev.find((p) => p.screenId === meta.screenId) || {
              screenId: meta.screenId,
              screenName: meta.name,
              allowedMediaTypes: meta.allowedTypes,
              currentMediaType: 'BOTH',
              displayMode: 'BOTH',
              isActive: !meta.isRestricted,
              isRestricted: Boolean(meta.isRestricted),
              restrictionReason: meta.restrictionReason || '',
              title: meta.name,
              description: meta.description,
              lottieConfig: { speed: 1.0, loop: true, autoplay: true },
            };
          })
        );
      }
      if (data?.demographics) {
        setFashionDemographics(data.demographics);
      }
    } catch (err) {
      console.warn('Note: Screen media fetch fallback in effect:', err.message);
    }
  };

  onMount(() => {
    fetchScreenMedia(false);
  });

  const getCurrentScreenConfig = () => screensData().find((s) => s.screenId === selectedScreenId()) || {};
  const getScreenMeta = () => APPROVED_SCREENS.find((s) => s.screenId === selectedScreenId()) || APPROVED_SCREENS[0];

  createEffect(() => {
    const id = selectedScreenId();
    const cfg = getCurrentScreenConfig();

    setSelectedImageFile(null);
    setImagePreview(null);
    setSelectedLottieFile(null);
    setLottiePreview(null);
    setLottieJsonError(null);

    if (cfg) {
      setMediaTitle(cfg.title || '');
      setMediaDescription(cfg.description || '');
      setDisplayMode(cfg.displayMode || 'BOTH');
      if (cfg.lottieConfig) {
        setLottieSpeed(cfg.lottieConfig.speed || 1.0);
        setLottieLoop(cfg.lottieConfig.loop !== false);
        setLottieAutoplay(cfg.lottieConfig.autoplay !== false);
      }
    }
  });

  // Handle image file selection
  const handleImageFileSelect = (e) => {
    setErrorMsg(null);
    const file = e.target.files[0];
    if (!file) return;

    const isImg = file.type.startsWith('image/') || /\.(jpe?g|png|webp|jfif|avif|gif)$/i.test(file.name);
    if (!isImg) {
      setErrorMsg('Please select a valid image file (PNG, JPG, JPEG, WEBP, AVIF).');
      return;
    }

    setSelectedImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  // Handle Lottie animation file selection (.json or .lottie)
  const handleLottieFileSelect = (e) => {
    setErrorMsg(null);
    setLottieJsonError(null);
    const file = e.target.files[0];
    if (!file) return;

    const fileNameLower = file.name.toLowerCase();
    const isLottieExt = fileNameLower.endsWith('.json') || fileNameLower.endsWith('.lottie');
    if (!isLottieExt && !file.type.includes('json')) {
      setErrorMsg('Please select a valid Lottie animation file (.json or .lottie).');
      return;
    }

    if (fileNameLower.endsWith('.lottie')) {
      setSelectedLottieFile(file);
      setLottiePreview('LOTTIE_FILE');
      setLottieJsonError(null);
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target.result);
          if (typeof parsed !== 'object' || parsed === null) {
            throw new Error('Root JSON must be an object');
          }
          setSelectedLottieFile(file);
          setLottiePreview(parsed);
          setLottieJsonError(null);
        } catch (jsonErr) {
          setLottieJsonError(`Invalid JSON Syntax: ${jsonErr.message}. Please upload a valid Lottie animation.`);
          setSelectedLottieFile(null);
          setLottiePreview(null);
        }
      };
      reader.readAsText(file);
    }
  };

  // Upload & publish Image
  const handleUploadImageSubmit = async () => {
    const file = selectedImageFile();
    const meta = getScreenMeta();
    const screenId = selectedScreenId();
    if (!file) return;
    if (meta.isRestricted) {
      alert('Media uploads are strictly disabled on Live Order Tracking screen.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const formData = new FormData();
      formData.append('mediaFile', file);
      formData.append('uploadType', 'IMAGE');
      formData.append('screenName', meta.name);
      formData.append('title', mediaTitle());
      formData.append('description', mediaDescription());
      formData.append('displayMode', displayMode());

      const res = await api.post(`/screen-media/${screenId}/upload`, formData, { timeout: 120000 });
      if (res.data?.success) {
        setSuccessMsg(`Image banner published live for ${meta.name}!`);
        setSelectedImageFile(null);
        setImagePreview(null);
        if (res.data.screen) {
          setScreensData((prev) =>
            prev.map((s) => (s.screenId === screenId ? res.data.screen : s))
          );
        }
        fetchScreenMedia(true);
        setTimeout(() => setSuccessMsg(null), 4000);
      } else {
        setErrorMsg(res.data?.message || 'Failed to upload image');
      }
    } catch (err) {
      console.error('Image upload error:', err);
      setErrorMsg(err.response?.data?.message || err.message || 'Error uploading image');
    } finally {
      setSaving(false);
    }
  };

  // Upload & publish Lottie Animation
  const handleUploadLottieSubmit = async () => {
    const file = selectedLottieFile();
    const meta = getScreenMeta();
    const screenId = selectedScreenId();
    if (!file) return;
    if (meta.isRestricted) {
      alert('Media uploads are strictly disabled on Live Order Tracking screen.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const formData = new FormData();
      formData.append('mediaFile', file);
      formData.append('uploadType', 'LOTTIE');
      formData.append('screenName', meta.name);
      formData.append('title', mediaTitle());
      formData.append('description', mediaDescription());
      formData.append('displayMode', displayMode());
      formData.append('speed', String(lottieSpeed()));
      formData.append('loop', String(lottieLoop()));
      formData.append('autoplay', String(lottieAutoplay()));

      const res = await api.post(`/screen-media/${screenId}/upload`, formData, { timeout: 120000 });
      if (res.data?.success) {
        setSuccessMsg(`Lottie animation published live for ${meta.name}!`);
        setSelectedLottieFile(null);
        setLottiePreview(null);
        if (res.data.screen) {
          setScreensData((prev) =>
            prev.map((s) => (s.screenId === screenId ? res.data.screen : s))
          );
        }
        fetchScreenMedia(true);
        setTimeout(() => setSuccessMsg(null), 4000);
      } else {
        setErrorMsg(res.data?.message || 'Failed to upload animation');
      }
    } catch (err) {
      console.error('Lottie upload error:', err);
      setErrorMsg(err.response?.data?.message || err.message || 'Error uploading Lottie file');
    } finally {
      setSaving(false);
    }
  };

  // Save display mode change
  const handleDisplayModeChange = async (newMode) => {
    const meta = getScreenMeta();
    const screenId = selectedScreenId();
    if (meta.isRestricted) return;
    setDisplayMode(newMode);
    setScreensData((prev) =>
      prev.map((s) => (s.screenId === screenId ? { ...s, displayMode: newMode } : s))
    );
    try {
      const res = await api.put(`/screen-media/${screenId}`, { displayMode: newMode });
      if (res.data?.success) {
        setSuccessMsg(`Display mode updated to ${newMode}!`);
        if (res.data.screen) {
          setScreensData((prev) =>
            prev.map((s) => (s.screenId === screenId ? res.data.screen : s))
          );
        }
        setTimeout(() => setSuccessMsg(null), 2500);
      }
    } catch (err) {
      console.error('Failed to update display mode:', err);
      const msg = err.response?.data?.message || err.message || 'Failed to update display mode on server';
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(null), 3500);
    }
  };

  // Toggle active status for screen media
  const handleToggleActive = async () => {
    const meta = getScreenMeta();
    const screenId = selectedScreenId();
    const cfg = getCurrentScreenConfig();
    if (meta.isRestricted) return;
    try {
      setSaving(true);
      const updatedStatus = !(cfg.isActive !== false);
      const res = await api.put(`/screen-media/${screenId}`, {
        isActive: updatedStatus,
      });
      if (res.data?.success) {
        setScreensData((prev) =>
          prev.map((s) => (s.screenId === screenId ? { ...s, isActive: updatedStatus } : s))
        );
        setSuccessMsg(`Screen media ${updatedStatus ? 'enabled' : 'disabled'}!`);
        setTimeout(() => setSuccessMsg(null), 3000);
      }
    } catch (err) {
      alert('Failed to update status: ' + (err.response?.data?.message || err.message));
    } finally {
      setSaving(false);
    }
  };

  // Remove individual media (IMAGE, LOTTIE, or ALL)
  const handleRemoveMedia = async (type = 'ALL') => {
    const meta = getScreenMeta();
    const screenId = selectedScreenId();
    if (meta.isRestricted) return;
    const label = type === 'IMAGE' ? 'Image' : type === 'LOTTIE' ? 'Animation' : 'Media';
    if (!window.confirm(`Reset ${label} for ${meta.name}?`)) return;

    try {
      setSaving(true);
      const res = await api.delete(`/screen-media/${screenId}?type=${type}`);
      if (res.data?.success) {
        setSuccessMsg(`${label} removed and reset for ${meta.name}!`);
        if (type === 'IMAGE' || type === 'ALL') {
          setSelectedImageFile(null);
          setImagePreview(null);
        }
        if (type === 'LOTTIE' || type === 'ALL') {
          setSelectedLottieFile(null);
          setLottiePreview(null);
        }
        if (res.data.screen) {
          setScreensData((prev) =>
            prev.map((s) => (s.screenId === screenId ? res.data.screen : s))
          );
        }
        fetchScreenMedia(true);
        setTimeout(() => setSuccessMsg(null), 3000);
      }
    } catch (err) {
      alert('Failed to reset: ' + (err.response?.data?.message || err.message));
    } finally {
      setSaving(false);
    }
  };

  // Upload individual Fashion Demographic image (Men, Women, Kids)
  const handleDemographicUpload = async (target, file) => {
    if (!file) return;
    try {
      setDemographicUploading((prev) => ({ ...prev, [target]: true }));
      const formData = new FormData();
      formData.append('image', file);
      formData.append('target', target);

      const res = await api.post('/settings/fashion-demographics', formData);
      if (res.data?.success && res.data.fashionImages) {
        setFashionDemographics(res.data.fashionImages);
        setSuccessMsg(`${target.toUpperCase()} fashion image updated live!`);
        setTimeout(() => setSuccessMsg(null), 3000);
      }
    } catch (err) {
      alert('Error uploading image: ' + err.message);
    } finally {
      setDemographicUploading((prev) => ({ ...prev, [target]: false }));
    }
  };

  // Remove individual Fashion Demographic image
  const handleDemographicRemove = async (target) => {
    if (!window.confirm(`Reset ${target} fashion image to default?`)) return;
    try {
      setDemographicUploading((prev) => ({ ...prev, [target]: true }));
      const res = await api.post('/settings/fashion-demographics', {
        target,
        removeImage: true,
      });
      if (res.data?.success && res.data.fashionImages) {
        setFashionDemographics(res.data.fashionImages);
        setSuccessMsg(`${target.toUpperCase()} image reset to default!`);
        setTimeout(() => setSuccessMsg(null), 3000);
      }
    } catch (err) {
      alert('Error resetting image: ' + err.message);
    } finally {
      setDemographicUploading((prev) => ({ ...prev, [target]: false }));
    }
  };

  const getActiveImage = () => {
    const cfg = getCurrentScreenConfig();
    return cfg.imageUrl || (cfg.currentMediaType === 'IMAGE' ? cfg.mediaUrl : '');
  };

  const getActiveLottie = () => {
    const cfg = getCurrentScreenConfig();
    return cfg.lottieUrl || (cfg.currentMediaType === 'LOTTIE' ? cfg.mediaUrl : '');
  };

  return (
    <Show when={!loading()} fallback={
      <div class="flex justify-center py-24">
        <div class="w-10 h-10 border-3 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    }>
      <div class="space-y-6">
        {/* Header Bar */}
        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-sm">
              <Monitor size={20} />
            </div>
            <div>
              <h1 class="text-2xl font-black text-slate-900 tracking-tight">Screen Media & Animation Studio</h1>
              <p class="text-xs text-slate-500 font-medium">
                Manage Banner Images and Lottie Animations independently for Customer Home, Category Screens (Food, Fashion, Toys, Veg, Beauty, Kirana)
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 bg-white/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-200 shadow-sm text-xs font-bold text-slate-600">
            <span class="flex items-center gap-1.5 text-emerald-600">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              {APPROVED_SCREENS.length} Dynamic App Screens
            </span>
          </div>
        </div>

        {/* 3-App Role Selector Tabs */}
        <div class="flex flex-wrap gap-2">
          <For each={ROLE_TABS}>
            {(tab) => {
              const active = () => selectedRoleTab() === tab.id;
              const count = () =>
                tab.id === 'ALL'
                  ? APPROVED_SCREENS.length
                  : APPROVED_SCREENS.filter((s) => s.role === tab.id || (tab.id === 'CUSTOMER' && s.screenId === 'LIVE_TRACKING')).length;
              return (
                <button
                  type="button"
                  onClick={() => handleSelectRoleTab(tab.id)}
                  class={`px-4 py-2.5 rounded-2xl text-xs font-black border transition-all flex items-center gap-2 ${
                    active()
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-white/90 text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                  <span class={`px-2 py-0.5 rounded-full text-[10px] ${active() ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
                    {count()}
                  </span>
                </button>
              );
            }}
          </For>
        </div>

        <Show when={successMsg()}>
          <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center gap-3 text-xs font-bold shadow-sm">
            <CheckCircle2 class="w-5 h-5 text-emerald-500 shrink-0" />
            <span>{successMsg()}</span>
          </div>
        </Show>

        <Show when={errorMsg()}>
          <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-3 text-xs font-bold shadow-sm">
            <AlertCircle class="w-5 h-5 text-rose-500 shrink-0" />
            <span>{errorMsg()}</span>
          </div>
        </Show>

        {/* Main Grid: Screen Selector Sidebar (Left) + Screen Editor Panel (Right) */}
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Screen Selector */}
          <div class="lg:col-span-4 space-y-2">
            <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 px-2 mb-1">
              Choose Screen to Manage
            </div>
            <div class="space-y-1.5">
              <For each={filteredScreens()}>
                {(screen) => {
                  const isSelected = () => selectedScreenId() === screen.screenId;
                  const remoteData = () => screensData().find((s) => s.screenId === screen.screenId);
                  const hasImg = () => {
                    const d = remoteData();
                    return d && (d.imageUrl || (d.currentMediaType === 'IMAGE' && d.mediaUrl));
                  };
                  const hasAnim = () => {
                    const d = remoteData();
                    return d && (d.lottieUrl || (d.currentMediaType === 'LOTTIE' && d.mediaUrl));
                  };
                  const isRestricted = screen.isRestricted;

                  return (
                    <button
                      type="button"
                      onClick={() => setSelectedScreenId(screen.screenId)}
                      class={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between group ${
                        isSelected()
                          ? 'bg-gradient-to-r from-slate-900 to-indigo-950 text-white border-slate-900 shadow-md shadow-indigo-950/20 scale-[1.01]'
                          : isRestricted
                          ? 'bg-rose-50/50 border-rose-200/80 hover:bg-rose-50 text-slate-800'
                          : 'bg-white/80 hover:bg-white border-slate-200/80 text-slate-700 hover:shadow-sm'
                      }`}
                    >
                      <div class="flex items-center gap-3 min-w-0">
                        <span class="text-xl shrink-0">{screen.icon}</span>
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <span class={`text-xs font-black truncate ${isSelected() ? 'text-white' : 'text-slate-900'}`}>
                              {screen.name}
                            </span>
                            <Show when={isRestricted}>
                              <span class="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-rose-500 text-white">
                                <Lock size={9} /> Disabled
                              </span>
                            </Show>
                          </div>
                          <p class={`text-[11px] truncate font-medium ${isSelected() ? 'text-indigo-200' : 'text-slate-400'}`}>
                            {screen.category}
                          </p>
                        </div>
                      </div>

                      <div class="shrink-0 flex items-center gap-2">
                        <Show when={hasImg() && !isRestricted} fallback={
                          <div class={`w-11 h-11 rounded-xl border border-dashed flex items-center justify-center shrink-0 ${
                            isSelected() ? 'border-indigo-400 bg-indigo-900/40 text-indigo-200' : 'border-slate-200 bg-slate-50 text-slate-300'
                          }`}>
                            <ImageIcon size={15} />
                          </div>
                        }>
                          <div class="relative w-11 h-11 rounded-xl overflow-hidden border border-indigo-200 bg-slate-100 shadow-sm shrink-0">
                            <img
                              src={`${getUploadUrl(hasImg())}?v=${remoteData()?.version || 1}`}
                              alt={screen.name}
                              class="w-full h-full object-cover"
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                            />
                            <Show when={hasAnim()}>
                              <span class="absolute bottom-0 right-0 w-2.5 h-2.5 bg-indigo-500 rounded-full border border-white" title="Animation Active"></span>
                            </Show>
                          </div>
                        </Show>
                        <span class={`text-xs ${isSelected() ? 'text-white' : 'text-slate-300 group-hover:text-slate-500'}`}>
                          ›
                        </span>
                      </div>
                    </button>
                  );
                }}
              </For>
            </div>
          </div>

          {/* Right Column: Screen Media Configuration & Upload Studio */}
          <div class="lg:col-span-8 space-y-6">
            <Show when={!getScreenMeta().isRestricted} fallback={
              <div class="glass-panel rounded-3xl p-8 border-2 border-rose-200 bg-rose-50/60 backdrop-blur-xl space-y-6">
                <div class="flex items-start gap-4">
                  <div class="w-12 h-12 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0 shadow-sm">
                    <ShieldAlert size={26} />
                  </div>
                  <div>
                    <div class="flex items-center gap-2 mb-1">
                      <h2 class="text-lg font-black text-rose-950">Live Order Tracking Screen</h2>
                      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white">
                        Media Upload Disabled
                      </span>
                    </div>
                    <p class="text-xs text-rose-700 font-bold leading-relaxed">
                      Decorative media, promotional banners, and Lottie animations are strictly restricted on this screen to ensure real-time tracking performance.
                    </p>
                  </div>
                </div>

                <div class="bg-white/90 p-5 rounded-2xl border border-rose-200 space-y-3">
                  <h3 class="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <Lock size={14} class="text-rose-500" />
                    Mandatory System Protection Rules Active:
                  </h3>
                  <ul class="space-y-2 text-xs text-slate-600 font-medium">
                    <li class="flex items-center gap-2">
                      <CheckCircle2 size={14} class="text-emerald-500 shrink-0" />
                      <span><strong>Live GPS & Leaflet Map UI</strong> are fully preserved without background interference.</span>
                    </li>
                    <li class="flex items-center gap-2">
                      <CheckCircle2 size={14} class="text-emerald-500 shrink-0" />
                      <span><strong>Functional Tracking Video</strong> operates safely in its isolated container.</span>
                    </li>
                    <li class="flex items-center gap-2">
                      <CheckCircle2 size={14} class="text-emerald-500 shrink-0" />
                      <span><strong>WebSockets & GPS Polling</strong> remain high-priority with zero network clutter.</span>
                    </li>
                  </ul>
                </div>
              </div>
            }>
              <div class="space-y-6">
                {/* Screen Top Header Info */}
                <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div class="space-y-1">
                    <div class="flex items-center gap-2">
                      <span class="text-2xl">{getScreenMeta().icon}</span>
                      <h2 class="text-lg font-black text-slate-900">{getScreenMeta().name}</h2>
                      <span class={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getScreenMeta().badgeColor}`}>
                        {getScreenMeta().category}
                      </span>
                    </div>
                    <p class="text-xs text-slate-500 font-medium max-w-xl">
                      {getScreenMeta().description}
                    </p>
                  </div>

                  <div class="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleToggleActive}
                      disabled={saving()}
                      class={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-all flex items-center gap-1.5 ${
                        getCurrentScreenConfig().isActive !== false
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      <Show when={getCurrentScreenConfig().isActive !== false} fallback={<X size={13} />}>
                        <Check size={13} />
                      </Show>
                      {getCurrentScreenConfig().isActive !== false ? 'Screen Media Active' : 'Disabled'}
                    </button>
                  </div>
                </div>

                {/* Display Mode Selector */}
                <Show when={getScreenMeta().allowedTypes.includes('LOTTIE')}>
                  <div class="glass-panel rounded-3xl p-4 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div class="flex items-center gap-2">
                      <Sliders size={16} class="text-indigo-600" />
                      <div>
                        <span class="text-xs font-extrabold text-slate-900">Mobile App Display Preference</span>
                        <p class="text-[11px] text-slate-400">Choose how this screen displays Image and Animation in the customer app</p>
                      </div>
                    </div>

                    <div class="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200">
                      <For each={[
                        { id: 'BOTH', label: 'Show Both (Animated Banner)' },
                        { id: 'IMAGE', label: 'Image Only' },
                        { id: 'LOTTIE', label: 'Animation Only' },
                      ]}>
                        {(mode) => (
                          <button
                            type="button"
                            onClick={() => handleDisplayModeChange(mode.id)}
                            class={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                              displayMode() === mode.id
                                ? 'bg-white text-indigo-700 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            {mode.label}
                          </button>
                        )}
                      </For>
                    </div>
                  </div>
                </Show>

                {/* TWO COLUMN / CARDS: 1. Banner Image Box & 2. Lottie Animation Box */}
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* CARD 1: BANNER IMAGE MANAGEMENT */}
                  <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm space-y-4 flex flex-col justify-between">
                    <div class="space-y-3">
                      <div class="flex items-center justify-between">
                        <h3 class="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                          <ImageIcon size={16} class="text-blue-600" />
                          1. Promotional Banner Image
                        </h3>
                        <Show when={getActiveImage()} fallback={
                          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                            Default Asset
                          </span>
                        }>
                          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active Image
                          </span>
                        </Show>
                      </div>

                      {/* Preview of current or staged image */}
                      <div class="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 h-44 flex items-center justify-center p-2">
                        <Show when={imagePreview()} fallback={
                          <Show when={getActiveImage()} fallback={
                            <div class="text-center text-slate-400 p-4">
                              <ImageIcon size={28} class="mx-auto mb-1 text-slate-300" />
                              <p class="text-xs font-bold text-slate-500">No custom image uploaded</p>
                              <p class="text-[10px] text-slate-400">App uses default catalog artwork</p>
                            </div>
                          }>
                            <img
                              src={`${getUploadUrl(getActiveImage())}?v=${getCurrentScreenConfig().version || Date.now()}`}
                              alt="Published Banner"
                              class="max-h-full max-w-full object-contain rounded-xl"
                            />
                          </Show>
                        }>
                          <div class="relative w-full h-full flex items-center justify-center">
                            <img src={imagePreview()} alt="Staged Image" class="max-h-full max-w-full object-contain rounded-xl" />
                            <span class="absolute top-2 left-2 bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                              Ready to Publish
                            </span>
                          </div>
                        </Show>
                      </div>
                    </div>

                    {/* Actions for Image */}
                    <div class="space-y-2 pt-2">
                      <input
                        type="file"
                        ref={imageInputRef}
                        onChange={handleImageFileSelect}
                        accept="image/jpeg, image/png, image/webp, image/jfif, image/avif"
                        class="hidden"
                      />

                      <Show when={imagePreview()} fallback={
                        <div class="flex gap-2">
                          <button
                            type="button"
                            onClick={() => imageInputRef?.click()}
                            class="flex-1 py-2.5 px-3 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
                          >
                            <Upload size={14} />
                            <span>{getActiveImage() ? 'Replace Image' : 'Upload Image'}</span>
                          </button>
                          <Show when={getActiveImage()}>
                            <button
                              type="button"
                              onClick={() => handleRemoveMedia('IMAGE')}
                              disabled={saving()}
                              class="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-xs rounded-xl transition-all"
                              title="Remove custom image"
                            >
                              <Trash2 size={14} />
                            </button>
                          </Show>
                        </div>
                      }>
                        <div class="flex gap-2">
                          <button
                            type="button"
                            onClick={handleUploadImageSubmit}
                            disabled={saving()}
                            class="flex-1 py-2.5 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
                          >
                            <Save size={14} />
                            <span>{saving() ? 'Publishing...' : 'Publish Image'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedImageFile(null);
                              setImagePreview(null);
                            }}
                            class="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl"
                          >
                            Cancel
                          </button>
                        </div>
                      </Show>
                    </div>
                  </div>

                  {/* CARD 2: LOTTIE ANIMATION MANAGEMENT */}
                  <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm space-y-4 flex flex-col justify-between">
                    <div class="space-y-3">
                      <div class="flex items-center justify-between">
                        <h3 class="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                          <Zap size={16} class="text-indigo-600" />
                          2. Lottie Animation (.json)
                        </h3>
                        <Show when={getActiveLottie() || getCurrentScreenConfig().lottieConfig?.rawJson} fallback={
                          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                            No Animation
                          </span>
                        }>
                          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Active Animation
                          </span>
                        </Show>
                      </div>

                      {/* Preview of current or staged Lottie Animation */}
                      <div class="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 text-white h-44 flex items-center justify-center p-2">
                        <Show when={lottiePreview()} fallback={
                          <Show when={getActiveLottie() || getCurrentScreenConfig().lottieConfig?.rawJson} fallback={
                            <div class="text-center text-slate-400 p-4">
                              <FileCode size={28} class="mx-auto mb-1 text-slate-600" />
                              <p class="text-xs font-bold text-slate-400">No animation configured</p>
                              <p class="text-[10px] text-slate-500">Upload a .json Lottie file below</p>
                            </div>
                          }>
                            <div class="w-full h-full relative flex flex-col items-center justify-center">
                              <AdminLottiePlayer
                                src={getActiveLottie() ? `${getUploadUrl(getActiveLottie())}?v=${getCurrentScreenConfig().version || Date.now()}` : getCurrentScreenConfig().lottieConfig?.rawJson}
                                speed={getCurrentScreenConfig().lottieConfig?.speed || 1.0}
                                loop={getCurrentScreenConfig().lottieConfig?.loop !== false}
                                autoplay={getCurrentScreenConfig().lottieConfig?.autoplay !== false}
                                class="w-full h-36 flex items-center justify-center"
                              />
                              <div class="absolute bottom-1 right-2 flex items-center gap-1.5 text-[9px] font-bold text-indigo-200 bg-slate-900/80 backdrop-blur-sm px-2 py-0.5 rounded-full border border-indigo-500/20">
                                <span>{getCurrentScreenConfig().lottieConfig?.speed || 1.0}x</span>
                                <span>•</span>
                                <span>{getCurrentScreenConfig().lottieConfig?.loop ? 'Loop' : 'Once'}</span>
                              </div>
                            </div>
                          </Show>
                        }>
                          <div class="w-full h-full flex flex-col items-center justify-center">
                            <AdminLottiePlayer
                              src={lottiePreview()}
                              speed={lottieSpeed()}
                              loop={lottieLoop()}
                              autoplay={lottieAutoplay()}
                              class="w-full h-32 flex items-center justify-center"
                            />
                            <span class="inline-block mt-1 bg-indigo-500/40 text-indigo-200 text-[10px] px-2 py-0.5 rounded-md border border-indigo-400/30">
                              Ready to Publish: {selectedLottieFile()?.name}
                            </span>
                          </div>
                        </Show>
                      </div>

                      <Show when={lottieJsonError()}>
                        <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold">
                          {lottieJsonError()}
                        </div>
                      </Show>

                      {/* Speed and Loop controls */}
                      <div class="grid grid-cols-3 gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-[11px]">
                        <div>
                          <label class="block font-bold text-slate-600 mb-0.5 text-[10px]">Speed</label>
                          <select
                            value={lottieSpeed()}
                            onChange={(e) => setLottieSpeed(Number(e.target.value))}
                            class="w-full px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold bg-white"
                          >
                            <option value={0.5}>0.5x</option>
                            <option value={0.8}>0.8x</option>
                            <option value={1.0}>1.0x</option>
                            <option value={1.5}>1.5x</option>
                            <option value={2.0}>2.0x</option>
                          </select>
                        </div>

                        <div class="flex flex-col justify-center items-center">
                          <label class="font-bold text-slate-600 mb-0.5 text-[10px]">Loop</label>
                          <input
                            type="checkbox"
                            checked={lottieLoop()}
                            onChange={(e) => setLottieLoop(e.target.checked)}
                            class="w-4 h-4 rounded text-indigo-600 cursor-pointer"
                          />
                        </div>

                        <div class="flex flex-col justify-center items-center">
                          <label class="font-bold text-slate-600 mb-0.5 text-[10px]">Autoplay</label>
                          <input
                            type="checkbox"
                            checked={lottieAutoplay()}
                            onChange={(e) => setLottieAutoplay(e.target.checked)}
                            class="w-4 h-4 rounded text-indigo-600 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Actions for Lottie */}
                    <div class="space-y-2 pt-2">
                      <input
                        type="file"
                        ref={lottieInputRef}
                        onChange={handleLottieFileSelect}
                        accept=".json, .lottie, application/json"
                        class="hidden"
                      />

                      <Show when={lottiePreview()} fallback={
                        <div class="flex gap-2">
                          <button
                            type="button"
                            onClick={() => lottieInputRef?.click()}
                            class="flex-1 py-2.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
                          >
                            <Upload size={14} />
                            <span>{getActiveLottie() ? 'Replace Animation' : 'Upload Lottie JSON'}</span>
                          </button>
                          <Show when={getActiveLottie()}>
                            <button
                              type="button"
                              onClick={() => handleRemoveMedia('LOTTIE')}
                              disabled={saving()}
                              class="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-xs rounded-xl transition-all"
                              title="Remove animation"
                            >
                              <Trash2 size={14} />
                            </button>
                          </Show>
                        </div>
                      }>
                        <div class="flex gap-2">
                          <button
                            type="button"
                            onClick={handleUploadLottieSubmit}
                            disabled={saving()}
                            class="flex-1 py-2.5 px-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
                          >
                            <Save size={14} />
                            <span>{saving() ? 'Publishing...' : 'Publish Animation'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLottieFile(null);
                              setLottiePreview(null);
                              setLottieJsonError(null);
                            }}
                            class="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl"
                          >
                            Cancel
                          </button>
                        </div>
                      </Show>
                    </div>
                  </div>
                </div>

                {/* Fashion Demographics Management Studio (Men, Women, Kids) */}
                <Show when={getScreenMeta().hasDemographics}>
                  <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm space-y-4">
                    <div class="flex items-center justify-between">
                      <div>
                        <h3 class="text-base font-extrabold text-slate-900 flex items-center gap-2">
                          <Sparkles size={17} class="text-pink-600" />
                          Fashion Demographics (Men, Women, Kids Cutout Images)
                        </h3>
                        <p class="text-xs text-slate-500 font-medium">
                          Upload individual cutout artwork for Men's Fashion, Women's Fashion, and Children's Clothes
                        </p>
                      </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Card 1: Men's Fashion */}
                      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-3">
                        <div>
                          <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-black text-slate-800">Men's Fashion</span>
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-700">Men</span>
                          </div>
                          <div class="h-36 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center p-2 mb-2">
                            <Show when={fashionDemographics().men} fallback={
                              <div class="flex flex-col items-center justify-center text-slate-400">
                                <span class="text-3xl mb-1">👔</span>
                                <span class="text-[11px] font-bold text-slate-400">No Image Uploaded</span>
                              </div>
                            }>
                              <img
                                src={getUploadUrl(fashionDemographics().men)}
                                alt="Men Fashion"
                                class="max-h-full max-w-full object-contain"
                              />
                            </Show>
                          </div>
                        </div>

                        <div class="flex gap-2">
                          <label class="flex-1 py-1.5 px-3 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-center text-xs font-bold text-slate-700 cursor-pointer transition-all">
                            <span>{demographicUploading().men ? 'Uploading...' : 'Replace'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              class="hidden"
                              onChange={(e) => e.target.files[0] && handleDemographicUpload('men', e.target.files[0])}
                            />
                          </label>
                          <Show when={fashionDemographics().men}>
                            <button
                              type="button"
                              onClick={() => handleDemographicRemove('men')}
                              class="px-2.5 py-1.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-xl text-xs font-bold hover:bg-rose-100"
                              title="Reset to default"
                            >
                              <Trash2 size={13} />
                            </button>
                          </Show>
                        </div>
                      </div>

                      {/* Card 2: Women's Fashion */}
                      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-3">
                        <div>
                          <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-black text-slate-800">Women's Fashion</span>
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-pink-100 text-pink-700">Women</span>
                          </div>
                          <div class="h-36 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center p-2 mb-2">
                            <Show when={fashionDemographics().women} fallback={
                              <div class="flex flex-col items-center justify-center text-slate-400">
                                <span class="text-3xl mb-1">👗</span>
                                <span class="text-[11px] font-bold text-slate-400">No Image Uploaded</span>
                              </div>
                            }>
                              <img
                                src={getUploadUrl(fashionDemographics().women)}
                                alt="Women Fashion"
                                class="max-h-full max-w-full object-contain"
                              />
                            </Show>
                          </div>
                        </div>

                        <div class="flex gap-2">
                          <label class="flex-1 py-1.5 px-3 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-center text-xs font-bold text-slate-700 cursor-pointer transition-all">
                            <span>{demographicUploading().women ? 'Uploading...' : 'Replace'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              class="hidden"
                              onChange={(e) => e.target.files[0] && handleDemographicUpload('women', e.target.files[0])}
                            />
                          </label>
                          <Show when={fashionDemographics().women}>
                            <button
                              type="button"
                              onClick={() => handleDemographicRemove('women')}
                              class="px-2.5 py-1.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-xl text-xs font-bold hover:bg-rose-100"
                              title="Reset to default"
                            >
                              <Trash2 size={13} />
                            </button>
                          </Show>
                        </div>
                      </div>

                      {/* Card 3: Children's Clothes */}
                      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-3">
                        <div>
                          <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-black text-slate-800">Children Clothes</span>
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-700">Kids</span>
                          </div>
                          <div class="h-36 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center p-2 mb-2">
                            <Show when={fashionDemographics().kids} fallback={
                              <div class="flex flex-col items-center justify-center text-slate-400">
                                <span class="text-3xl mb-1">🧸</span>
                                <span class="text-[11px] font-bold text-slate-400">No Image Uploaded</span>
                              </div>
                            }>
                              <img
                                src={getUploadUrl(fashionDemographics().kids)}
                                alt="Kids Fashion"
                                class="max-h-full max-w-full object-contain"
                              />
                            </Show>
                          </div>
                        </div>

                        <div class="flex gap-2">
                          <label class="flex-1 py-1.5 px-3 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-center text-xs font-bold text-slate-700 cursor-pointer transition-all">
                            <span>{demographicUploading().kids ? 'Uploading...' : 'Replace'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              class="hidden"
                              onChange={(e) => e.target.files[0] && handleDemographicUpload('kids', e.target.files[0])}
                            />
                          </label>
                          <Show when={fashionDemographics().kids}>
                            <button
                              type="button"
                              onClick={() => handleDemographicRemove('kids')}
                              class="px-2.5 py-1.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-xl text-xs font-bold hover:bg-rose-100"
                              title="Reset to default"
                            >
                              <Trash2 size={13} />
                            </button>
                          </Show>
                        </div>
                      </div>
                    </div>
                  </div>
                </Show>
              </div>
            </Show>
          </div>
        </div>
      </div>
    </Show>
  );
};

export default ScreenMediaManager;

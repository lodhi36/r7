import { createSignal, onMount, createMemo, For, Show } from 'solid-js';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Sparkles, 
  AlertCircle, 
  Image as ImageIcon, 
  Layers, 
  ArrowRight,
  User,
  Users,
  Baby,
  Smile,
  ShieldCheck,
  Zap,
  Tag,
  Check
} from 'lucide-solid';
import api, { getUploadUrl } from '../services/api';
import { adminCategories, adminCategoriesLoaded, setAdminCategories, fetchCategoriesCached } from '../services/adminStore';

const DEMOGRAPHIC_OPTIONS = [
  { id: 'All', label: 'All (Unisex / Universal)', icon: '🌐', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  { id: 'Male', label: 'Men (Male)', icon: '👨', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { id: 'Female', label: 'Woman (Female)', icon: '👩', color: 'bg-pink-50 text-pink-700 border-pink-200' },
  { id: 'Kids', label: 'Child (Kids)', icon: '🧒', color: 'bg-amber-50 text-amber-700 border-amber-200' },
];

const FASHION_PRESETS = {
  Male: [
    { name: 'Casual Shirts', price: 499 },
    { name: 'Jeans & Denim', price: 799 },
    { name: 'Polo & T-Shirts', price: 299 },
    { name: 'Formal Trousers', price: 699 },
    { name: 'Ethnic Kurta', price: 599 },
    { name: 'Jackets & Hoodies', price: 999 },
  ],
  Female: [
    { name: 'Designer Sarees', price: 799 },
    { name: 'Kurtis & Suits', price: 499 },
    { name: 'Western Tops & Tees', price: 349 },
    { name: 'Dresses & Gowns', price: 899 },
    { name: 'Jeans & Jeggings', price: 699 },
    { name: 'Lehengas & Ethnic', price: 1299 },
  ],
  Kids: [
    { name: 'Baby Rompers & Sets', price: 299 },
    { name: 'Boys Casual Wear', price: 399 },
    { name: 'Girls Frocks & Dresses', price: 449 },
    { name: 'School Uniform & Basics', price: 349 },
    { name: 'Winter Wear & Sweaters', price: 499 },
  ]
};

const Categories = () => {
  const [categories, setCategories] = createSignal(adminCategories());
  const [loading, setLoading] = createSignal(!adminCategoriesLoaded());
  const [searchTerm, setSearchTerm] = createSignal('');
  const [error, setError] = createSignal(null);
  const [successMsg, setSuccessMsg] = createSignal(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = createSignal(false);
  const [editingCategory, setEditingCategory] = createSignal(null);
  const [modalError, setModalError] = createSignal(null);
  const [submitting, setSubmitting] = createSignal(false);
  const [activeDemographicFilter, setActiveDemographicFilter] = createSignal('All');

  const [formData, setFormData] = createSignal({
    name: '',
    description: '',
    icon: 'sparkles-outline',
    iconColor: '#2563EB',
    bgColor: '#EFF6FF',
    startingPrice: 199,
    estimatedTime: '30-45m',
    isActive: true,
    imageFile: null,
    imageUrl: '',
    removeImage: false,
    subcategories: [],
  });

  const fetchCategories = async (force = false) => {
    try {
      if (!adminCategoriesLoaded() || force) {
        setLoading(true);
      }
      setError(null);
      const data = await fetchCategoriesCached(force);
      setCategories(data || []);
    } catch (err) {
      console.error('Error fetching categories:', err);
      setError(err.response?.data?.message || 'Failed to connect to backend server');
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    if (adminCategoriesLoaded()) {
      setCategories(adminCategories());
      setLoading(false);
    }
    fetchCategories(false);
  });

  const handleOpenAddModal = (presetName = '') => {
    setEditingCategory(null);
    setModalError(null);
    setActiveDemographicFilter('All');
    setFormData({
      name: presetName || '',
      description: '',
      icon: 'sparkles-outline',
      iconColor: '#2563EB',
      bgColor: '#EFF6FF',
      startingPrice: 199,
      estimatedTime: '30-45m',
      isActive: true,
      imageFile: null,
      imageUrl: '',
      removeImage: false,
      subcategories: [],
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (cat) => {
    setEditingCategory(cat);
    setModalError(null);
    setActiveDemographicFilter('All');
    setFormData({
      name: cat.name || '',
      description: cat.description || '',
      icon: cat.icon || 'sparkles-outline',
      iconColor: cat.iconColor || '#2563EB',
      bgColor: cat.bgColor || '#EFF6FF',
      startingPrice: cat.startingPrice || 199,
      estimatedTime: cat.estimatedTime || '30-45m',
      isActive: cat.isActive !== undefined ? cat.isActive : true,
      imageFile: null,
      imageUrl: cat.image || '',
      removeImage: false,
      subcategories: (cat.subcategories || []).map(sub => ({
        _id: sub._id || undefined,
        name: sub.name || '',
        price: sub.price || 199,
        isActive: sub.isActive !== undefined ? sub.isActive : true,
        description: sub.description || '',
        icon: sub.icon || 'sparkles-outline',
        image: sub.image || '',
        demographic: sub.demographic || 'All',
        uploading: false,
      })),
    });
    setIsModalOpen(true);
  };

  const handleSubcategoryImageUpload = async (file, index) => {
    if (!file) return;
    const currentSubs = [...formData().subcategories];
    currentSubs[index] = { ...currentSubs[index], uploading: true };
    setFormData({ ...formData(), subcategories: currentSubs });

    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.post('/categories/upload-image', fd);
      if (res.data && res.data.success && res.data.imageUrl) {
        const updated = [...formData().subcategories];
        updated[index] = { ...updated[index], image: res.data.imageUrl, uploading: false };
        setFormData({ ...formData(), subcategories: updated });
      } else {
        throw new Error(res.data?.message || 'Upload failed');
      }
    } catch (err) {
      console.error('Subcategory image upload failed:', err);
      alert('Failed to upload subcategory image: ' + (err.response?.data?.message || err.message));
      const updated = [...formData().subcategories];
      updated[index] = { ...updated[index], uploading: false };
      setFormData({ ...formData(), subcategories: updated });
    }
  };

  const handlePurgeDummyCategories = async () => {
    if (!window.confirm('Are you sure you want to delete ALL dummy categories without images? Only categories with real images will be kept.')) return;
    try {
      setLoading(true);
      const res = await api.post('/categories/cleanup/purge-dummies');
      if (res.data?.success) {
        setSuccessMsg(res.data.message || 'Dummy categories purged successfully!');
        setTimeout(() => setSuccessMsg(null), 4000);
        fetchCategories(true);
      } else {
        alert(res.data?.message || 'Purge failed');
      }
    } catch (err) {
      alert('Error purging dummy categories: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (cat) => {
    const updatedStatus = !cat.isActive;
    setCategories(prev => prev.map((c) => (c._id === cat._id ? { ...c, isActive: updatedStatus } : c)));
    try {
      await api.put(`/categories/${cat._id}`, { isActive: updatedStatus });
    } catch (err) {
      setCategories(prev => prev.map((c) => (c._id === cat._id ? { ...c, isActive: !updatedStatus } : c)));
      alert('Failed to update status: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleDeleteSubcategoryDirect = async (catId, subId, subName) => {
    if (!window.confirm(`Are you sure you want to remove subcategory "${subName}"?`)) return;

    setCategories(prev => prev.map(cat => {
      if (cat._id === catId) {
        return {
          ...cat,
          subcategories: (cat.subcategories || []).filter(s => (s._id || s.name) !== (subId || subName))
        };
      }
      return cat;
    }));

    try {
      if (subId && subId.length === 24) {
        await api.delete(`/categories/${catId}/subcategories/${subId}`);
      } else {
        const targetCat = categories().find(c => c._id === catId);
        if (targetCat) {
          const remaining = (targetCat.subcategories || []).filter(s => (s._id || s.name) !== (subId || subName));
          await api.put(`/categories/${catId}`, { subcategories: JSON.stringify(remaining) });
        }
      }
      setSuccessMsg(`Subcategory "${subName}" removed successfully!`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      console.error('Failed to delete subcategory:', err);
      fetchCategories();
      alert('Failed to remove subcategory: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const currentForm = formData();
    if (!currentForm.name.trim()) {
      setModalError('Please enter a valid category name');
      return;
    }

    try {
      setSubmitting(true);
      setModalError(null);
      setError(null);

      const cleanSubcategories = (currentForm.subcategories || [])
        .filter(s => s && s.name && s.name.trim())
        .map(s => {
          const obj = {
            name: s.name.trim(),
            price: Number(s.price) || 199,
            isActive: s.isActive !== false,
            description: s.description || '',
            icon: s.icon || 'sparkles-outline',
            image: s.image || '',
            demographic: s.demographic || 'All',
          };
          if (s._id) obj._id = s._id;
          return obj;
        });

      const payload = new FormData();
      payload.append('name', currentForm.name.trim());
      payload.append('description', currentForm.description || '');
      payload.append('startingPrice', String(currentForm.startingPrice || 199));
      payload.append('estimatedTime', currentForm.estimatedTime || '30-45m');
      payload.append('isActive', String(currentForm.isActive !== false));
      payload.append('subcategories', JSON.stringify(cleanSubcategories));
      
      if (currentForm.removeImage) {
        payload.append('removeImage', 'true');
      } else if (currentForm.imageFile) {
        payload.append('image', currentForm.imageFile);
      } else if (currentForm.imageUrl) {
        payload.append('image', currentForm.imageUrl);
      }

      let res;
      const currentEditing = editingCategory();
      if (currentEditing) {
        res = await api.put(`/categories/${currentEditing._id}`, payload);
      } else {
        res = await api.post('/categories', payload);
      }

      if (res.data && res.data.success) {
        setIsModalOpen(false);
        setSuccessMsg(currentEditing ? 'Category updated successfully!' : 'Category created successfully!');
        setTimeout(() => setSuccessMsg(null), 4000);
        fetchCategories(true);
      } else {
        setModalError(res.data?.message || 'Failed to save category');
      }
    } catch (err) {
      console.error('Error saving category:', err);
      setModalError(err.response?.data?.message || err.message || 'Failed to save category');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCategory = async (id, name) => {
    if (!window.confirm(`Are you sure you want to permanently delete category "${name}"?`)) return;
    setCategories(prev => prev.filter((c) => (c._id || c.id) !== id));
    try {
      const res = await api.delete(`/categories/${id}`);
      if (res.data?.success) {
        setSuccessMsg(`Category "${name}" deleted successfully.`);
        setTimeout(() => setSuccessMsg(null), 3000);
      }
      fetchCategories(true);
    } catch (err) {
      console.error('Delete category error:', err);
      fetchCategories(true);
      alert('Failed to delete category: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleAddFashionPreset = (demographicKey, preset) => {
    const existing = formData().subcategories.some(
      s => s.name.toLowerCase() === preset.name.toLowerCase() && s.demographic === demographicKey
    );
    if (existing) {
      alert(`"${preset.name}" is already in the list for ${demographicKey}!`);
      return;
    }
    const newSub = {
      name: preset.name,
      price: preset.price,
      isActive: true,
      description: `${demographicKey} fashion item`,
      icon: 'sparkles-outline',
      image: '',
      demographic: demographicKey,
    };
    setFormData(prev => ({
      ...prev,
      subcategories: [...prev.subcategories, newSub]
    }));
  };

  const filteredCategories = createMemo(() => {
    const term = searchTerm().toLowerCase().trim();
    const list = categories();
    if (!term) return list;
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        (c.description && c.description.toLowerCase().includes(term)) ||
        (c.subcategories || []).some(s => s.name.toLowerCase().includes(term))
    );
  });

  const modalVisibleSubcategories = createMemo(() => {
    const filter = activeDemographicFilter();
    const subs = formData().subcategories || [];
    if (filter === 'All') return subs;
    return subs.filter(s => s.demographic === filter);
  });

  return (
    <div class="space-y-6 animate-fade-in text-slate-800">
      {/* Top Header - Blue & White Theme */}
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-3xl border border-blue-100 shadow-[0_4px_25px_rgba(37,99,235,0.06)]">
        <div class="flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/25 ring-4 ring-blue-50">
            <Layers size={22} class="stroke-[2.5]" />
          </div>
          <div>
            <div class="flex items-center gap-2">
              <h1 class="text-2xl font-black text-slate-900 tracking-tight">Service & Subcategory Hub</h1>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-700 uppercase tracking-wider">
                Ultra Fast
              </span>
            </div>
            <p class="text-xs text-slate-500 font-medium mt-0.5">
              Live Category Management • Child, Men & Woman Demographics • 1-Click Instant Sync
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePurgeDummyCategories}
            class="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 font-black text-xs rounded-2xl shadow-sm transition-all duration-200 hover:scale-[1.02] cursor-pointer"
            title="Permanently remove all dummy categories that do not have images"
          >
            <Trash2 size={15} class="text-rose-600 stroke-[2.5]" />
            Purge Dummy Categories (No Image)
          </button>

          <button
            onClick={() => handleOpenAddModal('Fashion')}
            class="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-2xl shadow-sm transition-all duration-200 hover:scale-[1.02] cursor-pointer"
          >
            <Tag size={15} class="text-indigo-600" />
            + Fashion (Men/Women/Child)
          </button>

          <button
            onClick={() => handleOpenAddModal()}
            class="flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-2xl shadow-md shadow-blue-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
          >
            <Plus size={16} class="stroke-[3]" />
            Create Category
          </button>
        </div>
      </div>

      {/* Instant Search Bar */}
      <div class="p-4 rounded-3xl flex items-center gap-4 border border-blue-100 bg-white shadow-sm">
        <div class="relative flex-1">
          <Search class="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" size={18} />
          <input
            type="text"
            placeholder="Search categories or subcategories (e.g. Fashion, Food, Men, Women, Child)..."
            value={searchTerm()}
            onInput={(e) => setSearchTerm(e.currentTarget.value)}
            class="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
          />
        </div>
        <div class="px-4 py-2 rounded-2xl bg-blue-50 text-blue-700 text-xs font-black border border-blue-200 flex items-center gap-1.5 shrink-0">
          <Zap size={14} class="text-blue-600" />
          Total Categories: <span class="text-blue-900">{filteredCategories().length}</span>
        </div>
      </div>

      {/* Success Notification */}
      <Show when={successMsg()}>
        <div class="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-extrabold shadow-sm animate-slide-up">
          <CheckCircle2 size={18} class="text-emerald-600 shrink-0" />
          <span>{successMsg()}</span>
        </div>
      </Show>

      {/* Error Alert */}
      <Show when={error()}>
        <div class="flex items-center gap-3 p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold shadow-sm">
          <AlertCircle size={18} class="text-rose-500 shrink-0" />
          <span>{error()}</span>
        </div>
      </Show>

      {/* Category Grid */}
      <Show when={loading()}>
        <div class="flex flex-col items-center justify-center py-20 gap-3">
          <div class="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p class="text-xs font-bold text-blue-600">Loading catalog from cloud database...</p>
        </div>
      </Show>

      <Show when={!loading() && filteredCategories().length === 0}>
        <div class="text-center py-16 bg-white rounded-3xl border border-blue-100 p-8 shadow-sm">
          <p class="text-slate-500 font-bold text-sm">No service categories found matching "{searchTerm()}".</p>
          <button
            onClick={() => handleOpenAddModal()}
            class="mt-3 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 shadow-sm cursor-pointer"
          >
            + Create One Now
          </button>
        </div>
      </Show>

      <Show when={!loading() && filteredCategories().length > 0}>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <For each={filteredCategories()}>
            {(cat) => {
              const isFashion = cat.name.toLowerCase().includes('fashion');
              const subList = cat.subcategories || [];
              const menCount = subList.filter(s => s.demographic === 'Male').length;
              const womenCount = subList.filter(s => s.demographic === 'Female').length;
              const kidsCount = subList.filter(s => s.demographic === 'Kids').length;

              return (
                <div
                  class={`bg-white rounded-3xl border transition-all duration-300 flex flex-col justify-between relative overflow-hidden group hover:shadow-xl hover:shadow-blue-500/10 hover:-translate-y-1 ${
                    cat.isActive 
                      ? 'border-blue-100/90 shadow-sm' 
                      : 'border-slate-200 bg-slate-50/70 opacity-75'
                  }`}
                >
                  {/* Top Image Banner */}
                  <Show
                    when={cat.image}
                    fallback={
                      <div class="h-28 bg-gradient-to-br from-rose-50 to-amber-50 border-b border-rose-100 flex flex-col items-center justify-center gap-1 p-2">
                        <div class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black flex items-center gap-1">
                          <AlertCircle size={11} class="text-rose-600" />
                          Dummy (No Image - Hidden in App)
                        </div>
                        <div class="flex items-center gap-2 mt-1">
                          <button
                            onClick={() => handleOpenEditModal(cat)}
                            class="px-2 py-1 bg-white border border-blue-200 text-[10px] font-bold text-blue-700 rounded-lg shadow-xs hover:bg-blue-50 cursor-pointer"
                          >
                            + Upload Image
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(cat._id || cat.id, cat.name)}
                            class="px-2 py-1 bg-rose-600 text-white text-[10px] font-bold rounded-lg shadow-xs hover:bg-rose-700 flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={10} /> Delete Dummy
                          </button>
                        </div>
                      </div>
                    }
                  >
                    <div class="relative h-44 overflow-hidden bg-slate-100">
                      <img 
                        src={getUploadUrl(cat.image)} 
                        alt={cat.name} 
                        class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                      <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
                      
                      {/* Live Badge */}
                      <div class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[10px] font-black shadow-md flex items-center gap-1">
                        <span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        Live Image
                      </div>

                      {/* Quick Edit */}
                      <div class="absolute bottom-3 left-3 flex items-center gap-2">
                        <button
                          onClick={() => handleOpenEditModal(cat)}
                          class="px-2.5 py-1 bg-white/90 hover:bg-white text-slate-800 rounded-lg text-[10px] font-bold shadow transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 size={11} /> Edit
                        </button>
                      </div>
                    </div>
                  </Show>

                  {/* Card Content Body */}
                  <div class="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      {/* Title and Active Status Switch */}
                      <div class="flex items-start justify-between gap-3 mb-2.5">
                        <div class="flex items-center gap-3">
                          <div
                            class="w-10 h-10 rounded-2xl flex items-center justify-center text-lg font-black shadow-sm ring-2 ring-blue-50 shrink-0"
                            style={{ "background-color": cat.bgColor || '#EFF6FF', color: cat.iconColor || '#2563EB' }}
                          >
                            {cat.name.charAt(0)}
                          </div>
                          <div>
                            <div class="flex items-center gap-1.5">
                              <h3 class="font-black text-slate-900 text-base leading-snug">{cat.name}</h3>
                              <Show when={isFashion}>
                                <span class="px-1.5 py-0.5 rounded-md text-[9px] font-black bg-purple-100 text-purple-700">
                                  Multi-Gender
                                </span>
                              </Show>
                            </div>
                            <span class="text-[11px] font-bold text-slate-500">
                              Starts ₹{cat.startingPrice || 199} • {cat.estimatedTime || '30-45m'}
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => handleToggleStatus(cat)}
                          class={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border transition-all cursor-pointer ${
                            cat.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 shadow-sm'
                              : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 shadow-sm'
                          }`}
                        >
                          <Show when={cat.isActive} fallback={<XCircle size={11} class="stroke-[2.5]" />}>
                            <CheckCircle2 size={11} class="stroke-[2.5]" />
                          </Show>
                          {cat.isActive ? 'Active' : 'Disabled'}
                        </button>
                      </div>

                      <p class="text-xs text-slate-600 font-medium line-clamp-2 mb-3.5 leading-relaxed">
                        {cat.description || 'Verified fast on-demand services delivered at your doorstep.'}
                      </p>

                      {/* Demographic Summary Badges (For Fashion / Multi-Service) */}
                      <Show when={isFashion}>
                        <div class="flex items-center gap-1.5 mb-3">
                          <span class="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
                            👨 Men: {menCount}
                          </span>
                          <span class="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-pink-50 text-pink-700 border border-pink-200">
                            👩 Woman: {womenCount}
                          </span>
                          <span class="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                            🧒 Child: {kidsCount}
                          </span>
                        </div>
                      </Show>

                      {/* Subcategories Chips */}
                      <div class="space-y-1.5 pt-2 border-t border-slate-100">
                        <div class="flex items-center justify-between">
                          <p class="text-[10px] font-extrabold text-blue-600 uppercase tracking-wider flex items-center gap-1">
                            <Tag size={11} /> Subcategories ({subList.length})
                          </p>
                          <button
                            onClick={() => handleOpenEditModal(cat)}
                            class="text-[10px] font-extrabold text-blue-600 hover:text-blue-800 underline cursor-pointer"
                          >
                            + Add Subcategory
                          </button>
                        </div>

                        <Show
                          when={subList.length > 0}
                          fallback={<p class="text-[11px] text-slate-400 italic">No subcategories defined yet.</p>}
                        >
                          <div class="flex flex-wrap gap-1.5 max-h-[95px] overflow-y-auto pr-1 py-1">
                            <For each={subList}>
                              {(sub, sIdx) => {
                                const demoIcon = 
                                  sub.demographic === 'Male' ? '👨' :
                                  sub.demographic === 'Female' ? '👩' :
                                  sub.demographic === 'Kids' ? '🧒' : '🌐';

                                return (
                                  <span class="group/chip inline-flex items-center gap-1 text-[11px] bg-slate-50 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-300 px-2.5 py-1 rounded-xl font-bold transition-all shadow-xs">
                                    <span>{demoIcon}</span>
                                    <span>{sub.name} (₹{sub.price})</span>
                                    
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteSubcategoryDirect(cat._id, sub._id, sub.name);
                                      }}
                                      class="w-4 h-4 rounded-full bg-slate-200 hover:bg-rose-500 hover:text-white flex items-center justify-center text-[10px] text-slate-600 transition-all ml-1 shadow-xs cursor-pointer"
                                      title={`Remove "${sub.name}" immediately`}
                                    >
                                      ✕
                                    </button>
                                  </span>
                                );
                              }}
                            </For>
                          </div>
                        </Show>
                      </div>
                    </div>

                    {/* Card Bottom Actions */}
                    <div class="flex items-center justify-between gap-2 pt-4 mt-3 border-t border-slate-100">
                      <button
                        onClick={() => handleOpenEditModal(cat)}
                        class="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-black text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition-all cursor-pointer"
                      >
                        <Edit2 size={13} />
                        Manage & Edit
                      </button>

                      <button
                        onClick={() => handleDeleteCategory(cat._id, cat.name)}
                        class="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                        title="Delete category"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            }}
          </For>
        </div>
      </Show>

      {/* ============================================================ */}
      {/* ADD / EDIT CATEGORY & SUBCATEGORY MODAL                       */}
      {/* ============================================================ */}
      <Show when={isModalOpen()}>
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-fade-in">
          <div class="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto border border-blue-100 shadow-2xl animate-scale-up">
            {/* Modal Header */}
            <div class="p-6 border-b border-blue-100/80 bg-gradient-to-r from-blue-50/50 via-white to-blue-50/30 flex items-center justify-between sticky top-0 z-20 bg-white/95 backdrop-blur-md">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/30">
                  <Layers size={18} />
                </div>
                <div>
                  <h3 class="text-lg font-black text-slate-900">
                    {editingCategory() ? `Edit: ${editingCategory().name}` : 'Create New Category'}
                  </h3>
                  <p class="text-[11px] text-slate-500 font-bold">
                    Setup category information, images and demographic subcategories
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center font-black transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Error Alert */}
            <Show when={modalError()}>
              <div class="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle size={16} />
                <span>{modalError()}</span>
              </div>
            </Show>

            <form onSubmit={handleSubmit} class="p-6 space-y-5">
              {/* Category Name & Starting Price */}
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-extrabold text-slate-700 mb-1">Category Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Fashion, Grocery, Beauty, Vegetables..."
                    value={formData().name}
                    onInput={(e) => setFormData({ ...formData(), name: e.currentTarget.value })}
                    class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label class="block text-xs font-extrabold text-slate-700 mb-1">Starting Price (₹)</label>
                  <input
                    type="number"
                    placeholder="199"
                    value={formData().startingPrice}
                    onInput={(e) => setFormData({ ...formData(), startingPrice: Number(e.currentTarget.value) })}
                    class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label class="block text-xs font-extrabold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Short summary of what this category offers..."
                  value={formData().description}
                  onInput={(e) => setFormData({ ...formData(), description: e.currentTarget.value })}
                  class="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              {/* Category Image Upload Row */}
              <div class="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 space-y-2">
                <label class="block text-xs font-black text-blue-900">Category Cover Image</label>
                <div class="flex items-center gap-3">
                  <Show
                    when={formData().imageUrl && !formData().removeImage}
                    fallback={
                      <div class="w-14 h-14 rounded-2xl border-2 border-dashed border-blue-200 bg-white flex items-center justify-center text-blue-400 shrink-0">
                        <ImageIcon size={20} />
                      </div>
                    }
                  >
                    <div class="relative group shrink-0">
                      <img
                        src={getUploadUrl(formData().imageUrl)}
                        alt="Preview"
                        class="w-14 h-14 rounded-2xl object-cover border border-blue-200 shadow-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData(), removeImage: true, imageUrl: '', imageFile: null })}
                        class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center text-[10px] font-bold shadow cursor-pointer"
                        title="Remove image"
                      >
                        ✕
                      </button>
                    </div>
                  </Show>

                  <div class="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <label class="px-3 py-2 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-xs font-black cursor-pointer transition-all flex items-center justify-center gap-1.5 shadow-xs">
                      <ImageIcon size={14} class="text-blue-600" />
                      <span>{formData().imageFile ? formData().imageFile.name : 'Choose File / Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        class="hidden"
                        onChange={(e) => {
                          if (e.currentTarget.files && e.currentTarget.files[0]) {
                            const file = e.currentTarget.files[0];
                            setFormData({
                              ...formData(),
                              imageFile: file,
                              imageUrl: URL.createObjectURL(file),
                              removeImage: false
                            });
                          }
                        }}
                      />
                    </label>

                    <input
                      type="text"
                      placeholder="Or Image URL (/uploads/... or https://...)"
                      value={formData().imageUrl || ''}
                      onInput={(e) => setFormData({ ...formData(), imageUrl: e.currentTarget.value, removeImage: false })}
                      class="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* SUBCATEGORIES MANAGEMENT */}
              <div class="border border-blue-100 rounded-3xl p-5 bg-gradient-to-b from-white to-blue-50/20 space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-blue-100/80 pb-3">
                  <div>
                    <h4 class="text-sm font-black text-slate-900 flex items-center gap-1.5">
                      <Tag size={16} class="text-blue-600" />
                      Subcategories & Demographics
                    </h4>
                    <p class="text-[11px] text-slate-500 font-bold">
                      Categorize items by <span class="text-blue-600">Child (Kids)</span>, <span class="text-blue-600">Men</span>, and <span class="text-blue-600">Woman</span>
                    </p>
                  </div>

                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const cur = formData();
                        setFormData({
                          ...cur,
                          subcategories: [
                            ...cur.subcategories,
                            { 
                              name: '', 
                              price: cur.startingPrice || 199, 
                              isActive: true, 
                              description: '', 
                              icon: 'sparkles-outline',
                              demographic: activeDemographicFilter() !== 'All' ? activeDemographicFilter() : 'All'
                            }
                          ]
                        });
                      }}
                      class="text-xs font-black text-blue-700 bg-blue-100/80 hover:bg-blue-200 px-3 py-1.5 rounded-xl border border-blue-200 flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <Plus size={14} class="stroke-[3]" /> Add Blank Subcategory
                    </button>
                  </div>
                </div>

                {/* Quick Demographic Presets */}
                <div class="space-y-2 bg-white p-3.5 rounded-2xl border border-blue-100">
                  <p class="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    ⚡ Quick 1-Click Demographic Presets (Click to add immediately):
                  </p>
                  <div class="flex flex-wrap gap-2">
                    {/* Men presets */}
                    <div class="flex items-center gap-1 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-xl">
                      <span class="text-xs">👨</span>
                      <span class="text-[10px] font-black text-blue-800">Men:</span>
                      <For each={FASHION_PRESETS.Male.slice(0, 3)}>
                        {(p) => (
                          <button
                            type="button"
                            onClick={() => handleAddFashionPreset('Male', p)}
                            class="text-[10px] font-bold text-blue-600 hover:text-blue-900 bg-white px-2 py-0.5 rounded-lg border border-blue-200 shadow-2xs hover:scale-105 transition-all cursor-pointer"
                          >
                            +{p.name}
                          </button>
                        )}
                      </For>
                    </div>

                    {/* Women presets */}
                    <div class="flex items-center gap-1 bg-pink-50 border border-pink-200 px-2.5 py-1 rounded-xl">
                      <span class="text-xs">👩</span>
                      <span class="text-[10px] font-black text-pink-800">Woman:</span>
                      <For each={FASHION_PRESETS.Female.slice(0, 3)}>
                        {(p) => (
                          <button
                            type="button"
                            onClick={() => handleAddFashionPreset('Female', p)}
                            class="text-[10px] font-bold text-pink-600 hover:text-pink-900 bg-white px-2 py-0.5 rounded-lg border border-pink-200 shadow-2xs hover:scale-105 transition-all cursor-pointer"
                          >
                            +{p.name}
                          </button>
                        )}
                      </For>
                    </div>

                    {/* Child presets */}
                    <div class="flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl">
                      <span class="text-xs">🧒</span>
                      <span class="text-[10px] font-black text-amber-800">Child:</span>
                      <For each={FASHION_PRESETS.Kids.slice(0, 3)}>
                        {(p) => (
                          <button
                            type="button"
                            onClick={() => handleAddFashionPreset('Kids', p)}
                            class="text-[10px] font-bold text-amber-600 hover:text-amber-900 bg-white px-2 py-0.5 rounded-lg border border-amber-200 shadow-2xs hover:scale-105 transition-all cursor-pointer"
                          >
                            +{p.name}
                          </button>
                        )}
                      </For>
                    </div>
                  </div>
                </div>

                {/* Demographic Filter Tabs */}
                <div class="flex items-center gap-2 pt-1">
                  <span class="text-[11px] font-extrabold text-slate-500">Filter View:</span>
                  <For each={DEMOGRAPHIC_OPTIONS}>
                    {(opt) => (
                      <button
                        type="button"
                        onClick={() => setActiveDemographicFilter(opt.id)}
                        class={`px-3 py-1 rounded-xl text-[11px] font-black border transition-all cursor-pointer ${
                          activeDemographicFilter() === opt.id
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {opt.icon} {opt.id === 'Male' ? 'Men' : opt.id === 'Female' ? 'Woman' : opt.id === 'Kids' ? 'Child' : 'All'}
                      </button>
                    )}
                  </For>
                </div>

                {/* Subcategories List */}
                <Show
                  when={modalVisibleSubcategories().length > 0}
                  fallback={
                    <p class="text-[11px] text-slate-400 italic py-3 text-center bg-white rounded-2xl border border-slate-100">
                      No subcategories matching "{activeDemographicFilter()}". Click "+ Add Blank Subcategory" or use presets above.
                    </p>
                  }
                >
                  <div class="space-y-3 max-h-[260px] overflow-y-auto pr-1">
                    <For each={modalVisibleSubcategories()}>
                      {(sub) => {
                        const realIdx = () => formData().subcategories.findIndex(s => s === sub);

                        return (
                          <div class="bg-white p-3.5 rounded-2xl border border-blue-100 shadow-xs space-y-2.5">
                            <div class="flex flex-wrap items-center gap-2">
                              {/* Subcategory Name */}
                              <input
                                type="text"
                                placeholder="Subcategory Name (e.g. Shirts, Kurtis, Rompers...)"
                                value={sub.name}
                                onInput={(e) => {
                                  const idx = realIdx();
                                  if (idx === -1) return;
                                  const newSubs = [...formData().subcategories];
                                  newSubs[idx].name = e.currentTarget.value;
                                  setFormData({ ...formData(), subcategories: newSubs });
                                }}
                                class="flex-1 min-w-[160px] px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-xs font-bold focus:outline-none focus:border-blue-500 focus:bg-white"
                              />

                              {/* Price */}
                              <div class="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
                                <span class="text-[10px] font-bold text-slate-400">₹</span>
                                <input
                                  type="number"
                                  placeholder="Price"
                                  value={sub.price}
                                  onInput={(e) => {
                                    const idx = realIdx();
                                    if (idx === -1) return;
                                    const newSubs = [...formData().subcategories];
                                    newSubs[idx].price = Number(e.currentTarget.value);
                                    setFormData({ ...formData(), subcategories: newSubs });
                                  }}
                                  class="w-16 bg-transparent text-slate-800 text-xs font-black focus:outline-none"
                                />
                              </div>

                              {/* Demographic Selector Buttons */}
                              <div class="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
                                <For each={[
                                  { key: 'Male', label: 'Men', icon: '👨' },
                                  { key: 'Female', label: 'Woman', icon: '👩' },
                                  { key: 'Kids', label: 'Child', icon: '🧒' },
                                  { key: 'All', label: 'All', icon: '🌐' },
                                ]}>
                                  {(demo) => (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const idx = realIdx();
                                        if (idx === -1) return;
                                        const newSubs = [...formData().subcategories];
                                        newSubs[idx].demographic = demo.key;
                                        setFormData({ ...formData(), subcategories: newSubs });
                                      }}
                                      class={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                                        sub.demographic === demo.key
                                          ? 'bg-blue-600 text-white shadow-xs'
                                          : 'text-slate-600 hover:text-slate-900'
                                      }`}
                                      title={`Set as ${demo.label}`}
                                    >
                                      {demo.icon} {demo.label}
                                    </button>
                                  )}
                                </For>
                              </div>

                              {/* Active Toggle */}
                              <button
                                type="button"
                                onClick={() => {
                                  const idx = realIdx();
                                  if (idx === -1) return;
                                  const newSubs = [...formData().subcategories];
                                  newSubs[idx].isActive = !newSubs[idx].isActive;
                                  setFormData({ ...formData(), subcategories: newSubs });
                                }}
                                class={`px-2.5 py-1 rounded-xl text-[10px] font-black border cursor-pointer ${
                                  sub.isActive
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                {sub.isActive ? 'Active' : 'Off'}
                              </button>

                              {/* Delete Subcategory Button */}
                              <button
                                type="button"
                                onClick={() => {
                                  const idx = realIdx();
                                  if (idx === -1) return;
                                  setFormData({
                                    ...formData(),
                                    subcategories: formData().subcategories.filter((_, i) => i !== idx)
                                  });
                                }}
                                class="w-7 h-7 rounded-xl text-rose-500 hover:text-white hover:bg-rose-600 bg-rose-50 font-black flex items-center justify-center transition-all cursor-pointer"
                                title="Delete subcategory"
                              >
                                ✕
                              </button>
                            </div>

                            {/* Subcategory Image Upload */}
                            <div class="flex items-center gap-2 pt-1 border-t border-slate-100">
                              <Show when={sub.image}>
                                <div class="relative group shrink-0">
                                  <img
                                    src={getUploadUrl(sub.image)}
                                    alt={sub.name || 'Subcategory'}
                                    class="w-8 h-8 rounded-lg object-cover border border-slate-200 bg-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const idx = realIdx();
                                      if (idx === -1) return;
                                      const newSubs = [...formData().subcategories];
                                      newSubs[idx].image = '';
                                      setFormData({ ...formData(), subcategories: newSubs });
                                    }}
                                    class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 text-white flex items-center justify-center text-[9px] font-bold cursor-pointer"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </Show>

                              <label class="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 rounded-lg text-[10px] font-bold cursor-pointer transition-all flex items-center gap-1 shrink-0">
                                <ImageIcon size={11} class="text-blue-600" />
                                <span>{sub.uploading ? 'Uploading...' : sub.image ? 'Change Photo' : '+ Subcategory Photo'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  class="hidden"
                                  disabled={sub.uploading}
                                  onChange={(e) => {
                                    const idx = realIdx();
                                    if (idx === -1) return;
                                    if (e.currentTarget.files && e.currentTarget.files[0]) {
                                      handleSubcategoryImageUpload(e.currentTarget.files[0], idx);
                                    }
                                  }}
                                />
                              </label>

                              <input
                                type="text"
                                placeholder="Or paste image URL"
                                value={sub.image || ''}
                                onInput={(e) => {
                                  const idx = realIdx();
                                  if (idx === -1) return;
                                  const newSubs = [...formData().subcategories];
                                  newSubs[idx].image = e.currentTarget.value;
                                  setFormData({ ...formData(), subcategories: newSubs });
                                }}
                                class="flex-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-[10px] font-medium focus:outline-none focus:border-blue-500"
                              />
                            </div>
                          </div>
                        );
                      }}
                    </For>
                  </div>
                </Show>
              </div>

              {/* Active Category Checkbox */}
              <div class="flex items-center gap-2.5 pt-1">
                <input
                  type="checkbox"
                  id="catActiveCheck"
                  checked={formData().isActive}
                  onChange={(e) => setFormData({ ...formData(), isActive: e.currentTarget.checked })}
                  class="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                />
                <label for="catActiveCheck" class="text-xs font-bold text-slate-700 cursor-pointer">
                  Activate Category (Visible to customers on mobile app)
                </label>
              </div>

              {/* Modal Buttons */}
              <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  class="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting()}
                  class="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-black shadow-md shadow-blue-500/25 disabled:opacity-50 transition-all flex items-center gap-2 cursor-pointer"
                >
                  {submitting() ? 'Saving...' : editingCategory() ? 'Update Category & Subcategories' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Show>
    </div>
  );
};

export default Categories;

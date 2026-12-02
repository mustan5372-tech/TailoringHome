import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Image as ImageIcon,
  Plus,
  ExternalLink,
  Filter,
  CheckCircle2,
  Camera,
  Layers,
  Scissors,
  Edit3,
  Trash2,
  RefreshCw,
  Eye,
  EyeOff,
  AlertCircle,
  X,
  Upload,
  Search,
  Sparkles,
  Lock,
} from 'lucide-react';

import { useAuth } from '../../context';
import { ROLES, hasRoleAccess } from '../../constants/roles';
import {
  fetchGalleryItems,
  createGalleryItem,
  updateGalleryItem,
  deleteGalleryItem,
  toggleGalleryPublishStatus,
  replaceGalleryImage,
  removeGalleryImage,
  seedBaselineGallery,
} from '../../services/firebase/gallery.service';

import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { AdminSectionHeader } from '../../components/admin/AdminSectionHeader';
import { CatalogueImageUploader } from '../../components/admin/CatalogueImageUploader';
import { ROUTES } from '../../constants/navigation';

const TAILORING_SUBCATEGORIES = [
  { id: 'bohra', label: "Bohra Traditional (Kurta, Saya, Rida)" },
  { id: 'uniform', label: 'School Uniforms (MSB, ABN)' },
  { id: 'formal', label: 'Bespoke Suiting & Formalwear' },
  { id: 'children', label: "Children's Traditional Attire" },
  { id: 'alterations', label: 'Alterations & Restyling' },
  { id: 'showcase', label: 'General Tailoring Showcase' },
];

const FABRIC_SUBCATEGORIES = [
  { id: 'silk', label: 'Pure Silk & Banarasi Handloom' },
  { id: 'bohra', label: 'Swiss Lawn & Rida Jodi Prints' },
  { id: 'linen', label: 'Irish & European Pure Flax Linen' },
  { id: 'cotton', label: 'Egyptian Giza & Long-Staple Cotton' },
  { id: 'suiting', label: 'Italian Worsted Suiting Wool' },
  { id: 'uniform', label: 'MSB Regulation Uniform Textiles' },
  { id: 'designer', label: 'Brocade & Ornamental Jacquard' },
  { id: 'showcase', label: 'General Fabric Showcase' },
];

export const AdminGalleryManagementPage = () => {
  const { user, role } = useAuth();

  // Role clearance checks
  const canManageTailoring = hasRoleAccess(role, ROLES.TAILORING_ADMIN);
  const canManageFabric = hasRoleAccess(role, ROLES.FABRIC_ADMIN);
  const isSuperOrOps = hasRoleAccess(role, ROLES.OPERATIONS_ADMIN);

  // Initial category filter based on admin role
  const defaultCategoryFilter = useMemo(() => {
    if (role === ROLES.FABRIC_ADMIN) return 'fabric';
    if (role === ROLES.TAILORING_ADMIN) return 'tailoring';
    return 'all';
  }, [role]);

  // Main state
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  // Filters & search
  const [activeCategoryFilter, setActiveCategoryFilter] = useState(defaultCategoryFilter);
  const [activeStatusFilter, setActiveStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [replacingImageItem, setReplacingImageItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
  const [inspectingItem, setInspectingItem] = useState(null);

  // Form state for Add / Edit
  const [formCategory, setFormCategory] = useState(role === ROLES.FABRIC_ADMIN ? 'fabric' : 'tailoring');
  const [formSubCategory, setFormSubCategory] = useState('bohra');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formBadge, setFormBadge] = useState('Bespoke Cut');
  const [formBadgeVariant, setFormBadgeVariant] = useState('gold');
  const [formIsCommunitySpecial, setFormIsCommunitySpecial] = useState(false);
  const [formDetails, setFormDetails] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formPublished, setFormPublished] = useState(true);

  // Image upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('idle');
  const [uploadError, setUploadError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const uploadCancelRef = useRef(null);

  // Seed state
  const [isSeeding, setIsSeeding] = useState(false);

  // Load items from Firestore
  const loadGalleryItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchGalleryItems();
      setItems(data);
    } catch (err) {
      console.error('[AdminGallery] Load error:', err);
      setError(err.message || 'Failed to load gallery items from database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchGalleryItems()
      .then((data) => {
        if (active) {
          setItems(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load gallery items from database.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Temporary success alert helper
  const triggerSuccess = (message) => {
    setActionSuccess(message);
    setTimeout(() => {
      setActionSuccess(null);
    }, 4500);
  };

  // Check if admin is authorized to edit a specific item
  const canEditItem = useCallback(
    (item) => {
      if (!item) return false;
      if (item.category === 'tailoring') return canManageTailoring;
      if (item.category === 'fabric') return canManageFabric;
      return isSuperOrOps;
    },
    [canManageTailoring, canManageFabric, isSuperOrOps]
  );

  // Filtered items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Category match
      if (activeCategoryFilter !== 'all' && item.category !== activeCategoryFilter) {
        return false;
      }
      // Status match
      if (activeStatusFilter === 'published' && !item.published) {
        return false;
      }
      if (activeStatusFilter === 'draft' && item.published) {
        return false;
      }
      // Search match
      if (searchQuery.trim()) {
        const queryLower = searchQuery.toLowerCase();
        const titleMatch = (item.title || '').toLowerCase().includes(queryLower);
        const descMatch = (item.description || '').toLowerCase().includes(queryLower);
        const tagMatch = (item.tags || []).some((t) => t.toLowerCase().includes(queryLower));
        if (!titleMatch && !descMatch && !tagMatch) {
          return false;
        }
      }
      return true;
    });
  }, [items, activeCategoryFilter, activeStatusFilter, searchQuery]);

  // Counts
  const totalCount = items.length;
  const tailoringCount = items.filter((i) => i.category === 'tailoring').length;
  const fabricCount = items.filter((i) => i.category === 'fabric').length;
  const publishedCount = items.filter((i) => i.published).length;
  const draftCount = items.filter((i) => !i.published).length;

  // Open Add Modal
  const handleOpenAddModal = () => {
    const initialCategory = canManageTailoring ? 'tailoring' : 'fabric';
    setFormCategory(initialCategory);
    setFormSubCategory('bohra');
    setFormTitle('');
    setFormDescription('');
    setFormBadge(initialCategory === 'tailoring' ? 'Bespoke Atelier' : 'Handloom Silk');
    setFormBadgeVariant('gold');
    setFormIsCommunitySpecial(false);
    setFormDetails('');
    setFormTags('');
    setFormPublished(true);
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadProgress(null);
    setUploadStatus('idle');
    setUploadError(null);
    setFormError(null);
    uploadCancelRef.current = null;
    setIsAddModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (item) => {
    if (!canEditItem(item)) {
      setError(`Permission denied: Your role cannot edit ${item.category} items.`);
      return;
    }
    setEditingItem(item);
    setFormCategory(item.category || 'tailoring');
    setFormSubCategory(item.subCategory || item.subcategory || 'bohra');
    setFormTitle(item.title || '');
    setFormDescription(item.description || '');
    setFormBadge(item.badge || 'Showcase');
    setFormBadgeVariant(item.badgeVariant || 'gold');
    setFormIsCommunitySpecial(Boolean(item.isCommunitySpecial));
    setFormDetails(Array.isArray(item.details) ? item.details.join('\n') : (item.details || ''));
    setFormTags(Array.isArray(item.tags) ? item.tags.join(', ') : (item.tags || ''));
    setFormPublished(item.published !== undefined ? Boolean(item.published) : true);
    setFormError(null);
  };

  // Open Replace Image Modal
  const handleOpenReplaceModal = (item) => {
    if (!canEditItem(item)) {
      setError(`Permission denied: Your role cannot modify ${item.category} items.`);
      return;
    }
    setReplacingImageItem(item);
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadProgress(null);
    setUploadStatus('idle');
    setUploadError(null);
    setFormError(null);
    uploadCancelRef.current = null;
  };

  // Handle Add Item Submit
  const handleCreateSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);
    setUploadError(null);

    if (!formTitle.trim() || formTitle.trim().length < 3 || formTitle.trim().length > 120) {
      setFormError('Please enter a descriptive showcase title (3–120 characters).');
      return;
    }

    setIsSubmitting(true);
    if (selectedFile) {
      setUploadStatus('uploading');
      setUploadProgress(0);
    }

    try {
      await createGalleryItem({
        itemData: {
          title: formTitle,
          description: formDescription,
          category: formCategory,
          subCategory: formSubCategory,
          badge: formBadge,
          badgeVariant: formBadgeVariant,
          isCommunitySpecial: formIsCommunitySpecial,
          details: formDetails,
          tags: formTags,
          published: formPublished,
        },
        file: selectedFile,
        user,
        role,
        onProgress: (pct) => setUploadProgress(pct),
        onTaskCreated: (cancelFn) => {
          uploadCancelRef.current = cancelFn;
        },
      });

      if (selectedFile) setUploadStatus('completed');
      setIsAddModalOpen(false);
      triggerSuccess(`Successfully added "${formTitle}" to the gallery.`);
      await loadGalleryItems();
    } catch (err) {
      console.error('[AdminGallery] Create failed:', err);
      const msg = err.message || 'Failed to create gallery item.';
      setFormError(msg);
      if (selectedFile) {
        setUploadStatus('error');
        setUploadError(msg);
      }
    } finally {
      uploadCancelRef.current = null;
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  // Handle Edit Item Submit
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    setFormError(null);

    if (!formTitle.trim()) {
      setFormError('Title is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateGalleryItem({
        id: editingItem.id,
        itemData: {
          title: formTitle,
          description: formDescription,
          category: formCategory,
          subCategory: formSubCategory,
          badge: formBadge,
          badgeVariant: formBadgeVariant,
          isCommunitySpecial: formIsCommunitySpecial,
          details: formDetails,
          tags: formTags,
          published: formPublished,
        },
        user,
        role,
      });

      setEditingItem(null);
      triggerSuccess(`Updated showcase details for "${formTitle}".`);
      await loadGalleryItems();
    } catch (err) {
      console.error('[AdminGallery] Edit failed:', err);
      setFormError(err.message || 'Failed to update gallery item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Quick Replace Image Submit
  const handleReplaceImageSubmit = async () => {
    if (isSubmitting) return;
    if (!replacingImageItem || !selectedFile) {
      setFormError('Please select a replacement image file.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    setUploadError(null);
    setUploadStatus('uploading');
    setUploadProgress(0);

    try {
      await replaceGalleryImage({
        itemId: replacingImageItem.id,
        itemTitle: replacingImageItem.title,
        newFile: selectedFile,
        currentStoragePath: replacingImageItem.imageStoragePath,
        currentImageUrl: replacingImageItem.image,
        user,
        role,
        onProgress: (pct) => setUploadProgress(pct),
        onTaskCreated: (cancelFn) => {
          uploadCancelRef.current = cancelFn;
        },
      });

      setUploadStatus('completed');
      setReplacingImageItem(null);
      triggerSuccess(`Successfully updated photograph for "${replacingImageItem.title}".`);
      await loadGalleryItems();
    } catch (err) {
      console.error('[AdminGallery] Replace image failed:', err);
      const msg = err.message || 'Failed to replace image.';
      setFormError(msg);
      setUploadStatus('error');
      setUploadError(msg);
    } finally {
      uploadCancelRef.current = null;
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  // Handle Remove Image
  const handleRemoveImage = async (item) => {
    if (!canEditItem(item)) return;
    if (!window.confirm(`Remove image from "${item.title}"? The item record will remain intact.`)) {
      return;
    }

    try {
      await removeGalleryImage({
        itemId: item.id,
        itemTitle: item.title,
        user,
        role,
      });
      triggerSuccess(`Removed image from "${item.title}".`);
      await loadGalleryItems();
    } catch (err) {
      setError(err.message || 'Failed to remove image.');
    }
  };

  // Handle Toggle Publish Status
  const handleTogglePublish = async (item) => {
    if (!canEditItem(item)) {
      setError(`Permission denied: Your role cannot toggle publish status for ${item.category} items.`);
      return;
    }

    try {
      const res = await toggleGalleryPublishStatus({
        id: item.id,
        user,
        role,
      });
      triggerSuccess(
        `"${item.title}" is now ${res.published ? 'Published to the live website' : 'Saved as a private draft'}.`
      );
      await loadGalleryItems();
    } catch (err) {
      setError(err.message || 'Failed to toggle publication status.');
    }
  };

  // Handle Delete Item
  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;

    setIsSubmitting(true);
    try {
      await deleteGalleryItem({
        id: deletingItem.id,
        user,
        role,
      });
      setDeletingItem(null);
      triggerSuccess(`Deleted "${deletingItem.title}" and cleaned up storage assets.`);
      await loadGalleryItems();
    } catch (err) {
      console.error('[AdminGallery] Delete failed:', err);
      setError(err.message || 'Failed to delete gallery item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Seed Baseline
  const handleSeedBaseline = async () => {
    if (!isSuperOrOps) {
      setError('Only Super Administrators or Operations Administrators can seed gallery items.');
      return;
    }

    if (!window.confirm('Seed showcase gallery with default boutique collections (16 items)?')) {
      return;
    }

    setIsSeeding(true);
    try {
      const res = await seedBaselineGallery({ user, role });
      if (res.success) {
        triggerSuccess(res.message);
        await loadGalleryItems();
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err.message || 'Failed to seed baseline gallery.');
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans">
      {/* Standardized Header */}
      <AdminSectionHeader
        title="Showcase Gallery Management"
        subtitle="Upload, curate, and publish high-resolution photography for Tailoring Home & Fabric Home collections."
        badgeText="Gallery Module"
        badgeVariant="gold"
        badgeIcon={Camera}
        actions={
          <div className="flex items-center gap-2">
            <Button
              to={ROUTES.GALLERY}
              variant="outline"
              size="sm"
              icon={ExternalLink}
              iconPosition="right"
            >
              Public Gallery
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={handleOpenAddModal}
              disabled={!canManageTailoring && !canManageFabric}
            >
              Add Image
            </Button>
          </div>
        }
      />

      {/* Action Notifications */}
      {actionSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-sm text-xs text-emerald-800 flex items-center justify-between shadow-2xs animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{actionSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-sm text-xs text-rose-800 flex items-center justify-between shadow-2xs animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-700 hover:text-rose-900 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-sm border border-cream-border flex items-center gap-3 shadow-2xs">
          <div className="h-10 w-10 rounded-sm bg-amber-50 text-gold-dark border border-gold/30 flex items-center justify-center shrink-0">
            <Camera className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-serif font-bold text-chocolate-900">{totalCount}</div>
            <div className="text-[11px] text-chocolate-500 font-sans">Total Showcase Images</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-sm border border-cream-border flex items-center gap-3 shadow-2xs">
          <div className="h-10 w-10 rounded-sm bg-maroon-50 text-maroon-800 border border-maroon-200 flex items-center justify-center shrink-0">
            <Scissors className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-serif font-bold text-chocolate-900">{tailoringCount}</div>
            <div className="text-[11px] text-chocolate-500 font-sans">Tailoring Home Photos</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-sm border border-cream-border flex items-center gap-3 shadow-2xs">
          <div className="h-10 w-10 rounded-sm bg-chocolate-50 text-chocolate-800 border border-chocolate-200 flex items-center justify-center shrink-0">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-serif font-bold text-chocolate-900">{fabricCount}</div>
            <div className="text-[11px] text-chocolate-500 font-sans">Fabric Home Swatches</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-sm border border-cream-border flex items-center gap-3 shadow-2xs">
          <div className="h-10 w-10 rounded-sm bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-serif font-bold text-chocolate-900">
              {publishedCount} <span className="text-xs text-chocolate-400 font-normal">/ {draftCount} drafts</span>
            </div>
            <div className="text-[11px] text-chocolate-500 font-sans">Live on Public Site</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-sm border border-cream-border space-y-3 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 border-b md:border-b-0 pb-2 md:pb-0 border-cream-border">
            <Filter className="h-4 w-4 text-chocolate-400 mr-1 shrink-0" />
            <button
              type="button"
              onClick={() => setActiveCategoryFilter('all')}
              className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer ${
                activeCategoryFilter === 'all'
                  ? 'bg-maroon-800 text-ivory'
                  : 'text-chocolate-600 hover:bg-cream'
              }`}
            >
              All Categories ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveCategoryFilter('tailoring')}
              className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer ${
                activeCategoryFilter === 'tailoring'
                  ? 'bg-maroon-800 text-ivory'
                  : 'text-chocolate-600 hover:bg-cream'
              }`}
            >
              Tailoring Home ({tailoringCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveCategoryFilter('fabric')}
              className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer ${
                activeCategoryFilter === 'fabric'
                  ? 'bg-maroon-800 text-ivory'
                  : 'text-chocolate-600 hover:bg-cream'
              }`}
            >
              Fabric Home ({fabricCount})
            </button>
          </div>

          {/* Status Tabs and Search */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-stone-100 rounded-sm p-0.5 border border-stone-200 text-xs">
              <button
                type="button"
                onClick={() => setActiveStatusFilter('all')}
                className={`px-2.5 py-1 rounded-sm cursor-pointer transition-colors ${
                  activeStatusFilter === 'all'
                    ? 'bg-white text-chocolate-900 font-semibold shadow-2xs'
                    : 'text-chocolate-600 hover:text-chocolate-900'
                }`}
              >
                All Status
              </button>
              <button
                type="button"
                onClick={() => setActiveStatusFilter('published')}
                className={`px-2.5 py-1 rounded-sm cursor-pointer transition-colors ${
                  activeStatusFilter === 'published'
                    ? 'bg-white text-emerald-800 font-semibold shadow-2xs'
                    : 'text-chocolate-600 hover:text-chocolate-900'
                }`}
              >
                Published ({publishedCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveStatusFilter('draft')}
                className={`px-2.5 py-1 rounded-sm cursor-pointer transition-colors ${
                  activeStatusFilter === 'draft'
                    ? 'bg-white text-amber-800 font-semibold shadow-2xs'
                    : 'text-chocolate-600 hover:text-chocolate-900'
                }`}
              >
                Drafts ({draftCount})
              </button>
            </div>

            {/* Search Input */}
            <div className="relative min-w-[200px]">
              <Search className="h-3.5 w-3.5 text-chocolate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search images, tags..."
                className="w-full pl-8 pr-3 py-1 text-xs bg-stone-50 border border-stone-200 rounded-sm focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-maroon-800 text-chocolate-900 font-sans"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-chocolate-400 hover:text-chocolate-700 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={loadGalleryItems}
              disabled={loading}
              title="Refresh database records"
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {/* Empty State / Seed Notice */}
      {!loading && items.length === 0 && (
        <Card variant="default" className="text-center py-12 px-4 border border-cream-border space-y-4">
          <div className="h-16 w-16 mx-auto rounded-full bg-cream border border-gold/40 flex items-center justify-center text-chocolate-400">
            <Camera className="h-8 w-8" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="font-serif font-bold text-lg text-chocolate-900">Showcase Gallery is Empty</h3>
            <p className="text-xs text-chocolate-600 leading-relaxed">
              No gallery items currently exist in the database. You can start by uploading your first boutique
              photograph or seed the gallery with baseline collections.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={handleOpenAddModal}
              disabled={!canManageTailoring && !canManageFabric}
            >
              Upload First Image
            </Button>
            {isSuperOrOps && (
              <Button
                variant="outline"
                size="sm"
                icon={Sparkles}
                onClick={handleSeedBaseline}
                disabled={isSeeding}
              >
                {isSeeding ? 'Seeding Baseline...' : 'Seed Baseline Collections (16 items)'}
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="bg-white rounded-sm border border-cream-border p-3 space-y-3 animate-pulse shadow-2xs"
            >
              <div className="aspect-4/3 bg-stone-100 rounded-sm" />
              <div className="h-4 bg-stone-100 rounded-sm w-3/4" />
              <div className="h-3 bg-stone-100 rounded-sm w-full" />
              <div className="h-3 bg-stone-100 rounded-sm w-2/3" />
            </div>
          ))}
        </div>
      )}

      {/* Grid of Showcase Items */}
      {!loading && items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredItems.map((item) => {
            const isAuthorized = canEditItem(item);

            return (
              <Card
                key={item.id}
                variant="default"
                className={`border overflow-hidden p-0 flex flex-col justify-between shadow-2xs transition-all duration-200 group ${
                  item.published
                    ? 'border-cream-border hover:border-chocolate-300'
                    : 'border-amber-200 bg-amber-50/20'
                }`}
              >
                <div>
                  {/* Image Preview Container */}
                  <div className="aspect-4/3 relative bg-stone-100 overflow-hidden border-b border-cream-border">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-chocolate-400 bg-cream p-4 text-center">
                        <ImageIcon className="h-8 w-8 mb-1 opacity-60" />
                        <span className="text-[10px] text-chocolate-500 font-sans">No Image Uploaded</span>
                      </div>
                    )}

                    {/* Department Tag */}
                    <div className="absolute top-2 left-2 flex items-center gap-1">
                      <Badge variant={item.category === 'tailoring' ? 'maroon' : 'chocolate'} size="xs">
                        {item.category === 'tailoring' ? 'Tailoring Home' : 'Fabric Home'}
                      </Badge>
                    </div>

                    {/* Publication Status Pill */}
                    <div className="absolute top-2 right-2">
                      <span
                        className={`text-[10px] font-sans font-semibold px-2 py-0.5 rounded shadow-xs ${
                          item.published
                            ? 'bg-emerald-700 text-ivory'
                            : 'bg-amber-600 text-ivory'
                        }`}
                      >
                        {item.published ? 'Live' : 'Draft'}
                      </span>
                    </div>

                    {/* Quick Replace Image Overlay on Hover (if authorized) */}
                    {isAuthorized && (
                      <div className="absolute inset-0 bg-chocolate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-3">
                        <button
                          type="button"
                          onClick={() => handleOpenReplaceModal(item)}
                          className="px-2.5 py-1.5 rounded-sm bg-white/95 text-chocolate-900 hover:bg-gold hover:text-chocolate-950 text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Replace Photo</span>
                        </button>
                        {item.image && (
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(item)}
                            className="p-1.5 rounded-sm bg-rose-600/90 hover:bg-rose-700 text-white shadow-xs transition-colors cursor-pointer"
                            title="Remove image binary"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Content info */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-sans font-medium px-1.5 py-0.5 rounded bg-cream text-gold-dark border border-gold/30">
                        {item.badge || 'Showcase'}
                      </span>
                      {item.isCommunitySpecial && (
                        <span className="text-[10px] text-amber-700 font-semibold flex items-center gap-0.5">
                          <Sparkles className="h-3 w-3" /> Community
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif font-bold text-sm text-chocolate-900 leading-snug line-clamp-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-chocolate-600 line-clamp-2 leading-relaxed">
                      {item.description || 'No description provided.'}
                    </p>

                    {/* Tags */}
                    {Array.isArray(item.tags) && item.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {item.tags.slice(0, 3).map((tag, tIdx) => (
                          <span
                            key={tIdx}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-cream text-chocolate-600 border border-cream-border font-sans"
                          >
                            #{tag}
                          </span>
                        ))}
                        {item.tags.length > 3 && (
                          <span className="text-[10px] text-chocolate-400 font-sans">
                            +{item.tags.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="p-3 border-t border-cream-border bg-stone-50/50 flex items-center justify-between text-xs">
                  {isAuthorized ? (
                    <>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(item)}
                          className={`p-1.5 rounded-sm transition-colors cursor-pointer ${
                            item.published
                              ? 'text-emerald-700 hover:bg-emerald-50'
                              : 'text-amber-700 hover:bg-amber-50'
                          }`}
                          title={item.published ? 'Unpublish to Draft' : 'Publish to Live'}
                        >
                          {item.published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          className="p-1.5 rounded-sm text-chocolate-700 hover:bg-cream hover:text-maroon-800 transition-colors cursor-pointer"
                          title="Edit Details"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingItem(item)}
                          className="p-1.5 rounded-sm text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete Item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setInspectingItem(item)}
                        className="text-[11px] text-chocolate-500 hover:text-chocolate-800 font-mono cursor-pointer"
                      >
                        Inspect
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 text-chocolate-400 text-[11px] italic w-full justify-between">
                      <span className="flex items-center gap-1">
                        <Lock className="h-3 w-3" /> Scoped to {item.category} admin
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectingItem(item)}
                        className="text-chocolate-500 hover:text-chocolate-800 not-italic font-sans cursor-pointer underline"
                      >
                        View
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* ADD SHOWCASE ITEM MODAL                                                    */}
      {/* ========================================================================= */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-chocolate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-sm border border-gold/40 shadow-2xl max-w-2xl w-full my-8 overflow-hidden animate-scale-up">
            <div className="flex items-center justify-between p-4 border-b border-cream-border bg-stone-50">
              <div className="flex items-center gap-2">
                <Camera className="h-5 w-5 text-maroon-800" />
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Add Showcase Gallery Image
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-chocolate-400 hover:text-chocolate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4 text-xs font-sans max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-sm text-rose-800 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Department Category Selector */}
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Boutique Department *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-sm border cursor-pointer transition-colors ${
                      formCategory === 'tailoring'
                        ? 'border-maroon-800 bg-maroon-50/50 text-maroon-900 font-semibold'
                        : 'border-cream-border hover:bg-cream text-chocolate-700'
                    } ${!canManageTailoring ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="radio"
                      name="formCategory"
                      value="tailoring"
                      checked={formCategory === 'tailoring'}
                      disabled={!canManageTailoring}
                      onChange={() => setFormCategory('tailoring')}
                      className="text-maroon-800"
                    />
                    <Scissors className="h-4 w-4 text-maroon-800" />
                    <span>Tailoring Home</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-sm border cursor-pointer transition-colors ${
                      formCategory === 'fabric'
                        ? 'border-chocolate-800 bg-chocolate-50/50 text-chocolate-900 font-semibold'
                        : 'border-cream-border hover:bg-cream text-chocolate-700'
                    } ${!canManageFabric ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="radio"
                      name="formCategory"
                      value="fabric"
                      checked={formCategory === 'fabric'}
                      disabled={!canManageFabric}
                      onChange={() => setFormCategory('fabric')}
                      className="text-chocolate-800"
                    />
                    <Layers className="h-4 w-4 text-chocolate-800" />
                    <span>Fabric Home</span>
                  </label>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Showcase Title *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Master Bohra Kurta-Saya Ensemble"
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-maroon-800"
                />
              </div>

              {/* Subcategory */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Speciality Classification
                  </label>
                  <select
                    value={formSubCategory}
                    onChange={(e) => setFormSubCategory(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden"
                  >
                    {(formCategory === 'tailoring' ? TAILORING_SUBCATEGORIES : FABRIC_SUBCATEGORIES).map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Badge Callout
                  </label>
                  <input
                    type="text"
                    value={formBadge}
                    onChange={(e) => setFormBadge(e.target.value)}
                    placeholder="e.g. Community Heritage, Bespoke Cut"
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Image Uploader */}
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Upload Gallery Photograph (Firebase Storage)
                </label>
                <CatalogueImageUploader
                  selectedFile={selectedFile}
                  previewUrl={previewUrl}
                  onFileSelect={(file, objectUrl) => {
                    setSelectedFile(file);
                    setPreviewUrl(objectUrl);
                    setUploadStatus('idle');
                    setUploadError(null);
                  }}
                  onClearSelected={() => {
                    setSelectedFile(null);
                    setPreviewUrl(null);
                    setUploadStatus('idle');
                    setUploadError(null);
                  }}
                  uploadProgress={uploadProgress}
                  isUploading={isSubmitting}
                  uploadStatus={uploadStatus}
                  uploadError={uploadError}
                  onRetry={handleCreateSubmit}
                  onCancelUpload={() => uploadCancelRef.current?.()}
                  disabled={isSubmitting}
                />
              </div>

              {/* Description */}
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Craftsmanship Description
                </label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Describe the fabric weave, tailoring technique, finishing, and traditional significance..."
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-maroon-800 leading-relaxed"
                />
              </div>

              {/* Highlights & Details */}
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Key Highlights (One per line)
                </label>
                <textarea
                  rows={3}
                  value={formDetails}
                  onChange={(e) => setFormDetails(e.target.value)}
                  placeholder="Internal miswak pocket&#10;Reinforced side prayer slits&#10;Hand-finished loop closures"
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden leading-relaxed"
                />
              </div>

              {/* Tags & Community Special */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Tags (Comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    placeholder="Kurta-Saya, Swiss Lawn, MSB Uniform"
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden"
                  />
                </div>

                <div className="flex flex-col justify-end space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formIsCommunitySpecial}
                      onChange={(e) => setFormIsCommunitySpecial(e.target.checked)}
                      className="rounded-xs text-maroon-800 focus:ring-maroon-800"
                    />
                    <span className="font-semibold text-chocolate-900">
                      Bohra Community Speciality
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formPublished}
                      onChange={(e) => setFormPublished(e.target.checked)}
                      className="rounded-xs text-emerald-700 focus:ring-emerald-700"
                    />
                    <span className="font-semibold text-emerald-800">
                      Publish immediately to public website
                    </span>
                  </label>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-cream-border">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? uploadProgress !== null
                      ? `Uploading (${uploadProgress}%)...`
                      : 'Saving...'
                    : 'Save Showcase Image'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* EDIT SHOWCASE ITEM MODAL                                                   */}
      {/* ========================================================================= */}
      {editingItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-chocolate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-sm border border-gold/40 shadow-2xl max-w-2xl w-full my-8 overflow-hidden animate-scale-up">
            <div className="flex items-center justify-between p-4 border-b border-cream-border bg-stone-50">
              <div className="flex items-center gap-2">
                <Edit3 className="h-5 w-5 text-maroon-800" />
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Edit Showcase Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-chocolate-400 hover:text-chocolate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4 text-xs font-sans max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-sm text-rose-800 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Department Category */}
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Boutique Department
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-sm border cursor-pointer ${
                      formCategory === 'tailoring'
                        ? 'border-maroon-800 bg-maroon-50/50 text-maroon-900 font-semibold'
                        : 'border-cream-border hover:bg-cream text-chocolate-700'
                    } ${!canManageTailoring ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="radio"
                      name="editCategory"
                      value="tailoring"
                      checked={formCategory === 'tailoring'}
                      disabled={!canManageTailoring}
                      onChange={() => setFormCategory('tailoring')}
                      className="text-maroon-800"
                    />
                    <Scissors className="h-4 w-4 text-maroon-800" />
                    <span>Tailoring Home</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-sm border cursor-pointer ${
                      formCategory === 'fabric'
                        ? 'border-chocolate-800 bg-chocolate-50/50 text-chocolate-900 font-semibold'
                        : 'border-cream-border hover:bg-cream text-chocolate-700'
                    } ${!canManageFabric ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="radio"
                      name="editCategory"
                      value="fabric"
                      checked={formCategory === 'fabric'}
                      disabled={!canManageFabric}
                      onChange={() => setFormCategory('fabric')}
                      className="text-chocolate-800"
                    />
                    <Layers className="h-4 w-4 text-chocolate-800" />
                    <span>Fabric Home</span>
                  </label>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Showcase Title *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden"
                />
              </div>

              {/* Subcategory & Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Speciality Classification
                  </label>
                  <select
                    value={formSubCategory}
                    onChange={(e) => setFormSubCategory(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden"
                  >
                    {(formCategory === 'tailoring' ? TAILORING_SUBCATEGORIES : FABRIC_SUBCATEGORIES).map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Badge Callout
                  </label>
                  <input
                    type="text"
                    value={formBadge}
                    onChange={(e) => setFormBadge(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Craftsmanship Description
                </label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden leading-relaxed"
                />
              </div>

              {/* Highlights */}
              <div>
                <label className="font-semibold text-chocolate-800 block mb-1">
                  Key Highlights (One per line)
                </label>
                <textarea
                  rows={3}
                  value={formDetails}
                  onChange={(e) => setFormDetails(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden leading-relaxed"
                />
              </div>

              {/* Tags & Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-chocolate-800 block mb-1">
                    Tags (Comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 rounded-sm p-2 text-chocolate-900 font-sans focus:bg-white focus:outline-hidden"
                  />
                </div>

                <div className="flex flex-col justify-end space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formIsCommunitySpecial}
                      onChange={(e) => setFormIsCommunitySpecial(e.target.checked)}
                      className="rounded-xs text-maroon-800"
                    />
                    <span className="font-semibold text-chocolate-900">
                      Bohra Community Speciality
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formPublished}
                      onChange={(e) => setFormPublished(e.target.checked)}
                      className="rounded-xs text-emerald-700"
                    />
                    <span className="font-semibold text-emerald-800">
                      Published to live website
                    </span>
                  </label>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-cream-border">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingItem(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Saving Changes...' : 'Save Updates'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* REPLACE IMAGE MODAL                                                        */}
      {/* ========================================================================= */}
      {replacingImageItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-chocolate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-sm border border-gold/40 shadow-2xl max-w-md w-full p-6 space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-cream-border pb-3">
              <div className="flex items-center gap-2">
                <Upload className="h-5 w-5 text-maroon-800" />
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Replace Showcase Photograph
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReplacingImageItem(null)}
                className="text-chocolate-400 hover:text-chocolate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-chocolate-600 leading-relaxed">
              Replacing image for <strong className="text-chocolate-900">{replacingImageItem.title}</strong>.
              The old Firebase Storage asset will be cleanly removed once the replacement uploads.
            </p>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-sm text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <CatalogueImageUploader
              currentImageUrl={replacingImageItem.image}
              currentStoragePath={replacingImageItem.imageStoragePath}
              selectedFile={selectedFile}
              previewUrl={previewUrl}
              onFileSelect={(file, objectUrl) => {
                setSelectedFile(file);
                setPreviewUrl(objectUrl);
                setUploadStatus('idle');
                setUploadError(null);
              }}
              onClearSelected={() => {
                setSelectedFile(null);
                setPreviewUrl(null);
                setUploadStatus('idle');
                setUploadError(null);
              }}
              uploadProgress={uploadProgress}
              isUploading={isSubmitting}
              uploadStatus={uploadStatus}
              uploadError={uploadError}
              onRetry={handleReplaceImageSubmit}
              onCancelUpload={() => uploadCancelRef.current?.()}
              disabled={isSubmitting}
            />

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-cream-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReplacingImageItem(null)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleReplaceImageSubmit}
                disabled={!selectedFile || isSubmitting}
              >
                {isSubmitting
                  ? uploadProgress !== null
                    ? `Uploading (${uploadProgress}%)...`
                    : 'Replacing...'
                  : 'Confirm Replacement'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DELETE CONFIRMATION MODAL                                                  */}
      {/* ========================================================================= */}
      {deletingItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-chocolate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-sm border border-rose-300 shadow-2xl max-w-md w-full p-6 space-y-4 animate-scale-up">
            <div className="flex items-center gap-3 text-rose-700">
              <div className="h-10 w-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Delete Showcase Image?
                </h3>
                <p className="text-xs text-rose-600 font-sans">
                  This action is permanent and cannot be undone.
                </p>
              </div>
            </div>

            <p className="text-xs text-chocolate-700 leading-relaxed bg-cream p-3 rounded-sm border border-cream-border">
              Are you sure you want to permanently delete <strong>{deletingItem.title}</strong>?
              Its associated Firebase Storage file will also be deleted to keep your storage quota clean.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeletingItem(null)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleDeleteConfirm}
                disabled={isSubmitting}
                className="bg-rose-700 hover:bg-rose-800 text-white"
              >
                {isSubmitting ? 'Deleting...' : 'Delete Permanently'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* INSPECT MODAL                                                              */}
      {/* ========================================================================= */}
      {inspectingItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-chocolate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setInspectingItem(null)}
        >
          <div
            className="bg-white rounded-sm border border-gold/40 shadow-2xl max-w-2xl w-full p-6 space-y-4 overflow-hidden animate-scale-up text-xs font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-cream-border pb-3">
              <div className="flex items-center gap-2">
                <Badge variant={inspectingItem.category === 'tailoring' ? 'maroon' : 'chocolate'} size="xs">
                  {inspectingItem.category === 'tailoring' ? 'Tailoring Home' : 'Fabric Home'}
                </Badge>
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  {inspectingItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingItem(null)}
                className="text-chocolate-400 hover:text-chocolate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {inspectingItem.image && (
              <div className="aspect-16/9 bg-stone-100 rounded-sm overflow-hidden border border-cream-border">
                <img
                  src={inspectingItem.image}
                  alt={inspectingItem.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="font-semibold text-chocolate-900">Description</div>
              <p className="text-chocolate-700 leading-relaxed">
                {inspectingItem.description || 'No description entered.'}
              </p>
            </div>

            {Array.isArray(inspectingItem.details) && inspectingItem.details.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-cream-border">
                <div className="font-semibold text-chocolate-900">Highlights</div>
                <ul className="list-disc pl-5 space-y-1 text-chocolate-700">
                  {inspectingItem.details.map((d, dIdx) => (
                    <li key={dIdx}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-3 border-t border-cream-border grid grid-cols-2 gap-2 font-mono text-[11px] text-chocolate-500">
              <div>Document ID: {inspectingItem.id}</div>
              <div>Published: {inspectingItem.published ? 'Yes' : 'No (Draft)'}</div>
              <div className="col-span-2 truncate">Storage: {inspectingItem.imageStoragePath || 'None'}</div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setInspectingItem(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminGalleryManagementPage;

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Layers,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Edit3,
  Trash2,
  RefreshCw,
  X,
  Database,
  Lock,
  Camera,
  Image as ImageIcon,
} from 'lucide-react';

import { useAuth } from '../../context';
import { ROLES, hasRoleAccess } from '../../constants/roles';
import {
  BUSINESS_TYPES,
  FABRIC_CATEGORIES,
  BADGE_OPTIONS,
  VALIDATION_LIMITS,
} from '../../constants/catalogue';
import {
  fetchCatalogueItems,
  createCatalogueItem,
  updateCatalogueItem,
  deleteCatalogueItem,
  toggleItemPublishStatus,
  seedBaselineCatalogue,
  validateCatalogueItemInput,
} from '../../services/firebase/catalogue.service';
import {
  uploadCatalogueImage,
  replaceCatalogueImage,
  removeCatalogueImage,
  deleteFile,
} from '../../services/firebase/storage.service';

import { AdminSectionHeader } from '../../components/admin/AdminSectionHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { ImageContainer } from '../../components/common/ImageContainer';
import { CatalogueImageUploader } from '../../components/admin/CatalogueImageUploader';

export const AdminFabricPage = () => {
  const { user, role } = useAuth();

  // Role clearance check: Fabric Admin, Operations Admin, Super Admin
  const isAuthorized = hasRoleAccess(role, ROLES.FABRIC_ADMIN);

  // State management
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(isAuthorized);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all'); // 'all' | 'published' | 'draft'

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [viewingItem, setViewingItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
  const [isSeedModalOpen, setIsSeedModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const initialFormState = {
    title: '',
    category: FABRIC_CATEGORIES[0].id,
    subcategory: FABRIC_CATEGORIES[0].subcategories[0] || '',
    weave: '',
    origin: '',
    idealFor: '',
    description: '',
    detailsText: '',
    tagsText: '',
    badge: FABRIC_CATEGORIES[0].defaultBadge || 'Certified Pure Natural',
    badgeVariant: FABRIC_CATEGORIES[0].badgeVariant || 'gold',
    image: '',
    imageStoragePath: '',
    isRepresentativeImage: false,
    inquirySubject: '',
  };
  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState(null);

  // Image Upload Staging State for Add/Edit Modals
  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [previewImageUrl, setPreviewImageUrl] = useState(null);
  const [isMarkedForRemoval, setIsMarkedForRemoval] = useState(false);
  const [imageUploadProgress, setImageUploadProgress] = useState(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageUploadStatus, setImageUploadStatus] = useState('idle');
  const [imageUploadError, setImageUploadError] = useState(null);
  const [lastSubmitPublishState, setLastSubmitPublishState] = useState(true);
  const formUploadCancelRef = useRef(null);

  // Dedicated Quick Photo Management Modal
  const [photoModalItem, setPhotoModalItem] = useState(null);
  const [photoModalFile, setPhotoModalFile] = useState(null);
  const [photoModalPreview, setPhotoModalPreview] = useState(null);
  const [isPhotoModalUploading, setIsPhotoModalUploading] = useState(false);
  const [photoModalProgress, setPhotoModalProgress] = useState(null);
  const [photoModalStatus, setPhotoModalStatus] = useState('idle');
  const [photoModalError, setPhotoModalError] = useState(null);
  const [isPhotoRemoveConfirm, setIsPhotoRemoveConfirm] = useState(false);
  const quickPhotoCancelRef = useRef(null);

  // Fetch Items from Firestore
  const loadCatalogue = useCallback(async () => {
    if (!isAuthorized) return;
    try {
      const data = await fetchCatalogueItems({
        business: BUSINESS_TYPES.FABRIC,
        status: 'all',
      });
      setItems(data);
    } catch (err) {
      console.error('[AdminFabricPage] Error loading catalogue:', err);
      setError('Unable to load fabric catalogue from Firestore. Please verify your connection.');
    } finally {
      setLoading(false);
    }
  }, [isAuthorized]);

  useEffect(() => {
    let isMounted = true;
    if (!isAuthorized) return;

    fetchCatalogueItems({
      business: BUSINESS_TYPES.FABRIC,
      status: 'all',
    })
      .then((data) => {
        if (isMounted) {
          setItems(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('[AdminFabricPage] Error loading catalogue:', err);
          setError('Unable to load fabric catalogue from Firestore.');
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthorized]);

  // Derived metrics
  const metrics = useMemo(() => {
    const total = items.length;
    const published = items.filter((i) => i.published).length;
    const drafts = items.filter((i) => !i.published).length;
    const categoriesCount = new Set(items.map((i) => i.category)).size;
    const hasPhotoCount = items.filter((i) => Boolean(i.image)).length;
    return { total, published, drafts, categoriesCount, hasPhotoCount };
  }, [items]);

  // Filtered items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const queryLower = searchQuery.toLowerCase();
        const matchesTitle = item.title?.toLowerCase().includes(queryLower);
        const matchesDesc = item.description?.toLowerCase().includes(queryLower);
        const matchesWeave = item.weave?.toLowerCase().includes(queryLower);
        const matchesOrigin = item.origin?.toLowerCase().includes(queryLower);
        const matchesTag = item.tags?.some((t) => t.toLowerCase().includes(queryLower));
        if (!matchesTitle && !matchesDesc && !matchesWeave && !matchesOrigin && !matchesTag) {
          return false;
        }
      }

      // 2. Category Filter
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }

      // 3. Status Filter
      if (selectedStatus === 'published' && !item.published) return false;
      if (selectedStatus === 'draft' && item.published) return false;

      return true;
    });
  }, [items, searchQuery, selectedCategory, selectedStatus]);

  // Handle category change
  const handleCategoryChange = (newCatId) => {
    const catDef = FABRIC_CATEGORIES.find((c) => c.id === newCatId);
    setFormData((prev) => ({
      ...prev,
      category: newCatId,
      subcategory: catDef?.subcategories?.[0] || '',
      badge: catDef?.defaultBadge || prev.badge,
      badgeVariant: catDef?.badgeVariant || prev.badgeVariant,
    }));
  };

  // Open Edit Modal
  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormError(null);
    setSelectedImageFile(null);
    setPreviewImageUrl(null);
    setIsMarkedForRemoval(false);
    setImageUploadProgress(null);
    setIsUploadingImage(false);
    setImageUploadStatus('idle');
    setImageUploadError(null);
    formUploadCancelRef.current = null;

    setFormData({
      title: item.title || '',
      category: item.category || FABRIC_CATEGORIES[0].id,
      subcategory: item.subcategory || '',
      weave: item.weave || '',
      origin: item.origin || '',
      idealFor: item.idealFor || '',
      description: item.description || '',
      detailsText: Array.isArray(item.details) ? item.details.join('\n') : '',
      tagsText: Array.isArray(item.tags) ? item.tags.join(', ') : '',
      badge: item.badge || 'Certified Pure Natural',
      badgeVariant: item.badgeVariant || 'gold',
      image: item.image || '',
      imageStoragePath: item.imageStoragePath || '',
      isRepresentativeImage: Boolean(item.isRepresentativeImage),
      inquirySubject: item.inquirySubject || '',
    });
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setFormData(initialFormState);
    setEditingItem(null);
    setFormError(null);
    setSelectedImageFile(null);
    setPreviewImageUrl(null);
    setIsMarkedForRemoval(false);
    setImageUploadProgress(null);
    setIsUploadingImage(false);
    setImageUploadStatus('idle');
    setImageUploadError(null);
    formUploadCancelRef.current = null;
    setIsAddModalOpen(true);
  };

  // Submit Handler (Create or Edit with Synchronized Image Upload)
  const handleSubmitForm = async (e, shouldPublish) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isSubmitting) return;

    setLastSubmitPublishState(shouldPublish);
    setFormError(null);
    setImageUploadError(null);
    setIsSubmitting(true);

    let uploadedNewStoragePath = null;

    try {
      const details = formData.detailsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const tags = formData.tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      // Validate textile fields BEFORE uploading image to Firebase Storage
      validateCatalogueItemInput(BUSINESS_TYPES.FABRIC, {
        title: formData.title,
        category: formData.category,
        subcategory: formData.subcategory,
        weave: formData.weave,
        origin: formData.origin,
        idealFor: formData.idealFor,
        description: formData.description,
        details,
        tags,
        badge: formData.badge,
        badgeVariant: formData.badgeVariant,
      });

      let finalImageUrl = formData.image?.trim() || null;
      let finalStoragePath = editingItem?.imageStoragePath || null;

      // Synchronization Step A: Image was marked for removal in Edit mode
      if (editingItem && isMarkedForRemoval && !selectedImageFile) {
        await removeCatalogueImage({
          business: BUSINESS_TYPES.FABRIC,
          itemId: editingItem.id,
          itemTitle: editingItem.title,
          user,
          role,
        });
        finalImageUrl = null;
        finalStoragePath = null;
      }
      // Synchronization Step B: New image file selected
      else if (selectedImageFile) {
        setIsUploadingImage(true);
        setImageUploadStatus('uploading');
        setImageUploadProgress(0);

        if (editingItem) {
          // Replace existing textile photograph atomically
          const replaceRes = await replaceCatalogueImage({
            business: BUSINESS_TYPES.FABRIC,
            itemId: editingItem.id,
            itemTitle: formData.title,
            newFile: selectedImageFile,
            currentStoragePath: editingItem.imageStoragePath,
            currentImageUrl: editingItem.image,
            user,
            role,
            onProgress: (p) => setImageUploadProgress(p),
            onTaskCreated: (cancelFn) => {
              formUploadCancelRef.current = cancelFn;
            },
          });
          finalImageUrl = replaceRes.downloadUrl;
          finalStoragePath = replaceRes.storagePath;
        } else {
          // New textile photograph upload
          const uploadRes = await uploadCatalogueImage({
            business: BUSINESS_TYPES.FABRIC,
            file: selectedImageFile,
            onProgress: (p) => setImageUploadProgress(p),
            onTaskCreated: (cancelFn) => {
              formUploadCancelRef.current = cancelFn;
            },
          });
          finalImageUrl = uploadRes.downloadUrl;
          finalStoragePath = uploadRes.storagePath;
          uploadedNewStoragePath = uploadRes.storagePath;
        }
        setImageUploadStatus('completed');
      }

      const payload = {
        title: formData.title,
        category: formData.category,
        subcategory: formData.subcategory,
        weave: formData.weave,
        origin: formData.origin,
        idealFor: formData.idealFor,
        description: formData.description,
        details,
        tags,
        badge: formData.badge,
        badgeVariant: formData.badgeVariant,
        image: finalImageUrl,
        imageStoragePath: finalStoragePath,
        images: isMarkedForRemoval && !selectedImageFile
          ? (editingItem?.images || []).filter(
              (img) => (typeof img === 'string' ? img : img?.url) !== editingItem?.image
            )
          : editingItem?.images,
        isRepresentativeImage: Boolean(formData.isRepresentativeImage),
        inquirySubject: formData.inquirySubject || formData.title,
        published: shouldPublish,
      };

      if (editingItem) {
        await updateCatalogueItem({
          business: BUSINESS_TYPES.FABRIC,
          id: editingItem.id,
          itemData: payload,
          user,
          role,
        });
        setSuccessMessage(`Successfully updated textile "${formData.title}".`);
        setEditingItem(null);
      } else {
        await createCatalogueItem({
          business: BUSINESS_TYPES.FABRIC,
          itemData: payload,
          publish: shouldPublish,
          user,
          role,
        });
        setSuccessMessage(
          `Successfully registered textile "${formData.title}" as ${shouldPublish ? 'Published' : 'Draft'}.`
        );
        setIsAddModalOpen(false);
      }

      setFormData(initialFormState);
      setSelectedImageFile(null);
      setPreviewImageUrl(null);
      setIsMarkedForRemoval(false);
      setImageUploadStatus('idle');
      setImageUploadProgress(null);
      await loadCatalogue();
    } catch (err) {
      console.error('[AdminFabricPage] Submit error:', err);
      if (uploadedNewStoragePath) {
        await deleteFile(uploadedNewStoragePath).catch(() => {});
      }
      const msg = err.message || 'Failed to save fabric textile offering.';
      setFormError(msg);
      if (selectedImageFile) {
        setImageUploadStatus('error');
        setImageUploadError(msg);
      }
    } finally {
      formUploadCancelRef.current = null;
      setIsSubmitting(false);
      setIsUploadingImage(false);
      setImageUploadProgress(null);
    }
  };

  // Toggle publish status
  const handleTogglePublish = async (item) => {
    try {
      await toggleItemPublishStatus({
        business: BUSINESS_TYPES.FABRIC,
        id: item.id,
        currentPublished: item.published,
        itemTitle: item.title,
        user,
        role,
      });
      setSuccessMessage(
        `Textile "${item.title}" is now ${!item.published ? 'Published' : 'Draft'}.`
      );
      await loadCatalogue();
    } catch (err) {
      console.error('[AdminFabricPage] Toggle error:', err);
      setError('Failed to update publication status.');
    }
  };

  // Delete item with Storage cleanup
  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    try {
      await deleteCatalogueItem({
        business: BUSINESS_TYPES.FABRIC,
        id: deletingItem.id,
        itemTitle: deletingItem.title,
        user,
        role,
      });
      setSuccessMessage(`Textile "${deletingItem.title}" and its storage assets were deleted.`);
      setDeletingItem(null);
      await loadCatalogue();
    } catch (err) {
      console.error('[AdminFabricPage] Delete error:', err);
      setError('Failed to delete textile offering.');
    }
  };

  // Dedicated Quick Photo Modal: Replace
  const handleQuickPhotoReplace = async () => {
    if (!photoModalFile || !photoModalItem || isPhotoModalUploading) return;
    setIsPhotoModalUploading(true);
    setPhotoModalStatus('uploading');
    setPhotoModalProgress(0);
    setPhotoModalError(null);

    try {
      await replaceCatalogueImage({
        business: BUSINESS_TYPES.FABRIC,
        itemId: photoModalItem.id,
        itemTitle: photoModalItem.title,
        newFile: photoModalFile,
        currentStoragePath: photoModalItem.imageStoragePath,
        currentImageUrl: photoModalItem.image,
        user,
        role,
        onProgress: (p) => setPhotoModalProgress(p),
        onTaskCreated: (cancelFn) => {
          quickPhotoCancelRef.current = cancelFn;
        },
      });
      setPhotoModalStatus('completed');
      setSuccessMessage(`Successfully updated photograph for "${photoModalItem.title}".`);
      setPhotoModalItem(null);
      setPhotoModalFile(null);
      setPhotoModalPreview(null);
      await loadCatalogue();
    } catch (err) {
      console.error('[AdminFabricPage] Photo replace error:', err);
      const msg = err.message || 'Failed to replace photograph.';
      setPhotoModalStatus('error');
      setPhotoModalError(msg);
      setError(msg);
    } finally {
      quickPhotoCancelRef.current = null;
      setIsPhotoModalUploading(false);
      setPhotoModalProgress(null);
    }
  };

  // Dedicated Quick Photo Modal: Remove
  const handleQuickPhotoRemove = async () => {
    if (!photoModalItem || isPhotoModalUploading) return;
    setIsPhotoModalUploading(true);
    setPhotoModalError(null);
    try {
      await removeCatalogueImage({
        business: BUSINESS_TYPES.FABRIC,
        itemId: photoModalItem.id,
        itemTitle: photoModalItem.title,
        user,
        role,
      });
      setSuccessMessage(`Photograph removed for "${photoModalItem.title}".`);
      setPhotoModalItem(null);
      setIsPhotoRemoveConfirm(false);
      await loadCatalogue();
    } catch (err) {
      console.error('[AdminFabricPage] Photo remove error:', err);
      const msg = err.message || 'Failed to remove photograph.';
      setPhotoModalError(msg);
      setError(msg);
    } finally {
      setIsPhotoModalUploading(false);
    }
  };

  // Seed baseline offerings
  const handleSeedBaseline = async () => {
    setIsSubmitting(true);
    try {
      const res = await seedBaselineCatalogue({
        business: BUSINESS_TYPES.FABRIC,
        user,
        role,
      });
      setSuccessMessage(res.message);
      setIsSeedModalOpen(false);
      await loadCatalogue();
    } catch (err) {
      console.error('[AdminFabricPage] Seed error:', err);
      setError(err.message || 'Failed to load baseline fabric collections.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Unauthorized access guard
  if (!isAuthorized) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4">
        <div className="bg-red-50 border border-red-200 rounded-sm p-6 text-center text-chocolate-900">
          <Lock className="h-10 w-10 text-red-600 mx-auto mb-3" />
          <h2 className="text-xl font-serif font-bold text-red-900 mb-2">
            Access Restricted: Fabric Department
          </h2>
          <p className="text-xs text-chocolate-700 max-w-md mx-auto">
            You do not possess the required departmental clearance to access or manage Fabric Home collections.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* 1. Page Header */}
      <AdminSectionHeader
        title="Fabric Home Catalogue Management"
        subtitle="Manage textile archive swatches, natural fibers, uniform yardage, and Firebase Storage images."
        badgeText="Department: Fabric"
        badgeVariant="gold"
        action={
          <div className="flex items-center gap-2">
            {items.length === 0 && !loading && (
              <Button
                variant="outline"
                size="sm"
                icon={Database}
                onClick={() => setIsSeedModalOpen(true)}
              >
                Import Baseline Staged Fabrics
              </Button>
            )}
            <Button
              variant="gold"
              size="sm"
              icon={Plus}
              onClick={handleOpenAdd}
            >
              Add New Textile
            </Button>
          </div>
        }
      />

      {/* Notifications Strip */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-sm p-3.5 text-xs flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-900 rounded-sm p-3.5 text-xs flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-red-700 hover:text-red-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 2. Key Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card variant="default" padding="sm" className="bg-white border-cream-border">
          <span className="text-[11px] uppercase tracking-wider text-chocolate-500 font-sans block">
            Total Textiles
          </span>
          <span className="text-2xl font-serif font-bold text-chocolate-900 mt-1 block">
            {metrics.total}
          </span>
        </Card>
        <Card variant="default" padding="sm" className="bg-white border-cream-border">
          <span className="text-[11px] uppercase tracking-wider text-emerald-700 font-sans block">
            Published Textiles
          </span>
          <span className="text-2xl font-serif font-bold text-emerald-800 mt-1 block">
            {metrics.published}
          </span>
        </Card>
        <Card variant="default" padding="sm" className="bg-white border-cream-border">
          <span className="text-[11px] uppercase tracking-wider text-amber-700 font-sans block">
            Draft Swatches
          </span>
          <span className="text-2xl font-serif font-bold text-amber-800 mt-1 block">
            {metrics.drafts}
          </span>
        </Card>
        <Card variant="default" padding="sm" className="bg-white border-cream-border">
          <span className="text-[11px] uppercase tracking-wider text-chocolate-700 font-sans block">
            Active Categories
          </span>
          <span className="text-2xl font-serif font-bold text-chocolate-900 mt-1 block">
            {metrics.categoriesCount}
          </span>
        </Card>
        <Card variant="default" padding="sm" className="bg-white border-cream-border col-span-2 sm:col-span-1">
          <span className="text-[11px] uppercase tracking-wider text-gold-dark font-sans block">
            Storage Photos
          </span>
          <span className="text-2xl font-serif font-bold text-gold-dark mt-1 block">
            {metrics.hasPhotoCount}
          </span>
        </Card>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="bg-white p-4 rounded-sm border border-cream-border shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-chocolate-400" />
            <input
              type="text"
              placeholder="Search fabrics by title, weave, fiber, origin, or garment suitability..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-chocolate-400 hover:text-chocolate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Category Dropdown */}
          <div className="w-full md:w-64">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border bg-white focus:outline-none focus:ring-1 focus:ring-gold"
            >
              <option value="all">All Fabric Categories</option>
              {FABRIC_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 pt-2 border-t border-cream-border">
          <span className="text-xs font-semibold text-chocolate-600 mr-2 font-sans">
            Status:
          </span>
          {[
            { id: 'all', label: `All (${items.length})` },
            { id: 'published', label: `Published (${metrics.published})` },
            { id: 'draft', label: `Drafts (${metrics.drafts})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedStatus(tab.id)}
              className={`text-xs px-3 py-1 rounded-xs font-sans transition-colors cursor-pointer ${
                selectedStatus === tab.id
                  ? 'bg-chocolate-800 text-ivory font-semibold'
                  : 'bg-cream/60 hover:bg-cream text-chocolate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            onClick={loadCatalogue}
            className="ml-auto inline-flex items-center gap-1 text-[11px] text-chocolate-600 hover:text-chocolate-900 cursor-pointer"
            title="Reload from Firestore"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 4. Fabric Cards Grid */}
      {loading ? (
        <div className="text-center py-16 bg-white rounded-sm border border-cream-border">
          <RefreshCw className="h-6 w-6 text-gold animate-spin mx-auto mb-2" />
          <p className="text-xs text-chocolate-600 font-sans">
            Loading fabric collection from Firestore...
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-sm border border-dashed border-cream-border">
          <Layers className="h-10 w-10 text-chocolate-300 mx-auto mb-3" />
          <h3 className="font-serif font-bold text-lg text-chocolate-900 mb-1">
            No Textile Offerings Found
          </h3>
          <p className="text-xs text-chocolate-600 max-w-sm mx-auto mb-4 font-sans">
            {items.length === 0
              ? 'Your fabric collection in Firestore is currently empty.'
              : 'No textiles match your current search and filter criteria.'}
          </p>
          {items.length === 0 ? (
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                icon={Database}
                onClick={() => setIsSeedModalOpen(true)}
              >
                Import Baseline Fabrics
              </Button>
              <Button
                variant="gold"
                size="sm"
                icon={Plus}
                onClick={handleOpenAdd}
              >
                Add First Textile
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedStatus('all');
              }}
            >
              Reset Filters
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => (
            <Card
              key={item.id}
              variant="default"
              padding="none"
              className="overflow-hidden border border-cream-border hover:border-gold hover:shadow-boutique-md transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                {/* Thumbnail / Image Container with Direct Photo Action */}
                <div className="relative group/thumb">
                  <ImageContainer
                    src={item.image}
                    alt={item.title}
                    aspectRatio="landscape"
                    category="fabric"
                    badge={item.badge}
                    title={item.title}
                  />

                  {/* Status Pills */}
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 z-10">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-sm shadow-xs uppercase tracking-wider ${
                        item.published
                          ? 'bg-emerald-800 text-ivory'
                          : 'bg-amber-600 text-white'
                      }`}
                    >
                      {item.published ? 'Published' : 'Draft'}
                    </span>
                    {item.weave && (
                      <span className="text-[10px] bg-chocolate-950/80 text-cream px-2 py-0.5 rounded-sm backdrop-blur-xs">
                        {item.weave}
                      </span>
                    )}
                  </div>

                  {/* Quick Photo Management Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoModalItem(item);
                      setPhotoModalFile(null);
                      setPhotoModalPreview(null);
                      setPhotoModalStatus('idle');
                      setPhotoModalError(null);
                      setPhotoModalProgress(null);
                      setIsPhotoRemoveConfirm(false);
                    }}
                    className="absolute bottom-2 right-2 bg-chocolate-950/85 hover:bg-chocolate-900 text-ivory text-[10px] px-2.5 py-1 rounded-xs backdrop-blur-xs flex items-center gap-1.5 border border-gold/40 shadow-xs transition-colors cursor-pointer z-10"
                    title="Manage Photograph"
                  >
                    <Camera className="h-3 w-3 text-gold" />
                    <span>{item.image ? 'Change Photo' : 'Upload Photo'}</span>
                  </button>
                </div>

                {/* Textile Details */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={item.badgeVariant || 'gold'} size="xs">
                      {item.badge}
                    </Badge>
                    {item.origin && (
                      <span className="text-[11px] text-chocolate-500 font-sans italic">
                        {item.origin}
                      </span>
                    )}
                  </div>

                  <h3 className="font-serif font-bold text-base text-chocolate-900 leading-snug line-clamp-1">
                    {item.title}
                  </h3>

                  <p className="text-xs text-chocolate-600 line-clamp-2 leading-relaxed font-sans">
                    {item.description}
                  </p>

                  {item.idealFor && (
                    <div className="text-[11px] bg-cream/60 p-2 rounded-xs border border-cream-border text-chocolate-700">
                      <strong className="text-chocolate-900">Recommended For: </strong>
                      <span>{item.idealFor}</span>
                    </div>
                  )}

                  {/* Tags */}
                  {Array.isArray(item.tags) && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {item.tags.slice(0, 3).map((tag, tIdx) => (
                        <span
                          key={tIdx}
                          className="text-[10px] px-1.5 py-0.5 bg-cream text-chocolate-700 rounded-xs border border-cream-border font-sans"
                        >
                          {tag}
                        </span>
                      ))}
                      {item.tags.length > 3 && (
                        <span className="text-[10px] text-chocolate-400 self-center">
                          +{item.tags.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="p-3 bg-stone-50 border-t border-cream-border flex items-center justify-between text-xs font-sans">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setViewingItem(item)}
                    className="p-1.5 rounded-xs text-chocolate-600 hover:text-chocolate-900 hover:bg-cream border border-cream-border transition-colors cursor-pointer"
                    title="View Textile Details"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleOpenEdit(item)}
                    className="p-1.5 rounded-xs text-chocolate-600 hover:text-chocolate-900 hover:bg-cream border border-cream-border transition-colors cursor-pointer"
                    title="Edit Textile"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setPhotoModalItem(item);
                      setPhotoModalFile(null);
                      setPhotoModalPreview(null);
                      setPhotoModalStatus('idle');
                      setPhotoModalError(null);
                      setPhotoModalProgress(null);
                      setIsPhotoRemoveConfirm(false);
                    }}
                    className="p-1.5 rounded-xs text-chocolate-600 hover:text-gold-dark hover:bg-cream border border-cream-border transition-colors cursor-pointer"
                    title="Manage Photograph (Upload / Replace / Remove)"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-gold-dark" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleTogglePublish(item)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xs text-[11px] font-medium transition-colors cursor-pointer border ${
                      item.published
                        ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                        : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                    }`}
                  >
                    {item.published ? (
                      <>
                        <EyeOff className="h-3 w-3" />
                        <span>Unpublish</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Publish</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => setDeletingItem(item)}
                    className="p-1.5 rounded-xs text-red-600 hover:text-red-800 hover:bg-red-50 border border-red-200 transition-colors cursor-pointer"
                    title="Delete Textile"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 5. MODAL: ADD / EDIT TEXTILE (WITH INTEGRATED IMAGE UPLOADER)         */}
      {/* ===================================================================== */}
      {(isAddModalOpen || editingItem) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-chocolate-950/70 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-white rounded-sm border border-cream-border shadow-xl max-w-2xl w-full my-8 overflow-hidden">
            {/* Modal Header */}
            <div className="bg-chocolate-900 text-ivory px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-lg">
                  {editingItem ? 'Edit Fabric Offering' : 'Register New Textile Offering'}
                </h3>
                <p className="text-xs text-cream/70 font-sans mt-0.5">
                  Define weave specifications, fiber origin, and upload textile swatches to Firebase Storage.
                </p>
              </div>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingItem(null);
                }}
                className="text-ivory/70 hover:text-ivory"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={(e) => handleSubmitForm(e, true)} className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded-xs text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                  Textile Name / Offering Title <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Pure Mulberry Silk 100gsm"
                  className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  minLength={VALIDATION_LIMITS.TITLE_MIN_LENGTH}
                  maxLength={VALIDATION_LIMITS.TITLE_MAX_LENGTH}
                />
              </div>

              {/* Category & Subcategory */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Textile Category <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border bg-white focus:outline-none focus:ring-1 focus:ring-gold"
                  >
                    {FABRIC_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Subcategory / Fiber Variety
                  </label>
                  <input
                    type="text"
                    value={formData.subcategory}
                    onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                    placeholder="e.g. Egyptian Giza, Tanchoi"
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  />
                </div>
              </div>

              {/* Fabric-Specific Attributes: Weave, Origin, Ideal For */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Weave Structure
                  </label>
                  <input
                    type="text"
                    value={formData.weave}
                    onChange={(e) => setFormData({ ...formData, weave: e.target.value })}
                    placeholder="e.g. Twill Weave, Satin"
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Provenance / Mill Origin
                  </label>
                  <input
                    type="text"
                    value={formData.origin}
                    onChange={(e) => setFormData({ ...formData, origin: e.target.value })}
                    placeholder="e.g. Varanasi, Como Italy"
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Garment Suitability
                  </label>
                  <input
                    type="text"
                    value={formData.idealFor}
                    onChange={(e) => setFormData({ ...formData, idealFor: e.target.value })}
                    placeholder="e.g. Bohra Ridas, Blazers"
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                  Textile Description <span className="text-red-600">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe thread density, drape, hand-feel, yarn count, and natural sheen..."
                  className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold leading-relaxed"
                  maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH}
                />
              </div>

              {/* Specifications / Highlights (One per line) */}
              <div>
                <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                  Textile Specifications (One per line)
                </label>
                <textarea
                  rows={3}
                  value={formData.detailsText}
                  onChange={(e) => setFormData({ ...formData, detailsText: e.target.value })}
                  placeholder="100% natural mulberry filament&#10;Colorfast certified to Grade 4&#10;Weight: 120 gsm"
                  className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold font-mono text-[11px]"
                />
              </div>

              {/* Tags & Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Textile Badge / Certification
                  </label>
                  <select
                    value={formData.badge}
                    onChange={(e) => {
                      const opt = BADGE_OPTIONS.find((b) => b.label === e.target.value);
                      setFormData({
                        ...formData,
                        badge: e.target.value,
                        badgeVariant: opt?.variant || 'gold',
                      });
                    }}
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border bg-white focus:outline-none focus:ring-1 focus:ring-gold"
                  >
                    {BADGE_OPTIONS.map((opt, bIdx) => (
                      <option key={bIdx} value={opt.label}>
                        {opt.label} ({opt.variant})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Tags (Comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formData.tagsText}
                    onChange={(e) => setFormData({ ...formData, tagsText: e.target.value })}
                    placeholder="Silk, Rida, Natural Fiber, Breathable"
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  />
                </div>
              </div>

              {/* DAY 18: Integrated Firebase Storage Image Uploader */}
              <div>
                <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                  Fabric Swatch Photograph (Firebase Storage)
                </label>
                <CatalogueImageUploader
                  currentImageUrl={formData.image}
                  currentStoragePath={editingItem?.imageStoragePath}
                  selectedFile={selectedImageFile}
                  previewUrl={previewImageUrl}
                  onFileSelect={(file, preview) => {
                    setSelectedImageFile(file);
                    setPreviewImageUrl(preview);
                    setIsMarkedForRemoval(false);
                    setImageUploadStatus('idle');
                    setImageUploadError(null);
                  }}
                  onClearSelected={() => {
                    setSelectedImageFile(null);
                    setPreviewImageUrl(null);
                    setImageUploadStatus('idle');
                    setImageUploadError(null);
                  }}
                  onMarkRemove={() => {
                    setIsMarkedForRemoval(true);
                    setSelectedImageFile(null);
                    setPreviewImageUrl(null);
                    setImageUploadStatus('idle');
                    setImageUploadError(null);
                  }}
                  isMarkedForRemoval={isMarkedForRemoval}
                  uploadProgress={imageUploadProgress}
                  isUploading={isUploadingImage}
                  uploadStatus={imageUploadStatus}
                  uploadError={imageUploadError}
                  onRetry={() => handleSubmitForm(null, lastSubmitPublishState)}
                  onCancelUpload={() => formUploadCancelRef.current?.()}
                  disabled={isSubmitting}
                />
              </div>

              {/* Modal Action Buttons */}
              <div className="pt-4 border-t border-cream-border flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingItem(null);
                  }}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => handleSubmitForm(e, false)}
                  disabled={isSubmitting}
                >
                  Save as Draft
                </Button>
                <Button
                  type="submit"
                  variant="gold"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? isUploadingImage
                      ? 'Uploading Swatch...'
                      : 'Saving...'
                    : editingItem
                    ? 'Update & Publish'
                    : 'Create & Publish'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 6. MODAL: QUICK PHOTO MANAGEMENT MODAL (DAY 18)                      */}
      {/* ===================================================================== */}
      {photoModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-chocolate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-sm border border-cream-border shadow-xl max-w-lg w-full overflow-hidden">
            {/* Modal Header */}
            <div className="bg-chocolate-900 text-ivory px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-gold" />
                <h3 className="font-serif font-bold text-sm truncate max-w-xs">
                  Manage Swatch Photo: {photoModalItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPhotoModalItem(null);
                  setPhotoModalFile(null);
                  setPhotoModalPreview(null);
                  setPhotoModalStatus('idle');
                  setPhotoModalError(null);
                  setPhotoModalProgress(null);
                  setIsPhotoRemoveConfirm(false);
                }}
                disabled={isPhotoModalUploading}
                className="text-ivory/70 hover:text-ivory disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              <p className="text-xs text-chocolate-600 font-sans">
                Upload or replace the swatch photograph for this textile. Synchronized to Firebase Storage and Firestore.
              </p>

              {photoModalError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-sm text-xs text-red-800 flex items-center gap-2 font-sans">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  <span>{photoModalError}</span>
                </div>
              )}

              <CatalogueImageUploader
                currentImageUrl={photoModalItem.image}
                currentStoragePath={photoModalItem.imageStoragePath}
                selectedFile={photoModalFile}
                previewUrl={photoModalPreview}
                onFileSelect={(file, preview) => {
                  setPhotoModalFile(file);
                  setPhotoModalPreview(preview);
                  setPhotoModalStatus('idle');
                  setPhotoModalError(null);
                  setIsPhotoRemoveConfirm(false);
                }}
                onClearSelected={() => {
                  setPhotoModalFile(null);
                  setPhotoModalPreview(null);
                  setPhotoModalStatus('idle');
                  setPhotoModalError(null);
                }}
                uploadProgress={photoModalProgress}
                isUploading={isPhotoModalUploading}
                uploadStatus={photoModalStatus}
                uploadError={photoModalError}
                onRetry={handleQuickPhotoReplace}
                onCancelUpload={() => quickPhotoCancelRef.current?.()}
                disabled={isPhotoModalUploading}
              />

              {/* Removal Confirmation Mode */}
              {isPhotoRemoveConfirm ? (
                <div className="bg-red-50 border border-red-200 rounded-sm p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-serif font-bold text-xs text-red-900">
                        Confirm Swatch Photograph Removal
                      </h4>
                      <p className="text-[11px] text-chocolate-700 mt-0.5">
                        This will permanently delete the file from Firebase Storage and revert this textile to the boutique placeholder. The textile details will NOT be deleted.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsPhotoRemoveConfirm(false)}
                      className="px-3 py-1 text-xs text-chocolate-700 hover:bg-red-100/60 rounded-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleQuickPhotoRemove}
                      disabled={isPhotoModalUploading}
                      className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xs shadow-xs"
                    >
                      {isPhotoModalUploading ? 'Removing...' : 'Confirm Remove'}
                    </button>
                  </div>
                </div>
              ) : (
                /* Standard Modal Actions */
                <div className="pt-3 border-t border-cream-border flex items-center justify-between">
                  {photoModalItem.image ? (
                    <button
                      type="button"
                      onClick={() => setIsPhotoRemoveConfirm(true)}
                      disabled={isPhotoModalUploading}
                      className="inline-flex items-center gap-1.5 text-xs text-red-700 hover:text-red-900 hover:bg-red-50 px-2.5 py-1.5 rounded-xs transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove Photo</span>
                    </button>
                  ) : <div />}

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPhotoModalItem(null)}
                      disabled={isPhotoModalUploading}
                    >
                      Close
                    </Button>
                    {photoModalFile && (
                      <Button
                        type="button"
                        variant="gold"
                        size="sm"
                        onClick={handleQuickPhotoReplace}
                        disabled={isPhotoModalUploading}
                      >
                        {isPhotoModalUploading
                          ? `Uploading (${photoModalProgress || 0}%)...`
                          : 'Save New Photo'}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 7. MODAL: VIEW SPECIFICATIONS & AUDIT DETAILS                         */}
      {/* ===================================================================== */}
      {viewingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-chocolate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-sm border border-cream-border shadow-xl max-w-lg w-full overflow-hidden">
            <div className="relative">
              <ImageContainer
                src={viewingItem.image}
                alt={viewingItem.title}
                aspectRatio="landscape"
                category="fabric"
                badge={viewingItem.badge}
                title={viewingItem.title}
              />
              <button
                onClick={() => setViewingItem(null)}
                className="absolute top-3 right-3 bg-chocolate-950/80 hover:bg-chocolate-950 text-white p-1 rounded-full backdrop-blur-xs"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              <div className="flex items-center justify-between gap-2">
                <Badge variant={viewingItem.badgeVariant || 'gold'} size="sm">
                  {viewingItem.badge}
                </Badge>
                {viewingItem.origin && (
                  <span className="text-xs text-chocolate-500 font-sans italic">
                    Provenance: {viewingItem.origin}
                  </span>
                )}
              </div>

              <div>
                <h3 className="font-serif font-bold text-xl text-chocolate-900">
                  {viewingItem.title}
                </h3>
                {viewingItem.weave && (
                  <p className="text-xs text-gold-dark font-medium mt-0.5">
                    Weave Structure: {viewingItem.weave}
                  </p>
                )}
              </div>

              <p className="text-xs text-chocolate-700 leading-relaxed font-sans">
                {viewingItem.description}
              </p>

              {viewingItem.idealFor && (
                <div className="p-2.5 rounded-sm bg-cream/80 border border-cream-border text-xs text-chocolate-800">
                  <strong className="text-chocolate-900">Recommended Garments: </strong>
                  <span>{viewingItem.idealFor}</span>
                </div>
              )}

              {/* Textile Specifications */}
              {Array.isArray(viewingItem.details) && viewingItem.details.length > 0 && (
                <div className="pt-3 border-t border-cream-border space-y-2">
                  <h4 className="text-xs font-semibold text-chocolate-900 uppercase tracking-wider">
                    Textile Specifications:
                  </h4>
                  <ul className="space-y-1.5 text-xs text-chocolate-700">
                    {viewingItem.details.map((d, dIdx) => (
                      <li key={dIdx} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-gold-dark shrink-0 mt-0.5" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Storage Reference Information */}
              <div className="pt-3 border-t border-cream-border space-y-1 text-[11px] text-chocolate-500 font-sans">
                <div className="flex justify-between">
                  <span>Storage Asset:</span>
                  <span className="font-mono text-chocolate-700">
                    {viewingItem.imageStoragePath || (viewingItem.image ? 'External URL' : 'None (Boutique Placeholder)')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Publication Status:</span>
                  <span className="font-medium text-chocolate-800">
                    {viewingItem.published ? 'Published to Public Website' : 'Draft (Admin Only)'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-stone-50 border-t border-cream-border flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const itm = viewingItem;
                  setViewingItem(null);
                  handleOpenEdit(itm);
                }}
              >
                Edit Textile
              </Button>
              <Button
                variant="gold"
                size="sm"
                onClick={() => setViewingItem(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 8. MODAL: DELETE CONFIRMATION                                         */}
      {/* ===================================================================== */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-chocolate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-sm border border-cream-border shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg text-chocolate-900">
                  Delete Textile Offering Permanently?
                </h3>
                <p className="text-xs text-chocolate-600 mt-1 font-sans leading-relaxed">
                  Are you sure you want to delete <strong className="text-chocolate-900">"{deletingItem.title}"</strong>?
                  This action removes the record from Firestore and deletes associated swatch images from Firebase Storage.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-cream-border flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeletingItem(null)}
              >
                Cancel
              </Button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-sm text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Delete Textile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 9. MODAL: SEED BASELINE OFFERINGS                                    */}
      {/* ===================================================================== */}
      {isSeedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-chocolate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-sm border border-cream-border shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-full bg-gold/20 text-gold-dark flex items-center justify-center shrink-0">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg text-chocolate-900">
                  Load Baseline Fabric Collections
                </h3>
                <p className="text-xs text-chocolate-600 mt-1 font-sans leading-relaxed">
                  This will import the curated baseline fabric items (Bohra fabrics, Uniform textiles, Cottons, Silks, Linens) into Firestore with full metadata.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-cream-border flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsSeedModalOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                variant="gold"
                size="sm"
                onClick={handleSeedBaseline}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Importing...' : 'Confirm Import'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminFabricPage;

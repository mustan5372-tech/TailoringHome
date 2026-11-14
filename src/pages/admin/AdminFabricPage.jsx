import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
} from '../../services/firebase/catalogue.service';

import { AdminSectionHeader } from '../../components/admin/AdminSectionHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { ImageContainer } from '../../components/common/ImageContainer';

export const AdminFabricPage = () => {
  const { user, role } = useAuth();

  // Role clearance check: Fabric Admin, Operations Admin, Super Admin
  const isAuthorized = hasRoleAccess(role, ROLES.FABRIC_ADMIN);

  // State management
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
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
    badge: FABRIC_CATEGORIES[0].defaultBadge || 'Featured Speciality',
    badgeVariant: FABRIC_CATEGORIES[0].badgeVariant || 'gold',
    image: '',
    isRepresentativeImage: false,
    inquirySubject: '',
  };
  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState(null);

  // Fetch Items from Firestore
  const loadCatalogue = useCallback(async () => {
    if (!isAuthorized) return;
    setLoading(true);
    try {
      const data = await fetchCatalogueItems({
        business: BUSINESS_TYPES.FABRIC,
        status: 'all',
      });
      setItems(data);
    } catch (err) {
      console.error('[AdminFabricPage] Error loading catalogue:', err);
      setError('Unable to load fabric archive from Firestore. Please verify your connection.');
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
          setError('Unable to load fabric archive from Firestore. Please verify your connection.');
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthorized]);

  // Auto-dismiss success notification
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Category change handler in form to auto-update subcategories & badges
  const handleCategoryChange = (newCatId) => {
    const cat = FABRIC_CATEGORIES.find((c) => c.id === newCatId);
    setFormData((prev) => ({
      ...prev,
      category: newCatId,
      subcategory: cat?.subcategories[0] || '',
      badge: cat?.defaultBadge || prev.badge,
      badgeVariant: cat?.badgeVariant || prev.badgeVariant,
    }));
  };

  // Open Edit Modal
  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormError(null);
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
      badge: item.badge || 'Featured Speciality',
      badgeVariant: item.badgeVariant || 'gold',
      image: item.image || '',
      isRepresentativeImage: Boolean(item.isRepresentativeImage),
      inquirySubject: item.inquirySubject || '',
    });
  };

  // Form submit handler (Create or Edit)
  const handleSubmitForm = async (e, shouldPublish) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    try {
      const details = formData.detailsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const tags = formData.tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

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
        image: formData.image.trim() || null,
        isRepresentativeImage: formData.isRepresentativeImage,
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
        setSuccessMessage(`Successfully updated textile variety "${formData.title}".`);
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
      await loadCatalogue();
    } catch (err) {
      console.error('[AdminFabricPage] Submit error:', err);
      setFormError(err.message || 'Failed to save fabric textile.');
    } finally {
      setIsSubmitting(false);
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
        `Textile "${item.title}" is now ${!item.published ? 'Published' : 'Unpublished (Draft)'}.`
      );
      await loadCatalogue();
    } catch (err) {
      console.error('[AdminFabricPage] Toggle error:', err);
      setError(`Failed to update status for "${item.title}": ${err.message}`);
    }
  };

  // Confirm and execute delete
  const handleDeleteItem = async () => {
    if (!deletingItem) return;
    setIsSubmitting(true);
    try {
      await deleteCatalogueItem({
        business: BUSINESS_TYPES.FABRIC,
        id: deletingItem.id,
        itemTitle: deletingItem.title,
        user,
        role,
      });
      setSuccessMessage(`Textile variety "${deletingItem.title}" has been permanently deleted.`);
      setDeletingItem(null);
      await loadCatalogue();
    } catch (err) {
      console.error('[AdminFabricPage] Delete error:', err);
      setError(`Failed to delete "${deletingItem.title}": ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Seed baseline fabrics from staged content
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
      console.error('[AdminFabricPage] Seeding error:', err);
      setError(`Failed to seed baseline fabric catalogue: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered Items memo
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Category filter
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      // Status filter
      if (selectedStatus === 'published' && !item.published) {
        return false;
      }
      if (selectedStatus === 'draft' && item.published) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = (item.title || '').toLowerCase().includes(q);
        const matchesDesc = (item.description || '').toLowerCase().includes(q);
        const matchesWeave = (item.weave || '').toLowerCase().includes(q);
        const matchesOrigin = (item.origin || '').toLowerCase().includes(q);
        const matchesTags = (item.tags || []).some((t) => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesDesc && !matchesWeave && !matchesOrigin && !matchesTags) {
          return false;
        }
      }
      return true;
    });
  }, [items, selectedCategory, selectedStatus, searchQuery]);

  // Statistics counts
  const stats = useMemo(() => {
    const total = items.length;
    const published = items.filter((i) => i.published).length;
    const drafts = total - published;
    return { total, published, drafts };
  }, [items]);

  // Access Guard
  if (!isAuthorized) {
    return (
      <div className="max-w-2xl mx-auto my-12 p-8 bg-white rounded-sm border border-amber-300 shadow-sm space-y-4 font-sans text-center">
        <div className="h-12 w-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
          <Lock className="h-6 w-6" />
        </div>
        <h3 className="font-serif font-bold text-xl text-chocolate-900">
          Department Access Restricted
        </h3>
        <p className="text-xs text-chocolate-600 leading-relaxed max-w-md mx-auto">
          Your administrative role (<strong>{role}</strong>) does not have authorization to access Fabric Home textile archives.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans pb-16">
      {/* Standardized Admin Header */}
      <AdminSectionHeader
        title="Fabric Home Textile Archive Management"
        subtitle="Live Firebase management for curated luxury silks, natural linens, Rida fabrics, and school uniform textiles."
        badgeText="Fabric Archive"
        badgeVariant="chocolate"
        actions={
          <div className="flex items-center gap-2">
            {items.length === 0 && !loading && (
              <Button
                variant="outline"
                size="sm"
                icon={Database}
                onClick={() => setIsSeedModalOpen(true)}
                className="border-gold/50 text-gold-dark hover:bg-gold/10"
              >
                Import Baseline Staged Items
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              icon={Plus}
              onClick={() => {
                setFormError(null);
                setFormData(initialFormState);
                setIsAddModalOpen(true);
              }}
            >
              Add New Textile
            </Button>
          </div>
        }
      />

      {/* Notifications */}
      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-sm text-xs text-emerald-900 flex items-start gap-2.5 shadow-2xs">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <span className="font-medium">{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-300 rounded-sm text-xs text-red-900 flex items-start gap-2.5 shadow-2xs">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-medium">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Metrics Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card variant="default" padding="sm" className="border border-cream-border">
          <span className="text-[11px] uppercase tracking-wider text-chocolate-500 font-medium block">
            Total Textiles
          </span>
          <div className="text-2xl font-serif font-bold text-chocolate-900 mt-1">
            {stats.total}
          </div>
        </Card>

        <Card variant="default" padding="sm" className="border border-cream-border">
          <span className="text-[11px] uppercase tracking-wider text-emerald-700 font-medium block">
            Live / Published
          </span>
          <div className="text-2xl font-serif font-bold text-emerald-800 mt-1">
            {stats.published}
          </div>
        </Card>

        <Card variant="default" padding="sm" className="border border-cream-border">
          <span className="text-[11px] uppercase tracking-wider text-amber-700 font-medium block">
            Drafts / Swatches
          </span>
          <div className="text-2xl font-serif font-bold text-amber-800 mt-1">
            {stats.drafts}
          </div>
        </Card>

        <Card variant="default" padding="sm" className="border border-cream-border">
          <span className="text-[11px] uppercase tracking-wider text-chocolate-500 font-medium block">
            Textile Groups
          </span>
          <div className="text-2xl font-serif font-bold text-chocolate-900 mt-1">
            {FABRIC_CATEGORIES.length}
          </div>
        </Card>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white p-4 rounded-sm border border-cream-border shadow-2xs space-y-3 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-chocolate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search textiles by weave, origin, name, or tag..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold bg-cream/30 text-chocolate-900 placeholder:text-chocolate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-chocolate-400 hover:text-chocolate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Category Dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-sm border border-cream-border bg-white text-chocolate-800 focus:outline-none focus:ring-1 focus:ring-gold"
          >
            <option value="all">All Textile Groups ({items.length})</option>
            {FABRIC_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          {/* Status Tabs */}
          <div className="inline-flex rounded-sm border border-cream-border p-0.5 bg-cream/40 text-xs">
            <button
              type="button"
              onClick={() => setSelectedStatus('all')}
              className={`px-2.5 py-1 rounded-xs transition-colors cursor-pointer ${
                selectedStatus === 'all'
                  ? 'bg-white text-chocolate-900 font-semibold shadow-2xs'
                  : 'text-chocolate-600 hover:text-chocolate-900'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setSelectedStatus('published')}
              className={`px-2.5 py-1 rounded-xs transition-colors cursor-pointer ${
                selectedStatus === 'published'
                  ? 'bg-emerald-800 text-ivory font-semibold shadow-2xs'
                  : 'text-chocolate-600 hover:text-chocolate-900'
              }`}
            >
              Published ({stats.published})
            </button>
            <button
              type="button"
              onClick={() => setSelectedStatus('draft')}
              className={`px-2.5 py-1 rounded-xs transition-colors cursor-pointer ${
                selectedStatus === 'draft'
                  ? 'bg-amber-800 text-ivory font-semibold shadow-2xs'
                  : 'text-chocolate-600 hover:text-chocolate-900'
              }`}
            >
              Drafts ({stats.drafts})
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={loadCatalogue}
            disabled={loading}
            title="Refresh from Firebase"
            className="p-1.5"
          />
        </div>
      </div>

      {/* Catalogue Cards Grid */}
      {loading ? (
        <div className="bg-white p-12 text-center rounded-sm border border-cream-border shadow-2xs space-y-3">
          <div className="h-8 w-8 border-2 border-chocolate-800 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-chocolate-600 font-medium">
            Fetching textile catalogue from Firebase Firestore...
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-sm border border-cream-border shadow-2xs space-y-4">
          <div className="h-12 w-12 rounded-full bg-cream text-chocolate-800 mx-auto flex items-center justify-center border border-cream-border">
            <Layers className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-serif font-bold text-lg text-chocolate-900">
              {items.length === 0
                ? 'No Fabric Textiles in Firestore'
                : 'No Textiles Match Your Filter Criteria'}
            </h3>
            <p className="text-xs text-chocolate-600 max-w-md mx-auto">
              {items.length === 0
                ? 'Your fabric archive is currently empty. You can add a new textile variety or import the curated baseline staged items.'
                : 'Try adjusting your search query or selecting a different textile group.'}
            </p>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            {items.length === 0 ? (
              <Button
                variant="secondary"
                size="sm"
                icon={Database}
                onClick={() => setIsSeedModalOpen(true)}
              >
                Import Baseline Staged Items
              </Button>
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
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => {
            const categoryDef = FABRIC_CATEGORIES.find((c) => c.id === item.category);

            return (
              <Card
                key={item.id}
                variant="default"
                padding="none"
                className="overflow-hidden flex flex-col justify-between border border-cream-border hover:shadow-boutique-md transition-all duration-300"
              >
                <div>
                  {/* Thumbnail / Image Container */}
                  <div className="relative">
                    <ImageContainer
                      src={item.image}
                      alt={item.title}
                      aspectRatio="landscape"
                      category="fabric"
                      badge={item.origin || item.badge}
                      title={item.title}
                    />

                    {/* Status Pill on top of image */}
                    <div className="absolute top-2.5 right-2.5 z-10">
                      {item.published ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-950/80 text-emerald-200 backdrop-blur-xs border border-emerald-400/30">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          Published
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-950/80 text-amber-200 backdrop-blur-xs border border-amber-400/30">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                          Draft
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <Badge variant={item.badgeVariant || 'chocolate'} size="xs">
                        {item.badge}
                      </Badge>
                      <span className="text-[11px] text-chocolate-500 font-sans">
                        {categoryDef?.group || 'Textiles'}
                      </span>
                    </div>

                    <h3 className="font-serif font-bold text-lg text-chocolate-900 leading-snug line-clamp-1">
                      {item.title}
                    </h3>

                    {/* Weave and Origin Metadata */}
                    <div className="space-y-0.5 text-[11px] text-chocolate-600 font-sans">
                      {item.weave && (
                        <div>
                          <strong className="text-chocolate-800">Weave:</strong> {item.weave}
                        </div>
                      )}
                      {item.origin && (
                        <div>
                          <strong className="text-chocolate-800">Origin:</strong> {item.origin}
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-chocolate-600 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>

                    {item.idealFor && (
                      <div className="p-2 rounded bg-cream/60 border border-cream-border text-[11px] text-chocolate-700">
                        <strong className="text-chocolate-900">Recommended For:</strong> {item.idealFor}
                      </div>
                    )}

                    {/* Tags */}
                    {Array.isArray(item.tags) && item.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {item.tags.slice(0, 3).map((tag, tIdx) => (
                          <span
                            key={tIdx}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-cream text-chocolate-700 border border-cream-border"
                          >
                            {tag}
                          </span>
                        ))}
                        {item.tags.length > 3 && (
                          <span className="text-[10px] text-chocolate-400 font-mono">
                            +{item.tags.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="p-4 pt-2 border-t border-cream-border bg-stone-50/50 flex items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="xs"
                      icon={Eye}
                      onClick={() => setViewingItem(item)}
                      title="View Details"
                      className="text-chocolate-600 hover:text-chocolate-900"
                    >
                      View
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      icon={Edit3}
                      onClick={() => handleOpenEdit(item)}
                      title="Edit Item"
                      className="text-chocolate-600 hover:text-chocolate-900"
                    >
                      Edit
                    </Button>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="xs"
                      icon={item.published ? EyeOff : CheckCircle2}
                      onClick={() => handleTogglePublish(item)}
                      className={
                        item.published
                          ? 'text-amber-800 border-amber-300 hover:bg-amber-50'
                          : 'text-emerald-800 border-emerald-300 hover:bg-emerald-50'
                      }
                    >
                      {item.published ? 'Unpublish' : 'Publish'}
                    </Button>

                    <Button
                      variant="ghost"
                      size="xs"
                      icon={Trash2}
                      onClick={() => setDeletingItem(item)}
                      title="Delete Item"
                      className="text-red-700 hover:bg-red-50 p-1"
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ====================================================================== */}
      {/* MODAL 1: ADD OR EDIT FABRIC TEXTILE                                    */}
      {/* ====================================================================== */}
      {(isAddModalOpen || editingItem) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-chocolate-950/70 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-sm border border-gold/40 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 font-sans">
            <div className="flex items-center justify-between border-b border-cream-border pb-3">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-chocolate-800" />
                <h3 className="font-serif font-bold text-lg text-chocolate-900">
                  {editingItem ? 'Edit Fabric Textile Variety' : 'Add New Fabric Textile'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingItem(null);
                }}
                className="text-chocolate-400 hover:text-chocolate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-sm text-xs text-red-900 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={(e) => handleSubmitForm(e, true)}>
              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                  Textile Name / Swatch Title <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Pure Banarasi Katan Silk, Egyptian Giza Cotton"
                  className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  maxLength={VALIDATION_LIMITS.TITLE_MAX_LENGTH}
                />
              </div>

              {/* Category & Subcategory */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Textile Group <span className="text-red-600">*</span>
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
                    Subcategory / Fiber Cut
                  </label>
                  <input
                    type="text"
                    value={formData.subcategory}
                    onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                    placeholder="e.g. Jodi Fabrics, Raw Silk"
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  />
                </div>
              </div>

              {/* Weave, Origin & Ideal For */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Weave / Fiber Construction
                  </label>
                  <input
                    type="text"
                    value={formData.weave}
                    onChange={(e) => setFormData({ ...formData, weave: e.target.value })}
                    placeholder="e.g. 100% Giza Cotton"
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Origin / Mill Center
                  </label>
                  <input
                    type="text"
                    value={formData.origin}
                    onChange={(e) => setFormData({ ...formData, origin: e.target.value })}
                    placeholder="e.g. Varanasi, Milan, Mumbai"
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Recommended For
                  </label>
                  <input
                    type="text"
                    value={formData.idealFor}
                    onChange={(e) => setFormData({ ...formData, idealFor: e.target.value })}
                    placeholder="e.g. Kurta-Saya, Ridas, Suiting"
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
                  placeholder="Detail yarn purity, tactile drape, colorfastness, and seasonal comfort..."
                  className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold leading-relaxed"
                  maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH}
                />
              </div>

              {/* Specifications / Details (One per line) */}
              <div>
                <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                  Textile Specifications (One per line)
                </label>
                <textarea
                  rows={3}
                  value={formData.detailsText}
                  onChange={(e) => setFormData({ ...formData, detailsText: e.target.value })}
                  placeholder="Yarn count: 120s double-twist&#10;Colorfast reactive dyeing&#10;Pre-shrunk yardage"
                  className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold font-mono text-[11px]"
                />
              </div>

              {/* Tags & Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                    Badge & Quality Mark
                  </label>
                  <select
                    value={formData.badge}
                    onChange={(e) => {
                      const opt = BADGE_OPTIONS.find((b) => b.label === e.target.value);
                      setFormData({
                        ...formData,
                        badge: e.target.value,
                        badgeVariant: opt?.variant || 'chocolate',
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
                    placeholder="Silk, Pure Natural, Handwoven"
                    className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                  />
                </div>
              </div>

              {/* Image Reference */}
              <div>
                <label className="block text-xs font-semibold text-chocolate-800 mb-1">
                  Swatch Image Reference URL (Optional)
                </label>
                <input
                  type="text"
                  value={formData.image}
                  onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                  placeholder="https://... (Leave empty to use boutique placeholder)"
                  className="w-full text-xs px-3 py-2 rounded-sm border border-cream-border focus:outline-none focus:ring-1 focus:ring-gold"
                />
                <p className="text-[11px] text-chocolate-500 mt-1">
                  Note: Local image uploads with background extraction and watermark branding will be active in Day 18.
                </p>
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
                  variant="secondary"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={(e) => handleSubmitForm(e, false)}
                >
                  {isSubmitting ? 'Saving...' : 'Save as Draft'}
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSubmitting}
                  icon={CheckCircle2}
                >
                  {isSubmitting
                    ? 'Publishing...'
                    : editingItem
                    ? 'Update & Publish'
                    : 'Publish Textile'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* MODAL 2: VIEW TEXTILE DETAILS                                          */}
      {/* ====================================================================== */}
      {viewingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-chocolate-950/70 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-sm border border-gold/40 shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 font-sans">
            <div className="flex items-center justify-between border-b border-cream-border pb-3">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-chocolate-700" />
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Textile Specifications & Archival Record
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                className="text-chocolate-400 hover:text-chocolate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-chocolate-800">
              <div className="flex items-center justify-between">
                <Badge variant={viewingItem.badgeVariant || 'chocolate'} size="sm">
                  {viewingItem.badge}
                </Badge>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                    viewingItem.published
                      ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }`}
                >
                  {viewingItem.published ? 'LIVE ON PUBLIC WEBSITE' : 'DRAFT / SWATCH'}
                </span>
              </div>

              <div>
                <span className="text-[11px] text-chocolate-500 uppercase tracking-wider block">
                  Textile Name
                </span>
                <h4 className="font-serif font-bold text-lg text-chocolate-900">
                  {viewingItem.title}
                </h4>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[11px] text-chocolate-500 uppercase tracking-wider block">
                    Weave / Fiber
                  </span>
                  <p className="font-medium text-chocolate-900">
                    {viewingItem.weave || 'Curated Textile'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-chocolate-500 uppercase tracking-wider block">
                    Origin / Mill
                  </span>
                  <p className="font-medium text-chocolate-900">
                    {viewingItem.origin || 'Artisanal Mill'}
                  </p>
                </div>
              </div>

              <div>
                <span className="text-[11px] text-chocolate-500 uppercase tracking-wider block">
                  Description
                </span>
                <p className="leading-relaxed text-chocolate-700 pt-0.5">
                  {viewingItem.description}
                </p>
              </div>

              {viewingItem.idealFor && (
                <div>
                  <span className="text-[11px] text-chocolate-500 uppercase tracking-wider block">
                    Recommended Garments
                  </span>
                  <p className="font-medium text-chocolate-800">
                    {viewingItem.idealFor}
                  </p>
                </div>
              )}

              {Array.isArray(viewingItem.details) && viewingItem.details.length > 0 && (
                <div>
                  <span className="text-[11px] text-chocolate-500 uppercase tracking-wider block mb-1">
                    Textile Specifications
                  </span>
                  <ul className="space-y-1 list-disc list-inside text-chocolate-700">
                    {viewingItem.details.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(viewingItem.tags) && viewingItem.tags.length > 0 && (
                <div>
                  <span className="text-[11px] text-chocolate-500 uppercase tracking-wider block mb-1">
                    Tags
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {viewingItem.tags.map((t, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded bg-cream border border-cream-border text-[10px]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Audit Metadata */}
              <div className="pt-3 border-t border-cream-border grid grid-cols-2 gap-2 text-[11px] text-chocolate-500">
                <div>
                  <span className="block font-medium">Document ID:</span>
                  <span className="font-mono text-chocolate-700">{viewingItem.id}</span>
                </div>
                <div>
                  <span className="block font-medium">Created By:</span>
                  <span className="text-chocolate-700">{viewingItem.createdBy || 'Admin'}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-cream-border flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setViewingItem(null)}
              >
                Close Details
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* MODAL 3: DELETE CONFIRMATION DIALOG                                    */}
      {/* ====================================================================== */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-chocolate-950/70 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-sm border border-red-300 shadow-2xl max-w-md w-full p-6 space-y-4 font-sans">
            <div className="flex items-center gap-3 text-red-700">
              <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <h3 className="font-serif font-bold text-lg text-chocolate-900">
                Delete Textile Variety
              </h3>
            </div>

            <p className="text-xs text-chocolate-700 leading-relaxed">
              Are you sure you want to delete <strong>"{deletingItem.title}"</strong>? This will permanently remove the textile record from Firestore and public catalogue listings.
            </p>

            <div className="pt-3 border-t border-cream-border flex justify-end gap-2.5">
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
                onClick={handleDeleteItem}
                disabled={isSubmitting}
                className="bg-red-700 hover:bg-red-800 text-white border-red-800"
              >
                {isSubmitting ? 'Deleting...' : 'Permanently Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* MODAL 4: SEED BASELINE TEXTILES CONFIRMATION                           */}
      {/* ====================================================================== */}
      {isSeedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-chocolate-950/70 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-sm border border-gold/40 shadow-2xl max-w-md w-full p-6 space-y-4 font-sans">
            <div className="flex items-center gap-3 text-chocolate-800">
              <div className="h-10 w-10 rounded-full bg-cream flex items-center justify-center shrink-0 border border-gold/40">
                <Database className="h-5 w-5 text-gold-dark" />
              </div>
              <h3 className="font-serif font-bold text-lg text-chocolate-900">
                Import Baseline Staged Items
              </h3>
            </div>

            <p className="text-xs text-chocolate-700 leading-relaxed">
              This will import all 11 curated baseline textile varieties (Bohra Speciality Fabrics, MSB & ABN school uniform cloths, pure silks, linens, and suiting wools) into Cloud Firestore as genuine published records.
            </p>

            <div className="pt-3 border-t border-cream-border flex justify-end gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsSeedModalOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSeedBaseline}
                disabled={isSubmitting}
                icon={CheckCircle2}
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

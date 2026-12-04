/**
 * Extracts a normalized ordered array of photograph objects for a catalogue item.
 * Keeps utility logic separate from React components for clean Fast Refresh.
 *
 * @param {object|null} item
 * @returns {Array<{ url: string, fileName?: string|null }>}
 */
export const getCatalogueItemPhotos = (item) => {
  if (!item) return [];
  const photos = [];
  const seen = new Set();

  const addPhoto = (entry) => {
    if (!entry) return;
    const url = typeof entry === 'string' ? entry : entry.url || entry.originalUrl || null;
    if (!url || typeof url !== 'string') return;
    if (seen.has(url)) return;
    seen.add(url);
    photos.push({
      url,
      fileName: typeof entry === 'object' ? entry.fileName || null : null,
    });
  };

  if (item.image) {
    addPhoto({ url: item.image, fileName: item.fileName || null });
  }
  if (Array.isArray(item.images)) {
    item.images.forEach(addPhoto);
  }

  return photos;
};

/**
 * Filters catalogue items by free-text keyword and optional photographed-only flag.
 *
 * @param {Array<object>} items
 * @param {{ query?: string, photosOnly?: boolean }} options
 * @returns {Array<object>}
 */
export const filterCatalogueItems = (
  items,
  { query = '', photosOnly = false } = {}
) => {
  if (!Array.isArray(items)) return [];
  const normalizedQuery = String(query || '').trim().toLowerCase();

  return items.filter((item) => {
    if (photosOnly && getCatalogueItemPhotos(item).length === 0) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const haystack = [
      item.title,
      item.name,
      item.description,
      item.subcategory,
      item.categoryLabel,
      item.badge,
      item.weave,
      item.origin,
      item.idealFor,
      ...(Array.isArray(item.tags) ? item.tags : []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
};


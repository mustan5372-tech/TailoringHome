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


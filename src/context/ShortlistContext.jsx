import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ShortlistContext } from './shortlistContextDef';

const STORAGE_KEY = 'th_atelier_shortlist_v1';

const getEntryKey = (id, business) => `${business || 'tailoring'}:${id}`;

const readStoredItems = () => {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => item && item.id) : [];
  } catch {
    return [];
  }
};

export const ShortlistProvider = ({ children }) => {
  const [shortlistedItems, setShortlistedItems] = useState(readStoredItems);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(shortlistedItems));
    } catch {
      // Ignore storage quota restrictions cleanly
    }
  }, [shortlistedItems]);

  const isShortlisted = useCallback(
    (id, business) => {
      if (!id) return false;
      const targetKey = getEntryKey(id, business);
      return shortlistedItems.some((item) => item.key === targetKey);
    },
    [shortlistedItems]
  );

  const toggleShortlist = useCallback((item, business = 'tailoring') => {
    if (!item?.id) return;
    const resolvedBusiness = business === 'fabric' ? 'fabric' : 'tailoring';
    const key = getEntryKey(item.id, resolvedBusiness);

    setShortlistedItems((prev) => {
      const exists = prev.some((entry) => entry.key === key);
      if (exists) {
        return prev.filter((entry) => entry.key !== key);
      }
      const nextEntry = {
        key,
        id: item.id,
        business: resolvedBusiness,
        title: item.title || item.name || 'Boutique Selection',
        categoryLabel: item.categoryLabel || item.subcategory || item.badge || '',
        image: item.image || null,
        savedAt: Date.now(),
      };
      return [nextEntry, ...prev].slice(0, 20);
    });
  }, []);

  const removeFromShortlist = useCallback((keyOrId) => {
    setShortlistedItems((prev) =>
      prev.filter((item) => item.key !== keyOrId && item.id !== keyOrId)
    );
  }, []);

  const clearShortlist = useCallback(() => {
    setShortlistedItems([]);
  }, []);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const value = useMemo(
    () => ({
      shortlistedItems,
      shortlistCount: shortlistedItems.length,
      isShortlisted,
      toggleShortlist,
      removeFromShortlist,
      clearShortlist,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
    }),
    [
      shortlistedItems,
      isShortlisted,
      toggleShortlist,
      removeFromShortlist,
      clearShortlist,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
    ]
  );

  return (
    <ShortlistContext.Provider value={value}>{children}</ShortlistContext.Provider>
  );
};

export default ShortlistProvider;


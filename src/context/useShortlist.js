import { useContext } from 'react';
import { ShortlistContext } from './shortlistContextDef';

const FALLBACK_SHORTLIST = {
  shortlistedItems: [],
  shortlistCount: 0,
  isShortlisted: () => false,
  toggleShortlist: () => {},
  removeFromShortlist: () => {},
  clearShortlist: () => {},
  isDrawerOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
};

export const useShortlist = () => {
  const ctx = useContext(ShortlistContext);
  return ctx || FALLBACK_SHORTLIST;
};

export default useShortlist;


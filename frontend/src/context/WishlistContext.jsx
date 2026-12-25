import React, { createContext, useContext, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { toggleProductFavorite, toggleProductWishlist } from '../services/productService';
import { useToast } from '../components/Toast';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user, isAuthenticated, isImpersonating, refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const favorites = useMemo(
    () => (Array.isArray(user?.favorites) ? user.favorites : []),
    [user?.favorites]
  );

  const wishlist = useMemo(
    () => (Array.isArray(user?.wishlist) ? user.wishlist : []),
    [user?.wishlist]
  );

  const favoriteIds = useMemo(() => {
    const ids = new Set();
    favorites.forEach((item) => {
      const id = typeof item === 'string' ? item : item?._id || item?.id;
      if (id) ids.add(id.toString());
    });
    return ids;
  }, [favorites]);

  const wishlistIds = useMemo(() => {
    const ids = new Set();
    wishlist.forEach((item) => {
      const id = typeof item === 'string' ? item : item?._id || item?.id;
      if (id) ids.add(id.toString());
    });
    return ids;
  }, [wishlist]);

  const toggleFavorite = useCallback(
    async (product, patchProduct) => {
      if (!isAuthenticated) {
        showToast('Please sign in to save your favorite eco bags.', 'error');
        navigate('/login');
        return null;
      }
      if (isImpersonating) {
        showToast('Read-only impersonation mode: favorites cannot be modified.', 'error');
        return null;
      }

      const pid = product._id || product.id;
      try {
        const data = await toggleProductFavorite(pid);
        if (data?.success) {
          patchProduct?.(pid, {
            isFavorited: data.isFavorited,
            likesCount: data.likesCount
          });
          showToast(data.message, 'success');
          await refreshUser();
        }
        return data;
      } catch (err) {
        showToast(err.message || 'Failed to update favorite', 'error');
        return null;
      }
    },
    [isAuthenticated, isImpersonating, navigate, refreshUser, showToast]
  );

  const toggleWishlist = useCallback(
    async (product, patchProduct) => {
      if (!isAuthenticated) {
        showToast('Please sign in to manage your wishlist.', 'error');
        navigate('/login');
        return null;
      }
      if (isImpersonating) {
        showToast('Read-only impersonation mode: wishlist cannot be modified.', 'error');
        return null;
      }

      const pid = product._id || product.id;
      try {
        const data = await toggleProductWishlist(pid);
        if (data?.success) {
          patchProduct?.(pid, {
            isWishlisted: data.isWishlisted
          });
          showToast(data.message, 'success');
          await refreshUser();
        }
        return data;
      } catch (err) {
        showToast(err.message || 'Failed to update wishlist', 'error');
        return null;
      }
    },
    [isAuthenticated, isImpersonating, navigate, refreshUser, showToast]
  );

  const value = useMemo(
    () => ({
      favorites,
      wishlist,
      favoriteIds,
      wishlistIds,
      favoritesCount: favorites.length,
      wishlistCount: wishlist.length,
      toggleFavorite,
      toggleWishlist
    }),
    [favorites, wishlist, favoriteIds, wishlistIds, toggleFavorite, toggleWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return ctx;
}

import { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchProducts } from '../services/productService';

export default function useProducts({ initialCategory = 'All', userId = null } = {}) {
  const [products, setProducts] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [category, setCategory] = useState(initialCategory);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sort, setSort] = useState('popular');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCatalog = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const data = await fetchProducts({
          category,
          search: debouncedSearch,
          sort,
          signal
        });
        if (data?.success) {
          setProducts(data.products || []);
        } else {
          setError('Failed to load products.');
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Unable to connect to Kshoni catalog.');
      } finally {
        setLoading(false);
      }
    },
    [category, debouncedSearch, sort]
  );

  const loadFeatured = useCallback(async (signal) => {
    try {
      const data = await fetchProducts({ featured: true, sort: 'popular', signal });
      if (data?.success) {
        setFeaturedProducts((data.products || []).slice(0, 4));
      }
    } catch {
      // Non-critical strip
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadCatalog(controller.signal);
    return () => controller.abort();
  }, [loadCatalog, userId]);

  useEffect(() => {
    const controller = new AbortController();
    loadFeatured(controller.signal);
    return () => controller.abort();
  }, [loadFeatured, userId]);

  const patchProduct = useCallback((productId, updater) => {
    const applyPatch = (list) =>
      list.map((p) => {
        const pid = p._id || p.id;
        return pid === productId ? { ...p, ...(typeof updater === 'function' ? updater(p) : updater) } : p;
      });
    setProducts(applyPatch);
    setFeaturedProducts(applyPatch);
  }, []);

  const resetFilters = useCallback(() => {
    setCategory('All');
    setSearchInput('');
    setDebouncedSearch('');
    setSort('popular');
  }, []);

  return useMemo(
    () => ({
      products,
      featuredProducts,
      category,
      setCategory,
      searchInput,
      setSearchInput,
      sort,
      setSort,
      loading,
      error,
      refetch: () => loadCatalog(),
      patchProduct,
      resetFilters
    }),
    [
      products,
      featuredProducts,
      category,
      searchInput,
      sort,
      loading,
      error,
      loadCatalog,
      patchProduct,
      resetFilters
    ]
  );
}

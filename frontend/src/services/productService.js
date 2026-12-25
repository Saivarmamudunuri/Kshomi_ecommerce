import { apiRequest } from './api';

export async function fetchProducts({ category, search, sort, featured, signal } = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'All') {
    params.append('category', category);
  }
  if (search && search.trim()) {
    params.append('search', search.trim());
  }
  if (sort) {
    params.append('sort', sort);
  }
  if (featured) {
    params.append('featured', 'true');
  }

  const qs = params.toString();
  return apiRequest(`/api/products${qs ? `?${qs}` : ''}`, { signal });
}

export async function fetchProductById(id) {
  return apiRequest(`/api/products/${encodeURIComponent(id)}`);
}

export async function trackAmazonClick(id) {
  return apiRequest(`/api/products/${encodeURIComponent(id)}/track-click`, {
    method: 'POST'
  });
}

export async function toggleProductFavorite(id) {
  return apiRequest(`/api/products/${encodeURIComponent(id)}/like`, {
    method: 'POST'
  });
}

export async function toggleProductWishlist(id) {
  return apiRequest(`/api/products/${encodeURIComponent(id)}/wishlist`, {
    method: 'POST'
  });
}

export async function createProduct(payload) {
  return apiRequest('/api/products', {
    method: 'POST',
    body: payload
  });
}

export async function updateProduct(id, payload) {
  return apiRequest(`/api/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload
  });
}

export async function deleteProduct(id) {
  return apiRequest(`/api/products/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}

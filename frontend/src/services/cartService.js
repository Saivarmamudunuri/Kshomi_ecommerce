import { apiRequest } from './api';

export async function fetchUserCart(signal) {
  return apiRequest('/api/cart', { signal });
}

export async function addCartItemApi(productId, quantity = 1) {
  return apiRequest('/api/cart/items', {
    method: 'POST',
    body: { productId, quantity }
  });
}

export async function updateCartItemApi(productId, quantity) {
  return apiRequest(`/api/cart/items/${encodeURIComponent(productId)}`, {
    method: 'PUT',
    body: { quantity }
  });
}

export async function removeCartItemApi(productId) {
  return apiRequest(`/api/cart/items/${encodeURIComponent(productId)}`, {
    method: 'DELETE'
  });
}

export async function clearCartApi() {
  return apiRequest('/api/cart', {
    method: 'DELETE'
  });
}

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { useToast } from '../components/Toast';

const CART_STORAGE_KEY = 'kshoni_shopping_cart';
const CartContext = createContext(null);

function sanitizeCartItems(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && item._id && item.title && Number(item.price) >= 0)
    .map((item) => ({
      _id: String(item._id),
      title: String(item.title),
      category: String(item.category || ''),
      price: Number(item.price) || 0,
      imageUrl: String(item.imageUrl || ''),
      amazonUrl: String(item.amazonUrl || ''),
      quantity: Math.max(1, Math.min(99, parseInt(item.quantity, 10) || 1))
    }));
}

export function CartProvider({ children }) {
  const { showToast } = useToast();
  const [cartItems, setCartItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? sanitizeCartItems(JSON.parse(saved)) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  const addToCart = useCallback(
    (product) => {
      const pid = String(product._id || product.id);
      setCartItems((prev) => {
        const existing = prev.find((item) => item._id === pid);
        if (existing) {
          return prev.map((item) =>
            item._id === pid
              ? { ...item, quantity: Math.min(99, item.quantity + 1) }
              : item
          );
        }
        return [
          ...prev,
          {
            _id: pid,
            title: product.title,
            category: product.category,
            price: Number(product.price) || 0,
            imageUrl: product.imageUrl,
            amazonUrl: product.amazonUrl,
            quantity: 1
          }
        ];
      });
      showToast(`Added "${product.title}" to your shopping bag.`, 'success');
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    (productId) => {
      const pid = String(productId);
      setCartItems((prev) => prev.filter((item) => item._id !== pid));
      showToast('Item removed from your shopping bag.', 'info');
    },
    [showToast]
  );

  const updateQuantity = useCallback((productId, nextQuantity) => {
    const pid = String(productId);
    const qty = parseInt(nextQuantity, 10);
    if (!Number.isFinite(qty) || qty <= 0) {
      setCartItems((prev) => prev.filter((item) => item._id !== pid));
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item._id === pid ? { ...item, quantity: Math.min(99, qty) } : item
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const cartIds = useMemo(() => new Set(cartItems.map((i) => i._id)), [cartItems]);
  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );
  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems]
  );

  const value = useMemo(
    () => ({
      cartItems,
      cartIds,
      cartCount,
      subtotal,
      total: subtotal,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart
    }),
    [cartItems, cartIds, cartCount, subtotal, addToCart, removeFromCart, updateQuantity, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}

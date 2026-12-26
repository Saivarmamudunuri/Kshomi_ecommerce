import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef
} from 'react';
import useAuth from '../hooks/useAuth';
import { useToast } from '../components/Toast';
import {
  fetchUserCart,
  addCartItemApi,
  updateCartItemApi,
  removeCartItemApi,
  clearCartApi
} from '../services/cartService';

const GUEST_CART_STORAGE_KEY = 'kshoni_shopping_cart_guest';
const MAX_QTY = 99;
const CartContext = createContext(null);

function sanitizeCartItems(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && (item._id || item.productId) && item.title && Number(item.price) >= 0)
    .map((item) => {
      const id = String(item._id || item.productId);
      const quantity = Math.max(1, Math.min(MAX_QTY, parseInt(item.quantity, 10) || 1));
      const price = Number(item.price) || 0;
      return {
        _id: id,
        productId: id,
        title: String(item.title),
        category: String(item.category || ''),
        price,
        imageUrl: String(item.imageUrl || ''),
        amazonUrl: String(item.amazonUrl || ''),
        quantity,
        lineTotal: price * quantity
      };
    });
}

function readGuestCart() {
  try {
    const saved = localStorage.getItem(GUEST_CART_STORAGE_KEY);
    return saved ? sanitizeCartItems(JSON.parse(saved)) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  try {
    localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function CartProvider({ children }) {
  const { user, isAuthenticated, isImpersonating, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const userId = isAuthenticated ? String(user?._id || user?.id || '') : null;
  const activeUserIdRef = useRef(userId);
  const cartItemsRef = useRef([]);
  const mutationQueueRef = useRef(Promise.resolve());
  const sessionEpochRef = useRef(0);

  const [cartItems, setCartItemsState] = useState([]);
  const [cartLoading, setCartLoading] = useState(false);

  const setCartItems = useCallback((updater) => {
    setCartItemsState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      cartItemsRef.current = next;
      return next;
    });
  }, []);

  const refreshCart = useCallback(
    async (signal) => {
      if (!activeUserIdRef.current) {
        const guestItems = readGuestCart();
        setCartItems(guestItems);
        return guestItems;
      }

      const epoch = sessionEpochRef.current;
      setCartLoading(true);
      try {
        const data = await fetchUserCart(signal);
        if (epoch !== sessionEpochRef.current) return null;
        if (data?.success && data?.cart) {
          const hydrated = sanitizeCartItems(data.cart.items);
          setCartItems(hydrated);
          return hydrated;
        }
      } catch (err) {
        if (err.name === 'AbortError') return null;
        if (epoch === sessionEpochRef.current) {
          showToast(err.message || 'Unable to load your shopping bag.', 'error');
        }
      } finally {
        if (epoch === sessionEpochRef.current) {
          setCartLoading(false);
        }
      }
      return null;
    },
    [setCartItems, showToast]
  );

  // Switch cart seamlessly whenever authenticated user changes (login, logout, account switch, impersonation)
  useEffect(() => {
    if (authLoading) return undefined;

    sessionEpochRef.current += 1;
    activeUserIdRef.current = userId;
    mutationQueueRef.current = Promise.resolve();

    if (!userId) {
      setCartItems(readGuestCart());
      setCartLoading(false);
      return undefined;
    }

    // Clear previous user's cart immediately before fetching the active user's cart
    setCartItems([]);
    const controller = new AbortController();
    refreshCart(controller.signal);

    return () => {
      controller.abort();
    };
  }, [authLoading, userId, refreshCart, setCartItems]);

  // Persist guest cart exclusively when unauthenticated
  useEffect(() => {
    if (authLoading || userId) return;
    writeGuestCart(cartItems);
  }, [authLoading, userId, cartItems]);

  const enqueueServerMutation = useCallback(
    (apiCall, failureFallbackMessage) => {
      const epoch = sessionEpochRef.current;
      mutationQueueRef.current = mutationQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          if (epoch !== sessionEpochRef.current || !activeUserIdRef.current) return;
          try {
            const data = await apiCall();
            if (epoch === sessionEpochRef.current && data?.success && data?.cart) {
              setCartItems(sanitizeCartItems(data.cart.items));
            }
          } catch (err) {
            if (epoch === sessionEpochRef.current) {
              showToast(err.message || failureFallbackMessage, 'error');
              await refreshCart();
            }
          }
        });
      return mutationQueueRef.current;
    },
    [refreshCart, setCartItems, showToast]
  );

  const guardWritable = useCallback(() => {
    if (isImpersonating) {
      showToast('Read-only impersonation mode: shopping bag cannot be modified.', 'error');
      return false;
    }
    return true;
  }, [isImpersonating, showToast]);

  const addToCart = useCallback(
    (product) => {
      if (!guardWritable()) return;
      const pid = String(product._id || product.id);
      const alreadyInCart = cartItemsRef.current.some((item) => item._id === pid);

      setCartItems((prev) => {
        const existing = prev.find((item) => item._id === pid);
        if (existing) {
          const nextQty = Math.min(MAX_QTY, existing.quantity + 1);
          return prev.map((item) =>
            item._id === pid
              ? { ...item, quantity: nextQty, lineTotal: item.price * nextQty }
              : item
          );
        }
        const price = Number(product.price) || 0;
        return [
          ...prev,
          {
            _id: pid,
            productId: pid,
            title: product.title,
            category: product.category,
            price,
            imageUrl: product.imageUrl,
            amazonUrl: product.amazonUrl,
            quantity: 1,
            lineTotal: price
          }
        ];
      });

      if (!alreadyInCart) {
        showToast(`Added "${product.title}" to your shopping bag.`, 'success');
      }

      if (activeUserIdRef.current) {
        enqueueServerMutation(
          () => addCartItemApi(pid, 1),
          'Unable to save item to your shopping bag.'
        );
      }
    },
    [enqueueServerMutation, guardWritable, setCartItems, showToast]
  );

  const updateQuantity = useCallback(
    (productId, nextQuantity) => {
      if (!guardWritable()) return;
      const pid = String(productId);
      const parsedQty = parseInt(nextQuantity, 10);
      const qty = Number.isFinite(parsedQty) ? Math.max(0, Math.min(MAX_QTY, parsedQty)) : 0;
      const existing = cartItemsRef.current.find((item) => item._id === pid);

      if (qty === 0) {
        setCartItems((prev) => prev.filter((item) => item._id !== pid));
        if (existing) {
          showToast(`Removed "${existing.title}" from your shopping bag.`, 'info');
        }
      } else {
        setCartItems((prev) =>
          prev.map((item) =>
            item._id === pid
              ? { ...item, quantity: qty, lineTotal: item.price * qty }
              : item
          )
        );
      }

      if (activeUserIdRef.current) {
        enqueueServerMutation(
          () => updateCartItemApi(pid, qty),
          'Unable to update item quantity.'
        );
      }
    },
    [enqueueServerMutation, guardWritable, setCartItems, showToast]
  );

  const incrementItem = useCallback(
    (product) => {
      if (!guardWritable()) return;
      const pid = String(product._id || product.id);
      const existing = cartItemsRef.current.find((item) => item._id === pid);
      if (!existing) {
        addToCart(product);
        return;
      }
      if (existing.quantity >= MAX_QTY) {
        showToast(`Maximum ${MAX_QTY} bags per item allowed.`, 'info');
        return;
      }
      updateQuantity(pid, existing.quantity + 1);
    },
    [addToCart, guardWritable, showToast, updateQuantity]
  );

  const decrementItem = useCallback(
    (product) => {
      if (!guardWritable()) return;
      const pid = String(product._id || product.id);
      const existing = cartItemsRef.current.find((item) => item._id === pid);
      if (!existing) return;
      updateQuantity(pid, existing.quantity - 1);
    },
    [guardWritable, updateQuantity]
  );

  const removeFromCart = useCallback(
    (productId) => {
      if (!guardWritable()) return;
      const pid = String(productId);
      setCartItems((prev) => prev.filter((item) => item._id !== pid));
      showToast('Item removed from your shopping bag.', 'info');

      if (activeUserIdRef.current) {
        enqueueServerMutation(
          () => removeCartItemApi(pid),
          'Unable to remove item from your shopping bag.'
        );
      }
    },
    [enqueueServerMutation, guardWritable, setCartItems, showToast]
  );

  const clearCart = useCallback(() => {
    if (!guardWritable()) return;
    setCartItems([]);
    showToast('Shopping bag cleared.', 'info');

    if (activeUserIdRef.current) {
      enqueueServerMutation(
        () => clearCartApi(),
        'Unable to clear your shopping bag.'
      );
    }
  }, [enqueueServerMutation, guardWritable, setCartItems, showToast]);

  const cartIds = useMemo(() => new Set(cartItems.map((i) => i._id)), [cartItems]);
  const cartQuantities = useMemo(() => {
    const map = {};
    cartItems.forEach((item) => {
      map[item._id] = item.quantity;
    });
    return map;
  }, [cartItems]);

  const getItemQuantity = useCallback(
    (productId) => cartQuantities[String(productId)] || 0,
    [cartQuantities]
  );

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
      cartQuantities,
      cartCount,
      cartLoading,
      subtotal,
      total: subtotal,
      isSyncedToAccount: Boolean(userId),
      getItemQuantity,
      addToCart,
      incrementItem,
      decrementItem,
      removeFromCart,
      updateQuantity,
      clearCart,
      refreshCart
    }),
    [
      cartItems,
      cartIds,
      cartQuantities,
      cartCount,
      cartLoading,
      subtotal,
      userId,
      getItemQuantity,
      addToCart,
      incrementItem,
      decrementItem,
      removeFromCart,
      updateQuantity,
      clearCart,
      refreshCart
    ]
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

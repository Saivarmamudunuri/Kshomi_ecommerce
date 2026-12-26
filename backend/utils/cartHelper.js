const mongoose = require('mongoose');
const { isMongooseActive } = require('../config/db');
const Product = require('../models/Product');
const User = require('../models/User');

const MAX_CART_ITEM_QTY = 99;

function normalizeId(val) {
  if (!val) return '';
  if (typeof val === 'object' && val._id) return String(val._id);
  return String(val);
}

function isValidProductIdFormat(id) {
  if (!id || typeof id !== 'string') return false;
  if (isMongooseActive()) {
    return mongoose.isValidObjectId(id);
  }
  return id.trim().length > 0;
}

/**
 * Hydrate a raw user.cart array from the Product collection so price, title,
 * images, and totals are always computed server-side from authoritative records.
 */
async function buildHydratedCart(rawCart = []) {
  if (!Array.isArray(rawCart) || rawCart.length === 0) {
    return { items: [], itemCount: 0, subtotal: 0, total: 0 };
  }

  const normalizedEntries = rawCart
    .map((entry) => ({
      productId: normalizeId(entry?.product || entry?.productId || entry?._id),
      quantity: Math.max(1, Math.min(MAX_CART_ITEM_QTY, parseInt(entry?.quantity, 10) || 1)),
      addedAt: entry?.addedAt || new Date()
    }))
    .filter((entry) => entry.productId && isValidProductIdFormat(entry.productId));

  if (normalizedEntries.length === 0) {
    return { items: [], itemCount: 0, subtotal: 0, total: 0 };
  }

  // Deduplicate by productId while clamping total quantity
  const mergedMap = new Map();
  for (const entry of normalizedEntries) {
    const existing = mergedMap.get(entry.productId);
    if (existing) {
      existing.quantity = Math.min(MAX_CART_ITEM_QTY, existing.quantity + entry.quantity);
    } else {
      mergedMap.set(entry.productId, { ...entry });
    }
  }

  const uniqueIds = Array.from(mergedMap.keys());
  const products = await Product.find({ _id: { $in: uniqueIds } });
  const productMap = new Map();

  for (const prod of products) {
    const plain = typeof prod.toObject === 'function' ? prod.toObject() : { ...prod };
    productMap.set(String(plain._id), plain);
  }

  const items = [];
  let itemCount = 0;
  let subtotal = 0;

  for (const [productId, entry] of mergedMap.entries()) {
    const prod = productMap.get(productId);
    if (!prod) continue; // Skip products deleted from catalog

    const price = Number(prod.price) || 0;
    const lineTotal = price * entry.quantity;
    itemCount += entry.quantity;
    subtotal += lineTotal;

    items.push({
      _id: String(prod._id),
      productId: String(prod._id),
      title: prod.title,
      category: prod.category,
      price,
      imageUrl: prod.imageUrl,
      amazonUrl: prod.amazonUrl,
      quantity: entry.quantity,
      lineTotal,
      addedAt: entry.addedAt
    });
  }

  return {
    items,
    itemCount,
    subtotal,
    total: subtotal
  };
}

/**
 * Filter a raw cart to remove orphaned product IDs before saving mutations.
 */
async function sanitizeAndSaveUserCart(userId, rawCartEntries) {
  const cleanEntries = [];
  const seen = new Set();

  for (const entry of rawCartEntries) {
    const pid = normalizeId(entry?.product || entry?.productId || entry?._id);
    const qty = parseInt(entry?.quantity, 10);
    if (!pid || seen.has(pid) || !Number.isFinite(qty) || qty <= 0) continue;
    seen.add(pid);
    cleanEntries.push({
      product: pid,
      quantity: Math.min(MAX_CART_ITEM_QTY, qty),
      addedAt: entry?.addedAt ? new Date(entry.addedAt) : new Date()
    });
  }

  await User.findByIdAndUpdate(
    userId,
    { $set: { cart: cleanEntries } },
    { returnDocument: 'after' }
  );

  return buildHydratedCart(cleanEntries);
}

/**
 * Compute total bag units from a raw cart array without DB round trips.
 */
function countRawCartUnits(rawCart = []) {
  if (!Array.isArray(rawCart)) return 0;
  return rawCart.reduce((sum, entry) => {
    const qty = parseInt(entry?.quantity, 10);
    return sum + (Number.isFinite(qty) && qty > 0 ? Math.min(MAX_CART_ITEM_QTY, qty) : 0);
  }, 0);
}

module.exports = {
  MAX_CART_ITEM_QTY,
  normalizeId,
  isValidProductIdFormat,
  buildHydratedCart,
  sanitizeAndSaveUserCart,
  countRawCartUnits
};

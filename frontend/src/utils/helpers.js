export const WHATSAPP_PHONE = '919494241460';

export const BAG_CATEGORIES = [
  'All',
  'Hand Bags',
  'Carry Bags',
  'Lunch Bags',
  'Large Carry Bags'
];

export const SORT_OPTIONS = [
  { value: 'popular', label: 'Most Popular (Amazon Orders)' },
  { value: 'likes', label: 'Most Liked / Favorited' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' },
  { value: 'newest', label: 'Newest Arrivals' }
];

/**
 * Format INR currency safely.
 */
export function formatPrice(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return '₹0';
  return `₹${numeric.toLocaleString('en-IN')}`;
}

/**
 * Validate that a URL uses http or https to prevent javascript: XSS links.
 */
export function isSafeHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Build safe WhatsApp Click-to-Chat URL for general or product inquiry.
 */
export function buildWhatsAppUrl(product = null) {
  const message = product
    ? `Hi Kshoni Team, I am interested in the "${product.title}" (${formatPrice(product.price)}). Could you please share more details or bulk order options?`
    : 'Hi Kshoni Team, I have an inquiry about your eco-friendly canvas and jute bags.';
  return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
}

/**
 * Calculate realistic MRP comparison price.
 */
export function calculateMrp(price) {
  const numeric = Number(price) || 0;
  return Math.round(numeric * 1.35);
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

export const HIDDEN_STOREFRONT_CATEGORY_KEYS = new Set([
  'seeds', 'seed', 'insect-net', 'insect-nets', 'crop-protection',
  'protection', 'cotton-box', 'cotton-boxes',
])

export const STOREFRONT_CATEGORY_ALIASES = {
  'weed-mat': ['weed-mate', 'weed-mat'],
  'crop-cover': ['crop-covers', 'crop-cover'],
}

export function normalizeSlug(value = '') {
  return String(value).trim().toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

export function getCategorySlug(item = {}) {
  if (typeof item.category === 'object' && item.category) {
    return normalizeSlug(item.category.slug || item.category.name)
  }
  return normalizeSlug(item.category_slug || item.category_id || item.category)
}

export function isHiddenStorefrontCategory(value) {
  return HIDDEN_STOREFRONT_CATEGORY_KEYS.has(
    normalizeSlug(typeof value === 'object' ? value?.slug || value?.name : value)
  )
}

export function findLiveCategory(categories = [], requestedSlug = '') {
  const bySlug = new Map(
    categories.map(category => [normalizeSlug(category.slug || category.name), category])
  )
  const key = normalizeSlug(requestedSlug)
  return (STOREFRONT_CATEGORY_ALIASES[key] || [key])
    .map(alias => bySlug.get(normalizeSlug(alias)))
    .find(Boolean)
}

export function resolveMediaUrl(value) {
  if (!value) return ''
  if (/^(https?:|data:|blob:)/i.test(value)) return value
  try {
    const origin = API_BASE ? new URL(API_BASE, window.location.origin).origin : window.location.origin
    return new URL(value, `${origin}/`).href
  } catch {
    return value
  }
}

export function getCategoryImage(category = {}) {
  const image = category.image_url || category.image || category.icon_url || category.icon
  return typeof image === 'object'
    ? resolveMediaUrl(image?.image_url || image?.url || image?.file)
    : resolveMediaUrl(image)
}

function asAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount) && amount >= 0 ? amount : null
}

export function getProductPrice(product = {}) {
  const variantPrices = (Array.isArray(product.variants) ? product.variants : [])
    .filter(variant => variant?.is_active !== false && variant?.is_available !== false)
    .map(variant => asAmount(variant?.discounted_price ?? variant?.price))
    .filter(price => price !== null)
  const directPrice = [
    product.offer_info?.discounted_price,
    product.normalized_price,
    product.base_price,
    product.product_price,
    product.price,
  ].map(asAmount).find(price => price !== null)
  return directPrice ?? (variantPrices.length ? Math.min(...variantPrices) : 0)
}

export function formatAmount(value) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(value) || 0)
}

export function getRecommendedDiscount(mrp) {
  const amount = Number(mrp)
  if (!Number.isFinite(amount) || amount <= 0) return 0
  if (amount <= 500) return 5
  if (amount <= 1000) return 10
  return 15
}

export function getSuggestedSellingPrice(mrp) {
  const amount = Number(mrp)
  const discount = getRecommendedDiscount(amount)
  if (!discount) return ''
  return (amount * (1 - discount / 100)).toFixed(2)
}

export function getProductMrp(product = {}) {
  const price = getProductPrice(product)
  const directMrp = asAmount(product.mrp ?? product.original_price)
  if (directMrp !== null && directMrp > price) return directMrp

  const matchingVariant = (Array.isArray(product.variants) ? product.variants : [])
    .filter(variant => variant?.is_active !== false)
    .map(variant => ({ price: asAmount(variant.price), mrp: asAmount(variant.mrp) }))
    .filter(variant => variant.price !== null && variant.mrp !== null && variant.mrp > variant.price)
    .sort((a, b) => a.price - b.price)[0]
  return matchingVariant?.mrp || price
}

export function getDiscountPercent(price, mrp) {
  const sellingPrice = Number(price)
  const retailPrice = Number(mrp)
  if (!Number.isFinite(sellingPrice) || !Number.isFinite(retailPrice) || retailPrice <= sellingPrice) return 0
  return Math.round(((retailPrice - sellingPrice) / retailPrice) * 100)
}

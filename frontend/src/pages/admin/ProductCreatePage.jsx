import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { get, post, extractList } from '../../api/client'
import { useToast } from '../../context/ToastContext'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Spinner from '../../components/ui/Spinner'
import ImageCropperModal from '../../components/ui/ImageCropperModal'
import { formatPrice } from '../../utils/formatters'
import { getRecommendedDiscount, getSuggestedSellingPrice } from '../../utils/catalogPresentation'

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

function getApiError(data, fallback = 'Unable to create product') {
  if (typeof data === 'string') return data.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || fallback
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.error) return data.detail || data.error

  const fieldErrors = Object.entries(data).flatMap(([field, messages]) => {
    const values = Array.isArray(messages) ? messages : [messages]
    return values.filter(Boolean).map(message => `${field.replaceAll('_', ' ')}: ${message}`)
  })
  return fieldErrors.join('; ') || fallback
}

export default function ProductCreatePage() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [saving, setSaving] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)
  const [slugError, setSlugError] = useState('')
  const [suggestedSlug, setSuggestedSlug] = useState('')
  const [form, setForm] = useState({
    name: '', slug: '', description: '', base_price: '', wholesale_price: '', mrp: '', category: '', unit_label: '', newImages: [],     is_active: true, is_available: true, is_featured: false,
    variants: [],
  })
  const { showToast } = useToast()

  useEffect(() => {
    get('/catalog/categories/').then(r => { if (r.ok) setCategories(extractList(r.data)) }).catch(() => showToast({ title: 'Error', message: 'Failed to load categories', type: 'error' }))
  }, [])

  const [cropModal, setCropModal] = useState(null)

  async function validateSlug(value) {
    const candidate = slugify(value)
    if (!candidate) {
      setSlugError('Enter a product name or a valid slug.')
      setSuggestedSlug('')
      return false
    }

    const existing = await get(`/catalog/products/${encodeURIComponent(candidate)}/`)
    if (!existing.ok) {
      setSlugError('')
      setSuggestedSlug('')
      return true
    }

    const productsResponse = await get('/catalog/products/', { all: '1' })
    const usedSlugs = new Set(
      productsResponse.ok
        ? extractList(productsResponse.data).map(product => product.slug)
        : [candidate],
    )
    let suffix = 2
    while (usedSlugs.has(`${candidate}-${suffix}`)) suffix += 1
    const suggestion = `${candidate}-${suffix}`
    setSlugError(`The slug “${candidate}” is already used by another product.`)
    setSuggestedSlug(suggestion)
    return false
  }

  function handleCropModalSave({ objectPosition, positions }) {
    if (!cropModal) return
    const { key } = cropModal
    const idx = parseInt(key.replace('new-', ''), 10)
    const cardPos = positions?.['Product Card'] || objectPosition
    setForm(prev => ({
      ...prev,
      newImages: prev.newImages.map((img, i) =>
        i === idx ? { ...img, is_homepage_banner: true, object_position: objectPosition, card_object_position: cardPos } : img
      ),
    }))
    setCropModal(null)
  }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.name.trim()) {
      showToast({ title: 'Name required', message: 'Enter a product name.', type: 'error' })
      return
    }
    if (!form.category) {
      showToast({ title: 'Category required', message: 'Select a category before creating the product.', type: 'error' })
      return
    }
    if (!form.base_price || Number(form.base_price) < 0) {
      showToast({ title: 'Price required', message: 'Enter a valid base price.', type: 'error' })
      return
    }
    const productSlug = slugify(form.slug || form.name)
    if (!(await validateSlug(productSlug))) {
      showToast({
        title: 'Choose a unique slug',
        message: 'Use the suggested slug shown below the Slug field, then create the product again.',
        type: 'error',
      })
      return
    }
    const oversizedImage = form.newImages.find(({ file }) => file.size > 10 * 1024 * 1024)
    if (oversizedImage) {
      showToast({ title: 'Image too large', message: `${oversizedImage.file.name} is larger than 10 MB.`, type: 'error' })
      return
    }
    setSaving(true)
    const payload = new FormData()
    payload.append('name', form.name)
    payload.append('slug', productSlug)
    payload.append('description', form.description)
    payload.append('base_price', String(parseFloat(form.base_price || 0)))
    payload.append('wholesale_price', form.wholesale_price)
    if (form.mrp) payload.append('mrp', String(parseFloat(form.mrp)))
    payload.append('category', form.category)
    payload.append('unit_label', form.unit_label)
    payload.append('is_active', form.is_active ? 'true' : 'false')
    payload.append('is_available', form.is_available ? 'true' : 'false')
    payload.append('is_featured', form.is_featured ? 'true' : 'false')
    payload.append('new_image_banners', JSON.stringify(form.newImages.map(img => !!img.is_homepage_banner)))
    payload.append('new_image_positions', JSON.stringify(form.newImages.map(img => img.object_position || '50% 50%')))
    payload.append('new_card_positions', JSON.stringify(form.newImages.map(img => img.card_object_position || '50% 50%')))
    if (form.newImages.length > 0) form.newImages.forEach(item => payload.append('images', item.file))

    const res = await post('/catalog/products/', payload)
    if (res.ok) {
      // Create variants after product is successfully created
      if (form.variants.length > 0 && res.data?.slug) {
        for (const v of form.variants) {
          if (v.name && v.price) {
            const varRes = await post('/catalog/product-variants/', {
              product: res.data.id,
              name: v.name,
              sku: v.sku || '',
              price: parseFloat(v.price || 0),
              mrp: v.mrp ? parseFloat(v.mrp) : null,
              stock: parseInt(v.stock || 0, 10),
            })
            if (!varRes.ok) {
              const errData = varRes.data
              const msg = errData?.detail || errData?.error || (errData?.non_field_errors?.join('; ')) || Object.values(errData || {}).find(v => Array.isArray(v))?.join('; ') || `Failed to create variant "${v.name}"`
              showToast({ title: 'Variant Error', message: msg, type: 'error' })
              setSaving(false)
              return
            }
          }
        }
      }
      showToast({ title: 'Created', message: 'Product created successfully', type: 'success' })
      navigate('/admin/products')
    } else {
      showToast({ title: 'Product not created', message: getApiError(res.data), type: 'error' })
    }
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-eco-900 via-primary-700 to-gold-600 text-white p-6 lg:p-8 shadow-glow border border-transparent">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.12),transparent_35%),radial-gradient(circle_at_bottom_left,rgba(255,244,210,0.14),transparent_30%)]" />
        <div className="relative flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-white/80 mb-2">Catalog Management</p>
            <h1 className="font-display text-4xl md:text-5xl">Add Product</h1>
          </div>
          <Button className="bg-white text-eco-900 hover:bg-gray-100" onClick={() => navigate('/admin/products')}>Back to products</Button>
        </div>
      </section>

      <form onSubmit={handleSave} className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <div className="space-y-4">
              <Input
                label="Name"
                value={form.name}
                onChange={e => {
                  const name = e.target.value
                  setForm(prev => ({
                    ...prev,
                    name,
                    slug: slugTouched ? prev.slug : slugify(name),
                  }))
                  setSlugError('')
                  setSuggestedSlug('')
                }}
                required
              />
              <div>
                <Input
                  label="Slug"
                  value={form.slug}
                  onChange={e => {
                    setSlugTouched(true)
                    setForm({ ...form, slug: slugify(e.target.value) })
                    setSlugError('')
                    setSuggestedSlug('')
                  }}
                  onBlur={e => validateSlug(e.target.value || form.name)}
                  error={slugError}
                  placeholder="Generated from the product name"
                />
                {suggestedSlug && (
                  <button
                    type="button"
                    className="mt-1 text-xs font-semibold text-emerald-700 underline decoration-dotted underline-offset-2 hover:text-emerald-900"
                    onClick={() => {
                      setForm(prev => ({ ...prev, slug: suggestedSlug }))
                      setSlugTouched(true)
                      setSlugError('')
                      setSuggestedSlug('')
                    }}
                  >
                    Use available slug: {suggestedSlug}
                  </button>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea rows={6} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-gray-300 resize-y min-h-[120px]" placeholder="Enter product description..." />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Base Price" type="number" min="0" step="0.01" value={form.base_price} onChange={e => setForm({ ...form, base_price: e.target.value })} required />
                <Input label="Wholesale Price (optional)" type="number" min="0" step="0.01" value={form.wholesale_price} onChange={e => setForm({ ...form, wholesale_price: e.target.value })} />
                <Input label="Genuine MRP" type="number" min="0" step="0.01" value={form.mrp} onChange={e => setForm({ ...form, mrp: e.target.value })} placeholder="Printed/manufacturer MRP" />
                <Input label="Unit Label" value={form.unit_label} onChange={e => setForm({ ...form, unit_label: e.target.value })} placeholder="e.g. per piece, per pack, per kg" />
              </div>
              {Number(form.mrp) > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                  <p className="text-xs font-semibold text-emerald-900">
                    Recommended tier: {getRecommendedDiscount(form.mrp)}% off · Suggested selling price {formatPrice(getSuggestedSellingPrice(form.mrp))}
                  </p>
                  <button type="button" onClick={() => setForm({ ...form, base_price: getSuggestedSellingPrice(form.mrp) })} className="rounded-full bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800">
                    Apply suggestion
                  </button>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-eco-800">Category</label>
                <select required className="w-full px-4 py-3 rounded-xl border" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                  <option value="">Select category</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
          </Card>

          <Card>
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.25em] text-primary-600">Media</p>
              <Input type="file" multiple accept="image/*" onChange={e => {
                const files = Array.from(e.target.files || [])
                const validFiles = files.filter(file => file.size <= 10 * 1024 * 1024)
                if (validFiles.length !== files.length) {
                  showToast({ title: 'Image too large', message: 'Each product image must be 10 MB or smaller.', type: 'error' })
                }
                setForm(prev => ({ ...prev, newImages: [ ...prev.newImages, ...validFiles.map(file => ({ file, preview: URL.createObjectURL(file), is_homepage_banner: false })) ] }))
                e.target.value = ''
              }} />
              <p className="text-[10px] text-gray-400">Max 10MB per image</p>

              {form.newImages.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {form.newImages.map((image, index) => (
                    <div key={index} className="space-y-2">
                      <div className="relative overflow-hidden rounded-lg border bg-white">
                          <img src={image.preview} className="h-32 w-full object-cover" />
                        {image.is_homepage_banner ? (
                          <div className="absolute inset-x-2 bottom-2 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setCropModal({ key: `new-${index}`, imageUrl: image.preview, objectPosition: image.object_position, cardObjectPosition: image.card_object_position })
                              }}
                              className="flex-1 flex items-center gap-1.5 rounded-full bg-primary-500/90 px-3 py-1.5 text-[10px] font-semibold text-white shadow-sm hover:bg-primary-600 transition-colors"
                            >
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                              Edit Crop
                            </button>
                            <button
                              type="button"
                              onClick={() => setForm(prev => ({ ...prev, newImages: prev.newImages.map((img, i) => i === index ? { ...img, is_homepage_banner: false } : img) }))}
                              className="flex-shrink-0 flex items-center justify-center w-7 h-7 rounded-full bg-red-400/80 text-white shadow-sm hover:bg-red-500 transition-colors"
                              title="Remove as homepage ad"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCropModal({ key: `new-${index}`, imageUrl: image.preview, objectPosition: image.object_position, cardObjectPosition: image.card_object_position })}
                            className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded-full bg-white/92 px-3 py-1.5 text-[10px] font-semibold text-eco-800 shadow-sm hover:bg-white transition-colors"
                          >
                            <svg className="w-3 h-3 text-primary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                            Set as Homepage Ad
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <Card>
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.25em] text-primary-600">Variants</p>
              <p className="text-xs text-gray-500 -mt-2">Add size/quantity options (e.g., 250ml, 500ml, 1L)</p>

              {form.variants.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wider text-gray-500">
                        <th className="pb-2 pr-2 font-medium">Name</th>
                        <th className="pb-2 pr-2 font-medium">SKU</th>
                        <th className="pb-2 pr-2 font-medium">Price (₹)</th>
                        <th className="pb-2 pr-2 font-medium">MRP (₹)</th>
                        <th className="pb-2 pr-2 font-medium">Stock</th>
                        <th className="pb-2 font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {form.variants.map((v, i) => (
                        <tr key={i} className="border-b border-gray-100">
                          <td className="py-1.5 pr-2">
                            <input
                              type="text"
                              value={v.name}
                              onChange={e => {
                                const variants = [...form.variants]
                                variants[i] = { ...variants[i], name: e.target.value }
                                setForm({ ...form, variants })
                              }}
                              className="w-full px-2 py-1 text-sm rounded border border-gray-300"
                              placeholder="e.g. 250ml"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="text"
                              value={v.sku}
                              onChange={e => {
                                const variants = [...form.variants]
                                variants[i] = { ...variants[i], sku: e.target.value }
                                setForm({ ...form, variants })
                              }}
                              className="w-full px-2 py-1 text-sm rounded border border-gray-300"
                              placeholder="SKU"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              value={v.price}
                              onChange={e => {
                                const variants = [...form.variants]
                                variants[i] = { ...variants[i], price: e.target.value }
                                setForm({ ...form, variants })
                              }}
                              className="w-full px-2 py-1 text-sm rounded border border-gray-300"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              value={v.mrp || ''}
                              onChange={e => {
                                const variants = [...form.variants]
                                variants[i] = { ...variants[i], mrp: e.target.value }
                                setForm({ ...form, variants })
                              }}
                              className="w-full px-2 py-1 text-sm rounded border border-gray-300"
                              min="0"
                              step="0.01"
                              placeholder="Genuine MRP"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              value={v.stock}
                              onChange={e => {
                                const variants = [...form.variants]
                                variants[i] = { ...variants[i], stock: e.target.value }
                                setForm({ ...form, variants })
                              }}
                              className="w-full px-2 py-1 text-sm rounded border border-gray-300"
                              min="0"
                              placeholder="0"
                            />
                          </td>
                          <td className="py-1.5">
                            <button
                              type="button"
                              onClick={() => setForm({ ...form, variants: form.variants.filter((_, idx) => idx !== i) })}
                              className="text-red-500 hover:text-red-700 text-sm font-medium"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={() => setForm({ ...form, variants: [...form.variants, { name: '', sku: '', price: '', mrp: '', stock: '' }] })}
              >
                <svg className="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Variant
              </Button>
            </div>
          </Card>
        </div>

        <div>
          <Card className="p-6">
            <div className="space-y-3">
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-primary-600">Status</p>
                <h3 className="mt-1 text-base font-semibold text-eco-900">Visibility</h3>
              </div>
              <label className="flex items-center gap-3"><input type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} /> Active</label>
              <label className="flex items-center gap-3"><input type="checkbox" checked={form.is_available} onChange={e => setForm({ ...form, is_available: e.target.checked })} /> Available</label>
              <label className="flex items-center gap-3"><input type="checkbox" checked={form.is_featured} onChange={e => setForm({ ...form, is_featured: e.target.checked })} /> Featured</label>

              <Button type="submit" className="w-full mt-4" disabled={saving}>{saving ? 'Saving...' : 'Create Product'}</Button>
            </div>
          </Card>
        </div>
      </form>
      {cropModal && (
        <ImageCropperModal
          isOpen={!!cropModal}
          onClose={() => setCropModal(null)}
          onSave={handleCropModalSave}
          imageUrl={cropModal.imageUrl}
          aspectRatio={1.4}
          cropContexts={[
            { label: 'Product Card', ratio: 1 },
            { label: 'Homepage Banner', ratio: 1.4 },
          ]}
          initialPositions={{
              'Homepage Banner': cropModal.objectPosition || '50% 50%',
              'Product Card': cropModal.cardObjectPosition || '50% 50%',
            }}
          title="Position Image"
        />
      )}
    </div>
  )
}

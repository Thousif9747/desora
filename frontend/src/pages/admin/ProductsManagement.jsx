import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Cropper from 'react-easy-crop'
import { get, post, patch, del, extractList } from '../../api/client'
import { useToast } from '../../context/ToastContext'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import { formatPrice } from '../../utils/formatters'
import 'react-easy-crop/react-easy-crop.css'

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

export default function ProductsManagement() {
  const navigate = useNavigate()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [imageCrops, setImageCrops] = useState({}) // key -> { crop: {x,y}, zoom }
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [productToDelete, setProductToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState({
    name: '',
    slug: '',
    description: '',
    base_price: '',
    category: '',
    unit_label: '',
    existingImages: [],
    newImages: [],
    is_active: false,
    is_available: false,
    is_featured: false,
  })
  const { showToast } = useToast()

  // ── Quick Variant Manager state ──
  const [variantModal, setVariantModal] = useState(null) // { product, variants: [] }
  const [variantRows, setVariantRows] = useState([])
  const [variantSaving, setVariantSaving] = useState(false)

  function openVariantModal(product) {
    // Fetch existing variants for the product
    get(`/catalog/products/${product.slug}/variants/`).then(res => {
      const existing = res.ok ? (res.data.results || res.data || []) : []
      setVariantRows(existing.map(v => ({ id: v.id, name: v.name, sku: v.sku, price: String(v.price), stock: String(v.stock), _new: false })))
      setVariantModal(product)
    })
  }

  function closeVariantModal() {
    setVariantModal(null)
    setVariantRows([])
  }

  function addVariantRow() {
    setVariantRows(prev => [...prev, { id: null, name: '', sku: '', price: '', stock: '', _new: true }])
  }

  function removeVariantRow(index) {
    setVariantRows(prev => prev.filter((_, i) => i !== index))
  }

  function updateVariantRow(index, field, value) {
    setVariantRows(prev => prev.map((r, i) => i === index ? { ...r, [field]: value } : r))
  }

  // Extract readable error message from backend API error responses
  function getVariantError(data) {
    if (!data) return 'Failed to save variants'
    if (typeof data === 'string') return data
    if (data.detail) return data.detail
    if (data.error) return data.error
    if (data.non_field_errors?.length) return data.non_field_errors.join('; ')
    // Django field-level errors: { field_name: ["message"] }
    const fieldErrors = Object.values(data).filter(v => Array.isArray(v)).flat()
    if (fieldErrors.length) return fieldErrors.join('; ')
    return 'Failed to save variants'
  }

  async function saveVariants() {
    if (!variantModal) return
    setVariantSaving(true)
    try {
      for (const row of variantRows) {
        const payload = {
          product: variantModal.id,
          name: row.name,
          sku: row.sku || '',
          price: parseFloat(row.price || 0),
          stock: parseInt(row.stock || 0, 10),
        }
        let res
        if (row.id && !row._new) {
          // Update existing
          res = await patch(`/catalog/product-variants/${row.id}/`, payload)
        } else if (row.name && row.price) {
          // Create new
          res = await post('/catalog/product-variants/', payload)
        }
        if (res && !res.ok) {
          showToast({ title: 'Error', message: getVariantError(res.data), type: 'error' })
          setVariantSaving(false)
          return
        }
      }
      showToast({ title: 'Saved', message: 'Variants updated successfully', type: 'success' })
      closeVariantModal()
    } catch (err) {
      showToast({ title: 'Error', message: err?.message || 'Failed to save variants', type: 'error' })
    }
    setVariantSaving(false)
  }

  useEffect(() => {
    Promise.all([get('/catalog/products/', { all: 1 }), get('/catalog/categories/')])
      .then(([productsRes, categoriesRes]) => {
        if (productsRes.ok) setProducts(extractList(productsRes.data))
        if (categoriesRes.ok) setCategories(extractList(categoriesRes.data))
      })
      .catch(() => showToast({ title: 'Error', message: 'Failed to load products', type: 'error' }))
      .finally(() => setLoading(false))
  }, [])

  function openCreate() {
    // Navigate to dedicated product creation page
    navigate('/admin/products/new')
  }

  function openEdit(product) {
    navigate(`/admin/products/${product.slug}/edit`)
  }

  function handleDeleteClick(product) {
    setProductToDelete(product)
    setShowDeleteModal(true)
  }

  async function handleDeleteConfirm() {
    if (!productToDelete) return
    setDeleting(true)
    try {
      const res = await del(`/catalog/products/${productToDelete.slug}/`)
      if (res.ok) {
        setProducts(prev => prev.filter(p => p.id !== productToDelete.id))
        showToast({ title: 'Deleted', message: 'Product deleted successfully', type: 'success' })
      } else {
        showToast({ title: 'Error', message: res.data?.detail || res.data?.error || 'Something went wrong', type: 'error' })
      }
    } catch (err) {
      showToast({ title: 'Error', message: 'Something went wrong', type: 'error' })
    }
    setDeleting(false)
    setShowDeleteModal(false)
    setProductToDelete(null)
  }

  function toggleExistingImageBanner(imageId, checked) {
    setForm(prev => ({
      ...prev,
      existingImages: prev.existingImages.map(img =>
        img.id === imageId ? { ...img, is_homepage_banner: checked } : img
      ),
    }))
  }

  function toggleNewImageBanner(index, checked) {
    setForm(prev => ({
      ...prev,
      newImages: prev.newImages.map((img, i) =>
        i === index ? { ...img, is_homepage_banner: checked } : img
      ),
    }))
  }

  /* ── react-easy-crop handlers for banner images ── */
  const onBannerCropComplete = useCallback((key) => (croppedArea) => {
    const cx = Math.round(croppedArea.x + croppedArea.width / 2)
    const cy = Math.round(croppedArea.y + croppedArea.height / 2)
    const objPos = `${Math.max(0, Math.min(100, cx))}% ${Math.max(0, Math.min(100, cy))}%`
    // Store object_position on the image state
    setForm(prev => {
      // Determine if it's existing or new
      if (key.startsWith('existing-')) {
        const id = key.replace('existing-', '')
        return {
          ...prev,
          existingImages: prev.existingImages.map(img =>
            img.id === id ? { ...img, object_position: objPos } : img
          ),
        }
      }
      if (key.startsWith('new-')) {
        const idx = parseInt(key.replace('new-', ''), 10)
        return {
          ...prev,
          newImages: prev.newImages.map((img, i) =>
            i === idx ? { ...img, object_position: objPos } : img
          ),
        }
      }
      return prev
    })
  }, [])

  function handleCropChange(key, newCrop) {
    setImageCrops(prev => ({
      ...prev,
      [key]: { ...(prev[key] || { zoom: 1 }), crop: newCrop },
    }))
  }

  function handleZoomChange(key, newZoom) {
    setImageCrops(prev => ({
      ...prev,
      [key]: { ...(prev[key] || { crop: { x: 0, y: 0 } }), zoom: newZoom },
    }))
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    const payload = new FormData()
    payload.append('name', form.name)
    payload.append('slug', slugify(form.slug || form.name))
    payload.append('description', form.description)
    payload.append('base_price', String(parseFloat(form.base_price)))
    payload.append('category', form.category)
    payload.append('unit_label', form.unit_label)
    payload.append('is_active', form.is_active ? 'true' : 'false')
    payload.append('is_available', form.is_available ? 'true' : 'false')
    payload.append('is_featured', form.is_featured ? 'true' : 'false')
    payload.append('existing_image_state', JSON.stringify(form.existingImages))
    payload.append('new_image_banners', JSON.stringify(form.newImages.map(img => !!img.is_homepage_banner)))
    payload.append('new_image_positions', JSON.stringify(form.newImages.map(img => img.object_position || '50% 50%')))
    if (form.newImages.length > 0) {
      form.newImages.forEach((item, index) => {
        payload.append('images', item.file)
      })
    }
    let res
    if (editing) {
      res = await patch(`/catalog/products/${editing.slug}/`, payload)
    } else {
      res = await post('/catalog/products/', payload)
    }
    if (res.ok) {
      get('/catalog/products/', { all: 1 }).then(r => {
        if (r.ok) setProducts(extractList(r.data))
      })
      setModalOpen(false)
      showToast({ title: editing ? 'Updated' : 'Created', message: `Product ${editing ? 'updated' : 'created'} successfully`, type: 'success' })
    } else {
      showToast({ title: 'Error', message: res.data?.detail || res.data?.error || 'Something went wrong', type: 'error' })
    }
    setSaving(false)
  }

  if (loading) return <Spinner />

  return (
    <div className="space-y-8 animate-fade-in">
      {/* ── Header ── */}
      <motion.section 
        initial={{ opacity: 0, y: -20 }} 
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-eco-900 via-primary-700 to-gold-600 text-white p-8 lg:p-10 shadow-glow"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.1),transparent_40%)]" />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-gold-400 animate-pulse" />
              <p className="text-[10px] uppercase tracking-[0.3em] text-gold-200 font-bold">Catalog Management</p>
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight">Product Inventory</h1>
            <p className="mt-4 text-primary-100 text-lg opacity-80 font-medium">
              Manage spice products, pricing, and catalog visibility.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3">
            <button 
              onClick={openCreate} 
              className="group relative px-8 py-4 bg-gold-500 hover:bg-gold-400 text-eco-950 font-black text-sm rounded-2xl transition-all hover:scale-105 active:scale-95 shadow-lg overflow-hidden"
            >
              <span className="relative z-10 flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
                Add New Product
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
            </button>
          </div>
        </div>
      </motion.section>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="p-6 rounded-[2rem] bg-white border border-beige-200 shadow-sm group hover:shadow-md transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary-50 flex items-center justify-center text-primary-600">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-eco-500 font-bold mb-1">Total Catalog</p>
              <p className="text-3xl font-display font-black text-eco-900 tracking-tight">{products.length} Items</p>
            </div>
          </div>
        </div>
        <div className="p-6 rounded-[2rem] bg-white border border-beige-200 shadow-sm group hover:shadow-md transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gold-50 flex items-center justify-center text-gold-600">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-eco-500 font-bold mb-1">Categories</p>
              <p className="text-3xl font-display font-black text-eco-900 tracking-tight">{categories.length} Types</p>
            </div>
          </div>
        </div>
        <div className="p-6 rounded-[2rem] bg-white border border-beige-200 shadow-sm group hover:shadow-md transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-eco-500 font-bold mb-1">Market Status</p>
              <p className="text-3xl font-display font-black text-eco-900 tracking-tight">Live</p>
            </div>
          </div>
        </div>
      </div>

      {products.length > 0 ? (
        <div className="glass-strong rounded-[2.5rem] border border-beige-200/60 shadow-glass overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-beige-50/50 text-eco-500 uppercase tracking-[0.2em] text-[10px] font-bold border-b border-beige-200/60">
                  <th className="px-8 py-6">Product Image</th>
                  <th className="px-4 py-6">Product Details</th>
                  <th className="px-4 py-6">Pricing & Unit</th>
                  <th className="px-4 py-6">Availability</th>
                  <th className="px-4 py-6">Market Status</th>
                  <th className="px-8 py-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige-100">
                {products.filter(Boolean).map((product, i) => (
                  <motion.tr 
                    key={product.id} 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="group hover:bg-primary-50/30 transition-all duration-300"
                  >
                    <td className="px-8 py-5">
                      <div className="relative w-20 h-20 rounded-[1.5rem] overflow-hidden bg-white border border-beige-200 shadow-sm group-hover:scale-105 transition-transform duration-500">
                        <img
                          src={product.image_url || '/placeholder.png'}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                        {product.is_featured && (
                          <div className="absolute top-1 right-1">
                            <span className="flex h-3 w-3 rounded-full bg-gold-400 shadow-glow-gold border-2 border-white" />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-5">
                      <div className="flex flex-col">
                        <span className="text-base font-display font-bold text-eco-900 group-hover:text-primary-700 transition-colors leading-tight">{product.name}</span>
                        <span className="text-[10px] font-bold text-eco-400 uppercase tracking-widest mt-1">ID: {product.slug}</span>
                      </div>
                    </td>
                    <td className="px-4 py-5">
                      <div className="flex flex-col">
                        <span className="text-lg font-black text-primary-700">{formatPrice(product?.base_price)}</span>
                        <span className="text-xs font-bold text-eco-500 mt-0.5">per {product.unit_label || 'Unit'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-5">
                      <div className="flex flex-col">
                        <span className={`text-sm font-bold ${product.stock > 10 ? 'text-eco-700' : 'text-amber-600'}`}>
                          {product.stock ?? 0} in stock
                        </span>
                        <span className="text-[10px] text-eco-400 font-bold uppercase tracking-tighter mt-0.5">Inventory Level</span>
                      </div>
                    </td>
                    <td className="px-4 py-5">
                      <div className="flex flex-wrap gap-2">
                        <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${product.is_active ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-red-50 text-red-700 border-red-100'}`}>
                          {product.is_active ? 'Active' : 'Inactive'}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${product.is_available ? 'bg-sky-50 text-sky-700 border-sky-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                          {product.is_available ? 'In Store' : 'Hidden'}
                        </span>
                      </div>
                    </td>
                    <td className="px-8 py-5">
                      <div className="flex items-center justify-end gap-3">
                        <button 
                          onClick={() => openVariantModal(product)}
                          className="p-2.5 rounded-xl bg-white border border-beige-200 text-eco-600 hover:text-primary-600 hover:bg-primary-50 hover:border-primary-200 transition-all shadow-sm"
                          title="Manage Variants"
                        >
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" /></svg>
                        </button>
                        <button 
                          onClick={() => openEdit(product)}
                          className="p-2.5 rounded-xl bg-white border border-beige-200 text-eco-600 hover:text-primary-600 hover:bg-primary-50 hover:border-primary-200 transition-all shadow-sm"
                          title="Edit Product"
                        >
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                        </button>
                        <button 
                          onClick={() => handleDeleteClick(product)}
                          className="p-2.5 rounded-xl bg-white border border-beige-200 text-red-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-all shadow-sm"
                          title="Delete Product"
                        >
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState emoji="🌱" title="Your catalog is empty" description="Add your first Desora spice product.">
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button onClick={openCreate} className="bg-primary-600 text-white hover:bg-primary-700 shadow-glow px-10 py-6 rounded-2xl text-lg font-bold">Start Listing Products</Button>
          </div>
        </EmptyState>
      )}

      {/* Product create/edit moved to dedicated pages */}

      <Modal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title="Delete Product">
        <div className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete Product</h3>
          <p className="text-sm text-gray-500 mb-4">
            Are you sure you want to delete <strong>{productToDelete?.name}</strong>? This action cannot be undone.
          </p>
          <div className="flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => setShowDeleteModal(false)}>Cancel</Button>
            <Button onClick={handleDeleteConfirm} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ── Quick Variant Manager Modal ── */}
      <Modal isOpen={!!variantModal} onClose={closeVariantModal} title={`Variants — ${variantModal?.name || ''}`}>
        {variantModal && (
          <div className="space-y-4">
            <p className="text-xs text-gray-500">Add size/quantity options (e.g., 250ml, 500ml, 1L) with different pricing.</p>

            {variantRows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wider text-gray-500">
                      <th className="pb-2 pr-2 font-medium">Name</th>
                      <th className="pb-2 pr-2 font-medium">SKU</th>
                      <th className="pb-2 pr-2 font-medium">Price (₹)</th>
                      <th className="pb-2 pr-2 font-medium">Stock</th>
                      <th className="pb-2 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variantRows.map((v, i) => (
                      <tr key={v.id || `new-${i}`} className="border-b border-gray-100">
                        <td className="py-1.5 pr-2">
                          <input
                            type="text"
                            value={v.name}
                            onChange={e => updateVariantRow(i, 'name', e.target.value)}
                            className="w-full px-2 py-1 text-sm rounded border border-gray-300"
                            placeholder="e.g. 250ml"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="text"
                            value={v.sku}
                            onChange={e => updateVariantRow(i, 'sku', e.target.value)}
                            className="w-full px-2 py-1 text-sm rounded border border-gray-300"
                            placeholder="SKU"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="number"
                            value={v.price}
                            onChange={e => updateVariantRow(i, 'price', e.target.value)}
                            className="w-full px-2 py-1 text-sm rounded border border-gray-300"
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="number"
                            value={v.stock}
                            onChange={e => updateVariantRow(i, 'stock', e.target.value)}
                            className="w-full px-2 py-1 text-sm rounded border border-gray-300"
                            min="0"
                            placeholder="0"
                          />
                        </td>
                        <td className="py-1.5">
                          <button
                            type="button"
                            onClick={() => removeVariantRow(i)}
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
            ) : (
              <p className="text-sm text-gray-400 italic py-4 text-center">No variants yet. Click "Add Variant" to create one.</p>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={addVariantRow}>
                <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Variant
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={closeVariantModal}>Cancel</Button>
                <Button size="sm" onClick={saveVariants} disabled={variantSaving}>
                  {variantSaving ? 'Saving...' : 'Save Variants'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

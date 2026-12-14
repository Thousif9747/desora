import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { get, post, patch, del, extractList } from '../../api/client'
import { useToast } from '../../context/ToastContext'
import ImageCropFrame from '../../components/ui/ImageCropFrame'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

export default function CategoriesManagement() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: '', slug: '', description: '', image: null, is_active: true })
  const [editingId, setEditingId] = useState(null)
  const [editingSlug, setEditingSlug] = useState(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [categoryToDelete, setCategoryToDelete] = useState(null)
  const [preview, setPreview] = useState(null)
  const { showToast } = useToast()

  // Crop state
  const [rawImageUrl, setRawImageUrl] = useState(null)
  const cropDataRef = useRef(null)

  async function getCroppedImg(imageSrc, pixelCrop) {
    const createImage = (url) =>
      new Promise((resolve, reject) => {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => resolve(img)
        img.onerror = (e) => reject(e)
        img.src = url
      })
    const image = await createImage(imageSrc)
    const canvas = document.createElement('canvas')
    canvas.width = pixelCrop.width
    canvas.height = pixelCrop.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height, 0, 0, pixelCrop.width, pixelCrop.height)
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92))
  }

  async function handleApplyCrop() {
    if (!rawImageUrl || !cropDataRef.current?.pixels) return
    const blob = await getCroppedImg(rawImageUrl, cropDataRef.current.pixels)
    const croppedFile = new File([blob], 'category-image.jpg', { type: 'image/jpeg' })
    setForm(prev => ({ ...prev, image: croppedFile }))
    setPreview(URL.createObjectURL(blob))
    setRawImageUrl(null)
    cropDataRef.current = null
  }

  useEffect(() => {
    get('/catalog/categories/?all=1')
      .then(res => {
        if (res.ok) setCategories(extractList(res.data))
      })
      .catch(() => showToast({ title: 'Error', message: 'Failed to load categories', type: 'error' }))
      .finally(() => setLoading(false))
  }, [])

  function handleNameChange(e) {
    const name = e.target.value
    if (!editingSlug) {
      setForm(prev => ({ ...prev, name, slug: slugify(name) }))
    } else {
      setForm(prev => ({ ...prev, name }))
    }
  }

  function handleEdit(category) {
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description || '',
      image: null,
      is_active: category.is_active,
    })
    setEditingId(category.id)
    setEditingSlug(category.slug)
    setPreview(category.image || null)
  }

  function handleCancelEdit() {
    setForm({ name: '', slug: '', description: '', image: null, is_active: true })
    setEditingId(null)
    setEditingSlug(null)
    setPreview(null)
    setRawImageUrl(null)
  }

  function handleDeleteClick(category) {
    setCategoryToDelete(category)
    setShowDeleteModal(true)
  }

  async function handleDeleteConfirm() {
    if (!categoryToDelete) return
    setSaving(true)
    try {
      const res = await del(`/catalog/categories/${categoryToDelete.slug}/`)
      if (res.ok) {
        setCategories(prev => prev.filter(c => c.id !== categoryToDelete.id))
        showToast({ title: 'Deleted', message: 'Category deleted successfully', type: 'success' })
      } else {
        showToast({ title: 'Error', message: res.data?.detail || res.data?.error || 'Something went wrong', type: 'error' })
      }
    } catch (err) {
      showToast({ title: 'Error', message: 'Something went wrong', type: 'error' })
    }
    setSaving(false)
    setShowDeleteModal(false)
    setCategoryToDelete(null)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)

    const formData = new FormData()
    formData.append('name', form.name)
    formData.append('slug', slugify(form.slug || form.name))
    formData.append('description', form.description)
    if (form.image) formData.append('image', form.image)
    formData.append('is_active', form.is_active)

    if (editingSlug) {
      const res = await patch(`/catalog/categories/${editingSlug}/`, formData)
      if (res.ok) {
        setCategories(prev => prev.map(c => c.id === editingId ? res.data : c))
        handleCancelEdit()
        showToast({ title: 'Updated', message: 'Category updated successfully', type: 'success' })
      } else {
        showToast({ title: 'Error', message: res.data?.detail || res.data?.error || 'Something went wrong', type: 'error' })
      }
    } else {
      const res = await post('/catalog/categories/', formData)
      if (res.ok) {
        setCategories(prev => [...prev, res.data])
        handleCancelEdit()
        showToast({ title: 'Created', message: 'Category created successfully', type: 'success' })
      } else {
        showToast({ title: 'Error', message: res.data?.detail || res.data?.error || 'Something went wrong', type: 'error' })
      }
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
              <p className="text-[10px] uppercase tracking-[0.3em] text-gold-200 font-bold">Catalog Organization</p>
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight">Product Categories</h1>
            <p className="mt-4 text-primary-100 text-lg opacity-80 font-medium">
              Organize your spice catalog by category.
            </p>
          </div>
        </div>
      </motion.section>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card className="p-6 rounded-[2rem] bg-white/90 border border-beige-200 shadow-card hover:shadow-card-hover transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary-50 flex items-center justify-center text-primary-600">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V6z" /></svg>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-eco-500 font-bold mb-1">Total Categories</p>
              <p className="text-3xl font-display font-black text-eco-900 tracking-tight">{categories.length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-6 rounded-[2rem] bg-white/90 border border-beige-200 shadow-card hover:shadow-card-hover transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gold-50 flex items-center justify-center text-gold-600">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-eco-500 font-bold mb-1">With Visuals</p>
              <p className="text-3xl font-display font-black text-eco-900 tracking-tight">{categories.filter(c => c.image_url).length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-6 rounded-[2rem] bg-white/90 border border-beige-200 shadow-card hover:shadow-card-hover transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-eco-500 font-bold mb-1">System Health</p>
              <p className="text-3xl font-display font-black text-emerald-600 tracking-tight">Active</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
        {/* ── Editor Form ── */}
        <div className="xl:col-span-1">
          <Card className="p-8 glass-strong border-beige-200/60 shadow-glass rounded-[2.5rem] sticky top-28">
            <div className="flex items-center justify-between mb-8">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-primary-600 font-black">Configuration</p>
                <h3 className="text-xl font-display font-bold text-eco-950 mt-1">{editingSlug ? 'Update Category' : 'Create Category'}</h3>
              </div>
              {editingSlug && (
                <button onClick={handleCancelEdit} className="text-[10px] font-bold uppercase tracking-widest text-red-500 hover:text-red-700 transition-colors">
                  Cancel Edit
                </button>
              )}
            </div>
            <form onSubmit={handleSubmit} className="space-y-6">
              <Input
                label="Display Name"
                name="name"
                value={form.name}
                onChange={handleNameChange}
                required
                className="rounded-2xl border-beige-200 focus:ring-primary-500/20"
              />
              <Input
                label="URL Slug"
                name="slug"
                value={form.slug}
                onChange={e => setForm(prev => ({ ...prev, slug: e.target.value }))}
                required
                className="rounded-2xl border-beige-200 focus:ring-primary-500/20"
              />
              <div className="space-y-2">
                <label className="block text-[10px] uppercase tracking-[0.2em] text-eco-500 font-bold ml-1">Description</label>
                <textarea
                  name="description"
                  rows={4}
                  value={form.description}
                  onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-4 py-3 rounded-2xl border border-beige-200 bg-white/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all resize-none"
                  placeholder="Describe this category's importance to farmers..."
                />
              </div>
              
              <div className="space-y-2">
                <label className="block text-[10px] uppercase tracking-[0.2em] text-eco-500 font-bold ml-1">Visual Identity</label>
                <div className="group relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={e => {
                      const file = e.target.files?.[0]
                      if (file) {
                        setRawImageUrl(URL.createObjectURL(file))
                        setForm(prev => ({ ...prev, image: file }))
                        cropDataRef.current = null
                      }
                    }}
                    className="w-full text-[11px] text-eco-600 file:mr-4 file:py-3 file:px-6 file:rounded-xl file:border-0 file:text-[11px] file:font-black file:uppercase file:tracking-widest file:bg-primary-600 file:text-white hover:file:bg-primary-700 file:transition-all cursor-pointer"
                  />
                </div>
                
                {rawImageUrl && (
                  <div className="mt-6 p-4 rounded-[2rem] bg-primary-50 border border-primary-100 animate-slide-up">
                    <div className="flex items-center justify-between mb-4 px-2">
                      <p className="text-xs font-bold text-primary-700">Perfect your visual</p>
                      <button type="button" onClick={() => setRawImageUrl(null)} className="text-[10px] font-bold text-red-500 uppercase">Discard</button>
                    </div>
                    <ImageCropFrame
                      key={rawImageUrl}
                      src={rawImageUrl}
                      aspect={2.1}
                      onChange={data => { cropDataRef.current = data }}
                    />
                    <div className="mt-4 flex gap-3">
                      <button
                        type="button"
                        onClick={handleApplyCrop}
                        className="flex-1 py-3 rounded-xl bg-primary-600 text-white text-[11px] font-black uppercase tracking-widest shadow-glow hover:bg-primary-700 transition-all"
                      >
                        Confirm Crop
                      </button>
                    </div>
                  </div>
                )}

                {preview && !rawImageUrl && (
                  <div className="mt-4 relative group">
                    <div className="w-full h-32 rounded-[2rem] overflow-hidden border-2 border-primary-100 shadow-sm">
                      <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                    {editingSlug && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await post(`/catalog/categories/${editingSlug}/remove-image/`, {})
                          if (res.ok) {
                            setPreview(null)
                            setForm(prev => ({ ...prev, image: null }))
                            const refreshed = await get('/catalog/categories/?all=1')
                            if (refreshed.ok) setCategories(extractList(refreshed.data))
                            showToast({ title: 'Removed', message: 'Visual identity removed', type: 'success' })
                          }
                        }}
                        className="absolute -top-2 -right-2 p-2 rounded-full bg-red-500 text-white shadow-lg hover:bg-red-600 transition-all opacity-0 group-hover:opacity-100"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-beige-50/50 border border-beige-100">
                <span className="text-sm font-bold text-eco-800">Visibility Status</span>
                <button
                  type="button"
                  onClick={() => setForm(prev => ({ ...prev, is_active: !prev.is_active }))}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-all duration-300 ${
                    form.is_active ? 'bg-emerald-500 shadow-glow' : 'bg-gray-300'
                  }`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-300 ${form.is_active ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>

              <button 
                type="submit" 
                disabled={saving}
                className="w-full py-4 rounded-2xl bg-primary-700 hover:bg-primary-800 text-white font-black text-sm uppercase tracking-widest transition-all hover:scale-[1.02] active:scale-95 shadow-lg disabled:opacity-50 disabled:scale-100"
              >
                {saving ? 'Synchronizing...' : editingSlug ? 'Update Category' : 'Establish Category'}
              </button>
            </form>
          </Card>
        </div>

        {/* ── Table View ── */}
        <div className="xl:col-span-2">
          {categories.length > 0 ? (
            <div className="rounded-[2.5rem] border border-beige-200/60 bg-white/90 shadow-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-beige-50/80 text-eco-500 uppercase tracking-[0.2em] text-[10px] font-bold border-b border-beige-200/60">
                      <th className="px-8 py-6">Visual</th>
                      <th className="px-4 py-6">Category Detail</th>
                      <th className="px-4 py-6">Status</th>
                      <th className="px-8 py-6 text-right">Operations</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-beige-100">
                    {categories.map((category, i) => (
                      <motion.tr 
                        key={category.id} 
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className={`group hover:bg-primary-50/30 transition-all duration-300 ${editingId === category.id ? 'bg-primary-50/50' : ''}`}
                      >
                        <td className="px-8 py-5">
                          <div className="w-20 h-12 rounded-xl overflow-hidden bg-white border border-beige-200 shadow-sm group-hover:scale-105 transition-transform duration-500">
                            {category.image_url ? (
                              <img src={category.image_url} alt={category.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-beige-50 text-eco-400 font-display font-bold">
                                {category.name.charAt(0)}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-5">
                          <div className="flex flex-col">
                            <span className="text-base font-display font-bold text-eco-900 group-hover:text-primary-700 transition-colors">{category.name}</span>
                            <span className="text-[10px] font-bold text-eco-400 uppercase tracking-widest mt-1 truncate max-w-[200px]">{category.description || 'No description provided'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-5">
                          <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${category.is_active ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-red-50 text-red-700 border-red-100'}`}>
                            {category.is_active ? 'Public' : 'Hidden'}
                          </span>
                        </td>
                        <td className="px-8 py-5">
                          <div className="flex items-center justify-end gap-3">
                            <button 
                              onClick={() => handleEdit(category)}
                              className="p-2.5 rounded-xl bg-white border border-beige-200 text-eco-600 hover:text-primary-600 hover:bg-primary-50 hover:border-primary-200 transition-all shadow-sm"
                              title="Edit Category"
                            >
                              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                            </button>
                            <button 
                              onClick={() => handleDeleteClick(category)}
                              className="p-2.5 rounded-xl bg-white border border-beige-200 text-red-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-all shadow-sm"
                              title="Delete Category"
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
            <div className="h-full flex items-center justify-center p-12 glass-strong rounded-[2.5rem] border border-beige-200/60">
              <EmptyState emoji="📂" title="Category list empty" description="Build the foundation of your marketplace by creating your first category." />
            </div>
          )}
        </div>
      </div>
      <Modal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title="Delete Category">
        <div className="p-8 glass-strong rounded-[2.5rem]">
          <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center text-red-500 mb-6">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </div>
          <h3 className="text-2xl font-display font-bold text-eco-950 mb-2">Delete Category?</h3>
          <p className="text-eco-500 font-medium mb-8">
            Are you sure you want to remove <span className="text-primary-700 font-bold">"{categoryToDelete?.name}"</span>? This will affect product organization and cannot be reversed.
          </p>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setShowDeleteModal(false)}
              className="flex-1 py-4 rounded-2xl bg-beige-100 text-eco-700 font-bold text-sm hover:bg-beige-200 transition-all"
            >
              Keep Category
            </button>
            <button 
              onClick={handleDeleteConfirm} 
              disabled={saving}
              className="flex-1 py-4 rounded-2xl bg-red-500 text-white font-bold text-sm hover:bg-red-600 transition-all shadow-lg shadow-red-200"
            >
              {saving ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

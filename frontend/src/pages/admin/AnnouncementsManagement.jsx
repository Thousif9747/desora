import { useEffect, useState } from 'react'
import { CheckCircle2, ExternalLink, Eye, EyeOff, Megaphone, Pencil, Trash2 } from 'lucide-react'
import { get, post, patch, del, extractList } from '../../api/client'
import { useToast } from '../../context/ToastContext'
import Button from '../../components/ui/Button'
import { AdminPageHeader } from '../../components/admin/AdminSurface'

const emptyForm = { text: '', link_url: '', display_order: 0, is_active: true }
const actionClass = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-bold transition disabled:cursor-wait disabled:opacity-50'

export default function AnnouncementsManagement() {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [pendingId, setPendingId] = useState(null)
  const { showToast } = useToast()

  const errorToast = (message = 'Please try again.') => showToast({ title: 'Action failed', message, type: 'error' })
  const load = async () => {
    const res = await get('/announcements/admin/')
    if (res.ok) setItems(extractList(res.data))
    else errorToast(res.data?.detail || 'Announcements could not be loaded.')
  }
  useEffect(() => { load() }, [])

  const save = async e => {
    e.preventDefault()
    setSaving(true)
    const res = editing ? await patch(`/announcements/admin/${editing}/`, form) : await post('/announcements/admin/', form)
    setSaving(false)
    if (!res.ok) return errorToast(res.data?.detail || 'The announcement could not be saved.')
    setEditing(null); setForm(emptyForm); await load()
    showToast({ title: editing ? 'Announcement updated' : 'Announcement published', message: 'The storefront notice board is up to date.', type: 'success' })
  }
  const edit = item => {
    setEditing(item.id)
    setForm({ text: item.text, link_url: item.link_url || '', display_order: item.display_order, is_active: item.is_active })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const toggle = async item => {
    setPendingId(item.id)
    const res = await patch(`/announcements/admin/${item.id}/`, { is_active: !item.is_active })
    setPendingId(null)
    if (!res.ok) return errorToast(res.data?.detail || 'Status could not be changed.')
    await load()
    showToast({ title: item.is_active ? 'Announcement hidden' : 'Announcement enabled', message: 'Storefront visibility was updated.', type: 'success' })
  }
  const remove = async item => {
    if (!window.confirm('Permanently delete this announcement? This cannot be undone.')) return
    setPendingId(item.id)
    const res = await del(`/announcements/admin/${item.id}/`)
    setPendingId(null)
    if (!res.ok) return errorToast(res.data?.detail || 'Announcement could not be deleted.')
    await load()
    showToast({ title: 'Announcement deleted', message: 'The notice was removed permanently.', type: 'success' })
  }

  return <div>
    <AdminPageHeader eyebrow="Store communication" title="Announcements" description="Publish concise notices directly below the storefront hero." />
    <div className="mb-6 overflow-hidden rounded-2xl border border-amber-200 bg-[#fffaf0] shadow-[0_8px_28px_rgba(67,50,14,.06)]">
      <div className="flex items-center gap-3 border-b border-amber-200 bg-[#173524] px-5 py-4 text-white"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#D5A63E] text-[#173524]"><Megaphone size={20}/></span><div><h2 className="font-display text-xl font-semibold">{editing ? 'Edit notice' : 'Create a notice'}</h2><p className="text-xs text-emerald-100/75">Keep announcements short, specific, and useful.</p></div></div>
      <form onSubmit={save} className="grid gap-5 p-5">
        <label className="text-sm font-bold text-[#173524]">Announcement text <span className="font-normal text-stone-500">({form.text.length}/500)</span><textarea required maxLength={500} value={form.text} onChange={e => setForm({...form, text:e.target.value})} className="mt-2 min-h-28 w-full rounded-xl border border-stone-300 bg-white p-3 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" /></label>
        <div className="grid gap-4 md:grid-cols-[1fr_180px]"><label className="text-sm font-bold text-[#173524]">Optional link<input type="url" value={form.link_url} onChange={e => setForm({...form, link_url:e.target.value})} placeholder="https://…" className="mt-2 min-h-12 w-full rounded-xl border border-stone-300 bg-white p-3 font-normal outline-none focus:border-emerald-700" /></label><label className="text-sm font-bold text-[#173524]">Display order<input type="number" min="0" value={form.display_order} onChange={e => setForm({...form, display_order:Number(e.target.value)})} className="mt-2 min-h-12 w-full rounded-xl border border-stone-300 bg-white p-3 font-normal outline-none focus:border-emerald-700" /></label></div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-bold text-[#173524]"><input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={form.is_active} onChange={e => setForm({...form, is_active:e.target.checked})} /> Show this notice on the storefront</label>
        <div className="flex flex-wrap gap-3"><Button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Update announcement' : 'Publish announcement'}</Button>{editing && <button type="button" onClick={() => {setEditing(null);setForm(emptyForm)}} className={`${actionClass} border-stone-300 bg-white text-stone-700`}>Cancel</button>}</div>
      </form>
    </div>
    <section aria-labelledby="notice-list-title" className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_8px_28px_rgba(26,61,31,.05)]">
      <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-amber-700">Notice board</p><h2 id="notice-list-title" className="font-display text-xl font-semibold text-[#173524]">Published announcements</h2></div><span className="rounded-lg bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-800">{items.length} total</span></div>
      {items.length ? items.map(item => {
        const pending = pendingId === item.id
        let host = ''
        try { host = item.link_url ? new URL(item.link_url).hostname : '' } catch {}
        return <article key={item.id} className="border-b border-stone-100 p-4 last:border-0 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1"><div className="mb-2 flex flex-wrap items-center gap-2"><span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold ${item.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-600'}`}>{item.is_active ? <CheckCircle2 size={13}/> : <EyeOff size={13}/>} {item.is_active ? 'Active' : 'Hidden'}</span><span className="text-xs font-medium text-stone-500">Display order {item.display_order}</span></div><p className="font-semibold leading-6 text-[#102019]">{item.text}</p>{host && <a href={item.link_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 break-all text-xs font-bold text-emerald-800 underline underline-offset-2"><ExternalLink size={13}/>{host}</a>}</div>
            <div className="flex flex-wrap gap-2 lg:justify-end"><button disabled={pending} onClick={() => edit(item)} className={`${actionClass} border-stone-300 bg-white text-[#173524]`}><Pencil size={15}/>Edit</button><button disabled={pending} onClick={() => toggle(item)} className={`${actionClass} border-amber-200 bg-amber-50 text-amber-900`}>{item.is_active ? <EyeOff size={15}/> : <Eye size={15}/>}{pending ? 'Working…' : item.is_active ? 'Hide' : 'Enable'}</button><button disabled={pending} onClick={() => remove(item)} className={`${actionClass} border-red-200 bg-red-50 text-red-700`}><Trash2 size={15}/>{pending ? 'Working…' : 'Delete'}</button></div>
          </div>
        </article>
      }) : <div className="p-10 text-center"><Megaphone className="mx-auto mb-3 text-amber-600"/><p className="font-semibold text-[#173524]">No announcements yet</p><p className="mt-1 text-sm text-stone-500">Create the first notice using the form above.</p></div>}
    </section>
  </div>
}

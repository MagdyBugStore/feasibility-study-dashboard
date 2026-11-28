import { useEffect, useState } from 'react'
import { api, KINDS } from './api'

const empty = { name: '', category: '', description: '', assets: [], components: [] }
const WEB_URL = import.meta.env.VITE_WEB_URL || ''

export default function ProductEditor({ id, cats, products, onSaved, onDeleted, onAuthError }) {
  const [form, setForm] = useState(id ? null : { ...empty, category: cats[0]?._id || '' })
  const [asset, setAsset] = useState('')
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    if (!id) return
    api(`/products/${id}`).then((p) =>
      setForm({ ...p, components: p.components.map((c) => ({ ...c, product: c.product || '' })) }),
    )
  }, [id])

  if (!form) return <p className="muted">بنحمّل المنتج…</p>

  const set = (k, v) => setForm({ ...form, [k]: v })
  const setComp = (i, patch) => set('components', form.components.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const sum = Math.round(form.components.reduce((s, c) => s + Number(c.percent || 0), 0) * 100) / 100
  const options = products.filter((p) => p._id !== id)

  const save = async () => {
    setMsg(null)
    const body = {
      ...form,
      components: form.components.map((c) => ({
        kind: c.kind,
        percent: Number(c.percent),
        ...(c.kind === 'product' ? { product: c.product } : { name: c.name }),
      })),
    }
    try {
      const saved = await api(id ? `/products/${id}` : '/products', { method: id ? 'PUT' : 'POST', body })
      setMsg({ ok: true, text: 'اتحفظ المنتج' })
      onSaved(saved)
    } catch (e) {
      setMsg({ ok: false, text: e.message })
      onAuthError(e)
    }
  }

  const remove = async () => {
    if (!window.confirm(`حذف "${form.name}" نهائيًا؟`)) return
    try { await api(`/products/${id}`, { method: 'DELETE' }); onDeleted() } catch (e) { setMsg({ ok: false, text: e.message }); onAuthError(e) }
  }

  const addAsset = (e) => {
    e.preventDefault()
    if (asset.trim()) { set('assets', [...form.assets, asset.trim()]); setAsset('') }
  }

  return (
    <div className="editor">
      <header className="editor-head">
        <h1>{id ? form.name || 'منتج' : 'منتج جديد'}</h1>
        <div className="actions">
          {id && WEB_URL && <a className="btn" href={`${WEB_URL}/products/${id}`} target="_blank" rel="noreferrer">عرض في الموقع</a>}
          {id && <button className="btn danger" onClick={remove}>حذف المنتج</button>}
          <button className="btn primary" onClick={save}>حفظ التعديلات</button>
        </div>
      </header>
      {msg && <p className={msg.ok ? 'ok' : 'error'}>{msg.text}</p>}

      <div className="fields">
        <label>الاسم<input value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
        <label>
          التصنيف
          <select value={form.category?._id || form.category} onChange={(e) => set('category', e.target.value)}>
            {cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </label>
        <label className="wide">الوصف<textarea rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} /></label>
      </div>

      <section className="block">
        <div className="block-head">
          <h2>المدخلات المباشرة</h2>
          <span className={`sum ${Math.abs(sum - 100) < 0.01 ? 'good' : 'bad'}`}>
            المجموع {sum}%{Math.abs(sum - 100) >= 0.01 && ` (باقي ${Math.round((100 - sum) * 100) / 100}%)`}
          </span>
        </div>
        <table className="comps">
          <thead>
            <tr><th>النوع</th><th>المدخل</th><th>النسبة من المنتج</th><th /></tr>
          </thead>
          <tbody>
            {form.components.map((c, i) => (
              <tr key={i} className={`k-${c.kind}`}>
                <td>
                  <select value={c.kind} onChange={(e) => setComp(i, { kind: e.target.value })}>
                    {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </td>
                <td>
                  {c.kind === 'product' ? (
                    <select value={c.product} onChange={(e) => setComp(i, { product: e.target.value })}>
                      <option value="">اختار منتج…</option>
                      {options.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                    </select>
                  ) : (
                    <input
                      value={c.name || ''}
                      placeholder={c.kind === 'labor' ? 'مثلاً: طبيب بيطري' : c.kind === 'energy' ? 'مثلاً: كهرباء' : 'اسم المدخل'}
                      onChange={(e) => setComp(i, { name: e.target.value })}
                    />
                  )}
                </td>
                <td>
                  <div className="pct">
                    <input type="number" min="0" max="100" step="0.1" value={c.percent} onChange={(e) => setComp(i, { percent: e.target.value })} />
                    <span>%</span>
                    {Number(c.percent) < 1 && c.percent !== '' && <em>مشتت</em>}
                  </div>
                </td>
                <td>
                  <button className="link danger" onClick={() => set('components', form.components.filter((_, j) => j !== i))}>إزالة</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="add-row">
          {Object.entries(KINDS).map(([k, v]) => (
            <button key={k} className="btn small" onClick={() => set('components', [...form.components, { kind: k, name: '', product: '', percent: '' }])}>
              + {v}
            </button>
          ))}
        </div>
        <p className="hint">
          أي مدخل أقل من 1% بيتحسب مشتت. "مدخل آخر" بنسبة 1% أو أكتر بيظهر في الموقع كـ"غير مُفصّل" لحد ما يتعمل له منتج بشجرته.
        </p>
      </section>

      <section className="block">
        <div className="block-head"><h2>الأصول اللازمة للإنتاج</h2></div>
        <ul className="chips">
          {form.assets.map((a, i) => (
            <li key={i}>
              {a}
              <button aria-label={`إزالة ${a}`} onClick={() => set('assets', form.assets.filter((_, j) => j !== i))}>×</button>
            </li>
          ))}
        </ul>
        <form className="inline" onSubmit={addAsset}>
          <input placeholder="مثلاً: بقرة حلوب" value={asset} onChange={(e) => setAsset(e.target.value)} />
          <button className="btn small">إضافة أصل</button>
        </form>
      </section>
    </div>
  )
}

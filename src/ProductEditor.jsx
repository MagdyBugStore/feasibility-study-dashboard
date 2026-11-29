import { useEffect, useState } from 'react'
import { api, WEB_URL, round, fmt, END_REASONS, imageUrl, uploadImage } from './api'

const empty = { name: '', category: '', unit: '', description: '', status: 'draft', incomplete: false, breakdownDate: '', estimate: true, breakdown: [], suggestions: [] }
const LEVELS = ['مرحلة', 'مجموعة', 'بند دقيق']
const levelName = (depth) => LEVELS[Math.min(depth, 2)]
const newNode = () => ({ name: '', spec: '', percent: '', children: [] })

// Immutable helpers on the nested tree, addressed by an index path.
const mapAt = (list, path, fn) =>
  path.length === 1
    ? fn(list, path[0])
    : list.map((n, i) => (i === path[0] ? { ...n, children: mapAt(n.children || [], path.slice(1), fn) } : n))
const updateNode = (tree, path, patch) => mapAt(tree, path, (l, i) => l.map((n, j) => (j === i ? { ...n, ...patch } : n)))
const removeNode = (tree, path) => mapAt(tree, path, (l, i) => l.filter((_, j) => j !== i))
const moveNode = (tree, path, to) =>
  mapAt(tree, path, (l, i) => {
    if (to < 0 || to >= l.length) return l
    const out = [...l]
    const [n] = out.splice(i, 1)
    out.splice(to, 0, n)
    return out
  })
const addChild = (tree, path) =>
  path.length ? updateNode(tree, path, { children: [...(getNode(tree, path).children || []), newNode()], leaf: false }) : [...tree, newNode()]
const getNode = (tree, path) => path.reduce((n, i, k) => (k === 0 ? tree[i] : n.children[i]), null)
const sumOf = (list) => round((list || []).reduce((s, n) => s + (Number(n.percent) || 0), 0), 4)

function SumBadge({ list }) {
  if (!list?.length) return null
  const sum = sumOf(list)
  const gap = round(sum - 100, 2)
  const ok = Math.abs(gap) <= 0.01
  return (
    <span className={`sum ${ok ? 'good' : 'bad'}`} title="مجموع البنود اللي تحته">
      {fmt(sum)}
      {!ok && (gap < 0 ? ` · باقي ${fmt(-gap)}` : ` · زيادة ${fmt(gap)}`)}
    </span>
  )
}

function NodeEditor({ node, path, depth, parentTotal, products, selfId, ops, drag }) {
  const [open, setOpen] = useState(depth < 2)
  const [details, setDetails] = useState(false)
  const kids = node.children || []
  const hasKids = kids.length > 0
  const total = (parentTotal * (Number(node.percent) || 0)) / 100
  const set = (patch) => ops.update(path, patch)
  const generic = !hasKids && !String(node.spec || '').trim()
  const key = path.join('.')
  const parentKey = path.slice(0, -1).join('.')

  return (
    <li
      className={`tnode depth-${Math.min(depth, 2)} ${drag.over === key ? 'drop' : ''}`}
      onDragOver={(e) => { if (drag.from && drag.from.parent === parentKey) { e.preventDefault(); e.stopPropagation(); drag.setOver(key) } }}
      onDrop={(e) => { e.stopPropagation(); if (drag.from && drag.from.parent === parentKey) ops.move(drag.from.path, path[path.length - 1]); drag.end() }}
    >
      <div className="trow">
        <span
          className="handle"
          draggable
          title="اسحب لتغيير الترتيب"
          onDragStart={(e) => { e.stopPropagation(); e.dataTransfer.effectAllowed = 'move'; drag.start({ path, parent: parentKey }) }}
          onDragEnd={drag.end}
        >⋮⋮</span>
        {hasKids ? (
          <button className="toggle" onClick={() => setOpen(!open)} aria-label={open ? 'اقفل' : 'افتح'}>{open ? '−' : '+'}</button>
        ) : <span className="toggle-pad" />}
        <span className="level">{levelName(depth)}</span>
        <input className="n-name" placeholder="الاسم الدقيق" value={node.name} onChange={(e) => set({ name: e.target.value })} />
        <input className="n-spec" placeholder="المواصفة / النوع" value={node.spec || ''} onChange={(e) => set({ spec: e.target.value })} />
        <span className="pct">
          <input type="number" min="0" max="100" step="0.1" value={node.percent} onChange={(e) => set({ percent: e.target.value })} aria-label="النسبة من الأب" />
          <span>%</span>
        </span>
        <span className="of-total" title="النسبة من سعر المنتج كله">{fmt(total)}</span>
        <span className="row-actions">
          <button className="link" onClick={() => ops.move(path, path[path.length - 1] - 1)} title="لفوق">↑</button>
          <button className="link" onClick={() => ops.move(path, path[path.length - 1] + 1)} title="لتحت">↓</button>
          <button className="link" onClick={() => setDetails(!details)}>{details ? 'إخفاء' : 'تفاصيل'}</button>
          {!node.leaf && <button className="link" onClick={() => { ops.add(path); setOpen(true) }}>+ تحته</button>}
          <button className="link danger" onClick={() => window.confirm(`حذف «${node.name || 'البند'}» وكل اللي تحته؟`) && ops.remove(path)}>حذف</button>
        </span>
      </div>
      <div className="tmeta">
        {hasKids && <SumBadge list={kids} />}
        {!hasKids && Number(node.percent) < 1 && node.percent !== '' && <span className="chip">مشتّت (أقل من 1%): نهاية تلقائية</span>}
        {!hasKids && !(Number(node.percent) < 1 && node.percent !== '') && (
          <label className={`reason-pick ${END_REASONS[node.endReason] ? '' : 'pending'}`}>
            نهاية الفرع:
            <select value={END_REASONS[node.endReason] ? node.endReason : ''} onChange={(e) => set({ endReason: e.target.value || undefined })}>
              <option value="">{node.linkedProduct ? 'له تفصيل منفصل' : 'لسه محتاج تفصيل (مش نهاية)'}</option>
              {Object.entries(END_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        )}
        {!hasKids && node.endReason === 'rent' && (
          <label className="reason-pick">
            الإهلاك على
            <input type="number" min="0" max="100" step="1" style={{ width: 64 }} value={node.lifeYears ?? ''} onChange={(e) => set({ lifeYears: e.target.value })} />
            سنة (فاضي = بقيمة الإيجار)
          </label>
        )}
        {node.estimate && <span className="chip est">تقديري</span>}
        {node.quantity !== undefined && node.quantity !== '' && node.quantity !== null && (
          <span className="chip">{node.quantity} {node.quantityUnit} لكل وحدة</span>
        )}
        {node.leaf && !String(node.spec || '').trim() && <span className="warn bad">بند دقيق من غير مواصفة: مش هيتحفظ</span>}
        {!node.leaf && generic && <span className="warn">اسم عام: اكتب النوع بالظبط في المواصفة (مثلًا «19% بروتين») أو قسّمه لبنود</span>}
      </div>
      {details && (
        <div className="tdetails">
          <label>الكمية لكل وحدة منتج<input type="number" min="0" step="any" value={node.quantity ?? ''} onChange={(e) => set({ quantity: e.target.value })} /></label>
          <label>وحدة الكمية<input placeholder="كجم، لتر، ك.و.س…" value={node.quantityUnit || ''} onChange={(e) => set({ quantityUnit: e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={!!node.estimate} onChange={(e) => set({ estimate: e.target.checked })} /> تقديري</label>
          <label className="check"><input type="checkbox" checked={!!node.leaf} disabled={hasKids} onChange={(e) => set({ leaf: e.target.checked })} /> بند دقيق (لازم مواصفة)</label>
          <label>رابط المصدر<input dir="ltr" placeholder="https://…" value={node.source?.url || ''} onChange={(e) => set({ source: { ...node.source, url: e.target.value } })} /></label>
          <label>اسم المصدر<input value={node.source?.title || ''} onChange={(e) => set({ source: { ...node.source, title: e.target.value } })} /></label>
          <label>تاريخ المصدر<input placeholder="2026-11" value={node.source?.date || ''} onChange={(e) => set({ source: { ...node.source, date: e.target.value } })} /></label>
          <label>ملاحظة<input value={node.source?.note || ''} onChange={(e) => set({ source: { ...node.source, note: e.target.value } })} /></label>
          <label className="wide">
            ربط بمنتج له شجرة توزيع (للتصفح بس، ما بيغيّرش الحساب)
            <select value={node.linkedProduct || ''} onChange={(e) => set({ linkedProduct: e.target.value || undefined })}>
              <option value="">من غير ربط</option>
              {products.filter((p) => p._id !== selfId).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
          </label>
        </div>
      )}
      {hasKids && open && (
        <ul>
          {kids.map((c, i) => (
            <NodeEditor key={i} node={c} path={[...path, i]} depth={depth + 1} parentTotal={total} products={products} selfId={selfId} ops={ops} drag={drag} />
          ))}
        </ul>
      )}
    </li>
  )
}

// Strip empty fields and convert numbers before sending.
const toBody = (nodes) =>
  nodes.map((n) => {
    const out = { name: n.name, percent: Number(n.percent) }
    if (String(n.spec || '').trim()) out.spec = n.spec
    if (n.quantity !== undefined && n.quantity !== null && n.quantity !== '') { out.quantity = Number(n.quantity); out.quantityUnit = n.quantityUnit }
    if (n.leaf) out.leaf = true
    if (n.estimate != null) out.estimate = !!n.estimate
    const src = Object.fromEntries(Object.entries(n.source || {}).filter(([, v]) => String(v || '').trim()))
    if (Object.keys(src).length) out.source = src
    if (n.linkedProduct) out.linkedProduct = n.linkedProduct
    if (n.children?.length) out.children = toBody(n.children)
    else if (END_REASONS[n.endReason]) {
      out.endReason = n.endReason
      if (n.endReason === 'rent' && n.lifeYears !== undefined && n.lifeYears !== null && n.lifeYears !== '') out.lifeYears = Number(n.lifeYears)
    }
    return out
  })

export default function ProductEditor({ id, cats, products, onSaved, onDeleted, onAuthError }) {
  const [form, setForm] = useState(id ? null : { ...empty, category: cats[0]?._id || '' })
  const [msg, setMsg] = useState(null)
  const [from, setFrom] = useState(null)
  const [over, setOver] = useState(null)

  useEffect(() => {
    if (!id) return
    api(`/products/${id}`).then((p) => setForm({ ...empty, ...p, category: p.category?._id || p.category }))
  }, [id])

  if (!form) return <p className="muted">بنحمّل المنتج…</p>

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setTree = (fn) => setForm((f) => ({ ...f, breakdown: fn(f.breakdown) }))
  const ops = {
    update: (path, patch) => setTree((t) => updateNode(t, path, patch)),
    remove: (path) => setTree((t) => removeNode(t, path)),
    move: (path, to) => setTree((t) => moveNode(t, path, to)),
    add: (path) => setTree((t) => addChild(t, path)),
  }
  const drag = { from, over, start: setFrom, setOver, end: () => { setFrom(null); setOver(null) } }

  const save = async (status) => {
    setMsg(null)
    const body = {
      ...form,
      status,
      breakdown: toBody(form.breakdown),
      suggestions: (form.suggestions || [])
        .filter((x) => String(x.title || '').trim())
        .map((x) => ({ title: x.title, ...(x.note ? { note: x.note } : {}), ...(x.linkedProduct ? { linkedProduct: x.linkedProduct } : {}) })),
    }
    try {
      const saved = await api(id ? `/products/${id}` : '/products', { method: id ? 'PUT' : 'POST', body })
      setMsg({ ok: true, text: status === 'published' ? 'اتنشر المنتج' : 'اتحفظ كمسودة' })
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

  return (
    <div className="editor">
      <header className="editor-head">
        <h1>{id ? form.name || 'منتج' : 'منتج جديد'}</h1>
        <div className="actions">
          {id && WEB_URL && <a className="btn" href={`${WEB_URL}/products/${id}`} target="_blank" rel="noreferrer">عرض في الموقع</a>}
          {id && <button className="btn danger" onClick={remove}>حذف المنتج</button>}
          <button className="btn" onClick={() => save('draft')}>حفظ كمسودة</button>
          <button className="btn primary" onClick={() => save('published')}>نشر</button>
        </div>
      </header>
      {form.reviewStatus === 'pending' && (
        <p className="review-note">
          مضاف من زائر عن طريق الـ API العام، وظاهر في الموقع بعلامة «لسه ما اتراجعش». راجع الشجرة والمصادر،
          وبعدين «نشر» للموافقة، أو «حذف المنتج» لو مش مناسب.
        </p>
      )}
      {msg && <p className={msg.ok ? 'ok' : 'error'}>{msg.text}</p>}

      <div className="fields">
        <label>الاسم<input value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
        <label>
          التصنيف
          <select value={form.category} onChange={(e) => set('category', e.target.value)}>
            {cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </label>
        <label>الوحدة<input placeholder="لتر، كيلو، رغيف…" value={form.unit} onChange={(e) => set('unit', e.target.value)} /></label>
        <label>تاريخ النسب<input placeholder="2026-11" value={form.breakdownDate || ''} onChange={(e) => set('breakdownDate', e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={!!form.incomplete} onChange={(e) => set('incomplete', e.target.checked)} /> غير مكتمل (يتنشر حتى لو مش متزن)</label>
        <label className="check"><input type="checkbox" checked={!!form.estimate} onChange={(e) => set('estimate', e.target.checked)} /> النسب تقديرية (افتراضي لكل البنود)</label>
        <label className="wide">الوصف<textarea rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} /></label>
        <div className="wide image-field">
          <div className="image-preview">{form.image ? <img src={imageUrl(form.image)} alt="" /> : <span className="muted">مفيش صورة</span>}</div>
          <div className="image-controls">
            <b>صورة المنتج</b>
            {id ? (
              <label className="btn small">
                رفع صورة
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (!f) return
                    setMsg({ ok: true, text: 'بنرفع الصورة…' })
                    try {
                      const image = await uploadImage(id, f)
                      set('image', image)
                      setMsg({ ok: true, text: 'الصورة اترفعت' })
                    } catch (err) {
                      setMsg({ ok: false, text: err.message })
                      onAuthError(err)
                    }
                  }}
                />
              </label>
            ) : (
              <span className="muted">احفظ المنتج الأول علشان ترفع صورة</span>
            )}
            <input dir="ltr" placeholder="أو حط رابط صورة https://…" value={form.image || ''} onChange={(e) => set('image', e.target.value)} />
            {form.image && <button className="link danger" onClick={() => set('image', '')}>شيل الصورة (بعد الحفظ)</button>}
            <div className="credit-row">
              <input placeholder="صاحب الصورة" value={form.imageCredit?.author || ''} onChange={(e) => set('imageCredit', { ...form.imageCredit, author: e.target.value })} />
              <input placeholder="الرخصة، مثلًا CC BY-SA 4.0" value={form.imageCredit?.license || ''} onChange={(e) => set('imageCredit', { ...form.imageCredit, license: e.target.value })} />
              <input dir="ltr" placeholder="رابط مصدر الصورة" value={form.imageCredit?.source || ''} onChange={(e) => set('imageCredit', { ...form.imageCredit, source: e.target.value })} />
            </div>
          </div>
        </div>
      </div>

      <section className="block">
        <div className="block-head">
          <h2>توزيع سعر {form.unit ? `الـ${form.unit}` : 'المنتج'} (100%)</h2>
          <SumBadge list={form.breakdown} />
        </div>
        <div className="tree-cols"><span>النسبة من الأب</span><span>من الكلي</span></div>
        <ul className="tree-edit" onDragLeave={() => setOver(null)}>
          {form.breakdown.map((n, i) => (
            <NodeEditor key={i} node={n} path={[i]} depth={0} parentTotal={100} products={products} selfId={id} ops={ops} drag={drag} />
          ))}
        </ul>
        <div className="add-row">
          <button className="btn small" onClick={() => ops.add([])}>+ مرحلة</button>
        </div>
        <p className="hint">
          كل مستوى لازم مجموعه 100% من الأب. تقدر تحفظ مسودة وهو مش متزن، لكن النشر محتاج اتزان أو علامة «غير مكتمل».
          البند الدقيق لازم يبقى محدد: «سماد يوريا 46.5% نيتروجين» مش «سماد».
        </p>
      </section>

      <section className="block">
        <div className="block-head"><h2>اقتراحات تشوفها (آخر الصفحة)</h2></div>
        <p className="hint">مواضيع ليها علاقة، تتكتب الأول وتتعمل بحث بعدين. لو الموضوع بقى ليه صفحة، اربطه بيها.</p>
        <ul className="sugg-edit">
          {(form.suggestions || []).map((x, i) => {
            const upd = (patch) => set('suggestions', form.suggestions.map((y, j) => (j === i ? { ...y, ...patch } : y)))
            return (
              <li key={i}>
                <input placeholder="العنوان، مثلًا: استصلاح أرض زراعية" value={x.title || ''} onChange={(e) => upd({ title: e.target.value })} />
                <input placeholder="سطر شرح قصير" value={x.note || ''} onChange={(e) => upd({ note: e.target.value })} />
                <select value={x.linkedProduct || ''} onChange={(e) => upd({ linkedProduct: e.target.value || undefined })}>
                  <option value="">قريبًا (لسه من غير صفحة)</option>
                  {products.filter((p) => p._id !== id).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                </select>
                <button className="link danger" onClick={() => set('suggestions', form.suggestions.filter((_, j) => j !== i))}>حذف</button>
              </li>
            )
          })}
        </ul>
        <button className="btn small" onClick={() => set('suggestions', [...(form.suggestions || []), { title: '' }])}>+ اقتراح</button>
      </section>
    </div>
  )
}

import { useState } from 'react'
import { api } from './api'

export default function Categories({ cats, filter, setFilter, reload, onAuthError }) {
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')

  const run = async (fn) => {
    setError('')
    try { await fn(); await reload() } catch (e) { setError(e.message); onAuthError(e) }
  }

  const add = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    run(async () => { await api('/categories', { method: 'POST', body: { name } }); setName('') })
  }

  return (
    <section className="cats">
      <div className="rail-head"><h2>التصنيفات</h2></div>
      <ul>
        <li>
          <button className={!filter ? 'active' : ''} onClick={() => setFilter('')}>الكل</button>
        </li>
        {cats.map((c) => (
          <li key={c._id}>
            {editing?._id === c._id ? (
              <form
                className="inline"
                onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/categories/${c._id}`, { method: 'PUT', body: { name: editing.name } }); setEditing(null) }) }}
              >
                <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} autoFocus />
                <button className="btn small">حفظ</button>
              </form>
            ) : (
              <div className="cat-row">
                <button className={filter === c._id ? 'active' : ''} onClick={() => setFilter(c._id)}>
                  {c.name} <small>{c.productCount}</small>
                </button>
                <button className="link" onClick={() => setEditing({ _id: c._id, name: c.name })}>تعديل</button>
                <button
                  className="link danger"
                  onClick={() => window.confirm(`حذف التصنيف "${c.name}"؟`) && run(() => api(`/categories/${c._id}`, { method: 'DELETE' }))}
                >
                  حذف
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <form className="inline" onSubmit={add}>
        <input placeholder="تصنيف جديد" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn small">إضافة</button>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  )
}

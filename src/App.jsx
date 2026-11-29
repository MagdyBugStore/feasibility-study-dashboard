import { useCallback, useEffect, useState } from 'react'
import { api, getToken, setToken } from './api'
import Categories from './Categories.jsx'
import ProductEditor from './ProductEditor.jsx'
import Visits from './Visits.jsx'
import SearchPerf from './SearchPerf.jsx'

function Login({ onDone }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    try {
      // The password gets a 30-day session token; the password itself is never stored.
      const { token } = await api('/auth/login', { method: 'POST', body: { password: value }, token: '' })
      setToken(token)
      onDone()
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <form className="login" onSubmit={submit}>
      <h1>لوحة التحكم</h1>
      <label>
        كلمة السر
        <input type="password" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn primary">دخول</button>
    </form>
  )
}

export default function App() {
  const [authed, setAuthed] = useState(!!getToken())
  const [cats, setCats] = useState([])
  const [products, setProducts] = useState([])
  const [selected, setSelected] = useState(null) // product id | 'new' | null
  const [filter, setFilter] = useState('')
  const [reviewOnly, setReviewOnly] = useState(false)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([api('/categories'), api('/products')])
      setCats(c)
      setProducts(p)
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => { if (authed) reload() }, [authed, reload])

  if (!authed) return <Login onDone={() => setAuthed(true)} />

  const onAuthError = (e) => {
    if (e.status === 401) { setToken(''); setAuthed(false) }
  }

  const pending = products.filter((p) => p.reviewStatus === 'pending')
  const visible = (reviewOnly ? pending : products).filter((p) => !filter || p.category?._id === filter)

  return (
    <div className="shell">
      <aside className="rail">
        <div className="brand">
          <b>توزيع سعر المنتج</b>
          <button className={`btn small ${selected === 'visits' ? 'primary' : ''}`} onClick={() => setSelected('visits')}>الزيارات</button>
          <button className={`btn small ${selected === 'search' ? 'primary' : ''}`} onClick={() => setSelected('search')}>أداء البحث</button>
          <button className="link" onClick={() => { setToken(''); setAuthed(false) }}>خروج</button>
        </div>

        <Categories cats={cats} filter={filter} setFilter={setFilter} reload={reload} onAuthError={onAuthError} />

        <div className="rail-head">
          <h2>المنتجات</h2>
          {pending.length > 0 && (
            <button className={`btn small review-btn ${reviewOnly ? 'on' : ''}`} onClick={() => setReviewOnly(!reviewOnly)}>
              {reviewOnly ? 'الكل' : `للمراجعة (${pending.length})`}
            </button>
          )}
          <button className="btn small" onClick={() => setSelected('new')}>منتج جديد</button>
        </div>
        <ul className="plist">
          {visible.map((p) => (
            <li key={p._id}>
              <button className={selected === p._id ? 'active' : ''} onClick={() => setSelected(p._id)}>
                <span>{p.name}</span>
                <small>
                  {p.reviewStatus === 'pending' ? 'للمراجعة' : p.status === 'published' ? (p.incomplete ? 'غير مكتمل' : 'منشور') : 'مسودة'}
                </small>
              </button>
            </li>
          ))}
          {!visible.length && <li className="muted empty">مفيش منتجات هنا. أضف منتج جديد.</li>}
        </ul>
      </aside>

      <main className="main">
        {error && <p className="error">{error}</p>}
        {selected === 'visits' ? (
          <Visits onAuthError={onAuthError} />
        ) : selected === 'search' ? (
          <SearchPerf onAuthError={onAuthError} />
        ) : selected ? (
          <ProductEditor
            key={selected}
            id={selected === 'new' ? null : selected}
            cats={cats}
            products={products}
            onSaved={(p) => { reload(); setSelected(p._id) }}
            onDeleted={() => { reload(); setSelected(null) }}
            onAuthError={onAuthError}
          />
        ) : (
          <div className="placeholder">
            <h1>اختار منتج من القائمة عشان تعدّل توزيع سعره</h1>
            <p className="muted">
              سعر المنتج كله 100%، متقسم على مراحل (إنتاج الخام، تصنيع، نقل، تعبئة، تسويق، هامش ربح)، وكل مرحلة على
              مجموعات، وتحتها البنود الدقيقة بمواصفتها. نسب بس، من غير أسعار.
            </p>
          </div>
        )}
      </main>
    </div>
  )
}

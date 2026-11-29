import { useEffect, useState } from 'react'
import { api } from './api'

// «أداء البحث»: Google Search Console + Bing Webmaster for feasibility.zad-shipping.com (last 28 days).
// The backend fetches and caches the data (6 hours); the keys never reach the browser.
const nf = new Intl.NumberFormat('ar-EG')
const nf1 = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 })
const pageName = (url) => {
  let p = url
  try { p = decodeURIComponent(new URL(url).pathname) } catch { /* keep as is */ }
  return p.startsWith('/منتج/') ? p.slice(6).replace(/-/g, ' ') : p === '/' ? 'الصفحة الرئيسية' : p
}
const when = (s) => (s ? new Date(s).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }) : '—')
const pos = (n) => (n ? nf1.format(n) : '—')

const SETUP = {
  google: (
    <ol>
      <li>من <b>Google Cloud Console</b> اعمل مشروع (أو استخدم واحد موجود) وفعّل <b>Google Search Console API</b>.</li>
      <li>IAM &larr; Service Accounts &larr; اعمل service account، وبعدين Keys &larr; Add key &larr; JSON ونزّل الملف.</li>
      <li>في <b>Search Console</b> &larr; الإعدادات &larr; المستخدمون والأذونات &larr; إضافة مستخدم: حط إيميل الـ service account (اللي آخره <span dir="ltr">iam.gserviceaccount.com</span>) بصلاحية «محدودة».</li>
      <li>ارفع ملف الـ JSON على السيرفر (مثلًا <code dir="ltr">/var/www/feasibility/secrets/gsc-service-account.json</code>) وحط مساره في <code dir="ltr">GSC_SA_KEY_FILE</code> في ملف <code>.env</code> بتاع الباك إند، وأعد تشغيل <code dir="ltr">feasibility-api</code>.</li>
    </ol>
  ),
  bing: (
    <ol>
      <li>من <b>Bing Webmaster Tools</b> &larr; الإعدادات (Settings) &larr; API access &larr; API Key &larr; Generate.</li>
      <li>حط المفتاح في <code dir="ltr">BING_API_KEY</code> في ملف <code>.env</code> بتاع الباك إند على السيرفر، وأعد تشغيل <code dir="ltr">feasibility-api</code>.</li>
    </ol>
  ),
}

function Table({ rows, keyName, label, render, empty }) {
  return (
    <table className="v-table">
      <thead><tr><th>{label}</th><th>نقرات</th><th>ظهور</th><th>نسبة النقر</th><th>متوسط الترتيب</th></tr></thead>
      <tbody>
        {rows.slice(0, 100).map((r) => (
          <tr key={r[keyName]}>
            <td>{render(r[keyName])}</td>
            <td>{nf.format(r.clicks)}</td><td>{nf.format(r.impressions)}</td>
            <td>{nf1.format(r.ctr)}%</td><td>{pos(r.position)}</td>
          </tr>
        ))}
        {!rows.length && <tr><td colSpan={5} className="muted">{empty}</td></tr>}
      </tbody>
    </table>
  )
}

function Source({ name, id, d }) {
  if (!d) return null
  if (!d.configured) {
    return (
      <section className="block sp-setup">
        <div className="block-head"><h2>{name}: لسه مش متوصّل</h2></div>
        <p className="muted">عشان الأرقام تظهر هنا:</p>
        {SETUP[id]}
      </section>
    )
  }
  if (d.error && !d.totals) {
    return (
      <section className="block">
        <div className="block-head"><h2>{name}</h2></div>
        <p className="error">مقدرناش نجيب البيانات: {d.error}</p>
        {id === 'google' && /403|permission/i.test(d.error) && (
          <p className="muted">غالبًا إيميل الـ service account لسه مش مضاف كمستخدم على الموقع في Search Console (الإعدادات &larr; المستخدمون والأذونات).</p>
        )}
        {id === 'bing' && /401|400|key/i.test(d.error) && <p className="muted">اتأكد إن BING_API_KEY مكتوب صح.</p>}
      </section>
    )
  }
  const t = d.totals
  return (
    <section className="block sp-source">
      <div className="block-head"><h2>{name}</h2>{d.range && <span className="muted" dir="ltr">{d.range.start} → {d.range.end}</span>}</div>
      {d.stale && <p className="error">آخر تحديث فشل ({d.error})، والأرقام دي من آخر مرة نجحت.</p>}
      <div className="v-cards">
        <div className="v-card"><span>نقرات</span><b>{nf.format(t.clicks)}</b></div>
        <div className="v-card"><span>مرات الظهور</span><b>{nf.format(t.impressions)}</b></div>
        <div className="v-card"><span>نسبة النقر (CTR)</span><b>{nf1.format(t.ctr)}%</b></div>
        <div className="v-card"><span>متوسط الترتيب</span><b>{pos(t.position)}</b></div>
      </div>

      <div className="sp-meta">
        {id === 'google' && d.index && (
          <div>
            <b>الصفحات المفهرسة: </b>
            {d.index.error ? <span className="error">{d.index.error}</span> : (
              <>
                {nf.format(d.index.indexed)} من {nf.format(d.index.total)} صفحة في خريطة الموقع
                <small className="muted"> (اتفحصت {when(d.index.checkedAt)})</small>
              </>
            )}
          </div>
        )}
        {id === 'bing' && d.index && (
          <div><b>صفحات في فهرس بينج: </b>{d.index.inIndex == null ? '—' : nf.format(d.index.inIndex)} <small className="muted">(للدومين كله، {d.index.date})</small></div>
        )}
        <div>
          <b>خريطة الموقع: </b>
          {d.sitemaps.length ? d.sitemaps.map((s) => (
            <span key={s.path} className="sp-sitemap">
              {id === 'google'
                ? <>{s.isPending ? 'لسه بتتقري' : 'اتقرت'}، {nf.format(s.submitted)} رابط، {s.errors ? `${nf.format(s.errors)} أخطاء` : 'من غير أخطاء'}{s.warnings ? `، ${nf.format(s.warnings)} تحذيرات` : ''} <small className="muted">(آخر قراءة {when(s.lastDownloaded)})</small></>
                : <>{s.status || '—'}{s.urls != null ? `، ${nf.format(s.urls)} رابط` : ''} <small className="muted">(آخر زحف {when(s.lastCrawled)})</small></>}
            </span>
          )) : <span className="muted">مش متسجلة هنا</span>}
        </div>
      </div>

      {d.daily?.length > 0 && (
        <div className="sp-daily">
          <div className="v-chart" role="img" aria-label="مرات الظهور كل يوم">
            {d.daily.map((x) => {
              const max = Math.max(1, ...d.daily.map((y) => y.impressions))
              return (
                <div key={x.day} className="v-day" title={`${x.day}\nظهور: ${x.impressions}\nنقرات: ${x.clicks}`}>
                  <div className="v-stack" style={{ height: `${(x.impressions / max) * 100}%` }}><i className="k-search" style={{ flexGrow: 1 }} /></div>
                </div>
              )
            })}
          </div>
          <div className="v-axis"><span>{d.daily[0].day}</span><span className="muted">مرات الظهور كل يوم</span><span>{d.daily.at(-1).day}</span></div>
        </div>
      )}

      <div className="v-two">
        <div>
          <h3>الصفحات</h3>
          <Table rows={d.pages} keyName="url" label="الصفحة" render={pageName} empty="لسه مفيش ظهور لأي صفحة" />
        </div>
        <div>
          <h3>كلمات البحث</h3>
          {id === 'bing' && <p className="muted small">بينج ما بيفصلش الكلمات حسب الصفحة، فدي للدومين كله.</p>}
          <Table rows={d.queries} keyName="query" label="كلمة البحث" render={(q) => q} empty="لسه مفيش كلمات بحث" />
        </div>
      </div>
    </section>
  )
}

export default function SearchPerf({ onAuthError }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const load = (refresh) => {
    setLoading(true)
    setError('')
    api(`/stats/search${refresh ? '?refresh=1' : ''}`)
      .then(setData)
      .catch((e) => { setError(e.message); onAuthError(e) })
      .finally(() => setLoading(false))
  }
  useEffect(() => { load(false) }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once on open

  return (
    <div className="visits search-perf">
      <header className="editor-head">
        <h1>أداء البحث</h1>
        <div className="actions">
          <button className="btn small" disabled={loading} onClick={() => load(true)}>{loading ? 'بنحمّل…' : 'تحديث'}</button>
        </div>
      </header>
      <p className="hint">
        آخر 28 يوم من Google Search Console و Bing Webmaster، لصفحات <span dir="ltr">feasibility.zad-shipping.com</span> بس.
        الأرقام بتتحدّث كل 6 ساعات (البيانات نفسها بتتأخر يوم أو اتنين عند جوجل وبينج).
        {data && <> آخر تحديث: {when(data.fetchedAt)}.</>}
      </p>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">بنحمّل الأرقام…</p>}
      {data && (
        <>
          <Source name="جوجل" id="google" d={data.google} />
          <Source name="بينج" id="bing" d={data.bing} />
        </>
      )}
    </div>
  )
}

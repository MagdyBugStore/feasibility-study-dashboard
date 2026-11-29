import { useEffect, useState } from 'react'
import { api } from './api'

// Visits page: people (from the site's beacon) vs AI bots, search engines and other bots (from the server log).
const KINDS = [
  ['human', 'ناس'],
  ['ai', 'بوتات ذكاء اصطناعي'],
  ['search', 'محركات بحث'],
  ['bot', 'بوتات تانية'],
]
const label = Object.fromEntries(KINDS)
const nf = new Intl.NumberFormat('ar-EG')
const pageName = (p) => (p.startsWith('/منتج/') ? p.slice(6).replace(/-/g, ' ') : p === '/' ? 'الصفحة الرئيسية' : p)

export default function Visits({ onAuthError }) {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setData(null)
    setError('')
    api(`/stats/visits?days=${days}`)
      .then(setData)
      .catch((e) => { setError(e.message); onAuthError(e) })
  }, [days]) // eslint-disable-line react-hooks/exhaustive-deps -- onAuthError is a new function every App render

  const max = data ? Math.max(1, ...data.series.map((d) => d.human + d.ai + d.search + d.bot)) : 1

  return (
    <div className="visits">
      <header className="editor-head">
        <h1>الزيارات</h1>
        <div className="actions">
          {[7, 30, 90].map((d) => (
            <button key={d} className={`btn small ${days === d ? 'primary' : ''}`} onClick={() => setDays(d)}>آخر {d} يوم</button>
          ))}
        </div>
      </header>
      <p className="hint">
        «ناس» = زوار بمتصفح حقيقي (بتتعد كل صفحة بيفتحوها). البوتات بتتعد من سجل السيرفر لأنها ما بتشغّلش JavaScript.
        مفيش أي IP بيتخزن: الزائر بيتعد بـ hash يومي.
      </p>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">بنحمّل الأرقام…</p>}
      {data && (
        <>
          <div className="v-cards">
            {KINDS.map(([k, l]) => (
              <div key={k} className={`v-card k-${k}`}>
                <span>{l}</span>
                <b>{nf.format(data.totals[k])}</b>
                <small>{k === 'human' ? `${nf.format(data.uniqueHumans)} زائر مختلف` : 'زيارة صفحة'}</small>
              </div>
            ))}
          </div>

          <section className="block">
            <div className="block-head"><h2>كل يوم</h2></div>
            <div className="v-chart" role="img" aria-label="الزيارات اليومية حسب النوع">
              {data.series.map((d) => (
                <div key={d.day} className="v-day" title={`${d.day}\n${KINDS.map(([k, l]) => `${l}: ${d[k]}`).join('\n')}`}>
                  <div className="v-stack" style={{ height: `${((d.human + d.ai + d.search + d.bot) / max) * 100}%` }}>
                    {KINDS.map(([k]) => d[k] > 0 && <i key={k} className={`k-${k}`} style={{ flexGrow: d[k] }} />)}
                  </div>
                </div>
              ))}
            </div>
            <div className="v-axis"><span>{data.series[0]?.day}</span><span>{data.series.at(-1)?.day}</span></div>
            <ul className="v-legend">{KINDS.map(([k, l]) => <li key={k}><i className={`k-${k}`} />{l}</li>)}</ul>
          </section>

          <section className="block">
            <div className="block-head"><h2>الصفحات</h2></div>
            <table className="v-table">
              <thead><tr><th>الصفحة</th>{KINDS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
              <tbody>
                {data.pages.map((p) => (
                  <tr key={p.path}><td>{pageName(p.path)}</td>{KINDS.map(([k]) => <td key={k}>{nf.format(p[k])}</td>)}</tr>
                ))}
                {!data.pages.length && <tr><td colSpan={5} className="muted">لسه مفيش زيارات</td></tr>}
              </tbody>
            </table>
          </section>

          <div className="v-two">
            <section className="block">
              <div className="block-head"><h2>البوتات</h2></div>
              <table className="v-table">
                <thead><tr><th>البوت</th><th>النوع</th><th>زيارات</th><th>آخر مرة</th></tr></thead>
                <tbody>
                  {data.agents.map((a) => (
                    <tr key={a.agent + a.kind}>
                      <td>{a.agent}</td><td><span className={`v-tag k-${a.kind}`}>{label[a.kind]}</span></td>
                      <td>{nf.format(a.n)}</td><td className="muted">{new Date(a.last).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</td>
                    </tr>
                  ))}
                  {!data.agents.length && <tr><td colSpan={4} className="muted">لسه مفيش بوتات</td></tr>}
                </tbody>
              </table>
            </section>
            <section className="block">
              <div className="block-head"><h2>الناس جاية منين</h2></div>
              <table className="v-table">
                <thead><tr><th>الموقع</th><th>زيارات</th></tr></thead>
                <tbody>
                  {data.referrers.map((r) => <tr key={r.host}><td dir="ltr">{r.host}</td><td>{nf.format(r.n)}</td></tr>)}
                  {!data.referrers.length && <tr><td colSpan={2} className="muted">مباشر أو من غير مصدر لسه</td></tr>}
                </tbody>
              </table>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

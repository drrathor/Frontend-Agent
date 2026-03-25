import { useState, useRef, useEffect } from 'react'
import axios from 'axios'
import {
  BarChart2, Send, Plus, Trash2, Copy, Eye, Hash,
  Clock, ChevronDown, Lock, FileText, Code2, AlertCircle,
  History, X
} from 'lucide-react'

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const METHOD_COLORS = {
  GET:    { text: 'text-emerald-400', bg: 'bg-emerald-500/10',  border: 'border-emerald-500/30',  dot: 'bg-emerald-400' },
  POST:   { text: 'text-blue-400',    bg: 'bg-blue-500/10',     border: 'border-blue-500/30',     dot: 'bg-blue-400'    },
  PUT:    { text: 'text-amber-400',   bg: 'bg-amber-500/10',    border: 'border-amber-500/30',    dot: 'bg-amber-400'   },
  PATCH:  { text: 'text-violet-400',  bg: 'bg-violet-500/10',   border: 'border-violet-500/30',   dot: 'bg-violet-400'  },
  DELETE: { text: 'text-rose-400',    bg: 'bg-rose-500/10',     border: 'border-rose-500/30',     dot: 'bg-rose-400'    },
}

const statusColor = s => {
  if (s >= 200 && s < 300) return { text: 'text-emerald-400', badge: 'bg-emerald-500/10 border-emerald-500/25' }
  if (s >= 300 && s < 400) return { text: 'text-blue-400',    badge: 'bg-blue-500/10 border-blue-500/25'    }
  if (s >= 400 && s < 500) return { text: 'text-amber-400',   badge: 'bg-amber-500/10 border-amber-500/25'  }
  if (s >= 500)             return { text: 'text-rose-400',    badge: 'bg-rose-500/10 border-rose-500/25'    }
  return { text: 'text-muted', badge: 'bg-slate-500/10 border-slate-500/20' }
}

const fmtBytes = b => {
  if (!b) return '0 B'
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / (1024 * 1024)).toFixed(1)} MB`
}

const getSize = data => { try { return new TextEncoder().encode(JSON.stringify(data)).length } catch { return 0 } }

/* ── Custom method dropdown ── */
function MethodDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef()
  const c = METHOD_COLORS[value]

  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition-all select-none
          ${c.text} ${c.bg} ${c.border}`}>
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${c.dot}`} />
        <span className="min-w-[46px]">{value}</span>
        <ChevronDown size={13} className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-full mt-1.5 left-0 z-50 rounded-xl border shadow-2xl overflow-hidden
          dark:bg-[#141424] dark:border-white/[0.1] bg-white border-black/[0.1] min-w-[140px]">
          {METHODS.map(m => {
            const mc = METHOD_COLORS[m]
            return (
              <button key={m} onClick={() => { onChange(m); setOpen(false) }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-bold text-left transition
                  hover:dark:bg-white/[0.06] hover:bg-slate-50
                  ${value === m ? 'dark:bg-white/[0.06] bg-slate-50' : ''} ${mc.text}`}>
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${mc.dot}`} />
                {m}
                {value === m && <span className="ml-auto text-[11px] opacity-50">✓</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ── Key-value row editor ── */
function KVEditor({ rows, onChange, pkh = 'Key', pvh = 'Value', toggle = false }) {
  const update = (i, f, v) => onChange(rows.map((r, idx) => idx === i ? { ...r, [f]: v } : r))
  const remove = i => onChange(rows.filter((_, idx) => idx !== i))
  const add = () => onChange([...rows, { key: '', value: '', enabled: true }])

  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={i} className={`flex gap-2 items-center ${toggle && !row.enabled ? 'opacity-40' : ''}`}>
          {toggle && (
            <button onClick={() => update(i, 'enabled', !row.enabled)}
              className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center transition-all
                ${row.enabled ? 'bg-violet-500 border-violet-500' : 'dark:border-white/20 border-black/20'}`}>
              {row.enabled && <span className="text-[8px] text-white font-bold leading-none">✓</span>}
            </button>
          )}
          <input value={row.key} onChange={e => update(i, 'key', e.target.value)} placeholder={pkh}
            className="flex-1 text-xs rounded-lg px-3 py-2 outline-none font-mono
              dark:bg-black/30 dark:border dark:border-white/[0.08] dark:text-slate-300 dark:placeholder-slate-600
              bg-slate-50 border border-black/[0.08] text-slate-700 placeholder-slate-400
              focus:ring-1 focus:ring-violet/30 transition" />
          <input value={row.value} onChange={e => update(i, 'value', e.target.value)} placeholder={pvh}
            className="flex-1 text-xs rounded-lg px-3 py-2 outline-none font-mono
              dark:bg-black/30 dark:border dark:border-white/[0.08] dark:text-slate-300 dark:placeholder-slate-600
              bg-slate-50 border border-black/[0.08] text-slate-700 placeholder-slate-400
              focus:ring-1 focus:ring-violet/30 transition" />
          <button onClick={() => remove(i)} className="p-1.5 rounded-lg text-rose-400 hover:bg-rose/[0.1] transition flex-shrink-0">
            <Trash2 size={12} />
          </button>
        </div>
      ))}
      <button onClick={add}
        className="flex items-center gap-1.5 text-xs font-semibold text-violet-400 hover:text-violet-300 transition mt-1">
        <Plus size={12} />Add Row
      </button>
    </div>
  )
}

/* ── Main component ── */
export default function ApiTesting() {
  const [method, setMethod]         = useState('GET')
  const [url, setUrl]               = useState('')
  const [params, setParams]         = useState([{ key: '', value: '', enabled: true }])
  const [headers, setHeaders]       = useState([{ key: 'Content-Type', value: 'application/json', enabled: true }])
  const [authType, setAuthType]     = useState('none')
  const [authVals, setAuthVals]     = useState({ token: '', keyName: 'X-API-Key', keyValue: '', username: '', password: '' })
  const [bodyType, setBodyType]     = useState('none')
  const [rawBody, setRawBody]       = useState('')
  const [formRows, setFormRows]     = useState([{ key: '', value: '', enabled: true }])
  const [loading, setLoading]       = useState(false)
  const [response, setResponse]     = useState(null)
  const [error, setError]           = useState('')
  const [reqTab, setReqTab]         = useState('params')
  const [resTab, setResTab]         = useState('body')
  const [copied, setCopied]         = useState('')
  const [showRaw, setShowRaw]       = useState(false)
  const [hist, setHist]             = useState([])
  const [showHist, setShowHist]     = useState(false)

  const buildUrl = () => {
    if (!url.trim()) return url
    const ep = params.filter(p => p.enabled && p.key)
    if (!ep.length) return url
    const qs = ep.map(p => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`).join('&')
    return url.includes('?') ? `${url}&${qs}` : `${url}?${qs}`
  }

  const send = async () => {
    if (!url.trim()) return
    setLoading(true); setError(''); setResponse(null)
    const t0 = Date.now()
    try {
      const hdrs = {}
      headers.filter(h => h.enabled && h.key).forEach(h => { hdrs[h.key] = h.value })

      if (authType === 'bearer' && authVals.token)
        hdrs['Authorization'] = `Bearer ${authVals.token}`
      else if (authType === 'apikey' && authVals.keyValue)
        hdrs[authVals.keyName || 'X-API-Key'] = authVals.keyValue
      else if (authType === 'basic' && authVals.username)
        hdrs['Authorization'] = `Basic ${btoa(`${authVals.username}:${authVals.password}`)}`

      const finalUrl = buildUrl()
      const opts = { method, url: `/api/proxy?url=${encodeURIComponent(finalUrl)}`, headers: hdrs }

      if (['POST', 'PUT', 'PATCH'].includes(method)) {
        if (bodyType === 'json' && rawBody) {
          try { opts.data = JSON.parse(rawBody) } catch { opts.data = rawBody }
        } else if (bodyType === 'form') {
          const fd = {}
          formRows.filter(r => r.enabled && r.key).forEach(r => { fd[r.key] = r.value })
          opts.data = new URLSearchParams(fd).toString()
          hdrs['Content-Type'] = 'application/x-www-form-urlencoded'
        } else if (bodyType === 'text' && rawBody) {
          opts.data = rawBody
          if (!hdrs['Content-Type']) hdrs['Content-Type'] = 'text/plain'
        }
      }

      const res = await axios(opts)
      const result = { status: res.status, statusText: res.statusText, data: res.data, headers: res.headers, time: Date.now() - t0, size: getSize(res.data) }
      setResponse(result)
      pushHist(finalUrl, result.status, result.time)
    } catch (e) {
      if (e.response) {
        const result = { status: e.response.status, statusText: e.response.statusText, data: e.response.data, headers: e.response.headers, time: Date.now() - t0, size: getSize(e.response.data) }
        setResponse(result)
        pushHist(buildUrl(), result.status, result.time)
      } else {
        setError(e.message)
      }
    } finally { setLoading(false) }
  }

  const pushHist = (u, status, time) =>
    setHist(h => [{ method, url: u, status, time, ts: Date.now() }, ...h.slice(0, 29)])

  const loadHist = item => { setMethod(item.method); setUrl(item.url.split('?')[0]); setShowHist(false) }

  const copy = (what = 'body') => {
    if (what === 'curl') {
      const hStr = headers.filter(h => h.enabled && h.key).map(h => `-H "${h.key}: ${h.value}"`).join(' ')
      const dStr = ['POST','PUT','PATCH'].includes(method) && rawBody ? `-d '${rawBody}'` : ''
      navigator.clipboard.writeText(`curl -X ${method} "${buildUrl()}" ${hStr} ${dStr}`.trim())
      setCopied('curl')
    } else {
      navigator.clipboard.writeText(showRaw ? String(response?.data) : fmt())
      setCopied('body')
    }
    setTimeout(() => setCopied(''), 2000)
  }

  const fmt = () => { try { return JSON.stringify(response?.data, null, 2) } catch { return String(response?.data) } }

  const sc = response ? statusColor(response.status) : null
  const activeParamCount = params.filter(p => p.enabled && p.key).length
  const activeHeaderCount = headers.filter(h => h.enabled && h.key).length

  return (
    <div className="max-w-full flex flex-col gap-4">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <BarChart2 size={20} className="text-emerald-400" />
            <h1 className="text-2xl font-black text-head tracking-tight">API Testing</h1>
          </div>
          <p className="text-sm text-muted">Test REST API endpoints directly — send requests and inspect responses</p>
        </div>
        <button onClick={() => setShowHist(h => !h)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition
            ${showHist
              ? 'dark:bg-white/[0.08] bg-black/[0.07] text-head dark:border-white/[0.1] border-black/[0.1]'
              : 'text-muted dark:border-white/[0.07] border-black/[0.07] hover:text-soft'}`}>
          <History size={13} />
          History
          {hist.length > 0 && (
            <span className="dark:bg-white/[0.12] bg-black/[0.08] rounded-full px-1.5 text-[10px] font-bold">{hist.length}</span>
          )}
        </button>
      </div>

      {/* URL bar */}
      <div className="rounded-2xl border p-3 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
        <div className="flex gap-2">
          <MethodDropdown value={method} onChange={setMethod} />
          <input
            value={url} onChange={e => setUrl(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && send()}
            placeholder="https://api.example.com/endpoint"
            className="flex-1 text-sm rounded-xl px-4 py-2.5 outline-none font-mono
              dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200 dark:placeholder-slate-600
              bg-slate-50 border border-black/[0.08] text-slate-800 placeholder-slate-400
              focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
          <button onClick={() => copy('curl')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap
              dark:bg-white/[0.05] dark:hover:bg-white/[0.09] dark:border dark:border-white/[0.08] dark:text-slate-300
              bg-black/[0.04] hover:bg-black/[0.07] border border-black/[0.08] text-slate-600">
            <Code2 size={13} />{copied === 'curl' ? 'Copied!' : 'cURL'}
          </button>
          <button onClick={send} disabled={loading || !url.trim()}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white transition-all
              bg-gradient-to-r from-emerald-500 to-teal-500
              shadow-[0_4px_16px_rgba(16,185,129,0.3)]
              hover:shadow-[0_6px_24px_rgba(16,185,129,0.45)] hover:-translate-y-0.5
              disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none">
            {loading
              ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              : <Send size={14} />}
            Send
          </button>
        </div>
      </div>

      <div className="flex gap-4">
        {/* History sidebar */}
        {showHist && (
          <div className="w-60 flex-shrink-0 rounded-2xl border overflow-hidden
            dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08] flex flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 border-b dark:border-white/[0.06] border-black/[0.06]">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Recent Requests</span>
              {hist.length > 0 && (
                <button onClick={() => setHist([])} className="text-[11px] text-rose-400 hover:text-rose-300 transition">Clear</button>
              )}
            </div>
            <div className="overflow-auto flex-1" style={{ maxHeight: 520 }}>
              {hist.length === 0 ? (
                <div className="text-center py-10 text-xs text-muted">No requests yet</div>
              ) : hist.map((item, i) => {
                const mc = METHOD_COLORS[item.method]
                const sc2 = statusColor(item.status)
                return (
                  <button key={i} onClick={() => loadHist(item)}
                    className="w-full flex flex-col gap-1 px-4 py-3 text-left border-b dark:border-white/[0.04] border-black/[0.04]
                      hover:dark:bg-white/[0.04] hover:bg-black/[0.03] transition">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold ${mc.text}`}>{item.method}</span>
                      <span className={`text-[10px] font-bold ${sc2.text}`}>{item.status}</span>
                      <span className="text-[10px] text-muted ml-auto">{item.time}ms</span>
                    </div>
                    <div className="text-[11px] text-soft truncate font-mono">{item.url}</div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Request + Response */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* ── Request Panel ── */}
          <div className="rounded-2xl border overflow-hidden flex flex-col
            dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">

            {/* Tabs */}
            <div className="flex items-center gap-0.5 px-3 py-2.5 border-b dark:border-white/[0.06] border-black/[0.06] overflow-x-auto">
              {[
                { id: 'params',  label: 'Params',  badge: activeParamCount  || null },
                { id: 'auth',    label: 'Auth',    badge: authType !== 'none' ? '•' : null },
                { id: 'headers', label: 'Headers', badge: activeHeaderCount || null },
                { id: 'body',    label: 'Body',    badge: bodyType !== 'none' ? '•' : null },
              ].map(tab => (
                <button key={tab.id} onClick={() => setReqTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition
                    ${reqTab === tab.id ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                  {tab.label}
                  {tab.badge != null && (
                    <span className={`rounded-full px-1.5 text-[10px] font-bold leading-none py-0.5
                      ${reqTab === tab.id ? 'dark:bg-white/[0.15] bg-black/[0.12]' : 'dark:bg-white/[0.08] bg-black/[0.07]'}`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="p-4 flex-1 overflow-auto" style={{ minHeight: 300 }}>

              {/* Params */}
              {reqTab === 'params' && (
                <div>
                  <p className="text-[11px] text-muted mb-3">Query parameters appended to the URL automatically</p>
                  <KVEditor rows={params} onChange={setParams} pkh="Parameter" pvh="Value" toggle />
                  {activeParamCount > 0 && (
                    <div className="mt-3 p-2.5 rounded-xl dark:bg-black/30 bg-slate-50 border dark:border-white/[0.06] border-black/[0.06]">
                      <p className="text-[10px] text-muted font-mono break-all">{buildUrl()}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Auth */}
              {reqTab === 'auth' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted block mb-2">Auth Type</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'none',   label: 'No Auth'       },
                        { id: 'bearer', label: 'Bearer Token'  },
                        { id: 'apikey', label: 'API Key'       },
                        { id: 'basic',  label: 'Basic Auth'    },
                      ].map(a => (
                        <button key={a.id} onClick={() => setAuthType(a.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition
                            ${authType === a.id
                              ? 'bg-violet/[0.15] text-violet-300 border-violet/40'
                              : 'dark:border-white/[0.08] dark:text-slate-400 border-black/[0.08] text-slate-500 hover:border-violet/30'}`}>
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {authType === 'bearer' && (
                    <div>
                      <label className="text-xs font-semibold text-soft block mb-1.5">Token</label>
                      <input value={authVals.token} onChange={e => setAuthVals(a => ({ ...a, token: e.target.value }))}
                        placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." type="password"
                        className="w-full text-xs rounded-xl px-3 py-2 outline-none font-mono
                          dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-300
                          bg-slate-50 border border-black/[0.08]
                          focus:ring-1 focus:ring-violet/30 transition" />
                      <p className="text-[11px] text-muted mt-2">Sends as: <code className="font-mono dark:text-slate-400 text-slate-500">Authorization: Bearer …</code></p>
                    </div>
                  )}

                  {authType === 'apikey' && (
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-semibold text-soft block mb-1.5">Header Name</label>
                        <input value={authVals.keyName} onChange={e => setAuthVals(a => ({ ...a, keyName: e.target.value }))}
                          placeholder="X-API-Key"
                          className="w-full text-xs rounded-xl px-3 py-2 outline-none font-mono
                            dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-300
                            bg-slate-50 border border-black/[0.08]
                            focus:ring-1 focus:ring-violet/30 transition" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-soft block mb-1.5">Key Value</label>
                        <input value={authVals.keyValue} onChange={e => setAuthVals(a => ({ ...a, keyValue: e.target.value }))}
                          placeholder="your-api-key" type="password"
                          className="w-full text-xs rounded-xl px-3 py-2 outline-none font-mono
                            dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-300
                            bg-slate-50 border border-black/[0.08]
                            focus:ring-1 focus:ring-violet/30 transition" />
                      </div>
                    </div>
                  )}

                  {authType === 'basic' && (
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-semibold text-soft block mb-1.5">Username</label>
                        <input value={authVals.username} onChange={e => setAuthVals(a => ({ ...a, username: e.target.value }))}
                          placeholder="username"
                          className="w-full text-xs rounded-xl px-3 py-2 outline-none font-mono
                            dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-300
                            bg-slate-50 border border-black/[0.08]
                            focus:ring-1 focus:ring-violet/30 transition" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-soft block mb-1.5">Password</label>
                        <input value={authVals.password} onChange={e => setAuthVals(a => ({ ...a, password: e.target.value }))}
                          placeholder="••••••••" type="password"
                          className="w-full text-xs rounded-xl px-3 py-2 outline-none font-mono
                            dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-300
                            bg-slate-50 border border-black/[0.08]
                            focus:ring-1 focus:ring-violet/30 transition" />
                      </div>
                      <p className="text-[11px] text-muted">Sends as: <code className="font-mono dark:text-slate-400 text-slate-500">Authorization: Basic &lt;base64&gt;</code></p>
                    </div>
                  )}

                  {authType === 'none' && (
                    <div className="text-center py-8 text-muted">
                      <Lock size={28} className="mx-auto mb-2 opacity-15" />
                      <p className="text-xs">No authentication configured</p>
                    </div>
                  )}
                </div>
              )}

              {/* Headers */}
              {reqTab === 'headers' && (
                <div>
                  <p className="text-[11px] text-muted mb-3">HTTP headers sent with the request. Toggle to enable/disable.</p>
                  <KVEditor rows={headers} onChange={setHeaders} pkh="Header name" pvh="Value" toggle />
                </div>
              )}

              {/* Body */}
              {reqTab === 'body' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted block mb-2">Body Format</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'none',  label: 'None'       },
                        { id: 'json',  label: 'JSON'       },
                        { id: 'form',  label: 'Form Data'  },
                        { id: 'text',  label: 'Plain Text' },
                      ].map(t => (
                        <button key={t.id} onClick={() => setBodyType(t.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition
                            ${bodyType === t.id
                              ? 'bg-violet/[0.15] text-violet-300 border-violet/40'
                              : 'dark:border-white/[0.08] dark:text-slate-400 border-black/[0.08] text-slate-500 hover:border-violet/30'}`}>
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {bodyType === 'none' && (
                    <div className="text-center py-8 text-muted">
                      <FileText size={28} className="mx-auto mb-2 opacity-15" />
                      <p className="text-xs">No body — select a format above to add one</p>
                    </div>
                  )}

                  {(bodyType === 'json' || bodyType === 'text') && (
                    !['POST', 'PUT', 'PATCH'].includes(method) ? (
                      <p className="text-xs text-center text-muted py-4">{method} requests typically have no body</p>
                    ) : (
                      <textarea value={rawBody} onChange={e => setRawBody(e.target.value)}
                        placeholder={bodyType === 'json' ? '{\n  "key": "value"\n}' : 'Enter plain text…'}
                        className="w-full h-52 text-xs rounded-xl p-3 resize-none outline-none font-mono leading-relaxed
                          dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-300
                          bg-slate-50 border border-black/[0.08] text-slate-700
                          focus:ring-2 focus:ring-violet/30 transition" />
                    )
                  )}

                  {bodyType === 'form' && (
                    <KVEditor rows={formRows} onChange={setFormRows} pkh="Field" pvh="Value" toggle />
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── Response Panel ── */}
          <div className="rounded-2xl border overflow-hidden flex flex-col
            dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">

            <div className="flex items-center justify-between px-3 py-2.5 border-b dark:border-white/[0.06] border-black/[0.06]">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex gap-0.5">
                  {['body', 'headers'].map(tab => (
                    <button key={tab} onClick={() => setResTab(tab)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition
                        ${resTab === tab ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                      {tab}
                      {tab === 'headers' && response && (
                        <span className="ml-1 dark:bg-white/[0.1] bg-black/[0.08] rounded-full px-1.5 text-[10px]">
                          {Object.keys(response.headers || {}).length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                {response && (
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md border ${sc.badge} ${sc.text}`}>
                      {response.status} {response.statusText}
                    </span>
                    <span className="text-[11px] text-muted flex items-center gap-1">
                      <Clock size={10} />{response.time}ms
                    </span>
                    <span className="text-[11px] text-muted">{fmtBytes(response.size)}</span>
                  </div>
                )}
              </div>

              {response && resTab === 'body' && (
                <div className="flex gap-1 flex-shrink-0">
                  <button onClick={() => setShowRaw(r => !r)}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition
                      dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-400
                      bg-black/[0.04] hover:bg-black/[0.07] text-slate-500">
                    {showRaw ? <Eye size={10} /> : <Hash size={10} />}
                    {showRaw ? 'Pretty' : 'Raw'}
                  </button>
                  <button onClick={() => copy('body')}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition
                      dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-400
                      bg-black/[0.04] hover:bg-black/[0.07] text-slate-500">
                    <Copy size={10} />{copied === 'body' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-auto p-4" style={{ minHeight: 300 }}>
              {loading && (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-muted">
                  <div className="w-10 h-10 rounded-full border-2 border-emerald/30 border-t-emerald animate-spin" />
                  <span className="text-sm">Sending request…</span>
                </div>
              )}

              {error && !loading && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-rose/[0.08] border border-rose/20">
                  <AlertCircle size={15} className="text-rose-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-rose-400 mb-0.5">Request Failed</p>
                    <p className="text-xs text-rose-300/80 break-all">{error}</p>
                  </div>
                </div>
              )}

              {response && !loading && resTab === 'body' && (
                <pre className="text-xs font-mono leading-relaxed dark:text-slate-300 text-slate-700 whitespace-pre-wrap break-words">
                  {showRaw ? String(response.data) : fmt()}
                </pre>
              )}

              {response && !loading && resTab === 'headers' && (
                <div className="space-y-1.5">
                  {Object.entries(response.headers || {}).map(([k, v]) => (
                    <div key={k} className="flex gap-3 text-xs font-mono py-1 border-b dark:border-white/[0.04] border-black/[0.04]">
                      <span className="text-violet-400 font-semibold flex-shrink-0 min-w-[140px]">{k}</span>
                      <span className="dark:text-slate-300 text-slate-700 break-all">{String(v)}</span>
                    </div>
                  ))}
                </div>
              )}

              {!response && !loading && !error && (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-muted select-none">
                  <div className="relative">
                    <BarChart2 size={44} className="opacity-10" />
                    <Send size={18} className="absolute -right-1 -bottom-1 opacity-15" />
                  </div>
                  <p className="text-sm font-medium">Hit Send to see the response</p>
                  <p className="text-xs opacity-50">Press Enter in the URL bar to send quickly</p>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}

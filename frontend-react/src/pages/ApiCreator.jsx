import { useState } from 'react'
import axios from 'axios'
import {
  Braces, Sparkles, Plus, Trash2, Copy, Download, CheckCircle,
  RefreshCw, ChevronDown, ChevronRight, AlertTriangle, XCircle,
  Globe, Lock, FileJson, Layers, Send, Code2
} from 'lucide-react'

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const METHOD_COLORS = {
  GET: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  POST: 'bg-blue-500/15 text-blue-400 border-blue-500/25',
  PUT: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  PATCH: 'bg-orange-500/15 text-orange-400 border-orange-500/25',
  DELETE: 'bg-rose-500/15 text-rose-400 border-rose-500/25',
}

const getApiKey = () => localStorage.getItem('gemini-api-key') || ''

export default function ApiCreator() {
  const [description, setDescription] = useState('')
  const [customEndpoints, setCustomEndpoints] = useState([])
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [expandedEndpoints, setExpandedEndpoints] = useState({})
  const [expandedModels, setExpandedModels] = useState({})
  const [activeTab, setActiveTab] = useState('visual')

  const cardBase = 'rounded-2xl border p-5 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]'

  // Custom endpoint management
  const addEndpoint = () => {
    setCustomEndpoints(prev => [...prev, { method: 'GET', path: '', summary: '' }])
  }

  const updateEndpoint = (i, field, value) => {
    setCustomEndpoints(prev => prev.map((ep, idx) => idx === i ? { ...ep, [field]: value } : ep))
  }

  const removeEndpoint = (i) => {
    setCustomEndpoints(prev => prev.filter((_, idx) => idx !== i))
  }

  // Generate API
  const generate = async () => {
    if (!description.trim() && customEndpoints.length === 0) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const { data } = await axios.post('/api/api-creator/generate', {
        description: description.trim(),
        endpoints: customEndpoints.filter(e => e.path),
        apiKey: getApiKey(),
      })
      setResult(data)
      // Expand first endpoint by default
      if (data.endpoints?.length > 0) {
        setExpandedEndpoints({ 0: true })
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to generate API structure')
    } finally {
      setLoading(false)
    }
  }

  // Copy & Download
  const copyJSON = () => {
    navigator.clipboard.writeText(JSON.stringify(result, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const downloadJSON = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${result.apiName?.replace(/\s+/g, '-').toLowerCase() || 'api'}-structure.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const toggleEndpoint = (i) => {
    setExpandedEndpoints(prev => ({ ...prev, [i]: !prev[i] }))
  }

  const toggleModel = (i) => {
    setExpandedModels(prev => ({ ...prev, [i]: !prev[i] }))
  }

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Braces size={20} className="text-violet-400" />
          <h1 className="text-2xl font-black text-head tracking-tight">API Creator</h1>
        </div>
        <p className="text-sm text-muted">Describe your API and get a complete JSON structure with endpoints, models & schemas</p>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          <AlertTriangle size={14} />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError('')} className="text-rose-400 hover:text-rose-300"><XCircle size={14} /></button>
        </div>
      )}

      <div className="space-y-4">

        {/* Description Input */}
        <div className={cardBase}>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles size={16} className="text-violet-400" />
            <h2 className="text-sm font-bold text-head">Describe Your API</h2>
          </div>
          <p className="text-xs text-muted mb-3">Tell us what your API should do — AI will generate the full structure</p>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="e.g. E-commerce API with products, orders, users, cart, payments, reviews. Include authentication, pagination, search and filtering..."
            rows={4}
            className="w-full text-sm rounded-xl px-4 py-3 outline-none resize-none
              dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
              bg-slate-50 border border-black/[0.08]
              focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition
              placeholder:text-slate-500"
          />
        </div>

        {/* Custom Endpoints (optional) */}
        <div className={cardBase}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Send size={16} className="text-cyan-400" />
              <h2 className="text-sm font-bold text-head">Custom Endpoints</h2>
              <span className="text-[10px] text-muted font-medium px-1.5 py-0.5 rounded-md
                dark:bg-white/[0.06] bg-slate-100">Optional</span>
            </div>
            <button onClick={addEndpoint}
              className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 font-semibold transition">
              <Plus size={12} /> Add Endpoint
            </button>
          </div>
          <p className="text-xs text-muted mb-3">Add specific endpoints you want included</p>

          {customEndpoints.length === 0 ? (
            <div className="text-center py-6 text-muted text-xs">
              No custom endpoints — AI will decide based on your description
            </div>
          ) : (
            <div className="space-y-2">
              {customEndpoints.map((ep, i) => (
                <div key={i} className="flex items-center gap-2">
                  <select value={ep.method} onChange={e => updateEndpoint(i, 'method', e.target.value)}
                    className="text-xs font-bold rounded-lg px-2 py-2 outline-none
                      dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                      bg-slate-50 border border-black/[0.08] w-24">
                    {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <input type="text" value={ep.path} onChange={e => updateEndpoint(i, 'path', e.target.value)}
                    placeholder="/users/:id"
                    className="flex-1 text-sm font-mono rounded-lg px-3 py-2 outline-none
                      dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                      bg-slate-50 border border-black/[0.08]
                      focus:ring-2 focus:ring-violet/30 transition" />
                  <input type="text" value={ep.summary} onChange={e => updateEndpoint(i, 'summary', e.target.value)}
                    placeholder="Description..."
                    className="flex-1 text-sm rounded-lg px-3 py-2 outline-none
                      dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                      bg-slate-50 border border-black/[0.08]
                      focus:ring-2 focus:ring-violet/30 transition" />
                  <button onClick={() => removeEndpoint(i)}
                    className="p-2 rounded-lg text-muted hover:text-rose-400 transition
                      dark:hover:bg-white/[0.06] hover:bg-black/[0.04]">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Generate Button */}
        <button onClick={generate} disabled={loading || (!description.trim() && customEndpoints.length === 0)}
          className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all w-full justify-center
            bg-gradient-to-r from-violet to-violet-500 text-white
            shadow-[0_4px_16px_rgba(74,144,226,0.3)]
            hover:shadow-[0_6px_24px_rgba(74,144,226,0.45)] hover:-translate-y-0.5
            disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0">
          {loading
            ? <><RefreshCw size={16} className="animate-spin" />Generating API Structure...</>
            : <><Braces size={16} />Generate API Structure</>}
        </button>

        {/* Result */}
        {result && (
          <>
            {/* API Header Info */}
            <div className={cardBase}>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-lg font-black text-head">{result.apiName || 'API'}</h2>
                  <p className="text-xs text-muted mt-0.5">{result.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={copyJSON}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition
                      dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.06]
                      border-black/[0.08] text-slate-600 hover:bg-black/[0.04]">
                    {copied ? <CheckCircle size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    {copied ? 'Copied!' : 'Copy JSON'}
                  </button>
                  <button onClick={downloadJSON}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition
                      dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.06]
                      border-black/[0.08] text-slate-600 hover:bg-black/[0.04]">
                    <Download size={12} /> Download
                  </button>
                </div>
              </div>

              {/* Meta badges */}
              <div className="flex flex-wrap gap-2">
                {result.version && (
                  <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium
                    dark:bg-violet/[0.1] dark:text-violet-300 dark:border dark:border-violet/20
                    bg-violet-50 text-violet-600 border border-violet-200">
                    v{result.version}
                  </span>
                )}
                {result.baseUrl && (
                  <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium font-mono
                    dark:bg-cyan-500/[0.1] dark:text-cyan-300 dark:border dark:border-cyan-500/20
                    bg-cyan-50 text-cyan-600 border border-cyan-200">
                    <Globe size={10} /> {result.baseUrl}
                  </span>
                )}
                {result.auth && (
                  <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium
                    dark:bg-amber-500/[0.1] dark:text-amber-300 dark:border dark:border-amber-500/20
                    bg-amber-50 text-amber-600 border border-amber-200">
                    <Lock size={10} /> {result.auth.type}
                  </span>
                )}
                <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium
                  dark:bg-emerald-500/[0.1] dark:text-emerald-300 dark:border dark:border-emerald-500/20
                  bg-emerald-50 text-emerald-600 border border-emerald-200">
                  {result.endpoints?.length || 0} endpoints
                </span>
                <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium
                  dark:bg-blue-500/[0.1] dark:text-blue-300 dark:border dark:border-blue-500/20
                  bg-blue-50 text-blue-600 border border-blue-200">
                  {result.models?.length || 0} models
                </span>
              </div>
            </div>

            {/* View Toggle */}
            <div className="flex gap-1 p-1 rounded-xl dark:bg-white/[0.04] bg-slate-100 border dark:border-white/[0.06] border-black/[0.06] w-fit">
              {[
                { id: 'visual', label: 'Visual', icon: Layers },
                { id: 'json', label: 'JSON', icon: FileJson },
              ].map(t => (
                <button key={t.id} onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all
                    ${activeTab === t.id
                      ? 'bg-violet/[0.15] text-violet-300 shadow-sm'
                      : 'text-muted hover:text-head'}`}>
                  <t.icon size={13} /> {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'visual' ? (
              <>
                {/* Endpoints */}
                <div className={cardBase}>
                  <div className="flex items-center gap-2 mb-4">
                    <Send size={16} className="text-emerald-400" />
                    <h2 className="text-sm font-bold text-head">Endpoints</h2>
                  </div>
                  <div className="space-y-2">
                    {result.endpoints?.map((ep, i) => (
                      <div key={i} className="rounded-xl border dark:border-white/[0.06] border-black/[0.06] overflow-hidden">
                        {/* Endpoint Header */}
                        <button onClick={() => toggleEndpoint(i)}
                          className="w-full flex items-center gap-3 p-3 text-left transition
                            dark:hover:bg-white/[0.02] hover:bg-slate-50">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${METHOD_COLORS[ep.method] || METHOD_COLORS.GET}`}>
                            {ep.method}
                          </span>
                          <code className="text-xs font-mono text-head flex-1">{ep.path}</code>
                          <span className="text-xs text-muted hidden sm:block max-w-[200px] truncate">{ep.summary}</span>
                          {ep.auth && <Lock size={11} className="text-amber-400 flex-shrink-0" />}
                          {expandedEndpoints[i] ? <ChevronDown size={14} className="text-muted" /> : <ChevronRight size={14} className="text-muted" />}
                        </button>

                        {/* Expanded Details */}
                        {expandedEndpoints[i] && (
                          <div className="border-t dark:border-white/[0.06] border-black/[0.06] p-4 space-y-4
                            dark:bg-black/20 bg-slate-50/50">
                            {ep.description && (
                              <p className="text-xs text-muted">{ep.description}</p>
                            )}

                            {/* Path Params */}
                            {ep.pathParams?.length > 0 && (
                              <div>
                                <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted mb-2">Path Parameters</h4>
                                <div className="space-y-1">
                                  {ep.pathParams.map((p, j) => (
                                    <div key={j} className="flex items-center gap-2 text-xs">
                                      <code className="font-mono text-amber-400 font-bold">{p.name}</code>
                                      <span className="text-muted">({p.type})</span>
                                      {p.required && <span className="text-rose-400 text-[10px] font-bold">required</span>}
                                      <span className="text-muted flex-1">{p.description}</span>
                                      {p.example && <code className="text-[10px] font-mono text-slate-500">e.g. {p.example}</code>}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Query Params */}
                            {ep.queryParams?.length > 0 && (
                              <div>
                                <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted mb-2">Query Parameters</h4>
                                <div className="space-y-1">
                                  {ep.queryParams.map((p, j) => (
                                    <div key={j} className="flex items-center gap-2 text-xs">
                                      <code className="font-mono text-cyan-400 font-bold">{p.name}</code>
                                      <span className="text-muted">({p.type})</span>
                                      {p.required && <span className="text-rose-400 text-[10px] font-bold">required</span>}
                                      <span className="text-muted flex-1">{p.description}</span>
                                      {p.example !== undefined && <code className="text-[10px] font-mono text-slate-500">e.g. {String(p.example)}</code>}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Request Body */}
                            {ep.requestBody && (
                              <div>
                                <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted mb-2">Request Body</h4>
                                <pre className="text-xs font-mono p-3 rounded-lg overflow-x-auto
                                  dark:bg-black/40 dark:border dark:border-white/[0.06] dark:text-slate-300
                                  bg-white border border-black/[0.06] text-slate-700">
                                  {JSON.stringify(ep.requestBody.example || ep.requestBody.schema, null, 2)}
                                </pre>
                              </div>
                            )}

                            {/* Responses */}
                            {ep.responses?.length > 0 && (
                              <div>
                                <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted mb-2">Responses</h4>
                                <div className="space-y-2">
                                  {ep.responses.map((r, j) => (
                                    <div key={j}>
                                      <div className="flex items-center gap-2 mb-1">
                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold
                                          ${r.status < 300 ? 'bg-emerald-500/15 text-emerald-400' :
                                            r.status < 500 ? 'bg-amber-500/15 text-amber-400' :
                                            'bg-rose-500/15 text-rose-400'}`}>
                                          {r.status}
                                        </span>
                                        <span className="text-xs text-muted">{r.description}</span>
                                      </div>
                                      {r.example && (
                                        <pre className="text-xs font-mono p-3 rounded-lg overflow-x-auto
                                          dark:bg-black/40 dark:border dark:border-white/[0.06] dark:text-slate-300
                                          bg-white border border-black/[0.06] text-slate-700">
                                          {JSON.stringify(r.example, null, 2)}
                                        </pre>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Models */}
                {result.models?.length > 0 && (
                  <div className={cardBase}>
                    <div className="flex items-center gap-2 mb-4">
                      <Code2 size={16} className="text-blue-400" />
                      <h2 className="text-sm font-bold text-head">Data Models</h2>
                    </div>
                    <div className="space-y-2">
                      {result.models.map((m, i) => (
                        <div key={i} className="rounded-xl border dark:border-white/[0.06] border-black/[0.06] overflow-hidden">
                          <button onClick={() => toggleModel(i)}
                            className="w-full flex items-center gap-3 p-3 text-left transition
                              dark:hover:bg-white/[0.02] hover:bg-slate-50">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black
                              bg-blue-500/15 text-blue-400 border border-blue-500/25">
                              MODEL
                            </span>
                            <span className="text-sm font-bold text-head">{m.name}</span>
                            <span className="text-xs text-muted flex-1 truncate">{m.description}</span>
                            <span className="text-[10px] text-muted">{m.fields?.length} fields</span>
                            {expandedModels[i] ? <ChevronDown size={14} className="text-muted" /> : <ChevronRight size={14} className="text-muted" />}
                          </button>

                          {expandedModels[i] && (
                            <div className="border-t dark:border-white/[0.06] border-black/[0.06] p-4
                              dark:bg-black/20 bg-slate-50/50">
                              <div className="space-y-1.5">
                                {m.fields?.map((f, j) => (
                                  <div key={j} className="flex items-center gap-2 text-xs">
                                    <code className="font-mono text-violet-400 font-bold w-28 truncate">{f.name}</code>
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium
                                      dark:bg-white/[0.06] bg-slate-200 text-muted">{f.type}</span>
                                    {f.required && <span className="text-rose-400 text-[10px] font-bold">required</span>}
                                    <span className="text-muted flex-1 truncate">{f.description}</span>
                                    {f.example && <code className="text-[10px] font-mono text-slate-500 truncate max-w-[120px]">{String(f.example)}</code>}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Error Codes */}
                {result.errorCodes?.length > 0 && (
                  <div className={cardBase}>
                    <div className="flex items-center gap-2 mb-3">
                      <AlertTriangle size={16} className="text-rose-400" />
                      <h2 className="text-sm font-bold text-head">Error Codes</h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {result.errorCodes.map((e, i) => (
                        <div key={i} className="flex items-center gap-2.5 p-3 rounded-xl
                          dark:bg-white/[0.03] bg-slate-50 border dark:border-white/[0.05] border-black/[0.05]">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex-shrink-0
                            ${e.status < 500 ? 'bg-amber-500/15 text-amber-400' : 'bg-rose-500/15 text-rose-400'}`}>
                            {e.status}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-head">{e.code}</div>
                            <div className="text-[10px] text-muted truncate">{e.description}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* JSON Tab */
              <div className={cardBase}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <FileJson size={16} className="text-emerald-400" />
                    <h2 className="text-sm font-bold text-head">Raw JSON</h2>
                  </div>
                  <button onClick={copyJSON}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                      text-muted hover:text-head transition dark:hover:bg-white/[0.06] hover:bg-black/[0.04]">
                    {copied ? <CheckCircle size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <pre className="text-xs font-mono p-4 rounded-xl overflow-x-auto max-h-[600px] overflow-y-auto
                  dark:bg-black/40 dark:border dark:border-white/[0.06] dark:text-slate-300
                  bg-slate-50 border border-black/[0.06] text-slate-700 leading-relaxed">
                  {JSON.stringify(result, null, 2)}
                </pre>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

import { useState, useEffect } from 'react'
import { History as HistoryIcon, Trash2, Copy, Search, Code2, Layers, Square, MessageSquare, Pencil, FileText } from 'lucide-react'
import { history } from '../lib/api'

const TYPE_ICONS = {
  'Code Generator': Code2,
  'Full Stack': Layers,
  'Figma Import': Square,
  'Chat': MessageSquare,
  'Code Refactor': Pencil,
  'Doc Generator': FileText,
}
const TYPE_COLORS = {
  'Code Generator': 'text-cyan-400 bg-cyan/[0.1]',
  'Full Stack': 'text-amber-400 bg-amber/[0.1]',
  'Figma Import': 'text-violet-400 bg-violet/[0.1]',
  'Chat': 'text-emerald-400 bg-emerald/[0.1]',
  'Code Refactor': 'text-pink-400 bg-pink-500/[0.1]',
  'Doc Generator': 'text-blue-400 bg-blue-500/[0.1]',
}

function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

export default function History() {
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [expanded, setExpanded] = useState({})
  const [copied, setCopied] = useState('')

  useEffect(() => { setItems(history.getAll()) }, [])

  const types = ['All', ...new Set(items.map(i => i.type))]

  const filtered = items.filter(item => {
    if (filter !== 'All' && item.type !== filter) return false
    if (search && !JSON.stringify(item).toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const clear = () => {
    history.clear()
    setItems([])
  }

  const remove = item => {
    history.remove(item.id)
    setItems(history.getAll())
  }

  const copyItem = (item, key) => {
    navigator.clipboard.writeText(item.output || item.prompt || '')
    setCopied(key); setTimeout(() => setCopied(''), 2000)
  }

  const toggle = key => setExpanded(p => ({ ...p, [key]: !p[key] }))

  return (
    <div className="max-w-full">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <HistoryIcon size={20} className="text-slate-400" />
            <h1 className="text-2xl font-black text-head tracking-tight">History</h1>
          </div>
          {items.length > 0 && (
            <button onClick={clear}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition
                dark:bg-white/[0.04] dark:border-white/[0.08] dark:text-slate-400 dark:hover:text-rose-400 dark:hover:border-rose/30
                bg-white/80 border-black/[0.08] text-slate-500 hover:text-rose-500 hover:border-rose/20">
              <Trash2 size={13} />Clear All
            </button>
          )}
        </div>
        <p className="text-sm text-muted">Your recent generations and interactions</p>
      </div>

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search history…"
            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl outline-none
              dark:bg-white/[0.06] dark:border dark:border-white/[0.08] dark:text-slate-200 dark:placeholder-slate-600
              bg-white border border-black/[0.08] text-slate-800 placeholder-slate-400
              focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
        </div>
        <div className="flex gap-1 p-1 rounded-xl dark:bg-black/30 bg-black/[0.06] flex-wrap">
          {types.map(t => (
            <button key={t} onClick={() => setFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition
                ${filter === t ? 'dark:bg-white/[0.1] bg-white shadow text-head' : 'text-muted'}`}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted">
          <HistoryIcon size={40} className="opacity-20" />
          <p className="text-sm">{items.length === 0 ? 'No history yet — start generating!' : 'No results match your search'}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((item, idx) => {
            const Icon = TYPE_ICONS[item.type] || Code2
            const colorClass = TYPE_COLORS[item.type] || 'text-slate-400 bg-slate-500/[0.1]'
            const key = item.id || idx
            return (
              <div key={key} className="rounded-2xl border overflow-hidden
                dark:border-white/[0.07] border-black/[0.07]
                dark:bg-white/[0.02] bg-white/80">
                <div className="flex items-center gap-3 px-4 py-3">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${colorClass}`}>
                    <Icon size={15} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-head">{item.type}</span>
                      {item.framework && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded-md dark:bg-white/[0.06] bg-black/[0.05] text-muted font-medium">
                          {item.framework}
                        </span>
                      )}
                      <span className="text-[11px] text-muted">{item.id ? timeAgo(item.id) : ''}</span>
                    </div>
                    <p className="text-xs text-soft truncate mt-0.5">{item.prompt}</p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button onClick={() => copyItem(item, key)}
                      className="p-1.5 rounded-lg text-xs font-semibold transition
                        dark:hover:bg-white/[0.08] hover:bg-black/[0.06] text-muted hover:text-head"
                      title={copied === key ? 'Copied!' : 'Copy output'}>
                      <Copy size={13} className={copied === key ? 'text-emerald' : ''} />
                    </button>
                    <button onClick={() => remove(item)}
                      className="p-1.5 rounded-lg transition
                        dark:hover:bg-rose/[0.1] hover:bg-rose/[0.07] text-muted hover:text-rose-400">
                      <Trash2 size={13} />
                    </button>
                    <button onClick={() => toggle(key)}
                      className="px-2 py-1 rounded-lg text-xs font-semibold transition
                        dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-400 bg-black/[0.05] hover:bg-black/[0.08] text-slate-500">
                      {expanded[key] ? 'Less' : 'View'}
                    </button>
                  </div>
                </div>
                {expanded[key] && item.output && (
                  <div className="border-t dark:border-white/[0.06] border-black/[0.06]">
                    <pre className="p-4 text-xs font-mono leading-relaxed dark:text-slate-400 text-slate-600 whitespace-pre-wrap break-words overflow-auto"
                      style={{ maxHeight: 300 }}>
                      {typeof item.output === 'string' ? item.output.slice(0, 2000) : JSON.stringify(item.output, null, 2).slice(0, 2000)}
                    </pre>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

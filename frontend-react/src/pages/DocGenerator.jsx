import { useState } from 'react'
import axios from 'axios'
import { FileText, Zap, Copy, Download, RefreshCw } from 'lucide-react'
import { history } from '../lib/api'

const LANGUAGES = ['JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Rust', 'C#', 'PHP']
const DOC_STYLES = [
  { id: 'jsdoc', label: 'JSDoc', desc: 'Standard JS/TS documentation' },
  { id: 'markdown', label: 'Markdown', desc: 'Readable README-style docs' },
  { id: 'docstring', label: 'Docstring', desc: 'Python/Java inline docs' },
  { id: 'api', label: 'API Docs', desc: 'REST API documentation' },
  { id: 'readme', label: 'README', desc: 'Full project README' },
]

export default function DocGenerator() {
  const [code, setCode] = useState('')
  const [language, setLanguage] = useState('JavaScript')
  const [docStyle, setDocStyle] = useState('jsdoc')
  const [loading, setLoading] = useState(false)
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const generate = async () => {
    if (!code.trim()) return
    setLoading(true); setError(''); setOutput('')
    try {
      const apiKey = localStorage.getItem('gemini-api-key') || ''
      const { data } = await axios.post('/api/doc-generate', { code, language, docStyle, apiKey })
      setOutput(data.documentation || data.content || data.doc || '')
      history.add({ type: 'Doc Generator', prompt: code.slice(0, 100), language, output: data.documentation || '' })
    } catch (e) {
      setError(e.response?.data?.error || e.message)
    } finally { setLoading(false) }
  }

  const copy = () => {
    navigator.clipboard.writeText(output)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  const download = () => {
    const ext = docStyle === 'markdown' || docStyle === 'readme' ? 'md' : 'txt'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([output], { type: 'text/plain' }))
    a.download = `documentation.${ext}`; a.click()
  }

  return (
    <div className="max-w-full">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <FileText size={20} className="text-blue-400" />
          <h1 className="text-2xl font-black text-head tracking-tight">Doc Generator</h1>
        </div>
        <p className="text-sm text-muted">Paste your code — AI generates comprehensive documentation instantly</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-5">
        {/* Left */}
        <div className="space-y-4">
          <div className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
            <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2.5">Language</label>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map(l => (
                <button key={l} onClick={() => setLanguage(l)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition
                    ${language === l
                      ? 'bg-blue-500/[0.15] text-blue-300 border-blue-400/40'
                      : 'dark:border-white/[0.08] dark:text-slate-400 border-black/[0.08] text-slate-500 hover:border-blue-400/30'}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
            <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2.5">Doc Style</label>
            <div className="space-y-1.5">
              {DOC_STYLES.map(s => (
                <button key={s.id} onClick={() => setDocStyle(s.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition
                    ${docStyle === s.id
                      ? 'bg-violet/[0.15] border-violet/40'
                      : 'dark:border-white/[0.07] border-black/[0.07] hover:border-violet/30 dark:hover:bg-white/[0.04] hover:bg-black/[0.03]'}`}>
                  <div className={`text-xs font-bold ${docStyle === s.id ? 'text-violet-300' : 'text-head'}`}>{s.label}</div>
                  <div className="text-[11px] text-muted mt-0.5">{s.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button onClick={generate} disabled={loading || !code.trim()}
            className="btn-shimmer w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white
              bg-gradient-to-r from-blue-500 to-indigo-500
              shadow-[0_4px_20px_rgba(74,144,226,0.35)]
              hover:shadow-[0_8px_30px_rgba(74,144,226,0.5)] hover:-translate-y-0.5 transition-all
              disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none">
            {loading
              ? <><RefreshCw size={15} className="animate-spin" />Generating...</>
              : <><Zap size={15} />Generate Docs</>}
          </button>
        </div>

        {/* Right */}
        <div className="space-y-4">
          {/* Code input */}
          <div className="rounded-2xl border overflow-hidden dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
            <div className="px-4 py-3 border-b dark:border-white/[0.06] border-black/[0.06]">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Your Code</span>
            </div>
            <textarea
              value={code} onChange={e => setCode(e.target.value)}
              placeholder={`Paste your ${language} code here…`}
              className="w-full p-4 text-xs font-mono leading-relaxed resize-none outline-none
                dark:bg-transparent dark:text-slate-300 dark:placeholder-slate-600
                bg-transparent text-slate-700 placeholder-slate-400"
              style={{ minHeight: 200 }}
            />
          </div>

          {/* Output */}
          <div className="rounded-2xl border overflow-hidden dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
            <div className="flex items-center justify-between px-4 py-3 border-b dark:border-white/[0.06] border-black/[0.06]">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${output ? 'bg-emerald animate-pulse-dot' : 'bg-slate-500'}`} />
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  {loading ? 'Generating…' : output ? 'Generated Documentation' : 'Output'}
                </span>
              </div>
              {output && (
                <div className="flex gap-1.5">
                  <button onClick={copy}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                      dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                      bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                    <Copy size={12} />{copied ? 'Copied!' : 'Copy'}
                  </button>
                  <button onClick={download}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                      dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                      bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                    <Download size={12} />Save
                  </button>
                </div>
              )}
            </div>
            <div style={{ minHeight: 300 }}>
              {loading && (
                <div className="flex flex-col items-center justify-center h-full gap-4 text-muted p-8">
                  <div className="w-8 h-8 rounded-full border-2 border-blue-400/30 border-t-blue-400 animate-spin" />
                  <span className="text-sm">Generating documentation…</span>
                </div>
              )}
              {error && !loading && (
                <div className="p-4">
                  <div className="p-3 rounded-xl bg-rose/[0.1] border border-rose/20 text-rose-400 text-sm">{error}</div>
                </div>
              )}
              {output && !loading && (
                <pre className="p-4 text-xs font-mono leading-relaxed dark:text-slate-300 text-slate-700 whitespace-pre-wrap break-words">
                  {output}
                </pre>
              )}
              {!output && !loading && !error && (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-muted p-8">
                  <FileText size={36} className="opacity-20" />
                  <p className="text-sm">Paste your code and click Generate Docs</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

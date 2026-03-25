import { useState, useMemo } from 'react'
import axios from 'axios'
import { Pencil, Zap, Copy, RefreshCw, ArrowRight, Download, GitCompare, Code2, FileText, Plus, Minus } from 'lucide-react'
import { history } from '../lib/api'

const LANGUAGES = ['JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Rust', 'C#', 'PHP']
const GOALS = [
  { id: 'performance', label: 'Performance', desc: 'Optimize for speed and efficiency' },
  { id: 'readability', label: 'Readability', desc: 'Clean code, better naming, comments' },
  { id: 'security',    label: 'Security',    desc: 'Fix vulnerabilities and unsafe patterns' },
  { id: 'modern',      label: 'Modernize',   desc: 'Use latest language features' },
  { id: 'patterns',    label: 'Design Patterns', desc: 'Apply best practices and patterns' },
]

const EXT_MAP = { JavaScript: 'js', TypeScript: 'ts', Python: 'py', Java: 'java', Go: 'go', Rust: 'rs', 'C#': 'cs', PHP: 'php' }

/* ── Simple LCS-based line diff ── */
function computeDiff(a, b) {
  const aLines = a.split('\n')
  const bLines = b.split('\n')
  const m = aLines.length, n = bLines.length

  // Build DP table (only store 2 rows for memory efficiency)
  const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1))
  for (let i = m - 1; i >= 0; i--)
    for (let j = n - 1; j >= 0; j--)
      dp[i][j] = aLines[i] === bLines[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1])

  const result = []
  let i = 0, j = 0
  while (i < m || j < n) {
    if (i < m && j < n && aLines[i] === bLines[j]) {
      result.push({ type: 'same', text: aLines[i] }); i++; j++
    } else if (j < n && (i >= m || dp[i + 1]?.[j] >= dp[i]?.[j + 1])) {
      result.push({ type: 'added', text: bLines[j] }); j++
    } else {
      result.push({ type: 'removed', text: aLines[i] }); i++
    }
  }
  return result
}

export default function CodeRefactor() {
  const [code, setCode]           = useState('')
  const [language, setLanguage]   = useState('JavaScript')
  const [goal, setGoal]           = useState('readability')
  const [instruction, setInstruction] = useState('')
  const [loading, setLoading]     = useState(false)
  const [output, setOutput]       = useState('')
  const [explanation, setExplanation] = useState('')
  const [error, setError]         = useState('')
  const [copiedSrc, setCopiedSrc] = useState(false)
  const [copiedOut, setCopiedOut] = useState(false)
  const [viewMode, setViewMode]   = useState('split') // 'split' | 'diff'

  const refactor = async () => {
    if (!code.trim()) return
    setLoading(true); setError(''); setOutput(''); setExplanation('')
    try {
      const apiKey = localStorage.getItem('gemini-api-key') || ''
      const goalLabel = GOALS.find(g => g.id === goal)?.label || goal
      const customInstr = instruction.trim()
        ? `\n\nAdditional instruction: ${instruction.trim()}`
        : ''
      const { data } = await axios.post('/api/refactor', {
        code, language, goal,
        instruction: `Refactor for ${goalLabel}${customInstr}`,
        apiKey,
      })
      setOutput(data.refactored || data.code || data.content || '')
      setExplanation(data.explanation || data.summary || '')
      history.add({ type: 'Code Refactor', prompt: code.slice(0, 100), language, output: data.refactored || data.code || '' })
    } catch (e) {
      setError(e.response?.data?.error || e.message)
    } finally { setLoading(false) }
  }

  const copyOut = () => { navigator.clipboard.writeText(output); setCopiedOut(true); setTimeout(() => setCopiedOut(false), 2000) }
  const copySrc = () => { navigator.clipboard.writeText(code); setCopiedSrc(true); setTimeout(() => setCopiedSrc(false), 2000) }

  const download = () => {
    const ext = EXT_MAP[language] || 'txt'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([output], { type: 'text/plain' }))
    a.download = `refactored.${ext}`; a.click()
    URL.revokeObjectURL(a.href)
  }

  const diff = useMemo(() => {
    if (!code || !output) return []
    return computeDiff(code, output)
  }, [code, output])

  const diffStats = useMemo(() => {
    const added   = diff.filter(d => d.type === 'added').length
    const removed = diff.filter(d => d.type === 'removed').length
    return { added, removed }
  }, [diff])

  const cardBase = 'rounded-2xl border dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]'

  return (
    <div className="max-w-full">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Pencil size={20} className="text-violet-400" />
          <h1 className="text-2xl font-black text-head tracking-tight">Code Refactor</h1>
        </div>
        <p className="text-sm text-muted">Paste your code — AI refactors it for performance, readability, or security</p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div className={`${cardBase} p-4`}>
          <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2.5">Language</label>
          <div className="flex flex-wrap gap-1.5">
            {LANGUAGES.map(l => (
              <button key={l} onClick={() => setLanguage(l)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition
                  ${language === l
                    ? 'bg-violet/[0.15] text-violet-300 border-violet/40'
                    : 'dark:border-white/[0.08] dark:text-slate-400 border-black/[0.08] text-slate-500 hover:border-violet/30'}`}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className={`${cardBase} p-4`}>
          <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2.5">Refactor Goal</label>
          <div className="flex flex-wrap gap-1.5">
            {GOALS.map(g => (
              <button key={g.id} onClick={() => setGoal(g.id)} title={g.desc}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition
                  ${goal === g.id
                    ? 'bg-cyan/[0.12] text-cyan border-cyan/30'
                    : 'dark:border-white/[0.08] dark:text-slate-400 border-black/[0.08] text-slate-500 hover:border-cyan/30'}`}>
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Custom instruction */}
      <div className={`${cardBase} p-4 mb-4`}>
        <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Custom Instruction <span className="font-normal text-muted/60 lowercase normal-case tracking-normal">(optional)</span></label>
        <input
          value={instruction}
          onChange={e => setInstruction(e.target.value)}
          placeholder="e.g. Use async/await instead of callbacks, add JSDoc comments, split into smaller functions…"
          className="w-full text-sm rounded-xl px-4 py-2.5 outline-none
            dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200 dark:placeholder-slate-600
            bg-slate-50 border border-black/[0.08] text-slate-800 placeholder-slate-400
            focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition"
        />
      </div>

      {/* Editor area */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-start mb-4">
        {/* Input */}
        <div className="rounded-2xl border overflow-hidden dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
          <div className="flex items-center justify-between px-4 py-3 border-b dark:border-white/[0.06] border-black/[0.06]">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Original Code</span>
            {code && (
              <button onClick={copySrc}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                  dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                  bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                <Copy size={11} />{copiedSrc ? 'Copied!' : 'Copy'}
              </button>
            )}
          </div>
          <textarea
            value={code} onChange={e => setCode(e.target.value)}
            placeholder={`Paste your ${language} code here…`}
            className="w-full p-4 text-xs font-mono leading-relaxed resize-none outline-none
              dark:bg-transparent dark:text-slate-300 dark:placeholder-slate-600
              bg-transparent text-slate-700 placeholder-slate-400"
            style={{ minHeight: 400 }}
          />
        </div>

        {/* Arrow / Button */}
        <div className="flex flex-col items-center justify-center gap-3 py-4">
          <button onClick={refactor} disabled={loading || !code.trim()}
            className="btn-shimmer flex flex-col items-center gap-2 px-4 py-4 rounded-2xl text-sm font-bold text-white
              bg-gradient-to-b from-violet to-violet-500
              shadow-[0_4px_20px_rgba(74,144,226,0.35)]
              hover:shadow-[0_8px_30px_rgba(74,144,226,0.5)] hover:-translate-y-0.5 transition-all
              disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none">
            {loading
              ? <RefreshCw size={18} className="animate-spin" />
              : <><Zap size={18} /><ArrowRight size={14} /></>}
            <span className="text-[10px] font-bold uppercase tracking-wider">
              {loading ? 'Working' : 'Refactor'}
            </span>
          </button>
        </div>

        {/* Output */}
        <div className="rounded-2xl border overflow-hidden dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
          <div className="flex items-center justify-between px-4 py-3 border-b dark:border-white/[0.06] border-black/[0.06]">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${output ? 'bg-emerald animate-pulse-dot' : 'bg-slate-500'}`} />
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Refactored Code</span>
            </div>
            {output && (
              <div className="flex gap-1.5">
                <button onClick={copyOut}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                    dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                    bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                  <Copy size={11} />{copiedOut ? 'Copied!' : 'Copy'}
                </button>
                <button onClick={download}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                    dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                    bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                  <Download size={11} />Save
                </button>
              </div>
            )}
          </div>
          <div style={{ minHeight: 400 }}>
            {loading && (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-muted p-8">
                <div className="w-8 h-8 rounded-full border-2 border-violet/30 border-t-violet animate-spin" />
                <span className="text-sm">Refactoring code…</span>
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
                <Pencil size={36} className="opacity-20" />
                <p className="text-sm text-center">Paste your code and click Refactor</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Diff view — shown after output available */}
      {output && code && (
        <div className={`${cardBase} mb-4 overflow-hidden`}>
          <div className="flex items-center justify-between px-4 py-3 border-b dark:border-white/[0.06] border-black/[0.06]">
            <div className="flex items-center gap-2">
              <GitCompare size={14} className="text-violet-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Diff View</span>
              <span className="flex items-center gap-1.5 ml-2">
                <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-400/10 px-1.5 py-0.5 rounded">
                  <Plus size={9} />{diffStats.added}
                </span>
                <span className="flex items-center gap-1 text-[10px] font-semibold text-rose-400 bg-rose-400/10 px-1.5 py-0.5 rounded">
                  <Minus size={9} />{diffStats.removed}
                </span>
              </span>
            </div>
            <div className="flex gap-0.5">
              <button onClick={() => setViewMode('split')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${viewMode === 'split' ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                <Code2 size={11} />Split
              </button>
              <button onClick={() => setViewMode('diff')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${viewMode === 'diff' ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                <GitCompare size={11} />Unified
              </button>
            </div>
          </div>

          {viewMode === 'unified' && (
            <div className="overflow-auto" style={{ maxHeight: 500 }}>
              <table className="w-full text-xs font-mono border-collapse">
                <tbody>
                  {diff.map((line, i) => (
                    <tr key={i} className={
                      line.type === 'added'   ? 'bg-emerald-500/[0.08]' :
                      line.type === 'removed' ? 'bg-rose-500/[0.08]'    : ''
                    }>
                      <td className={`select-none w-8 pl-3 pr-2 text-right border-r text-[10px] leading-5
                        dark:border-white/[0.06] border-black/[0.06]
                        ${line.type === 'added' ? 'text-emerald-400 dark:border-emerald-500/20 border-emerald-300/30' :
                          line.type === 'removed' ? 'text-rose-400 dark:border-rose-500/20 border-rose-300/30' :
                          'text-muted'}`}>
                        {line.type === 'added' ? '+' : line.type === 'removed' ? '−' : ' '}
                      </td>
                      <td className={`pl-3 py-[1px] whitespace-pre leading-5 break-all
                        ${line.type === 'added'   ? 'dark:text-emerald-300 text-emerald-700' :
                          line.type === 'removed' ? 'dark:text-rose-300 text-rose-700 line-through opacity-70' :
                          'dark:text-slate-300 text-slate-600'}`}>
                        {line.text || '\u00a0'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewMode === 'split' && (
            <div className="grid grid-cols-2 divide-x dark:divide-white/[0.06] divide-black/[0.06] overflow-auto" style={{ maxHeight: 500 }}>
              {/* Old side */}
              <div>
                <div className="px-3 py-1.5 border-b dark:border-white/[0.06] border-black/[0.06] text-[10px] font-bold uppercase tracking-wider text-muted">Before</div>
                <table className="w-full text-xs font-mono border-collapse">
                  <tbody>
                    {diff.filter(d => d.type !== 'added').map((line, i) => (
                      <tr key={i} className={line.type === 'removed' ? 'bg-rose-500/[0.08]' : ''}>
                        <td className={`select-none w-8 text-right pr-2 pl-2 border-r text-[10px] leading-5
                          dark:border-white/[0.06] border-black/[0.06]
                          ${line.type === 'removed' ? 'text-rose-400' : 'text-muted'}`}>
                          {line.type === 'removed' ? '−' : ' '}
                        </td>
                        <td className={`pl-3 py-[1px] whitespace-pre leading-5 break-all
                          ${line.type === 'removed' ? 'dark:text-rose-300 text-rose-700' : 'dark:text-slate-300 text-slate-600'}`}>
                          {line.text || '\u00a0'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* New side */}
              <div>
                <div className="px-3 py-1.5 border-b dark:border-white/[0.06] border-black/[0.06] text-[10px] font-bold uppercase tracking-wider text-muted">After</div>
                <table className="w-full text-xs font-mono border-collapse">
                  <tbody>
                    {diff.filter(d => d.type !== 'removed').map((line, i) => (
                      <tr key={i} className={line.type === 'added' ? 'bg-emerald-500/[0.08]' : ''}>
                        <td className={`select-none w-8 text-right pr-2 pl-2 border-r text-[10px] leading-5
                          dark:border-white/[0.06] border-black/[0.06]
                          ${line.type === 'added' ? 'text-emerald-400' : 'text-muted'}`}>
                          {line.type === 'added' ? '+' : ' '}
                        </td>
                        <td className={`pl-3 py-[1px] whitespace-pre leading-5 break-all
                          ${line.type === 'added' ? 'dark:text-emerald-300 text-emerald-700' : 'dark:text-slate-300 text-slate-600'}`}>
                          {line.text || '\u00a0'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Explanation */}
      {explanation && (
        <div className={`${cardBase} p-4`}>
          <div className="flex items-center gap-2 mb-2">
            <FileText size={14} className="text-cyan-400" />
            <div className="text-xs font-bold uppercase tracking-wider text-muted">What Changed</div>
          </div>
          <p className="text-sm text-soft leading-relaxed whitespace-pre-wrap">{explanation}</p>
        </div>
      )}
    </div>
  )
}

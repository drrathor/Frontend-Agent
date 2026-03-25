import { useState, useCallback } from 'react'
import axios from 'axios'
import {
  Zap, Copy, Download, RefreshCw, Code2, Eye, Lightbulb,
  Maximize2, X, Smartphone, Tablet, Monitor, SplitSquareHorizontal,
  CheckCircle, AlertTriangle
} from 'lucide-react'
import { history } from '../lib/api'

const FRAMEWORKS = ['HTML/CSS', 'React', 'Vue 3', 'Next.js', 'Angular', 'Svelte', 'Bootstrap']
const STYLES     = ['Tailwind CSS', 'Bootstrap', 'Material UI', 'Plain CSS', 'Styled Components']

const EXAMPLES = [
  'Responsive login form with email, password, remember me and a gradient submit button',
  'Dark mode pricing table with 3 tiers, feature list, and highlighted recommended plan',
  'Animated hero section with floating particles, headline and CTA buttons',
  'Product card grid with image, title, price, rating stars, and add-to-cart button',
  'Sidebar navigation with collapsible menu, icons, active state, and user profile',
  'Dashboard stats row with animated counters, icons, and trend indicators',
  'Modal dialog with overlay, close button, form inputs, and action buttons',
  'Timeline component showing project milestones with icons and dates',
]

const DEVICES = [
  { id: 'mobile',  label: 'Mobile',  icon: Smartphone, width: '375px' },
  { id: 'tablet',  label: 'Tablet',  icon: Tablet,     width: '768px' },
  { id: 'desktop', label: 'Desktop', icon: Monitor,    width: '100%'  },
]

/* ─── Build a runnable HTML document for each framework ─── */
function buildPreviewDoc(code, framework, style) {
  const useTailwind   = style === 'Tailwind CSS'
  const useBootstrap  = style === 'Bootstrap' || framework === 'Bootstrap'

  const tailwindTag   = useTailwind  ? '<script src="https://cdn.tailwindcss.com"><\/script>' : ''
  const bootstrapTags = useBootstrap
    ? `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5/dist/css/bootstrap.min.css">
       <script src="https://cdn.jsdelivr.net/npm/bootstrap@5/dist/js/bootstrap.bundle.min.js"><\/script>`
    : ''
  const materialTag = style === 'Material UI'
    ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap">
       <link rel="stylesheet" href="https://fonts.googleapis.com/icon?family=Material+Icons">`
    : ''

  const baseStyle = '<style>*{box-sizing:border-box}body{margin:0;padding:16px;font-family:system-ui,sans-serif}</style>'

  /* ── HTML / Bootstrap: use code directly ── */
  if (framework === 'HTML/CSS' || framework === 'Bootstrap') {
    const isFullDoc = /^\s*<!doctype|^\s*<html/i.test(code)
    if (isFullDoc) return code
    return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${tailwindTag}${bootstrapTags}${materialTag}${baseStyle}
</head><body>${code}</body></html>`
  }

  /* ── React / Next.js: Babel standalone transpile ── */
  if (framework === 'React' || framework === 'Next.js') {
    const stripped = code
      .replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"]\s*;?\s*$/gm, '')
      .replace(/^export\s+default\s+/m, '')
      .replace(/^export\s+\{[^}]*\}\s*;?\s*$/gm, '')

    return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://unpkg.com/react@18/umd/react.development.js"><\/script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"><\/script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"><\/script>
${tailwindTag}${bootstrapTags}${materialTag}${baseStyle}
</head><body>
<div id="root"></div>
<script type="text/babel" data-presets="react">
const { useState, useEffect, useRef, useCallback, useMemo, useReducer, useContext } = React;
${stripped}

// Auto-detect root component
const __names__ = ['App','Component','Page','Home','Index','Main','Dashboard','Layout'];
let __Root__ = null;
for (const n of __names__) {
  try { if (typeof eval(n) === 'function') { __Root__ = eval(n); break; } } catch(e){}
}
if (!__Root__) __Root__ = () => React.createElement('div',
  {style:{color:'#ef4444',padding:'1rem',fontFamily:'monospace',fontSize:'14px'}},
  '⚠ Could not auto-detect component. Name your component App, Component, Page, or Home.'
);
ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(__Root__));
<\/script>
</body></html>`
  }

  /* ── Vue 3: parse SFC sections ── */
  if (framework === 'Vue 3') {
    const tplMatch   = code.match(/<template>([\s\S]*?)<\/template>/)
    const sctMatch   = code.match(/<script[^>]*>([\s\S]*?)<\/script>/)
    const styleMatch = code.match(/<style[^>]*>([\s\S]*?)<\/style>/)

    const template   = tplMatch   ? tplMatch[1].trim()   : '<div style="color:red">No &lt;template&gt; found</div>'
    const styleBlock = styleMatch ? styleMatch[1].trim() : ''
    let   scriptSrc  = sctMatch   ? sctMatch[1].trim()   : ''

    scriptSrc = scriptSrc
      .replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"]\s*;?\s*$/gm, '')
      .replace(/export\s+default\s+defineComponent\s*\(/, 'const __comp__ = Vue.defineComponent(')
      .replace(/export\s+default\s+\{/, 'const __comp__ = {')

    const escapedTemplate = template.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')

    return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://unpkg.com/vue@3/dist/vue.global.js"><\/script>
${tailwindTag}${bootstrapTags}${materialTag}
<style>${styleBlock}</style>${baseStyle}
</head><body>
<div id="app"></div>
<script>
const { createApp, ref, reactive, computed, onMounted, watch, defineComponent } = Vue;
${scriptSrc}
const __options__ = typeof __comp__ !== 'undefined' ? __comp__ : {};
__options__.template = \`${escapedTemplate}\`;
createApp(__options__).mount('#app');
<\/script>
</body></html>`
  }

  /* ── Svelte / Angular: need build step ── */
  return `<!DOCTYPE html><html><head><style>
body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;font-family:system-ui;background:#f8fafc}
.box{text-align:center;color:#64748b;padding:2rem}
.icon{font-size:3rem;margin-bottom:.5rem}
.title{font-weight:700;font-size:1.1rem;color:#1e293b;margin-bottom:.25rem}
.sub{font-size:.85rem}
</style></head><body>
<div class="box">
  <div class="icon">⚙️</div>
  <div class="title">${framework} requires a build step</div>
  <div class="sub">Copy the code and run it locally with your ${framework} project setup</div>
</div>
</body></html>`
}

/* ─── Preview iframe wrapper ─── */
function PreviewFrame({ doc, device, className = '' }) {
  const deviceWidth = DEVICES.find(d => d.id === device)?.width || '100%'
  return (
    <div className={`flex justify-center w-full h-full bg-[#f1f5f9] dark:bg-black/30 ${className}`}>
      <iframe
        key={doc}
        srcDoc={doc}
        sandbox="allow-scripts allow-same-origin"
        title="Live Preview"
        className="bg-white border-0 transition-all duration-300"
        style={{ width: deviceWidth, height: '100%', minHeight: '380px' }}
      />
    </div>
  )
}

export default function CodeGenerator() {
  const [prompt, setPrompt]           = useState('')
  const [framework, setFramework]     = useState('React')
  const [style, setStyle]             = useState('Tailwind CSS')
  const [loading, setLoading]         = useState(false)
  const [output, setOutput]           = useState('')
  const [error, setError]             = useState('')
  const [copied, setCopied]           = useState(false)
  const [activeTab, setActiveTab]     = useState('code')   // 'code' | 'preview' | 'split'
  const [device, setDevice]           = useState('desktop')
  const [showExamples, setShowExamples] = useState(false)
  const [fullscreen, setFullscreen]   = useState(false)
  const [previewKey, setPreviewKey]   = useState(0)        // force iframe refresh

  const previewDoc = output ? buildPreviewDoc(output, framework, style) : ''
  const canPreview = Boolean(output) && !loading

  const generate = async (customPrompt) => {
    const p = customPrompt || prompt
    if (!p.trim()) return
    setLoading(true); setError(''); setOutput('')
    setActiveTab('code')
    try {
      const apiKey = localStorage.getItem('gemini-api-key') || ''
      const { data } = await axios.post('/api/generate', { prompt: p, framework, styling: style, apiKey })
      const code = data.code || data.html || data.content || JSON.stringify(data, null, 2)
      setOutput(code)
      setPreviewKey(k => k + 1)
      history.add({ type: 'Code Generator', prompt: p, framework, output: code })
    } catch (e) {
      setError(e.response?.data?.error || e.message)
    } finally { setLoading(false) }
  }

  const copy = () => { navigator.clipboard.writeText(output); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  const download = () => {
    const extMap = { React: 'jsx', 'Vue 3': 'vue', 'Next.js': 'jsx', Angular: 'ts', Svelte: 'svelte' }
    const ext = extMap[framework] || 'html'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([output], { type: 'text/plain' }))
    a.download = `generated.${ext}`; a.click()
    URL.revokeObjectURL(a.href)
  }

  const needsBuild = ['Angular', 'Svelte'].includes(framework)

  return (
    <div className="max-w-full">
      {/* ── Fullscreen Preview Modal ── */}
      {fullscreen && (
        <div className="fixed inset-0 z-[999] flex flex-col dark:bg-[#1A2332] bg-slate-100">
          <div className="flex items-center justify-between px-4 py-2 border-b dark:border-white/[0.08] border-black/[0.08] flex-shrink-0">
            <div className="flex items-center gap-3">
              <Eye size={14} className="text-violet-400" />
              <span className="text-sm font-semibold text-head">Live Preview — {framework} · {style}</span>
              {needsBuild && (
                <span className="flex items-center gap-1 text-[10px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full font-semibold">
                  <AlertTriangle size={10} />Requires build step
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {/* Device toggle */}
              <div className="flex gap-0.5 border dark:border-white/[0.08] border-black/[0.08] rounded-lg p-0.5">
                {DEVICES.map(({ id, icon: Icon, label }) => (
                  <button key={id} onClick={() => setDevice(id)} title={label}
                    className={`p-1.5 rounded-md transition ${device === id ? 'dark:bg-white/[0.12] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                    <Icon size={13} />
                  </button>
                ))}
              </div>
              <button onClick={() => setPreviewKey(k => k + 1)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                  dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.1]
                  bg-black/[0.05] text-slate-600 hover:bg-black/[0.08]">
                <RefreshCw size={11} />Refresh
              </button>
              <button onClick={() => setFullscreen(false)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                  dark:bg-white/[0.06] dark:text-rose-400 dark:hover:bg-rose/[0.1]
                  bg-rose/[0.06] text-rose-500 hover:bg-rose/[0.1]">
                <X size={12} />Close
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden">
            <PreviewFrame key={previewKey} doc={previewDoc} device={device} className="h-full" />
          </div>
        </div>
      )}

      {/* ── Page header ── */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Code2 size={20} className="text-cyan-400" />
          <h1 className="text-2xl font-black text-head tracking-tight">Code Generator</h1>
        </div>
        <p className="text-sm text-muted">Describe a UI component or page — get production-ready code instantly</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-5">
        {/* ── Left panel ── */}
        <div className="space-y-4">
          {/* Prompt */}
          <div className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted">Describe Your UI</label>
              <button onClick={() => setShowExamples(s => !s)}
                className="flex items-center gap-1 text-[10px] font-semibold text-violet-400 hover:text-violet-300 transition">
                <Lightbulb size={11} />Examples
              </button>
            </div>
            {showExamples && (
              <div className="mb-3 space-y-1.5">
                {EXAMPLES.map(ex => (
                  <button key={ex} onClick={() => { setPrompt(ex); setShowExamples(false) }}
                    className="w-full text-left text-[11px] px-2.5 py-1.5 rounded-lg border transition
                      dark:border-white/[0.06] dark:text-slate-400 dark:hover:border-violet/30 dark:hover:text-violet-300 dark:hover:bg-violet/[0.06]
                      border-black/[0.06] text-slate-500 hover:border-violet/25 hover:bg-violet/[0.04]">
                    {ex}
                  </button>
                ))}
              </div>
            )}
            <textarea
              value={prompt} onChange={e => setPrompt(e.target.value)}
              placeholder="e.g. A responsive login form with email, password, remember me, and a gradient submit button..."
              className="w-full h-32 text-sm rounded-xl p-3 resize-none outline-none font-sans leading-relaxed
                dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200 dark:placeholder-slate-600
                bg-slate-50 border border-black/[0.08] text-slate-800 placeholder-slate-400
                focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition"
              onKeyDown={e => e.key === 'Enter' && e.ctrlKey && generate()}
            />
            <div className="text-[11px] text-muted mt-1.5">Ctrl+Enter to generate</div>
          </div>

          {/* Framework */}
          <div className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
            <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2.5">Framework</label>
            <div className="flex flex-wrap gap-1.5">
              {FRAMEWORKS.map(f => (
                <button key={f} onClick={() => setFramework(f)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all
                    ${framework === f
                      ? 'bg-violet/[0.15] text-violet-300 border-violet/40'
                      : 'dark:border-white/[0.08] dark:text-slate-400 dark:hover:border-violet/30 border-black/[0.08] text-slate-500 hover:border-violet/20'}`}>{f}
                </button>
              ))}
            </div>
          </div>

          {/* Styling */}
          <div className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
            <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2.5">Styling</label>
            <div className="flex flex-wrap gap-1.5">
              {STYLES.map(s => (
                <button key={s} onClick={() => setStyle(s)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all
                    ${style === s
                      ? 'bg-cyan/[0.12] text-cyan border-cyan/30'
                      : 'dark:border-white/[0.08] dark:text-slate-400 dark:hover:border-cyan/30 border-black/[0.08] text-slate-500 hover:border-cyan/20'}`}>{s}
                </button>
              ))}
            </div>
          </div>

          <button onClick={() => generate()} disabled={loading || !prompt.trim()}
            className="btn-shimmer w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl
              text-sm font-bold text-white transition-all duration-200
              bg-gradient-to-r from-violet to-[#5BA3F5]
              shadow-[0_4px_20px_rgba(74,144,226,0.35)]
              hover:shadow-[0_8px_30px_rgba(74,144,226,0.5)] hover:-translate-y-0.5
              disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none">
            {loading ? <><RefreshCw size={15} className="animate-spin" />Generating...</> : <><Zap size={15} />Generate Code</>}
          </button>

          {/* Preview quick-launch */}
          {canPreview && (
            <div className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
              <div className="text-xs font-bold uppercase tracking-widest text-muted mb-3">Preview</div>
              <div className="flex gap-2 mb-3">
                {DEVICES.map(({ id, icon: Icon, label }) => (
                  <button key={id} onClick={() => setDevice(id)}
                    className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-xl border text-xs font-semibold transition
                      ${device === id
                        ? 'border-violet/40 bg-violet/[0.08] text-violet-300'
                        : 'dark:border-white/[0.07] border-black/[0.07] text-muted hover:border-violet/25'}`}>
                    <Icon size={16} />
                    {label}
                  </button>
                ))}
              </div>
              <button onClick={() => { setFullscreen(true); setPreviewKey(k => k + 1) }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold
                  bg-gradient-to-r from-emerald-500 to-cyan-500 text-white
                  shadow-[0_4px_16px_rgba(16,185,129,0.3)] hover:shadow-[0_6px_24px_rgba(16,185,129,0.45)]
                  hover:-translate-y-0.5 transition-all">
                <Maximize2 size={14} />Open Fullscreen Preview
              </button>
              {needsBuild && (
                <p className="text-[10px] text-amber-400 mt-2 text-center">
                  ⚠ {framework} preview is limited — full rendering requires a build step
                </p>
              )}
            </div>
          )}
        </div>

        {/* ── Output panel ── */}
        <div className="rounded-2xl border overflow-hidden dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08] flex flex-col">
          {/* Toolbar */}
          <div className="flex items-center justify-between px-4 py-3 border-b dark:border-white/[0.06] border-black/[0.06] flex-shrink-0 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${output ? 'bg-emerald animate-pulse-dot' : 'bg-slate-500'}`} />
              {/* View mode tabs */}
              <div className="flex gap-0.5">
                <button onClick={() => setActiveTab('code')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition
                    ${activeTab === 'code' ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                  <Code2 size={11} />Code
                </button>
                {canPreview && (
                  <>
                    <button onClick={() => setActiveTab('preview')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition
                        ${activeTab === 'preview' ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                      <Eye size={11} />Preview
                    </button>
                    <button onClick={() => setActiveTab('split')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition
                        ${activeTab === 'split' ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                      <SplitSquareHorizontal size={11} />Split
                    </button>
                  </>
                )}
              </div>
              {output && <span className="text-[10px] text-muted">{framework} · {style}</span>}
            </div>

            {output && (
              <div className="flex gap-1.5 flex-wrap">
                {/* Device toggle (shown in preview/split mode) */}
                {(activeTab === 'preview' || activeTab === 'split') && (
                  <div className="flex gap-0.5 border dark:border-white/[0.08] border-black/[0.08] rounded-lg p-0.5">
                    {DEVICES.map(({ id, icon: Icon, label }) => (
                      <button key={id} onClick={() => setDevice(id)} title={label}
                        className={`p-1.5 rounded-md transition ${device === id ? 'dark:bg-white/[0.12] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                        <Icon size={13} />
                      </button>
                    ))}
                  </div>
                )}
                {canPreview && (
                  <button onClick={() => { setFullscreen(true); setPreviewKey(k => k + 1) }}
                    title="Fullscreen Preview"
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                      dark:bg-emerald/[0.08] dark:border dark:border-emerald/20 dark:text-emerald-400 dark:hover:bg-emerald/[0.14]
                      bg-emerald/[0.07] border border-emerald/15 text-emerald-600 hover:bg-emerald/[0.12]">
                    <Maximize2 size={11} />Check Preview
                  </button>
                )}
                <button onClick={() => generate()}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                    dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                    bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                  <RefreshCw size={11} />Regenerate
                </button>
                <button onClick={copy}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                    dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                    bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                  {copied ? <><CheckCircle size={11} className="text-emerald-400" />Copied!</> : <><Copy size={11} />Copy</>}
                </button>
                <button onClick={download}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                    dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                    bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                  <Download size={11} />Save
                </button>
              </div>
            )}
          </div>

          {/* Content area */}
          <div className="flex-1 overflow-hidden" style={{ minHeight: '420px' }}>

            {/* Loading */}
            {loading && (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-muted" style={{ minHeight: '420px' }}>
                <div className="w-10 h-10 rounded-full border-2 border-violet/30 border-t-violet animate-spin" />
                <span className="text-sm">AI is generating your code…</span>
              </div>
            )}

            {/* Error */}
            {error && !loading && (
              <div className="p-4">
                <div className="p-4 rounded-xl bg-rose/[0.1] border border-rose/20 text-rose-400 text-sm">{error}</div>
              </div>
            )}

            {/* Code view */}
            {output && !loading && activeTab === 'code' && (
              <div className="overflow-auto h-full" style={{ minHeight: '420px' }}>
                <pre className="p-4 text-xs font-mono leading-relaxed dark:text-slate-300 text-slate-700 whitespace-pre-wrap break-words">
                  {output}
                </pre>
              </div>
            )}

            {/* Preview view */}
            {output && !loading && activeTab === 'preview' && (
              <div className="h-full flex flex-col" style={{ minHeight: '420px' }}>
                <div className="px-3 py-2 border-b dark:border-white/[0.06] border-black/[0.06] flex items-center justify-between flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <Eye size={12} className="text-emerald-400" />
                    <span className="text-[11px] text-muted font-semibold">
                      Live Preview — {framework} rendered in sandbox iframe
                    </span>
                    {needsBuild && (
                      <span className="text-[10px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                        <AlertTriangle size={9} />Build required
                      </span>
                    )}
                  </div>
                  <button onClick={() => setPreviewKey(k => k + 1)}
                    className="flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-head transition">
                    <RefreshCw size={10} />Refresh
                  </button>
                </div>
                <div className="flex-1">
                  <PreviewFrame key={previewKey} doc={previewDoc} device={device} className="h-full" />
                </div>
              </div>
            )}

            {/* Split view: code left, preview right */}
            {output && !loading && activeTab === 'split' && (
              <div className="grid grid-cols-2 divide-x dark:divide-white/[0.06] divide-black/[0.06] h-full" style={{ minHeight: '420px' }}>
                <div className="overflow-auto">
                  <div className="px-3 py-1.5 border-b dark:border-white/[0.06] border-black/[0.06] text-[10px] font-bold uppercase tracking-wider text-muted">
                    Code
                  </div>
                  <pre className="p-3 text-xs font-mono leading-relaxed dark:text-slate-300 text-slate-700 whitespace-pre-wrap break-words">
                    {output}
                  </pre>
                </div>
                <div className="flex flex-col">
                  <div className="px-3 py-1.5 border-b dark:border-white/[0.06] border-black/[0.06] flex items-center justify-between flex-shrink-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Live Preview</span>
                    {needsBuild && (
                      <span className="text-[9px] text-amber-400 font-semibold">⚠ Build required</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <PreviewFrame key={previewKey} doc={previewDoc} device={device} className="h-full" />
                  </div>
                </div>
              </div>
            )}

            {/* Empty state */}
            {!output && !loading && !error && (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-muted" style={{ minHeight: '420px' }}>
                <Code2 size={40} className="opacity-20" />
                <p className="text-sm">Describe your UI and click Generate Code</p>
                <p className="text-xs opacity-60">Click "Examples" for inspiration</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

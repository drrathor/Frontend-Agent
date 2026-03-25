import { useState, useRef } from 'react'
import axios from 'axios'
import {
  Upload, Link, Zap, Copy, Download, Figma,
  Eye, Code2, Maximize2, X, Smartphone, Tablet, Monitor, RefreshCw
} from 'lucide-react'
import { history } from '../lib/api'

const FRAMEWORKS = ['HTML/CSS', 'React', 'Vue 3', 'Tailwind CSS', 'Bootstrap']

const DEVICES = [
  { id: 'mobile',  icon: Smartphone, label: 'Mobile',  width: '375px' },
  { id: 'tablet',  icon: Tablet,     label: 'Tablet',  width: '768px' },
  { id: 'desktop', icon: Monitor,    label: 'Desktop', width: '100%'  },
]

/* ── Strip markdown code fences if present ── */
function stripFences(code) {
  return code
    .replace(/^```[\w]*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
    .trim()
}

/* ── Build runnable preview HTML ── */
function buildPreviewDoc(rawCode, framework) {
  const code = stripFences(rawCode)

  const isTailwind  = framework === 'Tailwind CSS'
  const isBootstrap = framework === 'Bootstrap'
  const isReact     = framework === 'React'
  const isVue       = framework === 'Vue 3'

  const tailwindTag   = isTailwind  ? '<script src="https://cdn.tailwindcss.com"><\/script>' : ''
  const bootstrapTags = isBootstrap
    ? `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5/dist/css/bootstrap.min.css">
       <script src="https://cdn.jsdelivr.net/npm/bootstrap@5/dist/js/bootstrap.bundle.min.js"><\/script>`
    : ''

  /* ── HTML / Tailwind / Bootstrap ── */
  if (!isReact && !isVue) {
    const isFullDoc = /^\s*<!doctype|^\s*<html/i.test(code)
    if (isFullDoc) return code
    return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${tailwindTag}${bootstrapTags}
<style>*{box-sizing:border-box}body{margin:0;padding:16px;font-family:system-ui,sans-serif}</style>
</head><body>${code}</body></html>`
  }

  /* ── React ── */
  if (isReact) {
    let c = code
    // Strip imports, export default, import.meta
    c = c.replace(/import\.meta\.env\.[A-Z_a-z0-9]*/g, '""')
    c = c.replace(/import\.meta/g, '{}')
    c = c.replace(/import\s+\{[\s\S]*?\}\s+from\s+['"][^'"]*['"]\s*;?/g, '')
    c = c.replace(/import\s+\w+\s*,?\s*\{[\s\S]*?\}\s+from\s+['"][^'"]*['"]\s*;?/g, '')
    c = c.replace(/import\s+\w+\s+from\s+['"][^'"]*['"]\s*;?/g, '')
    c = c.replace(/import\s+['"][^'"]*['"]\s*;?/g, '')
    c = c.replace(/import\s*\([^)]*\)/g, 'Promise.resolve({})')
    c = c.replace(/export\s+default\s+/g, '')
    c = c.replace(/export\s+\{[^}]*\}\s*;?/g, '')
    c = c.replace(/export\s+(const|let|var|function|class)/g, '$1')

    return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://unpkg.com/react@18/umd/react.development.js"><\/script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"><\/script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"><\/script>
<script src="https://cdn.tailwindcss.com"><\/script>
<style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,sans-serif}</style>
</head><body>
<div id="root"></div>
<script type="text/babel" data-presets="react,typescript" data-type="script">
(function(){
const { useState, useEffect, useRef, useCallback, useMemo } = React;
const Link = ({to,children,className,style}) => React.createElement('a',{href:to||'#',className,style},children);
const useNavigate = () => ()=>{};
const useParams   = () => ({});

${c}

const __NAMES__ = ['App','Component','Page','Home','Dashboard','Main'];
let __Root__ = null;
for (const n of __NAMES__) { try { if(typeof eval(n)==='function'){__Root__=eval(n);break;} }catch(e){} }
if (!__Root__) __Root__ = () => React.createElement('div',
  {style:{padding:'1.5rem',color:'#ef4444',fontFamily:'monospace',fontSize:'13px',border:'1px solid #fecaca',borderRadius:'8px',margin:'1rem',background:'#fff5f5'}},
  '⚠ Could not auto-detect component. Name it App, Component, or Page.'
);
try {
  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(__Root__));
} catch(e) {
  document.getElementById('root').innerHTML = '<div style="padding:1.5rem;color:#ef4444;font-family:monospace;font-size:13px;border:1px solid #fecaca;border-radius:8px;margin:1rem;background:#fff5f5"><b>Preview Error:</b><br>'+e.message+'</div>';
}
})();
<\/script>
</body></html>`
  }

  /* ── Vue 3 ── */
  if (isVue) {
    const tplMatch  = code.match(/<template>([\s\S]*?)<\/template>/)
    const sctMatch  = code.match(/<script[^>]*>([\s\S]*?)<\/script>/)
    const styMatch  = code.match(/<style[^>]*>([\s\S]*?)<\/style>/)

    const template  = tplMatch ? tplMatch[1].trim() : '<div>' + stripFences(code) + '</div>'
    const styleBlk  = styMatch ? styMatch[1].trim() : ''
    let   scriptSrc = sctMatch ? sctMatch[1].trim() : ''
    scriptSrc = scriptSrc
      .replace(/import\s+\{[\s\S]*?\}\s+from\s+['"][^'"]*['"]\s*;?/g, '')
      .replace(/import\s+\w+\s+from\s+['"][^'"]*['"]\s*;?/g, '')
      .replace(/export\s+default\s+defineComponent\s*\(/, 'const __comp__ = Vue.defineComponent(')
      .replace(/export\s+default\s+\{/, 'const __comp__ = {')

    const esc = template.replace(/\\/g,'\\\\').replace(/`/g,'\\`').replace(/\$\{/g,'\\${')

    return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://unpkg.com/vue@3/dist/vue.global.js"><\/script>
<script src="https://cdn.tailwindcss.com"><\/script>
<style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,sans-serif}${styleBlk}<\/style>
</head><body>
<div id="app"></div>
<script>
const { createApp, ref, reactive, computed, onMounted, watch, defineComponent } = Vue;
${scriptSrc}
const __options__ = typeof __comp__ !== 'undefined' ? __comp__ : {};
__options__.template = \`${esc}\`;
try { createApp(__options__).mount('#app'); } catch(e) {
  document.getElementById('app').innerHTML = '<div style="padding:1.5rem;color:#ef4444;font-family:monospace;font-size:13px">Preview Error: '+e.message+'</div>';
}
<\/script>
</body></html>`
  }

  return code
}

export default function FigmaImport() {
  const [mode, setMode]         = useState('upload')
  const [file, setFile]         = useState(null)
  const [imgPreview, setImgPreview] = useState(null)
  const [url, setUrl]           = useState('')
  const [framework, setFramework] = useState('HTML/CSS')
  const [loading, setLoading]   = useState(false)
  const [output, setOutput]     = useState('')
  const [error, setError]       = useState('')
  const [copied, setCopied]     = useState(false)
  const [dragging, setDragging] = useState(false)
  const [activeTab, setActiveTab] = useState('code')   // 'code' | 'preview'
  const [device, setDevice]     = useState('desktop')
  const [fullscreen, setFullscreen] = useState(false)
  const [previewKey, setPreviewKey] = useState(0)
  const inputRef = useRef()

  const handleFile = (f) => {
    if (!f || !f.type.startsWith('image/')) return
    setFile(f); setImgPreview(URL.createObjectURL(f)); setError('')
  }

  const generate = async () => {
    setLoading(true); setError(''); setOutput(''); setActiveTab('code')
    try {
      const apiKey = localStorage.getItem('gemini-api-key') || ''
      let data
      if (mode === 'upload' && file) {
        const form = new FormData()
        form.append('image', file)
        form.append('framework', framework)
        form.append('apiKey', apiKey)
        ;({ data } = await axios.post('/api/ai-agent/generate', form, {
          headers: { 'Content-Type': 'multipart/form-data', 'x-api-key': apiKey }
        }))
      } else {
        ;({ data } = await axios.post('/api/ai-agent/figma-url', { url, framework, apiKey }))
      }
      const code = data.code || data.html || data.content || ''
      setOutput(code)
      setPreviewKey(k => k + 1)
      history.add({ type: 'Figma Import', prompt: file?.name || url, framework, output: code })
    } catch (e) {
      setError(e.response?.data?.error || e.message)
    } finally { setLoading(false) }
  }

  const copy = () => { navigator.clipboard.writeText(output); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  const save = () => {
    const extMap = { React: 'jsx', 'Vue 3': 'vue' }
    const ext = extMap[framework] || 'html'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([output], { type: 'text/plain' }))
    a.download = `figma-export.${ext}`; a.click()
    URL.revokeObjectURL(a.href)
  }

  const previewDoc = output ? buildPreviewDoc(output, framework) : ''
  const canPreview = Boolean(output) && !loading

  return (
    <div className="max-w-full">

      {/* ── Fullscreen Preview ── */}
      {fullscreen && (
        <div className="fixed inset-0 z-[999] flex flex-col dark:bg-[#1A2332] bg-slate-100">
          <div className="flex items-center justify-between px-4 py-2 border-b dark:border-white/[0.08] border-black/[0.08] flex-shrink-0 bg-white/90 dark:bg-black/60 backdrop-blur">
            <div className="flex items-center gap-3">
              <Eye size={14} className="text-violet-400" />
              <span className="text-sm font-semibold text-head">Live Preview — {framework}</span>
            </div>
            <div className="flex items-center gap-2">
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
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold
                  dark:bg-white/[0.06] dark:text-rose-400 dark:hover:bg-rose/[0.1]
                  bg-rose/[0.06] text-rose-500 hover:bg-rose/[0.1] transition">
                <X size={12} />Close
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden flex justify-center bg-slate-100 dark:bg-black/30">
            <iframe
              key={previewKey}
              srcDoc={previewDoc}
              sandbox="allow-scripts allow-same-origin"
              title="Live Preview"
              className="bg-white border-0 transition-all duration-300"
              style={{ width: DEVICES.find(d => d.id === device)?.width || '100%', height: '100%' }}
            />
          </div>
        </div>
      )}

      {/* ── Header ── */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Figma size={20} className="text-violet-400" />
          <h1 className="text-2xl font-black text-head tracking-tight">Figma Import</h1>
        </div>
        <p className="text-sm text-muted">Upload a design screenshot or paste a Figma URL — AI converts it to code</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-5">
        {/* ── Left panel ── */}
        <div className="space-y-4">
          {/* Mode tabs */}
          <div className="flex gap-1 p-1 rounded-xl dark:bg-black/30 bg-black/[0.06]">
            {[{ k: 'upload', label: 'Upload Image' }, { k: 'url', label: 'Figma URL' }].map(t => (
              <button key={t.k} onClick={() => setMode(t.k)}
                className={`flex-1 py-2 rounded-lg text-xs font-bold transition
                  ${mode === t.k ? 'dark:bg-white/[0.1] bg-white shadow text-head' : 'text-muted'}`}>
                {t.label}
              </button>
            ))}
          </div>

          {mode === 'upload' ? (
            <div
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]) }}
              onClick={() => inputRef.current.click()}
              className={`rounded-2xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center p-8 text-center transition
                ${dragging ? 'border-violet/60 bg-violet/[0.08]' : 'dark:border-white/[0.1] dark:hover:border-violet/40 border-black/[0.1] hover:border-violet/30'}`}
              style={{ minHeight: 160 }}>
              <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={e => handleFile(e.target.files[0])} />
              {imgPreview ? (
                <img src={imgPreview} alt="preview" className="max-h-32 rounded-lg object-contain" />
              ) : (
                <>
                  <Upload size={28} className="text-muted mb-2 opacity-50" />
                  <p className="text-sm font-semibold text-soft">Drop image or click to upload</p>
                  <p className="text-xs text-muted mt-1">PNG, JPG, WebP supported</p>
                </>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Figma URL</label>
              <div className="flex gap-2">
                <input value={url} onChange={e => setUrl(e.target.value)}
                  placeholder="https://figma.com/..."
                  className="flex-1 text-sm rounded-xl px-3 py-2.5 outline-none
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08] text-slate-800
                    focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
                <Link size={16} className="text-muted self-center flex-shrink-0" />
              </div>
            </div>
          )}

          {/* Framework */}
          <div className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
            <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2.5">Output Framework</label>
            <div className="flex flex-wrap gap-1.5">
              {FRAMEWORKS.map(f => (
                <button key={f} onClick={() => setFramework(f)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition
                    ${framework === f
                      ? 'bg-violet/[0.15] text-violet-300 border-violet/40'
                      : 'dark:border-white/[0.08] dark:text-slate-400 border-black/[0.08] text-slate-500 hover:border-violet/30'}`}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          <button onClick={generate} disabled={loading || (mode === 'upload' ? !file : !url.trim())}
            className="btn-shimmer w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white
              bg-gradient-to-r from-violet to-violet-500 shadow-[0_4px_20px_rgba(74,144,226,0.35)]
              hover:shadow-[0_8px_30px_rgba(74,144,226,0.5)] hover:-translate-y-0.5 transition-all
              disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none">
            {loading
              ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Converting…</>
              : <><Zap size={15} />Convert to Code</>}
          </button>

          {/* Preview launcher card */}
          {canPreview && (
            <div className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
              <div className="text-xs font-bold uppercase tracking-widest text-muted mb-3">Live Preview</div>
              <div className="flex gap-2 mb-3">
                {DEVICES.map(({ id, icon: Icon, label }) => (
                  <button key={id} onClick={() => setDevice(id)}
                    className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-xl border text-xs font-semibold transition
                      ${device === id
                        ? 'border-violet/40 bg-violet/[0.08] text-violet-300'
                        : 'dark:border-white/[0.07] border-black/[0.07] text-muted hover:border-violet/25'}`}>
                    <Icon size={16} />{label}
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
            </div>
          )}
        </div>

        {/* ── Output panel ── */}
        <div className="rounded-2xl border overflow-hidden flex flex-col dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
          {/* Toolbar */}
          <div className="flex items-center justify-between px-4 py-3 border-b dark:border-white/[0.06] border-black/[0.06] flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${output ? 'bg-emerald animate-pulse-dot' : 'bg-slate-500'}`} />
              {/* Tabs */}
              <div className="flex gap-0.5">
                <button onClick={() => setActiveTab('code')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition
                    ${activeTab === 'code' ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                  <Code2 size={11} />Code
                </button>
                {canPreview && (
                  <button onClick={() => setActiveTab('preview')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition
                      ${activeTab === 'preview' ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                    <Eye size={11} />Preview
                  </button>
                )}
              </div>
              {output && <span className="text-[10px] text-muted">{framework}</span>}
            </div>

            {output && (
              <div className="flex gap-1.5 flex-wrap">
                {/* Device toggle in preview mode */}
                {activeTab === 'preview' && (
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
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                      dark:bg-emerald/[0.08] dark:border dark:border-emerald/20 dark:text-emerald-400 dark:hover:bg-emerald/[0.14]
                      bg-emerald/[0.07] border border-emerald/15 text-emerald-600 hover:bg-emerald/[0.12]">
                    <Maximize2 size={11} />Check Preview
                  </button>
                )}
                <button onClick={copy}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                    dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                    bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                  <Copy size={12} />{copied ? 'Copied!' : 'Copy'}
                </button>
                <button onClick={save}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                    dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                    bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                  <Download size={12} />Save
                </button>
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-auto" style={{ minHeight: 400 }}>
            {loading && (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-muted" style={{ minHeight: 400 }}>
                <div className="w-10 h-10 rounded-full border-2 border-violet/30 border-t-violet animate-spin" />
                <span className="text-sm">Analyzing design…</span>
              </div>
            )}

            {error && !loading && (
              <div className="p-4">
                <div className="p-4 rounded-xl bg-rose/[0.1] border border-rose/20 text-rose-400 text-sm">{error}</div>
              </div>
            )}

            {/* Code view */}
            {output && !loading && activeTab === 'code' && (
              <pre className="p-4 text-xs font-mono leading-relaxed dark:text-slate-300 text-slate-700 whitespace-pre-wrap break-words">
                {output}
              </pre>
            )}

            {/* Preview view */}
            {output && !loading && activeTab === 'preview' && (
              <div className="flex flex-col h-full" style={{ minHeight: 400 }}>
                <div className="px-3 py-2 border-b dark:border-white/[0.06] border-black/[0.06] flex items-center justify-between flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <Eye size={12} className="text-emerald-400" />
                    <span className="text-[11px] text-muted font-semibold">Live Preview — {framework} rendered in sandbox iframe</span>
                  </div>
                  <button onClick={() => setPreviewKey(k => k + 1)}
                    className="flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-head transition">
                    <RefreshCw size={10} />Refresh
                  </button>
                </div>
                <div className="flex-1 flex justify-center bg-slate-100 dark:bg-black/30">
                  <iframe
                    key={previewKey}
                    srcDoc={previewDoc}
                    sandbox="allow-scripts allow-same-origin"
                    title="Live Preview"
                    className="bg-white border-0 transition-all duration-300"
                    style={{
                      width: DEVICES.find(d => d.id === device)?.width || '100%',
                      height: '100%',
                      minHeight: '360px'
                    }}
                  />
                </div>
              </div>
            )}

            {/* Empty state */}
            {!output && !loading && !error && (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-muted" style={{ minHeight: 400 }}>
                <Figma size={40} className="opacity-20" />
                <p className="text-sm">Upload a design or paste a Figma URL to get started</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

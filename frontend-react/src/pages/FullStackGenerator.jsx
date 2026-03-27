import { useState } from 'react'
import axios from 'axios'
import JSZip from 'jszip'
import {
  Layers, Zap, Copy, Download, RefreshCw, ChevronDown, ChevronUp,
  Eye, Maximize2, X, Smartphone, Tablet, Monitor, AlertTriangle, Info
} from 'lucide-react'
import { history } from '../lib/api'

const FRONTEND_FRAMEWORKS = ['React', 'Vue 3', 'Next.js', 'Angular', 'Svelte', 'HTML/CSS']
const BACKEND_FRAMEWORKS  = ['Express.js', 'FastAPI', 'Django', 'NestJS', 'Laravel']
const DATABASES           = ['MongoDB', 'PostgreSQL', 'MySQL', 'SQLite', 'Firebase']
const AUTH_OPTIONS        = ['None', 'JWT', 'Session', 'OAuth 2.0', 'Firebase Auth']

const FILE_COLORS = {
  js: 'text-yellow-400', jsx: 'text-cyan-400', ts: 'text-blue-400', tsx: 'text-blue-300',
  py: 'text-green-400', html: 'text-orange-400', css: 'text-pink-400', json: 'text-amber-300',
  env: 'text-rose-400', md: 'text-slate-400', sql: 'text-violet-400', vue: 'text-emerald-400',
}
const getExt   = name => name?.split('.').pop()?.toLowerCase() || ''
const getColor = name => FILE_COLORS[getExt(name)] || 'text-slate-400'

const DEVICES = [
  { id: 'mobile',  icon: Smartphone, label: 'Mobile',  width: '375px' },
  { id: 'tablet',  icon: Tablet,     label: 'Tablet',  width: '768px' },
  { id: 'desktop', icon: Monitor,    label: 'Desktop', width: '100%'  },
]

/* ─── Aggressively clean generated code for in-browser preview ─── */
function cleanCode(raw) {
  let c = raw || ''

  // 1. Replace import.meta FIRST (before removing imports)
  c = c.replace(/import\.meta\.env\.[A-Z_a-z0-9]*/g, '""')
  c = c.replace(/import\.meta\.env/g, '{}')
  c = c.replace(/import\.meta/g, '{}')

  // 2. Remove multi-line static imports  {…} from '…'
  c = c.replace(/import\s+type\s+\{[^}]*\}\s+from\s+['"][^'"]*['"]\s*;?/g, '')   // import type
  c = c.replace(/import\s+\{[\s\S]*?\}\s+from\s+['"][^'"]*['"]\s*;?/g, '')        // import { … }
  c = c.replace(/import\s+\w+\s*,\s*\{[\s\S]*?\}\s+from\s+['"][^'"]*['"]\s*;?/g, '') // import X, { … }
  c = c.replace(/import\s+\*\s+as\s+\w+\s+from\s+['"][^'"]*['"]\s*;?/g, '')      // import * as X
  c = c.replace(/import\s+\w+\s+from\s+['"][^'"]*['"]\s*;?/g, '')                 // import X
  c = c.replace(/import\s+['"][^'"]*['"]\s*;?/g, '')                              // import 'side-effect'
  c = c.replace(/import\s*\([^)]*\)/g, 'Promise.resolve({})')                     // dynamic import()

  // 3. Remove require() calls that might still use module resolution
  c = c.replace(/require\s*\(\s*['"][^'"]*['"]\s*\)/g, '{}')

  // 4. Transform exports
  c = c.replace(/export\s+default\s+/g, '')
  c = c.replace(/export\s+\{[^}]*\}(\s+from\s+['"][^'"]*['"])?\s*;?/g, '')
  c = c.replace(/export\s+(const|let|var|function|class|async\s+function)/g, '$1')
  c = c.replace(/export\s+type\s+\{[^}]*\}\s*;?/g, '')

  // 5. Remove TypeScript interface/type declarations (Babel handles the rest)
  c = c.replace(/^\s*interface\s+\w+[\s\S]*?\n\}/gm, '')
  c = c.replace(/^\s*type\s+\w+\s*=\s*[^;{]+;/gm, '')

  return c
}

/* ─── Unescape literal \n \t \r from AI-returned file content ─── */
function unescapeContent(content) {
  if (!content) return ''
  return content
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '')
}

/* ─── Build a runnable preview from generated files ─── */
function buildPreview(files, frontendFramework) {
  const find    = rx => files.find(f => rx.test(f.path || f.name || ''))
  const findAll = rx => files.filter(f => rx.test(f.path || f.name || ''))

  /* ── HTML/CSS ── */
  if (frontendFramework === 'HTML/CSS') {
    const html = find(/frontend\/index\.html$/i) || find(/index\.html$/i)
    if (html?.content) return unescapeContent(html.content)
    return wrapHtml('<h2 style="color:#64748b;font-family:system-ui">No index.html found in generated files.</h2>')
  }

  /* ── React / Next.js ── */
  if (frontendFramework === 'React' || frontendFramework === 'Next.js') {
    // Primary: files under frontend/src/
    let compFiles = findAll(/frontend\/src\/.+\.(jsx?|tsx?)$/i)
      .filter(f => !/\/(main|index)\.(jsx?|tsx?)$/i.test(f.path || f.name || ''))

    // Fallback: any jsx/tsx files if primary match found nothing
    if (compFiles.length === 0) {
      compFiles = files.filter(f => {
        const p = f.path || f.name || ''
        return /\.(jsx?|tsx?)$/i.test(p) &&
          !/\/(main|index)\.(jsx?|tsx?)$/i.test(p) &&
          !/node_modules/i.test(p)
      })
    }

    // Sort: non-App files first, App last (so App wins name conflicts)
    compFiles = compFiles.sort((a, _b) => {
      const aIsApp = /\/app\./i.test(a.path || a.name || '')
      return aIsApp ? 1 : -1
    })

    const cssFiles   = findAll(/frontend\/src\/.+\.css$/i)
    const cssContent = cssFiles.map(f => unescapeContent(f.content)).join('\n').replace(/<\/style>/gi, '')

    const stripped = compFiles.map(f =>
      `/* ── ${f.path || f.name} ── */\n${cleanCode(unescapeContent(f.content))}`
    ).join('\n\n')

    return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://unpkg.com/react@18/umd/react.development.js"><\/script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"><\/script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"><\/script>
<script src="https://cdn.tailwindcss.com"><\/script>
<style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,sans-serif}${cssContent}<\/style>
</head><body>
<div id="root"><div id="__loading__" style="display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:system-ui;color:#94a3b8;font-size:14px">Loading preview…</div></div>
<script>
window.onerror = function(msg, _src, line, col) {
  var el = document.getElementById('root');
  if (el) el.innerHTML = '<div style="padding:1.5rem;color:#ef4444;font-family:monospace;font-size:12px;border:1px solid #fecaca;border-radius:8px;margin:1rem;background:#fff5f5"><strong>Preview Error</strong> (line ' + line + ':' + col + ')<br><br>' + msg + '</div>';
  return true;
};
<\/script>
<script type="text/babel" data-presets="react,typescript" data-type="module">
(function() {
"use strict";
const { useState, useEffect, useRef, useCallback, useMemo, useReducer, useContext, createContext, forwardRef, memo } = React;

/* ── Mock react-router-dom ── */
const BrowserRouter = ({children}) => children;
const Routes = ({children}) => children;
const Route  = () => null;
const Link   = ({to, children, className, style, onClick}) => React.createElement('a',{href:to||'#',className,style,onClick:e=>{e.preventDefault();onClick&&onClick(e)}},children);
const NavLink = ({to, children, className, style}) => React.createElement('a',{href:to||'#',className:typeof className==='function'?className({isActive:false}):className,style},children);
const Navigate = () => null;
const Outlet   = () => null;
const useNavigate = () => () => {};
const useParams   = () => ({});
const useLocation = () => ({pathname:'/',search:'',hash:'',state:null});
const useSearchParams = () => [new URLSearchParams(), ()=>{}];

/* ── Mock axios ── */
const __mockAxios__ = {
  get:    (_u, cfg) => Promise.resolve({data: cfg?.__mockData__ || {items:[], data:[], results:[]}, status:200, headers:{}}),
  post:   (_u, body) => Promise.resolve({data:{token:'mock-token',user:{id:1,name:'Demo User',email:'demo@example.com',role:'admin'}, ...body}, status:200}),
  put:    () => Promise.resolve({data:{},status:200}),
  patch:  () => Promise.resolve({data:{},status:200}),
  delete: () => Promise.resolve({data:{},status:200}),
  create: function(cfg){ return Object.assign(Object.create(this), {defaults:{...cfg}}); },
  interceptors: {request:{use:()=>0},response:{use:()=>0}},
  defaults: {baseURL:''},
};
const axios = __mockAxios__;
window.axios = axios;

/* ── Mock localStorage ── */
const __store__ = {};
const localStorage = {
  getItem: k => __store__[k] ?? null,
  setItem: (k,v) => { __store__[k]=String(v); },
  removeItem: k => { delete __store__[k]; },
  clear: () => { Object.keys(__store__).forEach(k=>delete __store__[k]); },
};
window.localStorage = localStorage;

/* ── Mock common globals ── */
const process = { env: { NODE_ENV: 'development', REACT_APP_API_URL: '' } };
const __DEV__ = true;

${stripped}

/* ── Auto-detect & render root component ── */
const __NAMES__ = [
  'App','Application','Root','Home','Main','Index','Dashboard','Layout','Page',
  'TodoApp','SchoolApp','TaskApp','ShopApp','BlogApp','ChatApp','AdminApp',
  'StudentApp','CourseApp','EcommerceApp','PortfolioApp','CRMApp','ERPApp',
];
let __Root__ = null;
for (const n of __NAMES__) {
  try { if (typeof eval(n) === 'function') { __Root__ = eval(n); break; } } catch(_e){}
}
if (!__Root__) {
  __Root__ = () => React.createElement('div',
    {style:{padding:'2rem',color:'#ef4444',fontFamily:'monospace',fontSize:'14px',border:'1px solid #fecaca',borderRadius:'8px',margin:'1rem',background:'#fff5f5'}},
    '⚠ No App component found. Ensure your root component is named App, Home, or Dashboard.'
  );
}
var __loadEl__ = document.getElementById('__loading__');
if (__loadEl__) __loadEl__.remove();
try {
  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(__Root__));
} catch(e) {
  document.getElementById('root').innerHTML = '<div style="padding:1.5rem;color:#ef4444;font-family:monospace;font-size:12px;border:1px solid #fecaca;border-radius:8px;margin:1rem;background:#fff5f5"><strong>Preview Error:</strong><br><br>' + e.message + '</div>';
}
})();
<\/script>
</body></html>`
  }

  /* ── Vue 3 ── */
  if (frontendFramework === 'Vue 3') {
    const appVue = find(/frontend\/src\/app\.vue$/i) || find(/app\.vue$/i)
    if (!appVue) return wrapHtml('<p style="color:#ef4444;font-family:system-ui">No App.vue found in generated files.</p>')

    const vueContent = unescapeContent(appVue.content)
    const tplMatch  = vueContent.match(/<template>([\s\S]*?)<\/template>/)
    const sctMatch  = vueContent.match(/<script[^>]*>([\s\S]*?)<\/script>/)
    const styMatch  = vueContent.match(/<style[^>]*>([\s\S]*?)<\/style>/)

    const template = tplMatch ? tplMatch[1].trim() : '<div>App.vue template not found</div>'
    const styleBlk = styMatch ? styMatch[1].trim() : ''
    let   scriptSrc = sctMatch ? cleanCode(sctMatch[1].trim()) : ''
    scriptSrc = scriptSrc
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
createApp(__options__).mount('#app');
<\/script>
</body></html>`
  }

  /* ── Angular / Svelte / others ── */
  return wrapHtml(`
    <div style="text-align:center;color:#64748b;font-family:system-ui;padding:2rem">
      <div style="font-size:2.5rem;margin-bottom:.5rem">⚙️</div>
      <div style="font-weight:700;font-size:1.1rem;color:#1e293b;margin-bottom:.25rem">${frontendFramework} requires a build step</div>
      <div style="font-size:.85rem">Download the project and run it locally with <code>npm install && npm run dev</code></div>
    </div>`)
}

function wrapHtml(body) {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<style>*{box-sizing:border-box}body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:system-ui}</style>
</head><body>${body}</body></html>`
}

/* ─── Preview iframe component ─── */
function PreviewFrame({ doc, device }) {
  const w = DEVICES.find(d => d.id === device)?.width || '100%'
  return (
    <div className="flex justify-center w-full h-full bg-slate-100 dark:bg-black/30">
      <iframe
        key={doc?.slice(0, 50)}
        srcDoc={doc}
        sandbox="allow-scripts allow-same-origin"
        title="Frontend Preview"
        className="bg-white border-0 transition-all duration-300"
        style={{ width: w, height: '100%', minHeight: '460px' }}
      />
    </div>
  )
}

export default function FullStackGenerator() {
  const [prompt, setPrompt]       = useState('')
  const [frontend, setFrontend]   = useState('React')
  const [backend, setBackend]     = useState('Express.js')
  const [database, setDatabase]   = useState('MongoDB')
  const [auth, setAuth]           = useState('JWT')
  const [loading, setLoading]     = useState(false)
  const [result, setResult]       = useState(null)
  const [error, setError]         = useState('')
  const [expandedFiles, setExpandedFiles] = useState({})
  const [copiedFile, setCopiedFile] = useState('')
  const [activeTab, setActiveTab] = useState('files')
  const [device, setDevice]       = useState('desktop')
  const [fullscreen, setFullscreen] = useState(false)

  const previewDoc = result?.files ? buildPreview(result.files, frontend) : ''

  const generate = async () => {
    if (!prompt.trim()) return
    setLoading(true); setError(''); setResult(null); setExpandedFiles({})
    try {
      const apiKey = localStorage.getItem('gemini-api-key') || ''
      const { data } = await axios.post('/api/full-stack/generate', {
        prompt, frontend, backend, database, auth, apiKey
      })
      setResult(data)
      if (data.files?.length > 0) setExpandedFiles({ 0: true })
      history.add({ type: 'Full Stack', prompt, frontend, backend, output: JSON.stringify(data) })
    } catch (e) {
      setError(e.response?.data?.error || e.message)
    } finally { setLoading(false) }
  }

  const copyFile = (content, idx) => {
    navigator.clipboard.writeText(content)
    setCopiedFile(idx); setTimeout(() => setCopiedFile(''), 2000)
  }

  const downloadAll = async () => {
    if (!result?.files) return
    const zip = new JSZip()
    const projectName = result.projectName || 'full-stack-app'
    result.files.forEach(f => {
      zip.file(`${projectName}/${f.path || f.name || 'file.txt'}`, f.content || '')
    })
    const blob = await zip.generateAsync({ type: 'blob' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${projectName}.zip`
    a.click(); URL.revokeObjectURL(a.href)
  }

  const toggle = idx => setExpandedFiles(p => ({ ...p, [idx]: !p[idx] }))

  const needsBuild = ['Angular', 'Svelte'].includes(frontend)
  const TABS = ['files', 'preview', 'overview', 'setup']

  return (
    <div className="max-w-full">

      {/* ── Fullscreen Preview ── */}
      {fullscreen && (
        <div className="fixed inset-0 z-[999] flex flex-col dark:bg-[#1A2332] bg-slate-100">
          <div className="flex items-center justify-between px-4 py-2 border-b dark:border-white/[0.08] border-black/[0.08] flex-shrink-0 bg-white/90 dark:bg-black/60 backdrop-blur">
            <div className="flex items-center gap-3">
              <Eye size={14} className="text-amber-400" />
              <span className="text-sm font-semibold text-head">Frontend Preview — {frontend}</span>
              {needsBuild && (
                <span className="flex items-center gap-1 text-[10px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full font-semibold">
                  <AlertTriangle size={10} />Build required for full functionality
                </span>
              )}
              <span className="flex items-center gap-1 text-[10px] text-blue-400 bg-blue-400/10 px-2 py-0.5 rounded-full font-semibold">
                <Info size={10} />API calls mocked — run backend locally for full features
              </span>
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
              <button onClick={() => setFullscreen(false)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold
                  dark:bg-white/[0.06] dark:text-rose-400 dark:hover:bg-rose/[0.1]
                  bg-rose/[0.06] text-rose-500 hover:bg-rose/[0.1] transition">
                <X size={12} />Close
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden">
            <PreviewFrame doc={previewDoc} device={device} />
          </div>
        </div>
      )}

      {/* ── Header ── */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Layers size={20} className="text-amber-400" />
          <h1 className="text-2xl font-black text-head tracking-tight">Full Stack Generator</h1>
        </div>
        <p className="text-sm text-muted">Describe your application — AI generates a complete full-stack project with all files</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-5">
        {/* ── Left panel ── */}
        <div className="space-y-4">
          <div className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
            <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Describe Your App</label>
            <textarea
              value={prompt} onChange={e => setPrompt(e.target.value)}
              placeholder="e.g. A task management app with user auth, projects, tasks with priorities, due dates, and a Kanban board..."
              className="w-full h-36 text-sm rounded-xl p-3 resize-none outline-none font-sans leading-relaxed
                dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200 dark:placeholder-slate-600
                bg-slate-50 border border-black/[0.08] text-slate-800 placeholder-slate-400
                focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition"
              onKeyDown={e => e.key === 'Enter' && e.ctrlKey && generate()}
            />
            <div className="text-[11px] text-muted mt-1.5">Ctrl+Enter to generate</div>
          </div>

          {[
            { label: 'Frontend',       options: FRONTEND_FRAMEWORKS, value: frontend,  set: setFrontend,  activeClass: 'bg-violet/[0.15] text-violet-300 border-violet/40' },
            { label: 'Backend',        options: BACKEND_FRAMEWORKS,  value: backend,   set: setBackend,   activeClass: 'bg-amber/[0.15] text-amber-300 border-amber/40' },
            { label: 'Database',       options: DATABASES,           value: database,  set: setDatabase,  activeClass: 'bg-emerald/[0.12] text-emerald border-emerald/30' },
            { label: 'Authentication', options: AUTH_OPTIONS,        value: auth,      set: setAuth,      activeClass: 'bg-cyan/[0.12] text-cyan border-cyan/30' },
          ].map(({ label, options, value, set, activeClass }) => (
            <div key={label} className="rounded-2xl border p-4 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
              <label className="block text-xs font-bold uppercase tracking-widest text-muted mb-2.5">{label}</label>
              <div className="flex flex-wrap gap-1.5">
                {options.map(o => (
                  <button key={o} onClick={() => set(o)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all
                      ${value === o ? activeClass : 'dark:border-white/[0.08] dark:text-slate-400 dark:hover:border-violet/30 border-black/[0.08] text-slate-500 hover:border-violet/20'}`}>
                    {o}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <button onClick={generate} disabled={loading || !prompt.trim()}
            className="btn-shimmer w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl
              text-sm font-bold text-white transition-all duration-200
              bg-gradient-to-r from-amber-500 to-orange-500
              shadow-[0_4px_20px_rgba(245,158,11,0.35)]
              hover:shadow-[0_8px_30px_rgba(245,158,11,0.5)] hover:-translate-y-0.5
              disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none">
            {loading
              ? <><RefreshCw size={15} className="animate-spin" />Generating...</>
              : <><Zap size={15} />Generate Full Stack App</>}
          </button>
        </div>

        {/* ── Output panel ── */}
        <div className="rounded-2xl border overflow-hidden dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08] flex flex-col">
          {/* Toolbar */}
          <div className="flex items-center justify-between px-4 py-3 border-b dark:border-white/[0.06] border-black/[0.06] flex-shrink-0 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${result ? 'bg-emerald animate-pulse-dot' : 'bg-slate-500'}`} />
              <span className="text-xs font-bold uppercase tracking-wider text-muted">
                {loading ? 'Generating…' : result ? `${result.files?.length || 0} Files Generated` : 'Output'}
              </span>
            </div>
            {result && (
              <div className="flex gap-1 flex-wrap">
                {TABS.map(tab => (
                  <button key={tab} onClick={() => setActiveTab(tab)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition capitalize
                      ${activeTab === tab
                        ? 'dark:bg-white/[0.1] bg-black/[0.08] text-head'
                        : 'dark:text-slate-400 text-slate-500 hover:text-head'}`}>
                    {tab === 'preview' && <Eye size={10} />}
                    {tab}
                  </button>
                ))}
                {result && (
                  <button onClick={() => { setActiveTab('preview'); setFullscreen(true) }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                      dark:bg-emerald/[0.08] dark:border dark:border-emerald/20 dark:text-emerald-400 dark:hover:bg-emerald/[0.14]
                      bg-emerald/[0.07] border border-emerald/15 text-emerald-600 hover:bg-emerald/[0.12]">
                    <Maximize2 size={11} />Live Preview
                  </button>
                )}
                <button onClick={downloadAll}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition
                    dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                    bg-black/[0.05] hover:bg-black/[0.08] text-slate-600">
                  <Download size={12} />Download All
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-auto" style={{ minHeight: 500 }}>

            {/* Loading */}
            {loading && (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-muted">
                <div className="relative w-16 h-16">
                  <div className="absolute inset-0 rounded-full border-2 border-amber/20 border-t-amber animate-spin" />
                  <div className="absolute inset-3 rounded-full border-2 border-violet/20 border-t-violet animate-spin" style={{ animationDirection: 'reverse', animationDuration: '0.7s' }} />
                </div>
                <div className="text-center">
                  <div className="text-sm font-semibold mb-1">Building your full-stack app…</div>
                  <div className="text-xs opacity-60">This may take 10–30 seconds</div>
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="p-6">
                <div className="p-4 rounded-xl bg-rose/[0.1] border border-rose/20 text-rose-400 text-sm">{error}</div>
              </div>
            )}

            {/* ── FILES tab ── */}
            {result && !loading && activeTab === 'files' && (
              <div className="p-4 space-y-2">
                {result.files?.map((file, idx) => (
                  <div key={idx} className="rounded-xl border overflow-hidden dark:border-white/[0.07] border-black/[0.07] dark:bg-white/[0.02] bg-white/80">
                    <div className="flex items-center justify-between px-4 py-3 cursor-pointer hover:dark:bg-white/[0.04] hover:bg-black/[0.03] transition"
                      onClick={() => toggle(idx)}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`text-xs font-mono font-bold uppercase ${getColor(file.path || file.name)}`}>
                          .{getExt(file.path || file.name)}
                        </span>
                        <span className="text-sm font-medium text-head truncate">{file.path || file.name}</span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                        <button onClick={e => { e.stopPropagation(); copyFile(file.content, idx) }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition
                            dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-400
                            bg-black/[0.04] hover:bg-black/[0.07] text-slate-500">
                          <Copy size={10} />{copiedFile === idx ? 'Copied!' : 'Copy'}
                        </button>
                        {expandedFiles[idx] ? <ChevronUp size={14} className="text-muted" /> : <ChevronDown size={14} className="text-muted" />}
                      </div>
                    </div>
                    {expandedFiles[idx] && (
                      <div className="border-t dark:border-white/[0.06] border-black/[0.06]">
                        {file.description && (
                          <div className="px-4 py-2 text-xs text-muted dark:bg-black/20 bg-slate-50 border-b dark:border-white/[0.04] border-black/[0.04]">
                            {file.description}
                          </div>
                        )}
                        <pre className="p-4 text-xs font-mono leading-relaxed dark:text-slate-300 text-slate-700 whitespace-pre-wrap break-words overflow-auto" style={{ maxHeight: 400 }}>
                          {file.content}
                        </pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* ── PREVIEW tab ── */}
            {result && !loading && activeTab === 'preview' && (
              <div className="flex flex-col h-full" style={{ minHeight: 500 }}>
                {/* Preview toolbar */}
                <div className="flex items-center justify-between px-4 py-2 border-b dark:border-white/[0.06] border-black/[0.06] flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <Eye size={13} className="text-emerald-400" />
                    <span className="text-xs font-semibold text-muted">Frontend Preview — {frontend}</span>
                    {needsBuild && (
                      <span className="flex items-center gap-1 text-[10px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full font-semibold">
                        <AlertTriangle size={9} />Build required
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-[10px] text-blue-400 bg-blue-400/10 px-2 py-0.5 rounded-full font-semibold">
                      <Info size={9} />API mocked
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Device toggle */}
                    <div className="flex gap-0.5 border dark:border-white/[0.08] border-black/[0.08] rounded-lg p-0.5">
                      {DEVICES.map(({ id, icon: Icon, label }) => (
                        <button key={id} onClick={() => setDevice(id)} title={label}
                          className={`p-1.5 rounded-md transition ${device === id ? 'dark:bg-white/[0.12] bg-black/[0.08] text-head' : 'text-muted hover:text-soft'}`}>
                          <Icon size={12} />
                        </button>
                      ))}
                    </div>
                    <button onClick={() => setFullscreen(true)}
                      className="flex items-center gap-1 text-[10px] font-semibold text-violet-400 hover:text-violet-300 transition">
                      <Maximize2 size={11} />Fullscreen
                    </button>
                  </div>
                </div>
                <div className="flex-1">
                  <PreviewFrame doc={previewDoc} device={device} />
                </div>
              </div>
            )}

            {/* ── OVERVIEW tab ── */}
            {result && !loading && activeTab === 'overview' && (
              <div className="p-6 space-y-5">
                {result.description && (
                  <div>
                    <h3 className="text-sm font-bold text-head mb-2">Project Overview</h3>
                    <p className="text-sm text-soft leading-relaxed">{result.description}</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Frontend',    value: frontend },
                    { label: 'Backend',     value: backend },
                    { label: 'Database',    value: database },
                    { label: 'Auth',        value: auth },
                    { label: 'Total Files', value: result.files?.length || 0 },
                    { label: 'Project',     value: result.projectName || 'generated-app' },
                  ].map(({ label, value }) => (
                    <div key={label} className="rounded-xl p-3 dark:bg-white/[0.04] bg-slate-50 border dark:border-white/[0.06] border-black/[0.06]">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1">{label}</div>
                      <div className="text-sm font-semibold text-head">{value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── SETUP tab ── */}
            {result && !loading && activeTab === 'setup' && (
              <div className="p-6 space-y-5">
                <h3 className="text-sm font-bold text-head">Setup Instructions</h3>
                {result.setupSteps?.length > 0 ? (
                  <div className="space-y-4">
                    {result.setupSteps.map((step, i) => (
                      <div key={i} className="rounded-xl border dark:border-white/[0.07] border-black/[0.07] overflow-hidden">
                        <div className="flex items-center gap-3 px-4 py-2.5 dark:bg-white/[0.04] bg-slate-50 border-b dark:border-white/[0.06] border-black/[0.06]">
                          <div className="w-6 h-6 rounded-full bg-violet/20 text-violet-300 text-xs font-bold flex items-center justify-center flex-shrink-0">{step.step || i+1}</div>
                          <span className="text-sm font-semibold text-head">{step.title}</span>
                          {step.note && <span className="text-xs text-muted ml-auto">{step.note}</span>}
                        </div>
                        <div className="p-3 space-y-1.5">
                          {step.commands?.map((cmd, j) => (
                            <div key={j} className="flex items-center gap-2 px-3 py-2 rounded-lg dark:bg-black/30 bg-slate-100 font-mono text-xs text-emerald-400">
                              <span className="text-muted select-none">$</span>{cmd}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {['Install dependencies: npm install', 'Configure .env variables', 'Start backend: npm start', 'Start frontend: npm run dev'].map((step, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-xl dark:bg-white/[0.03] bg-slate-50 border dark:border-white/[0.06] border-black/[0.06]">
                        <div className="w-6 h-6 rounded-full bg-violet/20 text-violet-300 text-xs font-bold flex items-center justify-center flex-shrink-0">{i+1}</div>
                        <span className="text-sm text-soft font-mono">{step}</span>
                      </div>
                    ))}
                  </div>
                )}
                {(result.envFrontend || result.envBackend) && (
                  <div>
                    <h3 className="text-sm font-bold text-head mb-2">Environment Variables</h3>
                    {result.envFrontend && (
                      <div className="mb-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1">Frontend (.env)</div>
                        <pre className="text-xs font-mono text-soft p-3 rounded-xl dark:bg-black/30 bg-slate-50 border dark:border-white/[0.06] border-black/[0.06] whitespace-pre-wrap">{result.envFrontend}</pre>
                      </div>
                    )}
                    {result.envBackend && (
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1">Backend (.env)</div>
                        <pre className="text-xs font-mono text-soft p-3 rounded-xl dark:bg-black/30 bg-slate-50 border dark:border-white/[0.06] border-black/[0.06] whitespace-pre-wrap">{result.envBackend}</pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Empty state */}
            {!result && !loading && !error && (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-muted">
                <Layers size={40} className="opacity-20" />
                <p className="text-sm">Describe your app and click Generate</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

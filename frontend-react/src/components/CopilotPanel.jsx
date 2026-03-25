import { useState, useRef, useEffect, useCallback } from 'react'
import axios from 'axios'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  X, Send, Sparkles, RotateCcw, Copy, CheckCheck,
  Zap, MessageSquare, Bot, Code2, Wrench, FileText,
  Layers, ChevronDown, ChevronRight, Download, ExternalLink,
  CheckCircle, Loader2,
  Terminal, RefreshCw, BookOpen
} from 'lucide-react'

/* ─── Intent detection ─── */
const INTENTS = {
  generate: { rx: /\b(generate|create|build|make|write)\b.*\b(component|form|page|layout|ui|button|card|nav|modal|table|chart|hero|landing)\b/i, label: 'Generate UI', color: 'violet', icon: Code2 },
  fix:      { rx: /\b(fix|debug|repair|solve|error|bug|broken|issue|crash|fail)\b/i,                                                               label: 'Fix Code',   color: 'rose',   icon: Wrench },
  refactor: { rx: /\b(refactor|improve|optimize|clean|rewrite|restructure|modernize)\b/i,                                                          label: 'Refactor',   color: 'amber',  icon: RefreshCw },
  docs:     { rx: /\b(document|docs|readme|jsdoc|comment|explain|describe)\b/i,                                                                    label: 'Generate Docs', color: 'cyan', icon: FileText },
  fullstack:{ rx: /\b(full.?stack|backend|api|server|rest|endpoint|database|crud)\b/i,                                                             label: 'Full Stack', color: 'emerald', icon: Layers },
}

function detectIntent(msg) {
  for (const [key, cfg] of Object.entries(INTENTS)) {
    if (cfg.rx.test(msg)) return key
  }
  return 'chat'
}

/* ─── Execute task against existing backend APIs ─── */
async function executeTask(intent, userMsg, extraCode = '') {
  const apiKey  = localStorage.getItem('gemini-api-key') || ''

  switch (intent) {
    case 'generate': {
      const fwMatch = userMsg.match(/\b(react|vue|html|next\.?js|angular|svelte)\b/i)
      const fw = fwMatch ? fwMatch[1] : 'React'
      const { data } = await axios.post('/api/generate', {
        prompt: userMsg, framework: fw, styling: 'Tailwind CSS', apiKey
      })
      return { type: 'code', code: data.code || data.html || '', language: fw.toLowerCase(), label: `Generated ${fw} Component` }
    }
    case 'fix': {
      const code = extraCode || userMsg
      const { data } = await axios.post('/api/refactor', {
        code, language: 'JavaScript',
        instruction: `Fix all bugs, errors, and issues in this code. ${userMsg}`,
        apiKey
      })
      return { type: 'code', code: data.code || '', language: 'javascript', label: 'Fixed Code', explanation: data.explanation }
    }
    case 'refactor': {
      const code = extraCode || userMsg
      const { data } = await axios.post('/api/refactor', {
        code, language: 'JavaScript',
        instruction: userMsg, apiKey
      })
      return { type: 'code', code: data.code || '', language: 'javascript', label: 'Refactored Code', explanation: data.explanation }
    }
    case 'docs': {
      const { data } = await axios.post('/api/doc-generate', {
        code: extraCode || userMsg, format: 'readme', language: 'JavaScript', apiKey
      })
      return { type: 'markdown', content: data.docs || data.documentation || '', label: 'Generated Documentation' }
    }
    case 'fullstack': {
      const { data } = await axios.post('/api/full-stack/generate', {
        prompt: userMsg, frontend: 'React', backend: 'Express.js',
        database: 'MongoDB', auth: 'JWT', apiKey
      })
      return {
        type: 'fullstack',
        projectName: data.projectName,
        files: data.files || [],
        label: `Full Stack: ${data.projectName || 'Project'}`,
        setupSteps: data.setupSteps
      }
    }
    default:
      return null
  }
}

/* ─── Markdown + code renderer ─── */
function CodeBlock({ code, lang }) {
  const [copied, setCopied] = useState(false)
  const copy = () => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  const download = () => {
    const ext = { react: 'jsx', javascript: 'js', typescript: 'ts', python: 'py', html: 'html', css: 'css', vue: 'vue' }[lang?.toLowerCase()] || 'txt'
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code])); a.download = `copilot-output.${ext}`; a.click()
  }
  return (
    <div className="my-2 rounded-xl overflow-hidden border dark:border-white/[0.08] border-black/[0.08]">
      <div className="flex items-center justify-between px-3 py-1.5 dark:bg-white/[0.06] bg-black/[0.04] border-b dark:border-white/[0.06] border-black/[0.06]">
        <span className="text-[10px] font-mono font-semibold text-violet-400">{lang || 'code'}</span>
        <div className="flex gap-1">
          <button onClick={copy} className="flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-head transition px-1.5 py-0.5 rounded">
            {copied ? <><CheckCheck size={9} className="text-emerald-400" />Copied</> : <><Copy size={9} />Copy</>}
          </button>
          <button onClick={download} className="flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-head transition px-1.5 py-0.5 rounded">
            <Download size={9} />Save
          </button>
        </div>
      </div>
      <pre className="p-3 text-[11px] font-mono leading-relaxed dark:text-slate-300 text-slate-700 overflow-x-auto whitespace-pre max-h-64">
        {code}
      </pre>
    </div>
  )
}

function renderInline(text) {
  return text.split(/(`[^`]+`)/).map((p, i) =>
    p.startsWith('`') && p.endsWith('`')
      ? <code key={i} className="px-1.5 py-0.5 rounded font-mono text-[10px] dark:bg-white/[0.1] bg-black/[0.07] dark:text-cyan-300 text-cyan-700">{p.slice(1,-1)}</code>
      : p.split(/(\*\*[^*]+\*\*)/).map((s, j) =>
          s.startsWith('**') && s.endsWith('**')
            ? <strong key={j} className="font-semibold dark:text-slate-100 text-slate-800">{s.slice(2,-2)}</strong>
            : s)
  )
}

function MsgContent({ text }) {
  const blocks = []; const lines = text.split('\n'); let i = 0
  while (i < lines.length) {
    const ln = lines[i]
    if (/^```/.test(ln)) {
      const lang = ln.slice(3).trim(); const code = []; i++
      while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i++ }
      blocks.push(<CodeBlock key={blocks.length} code={code.join('\n')} lang={lang} />); i++; continue
    }
    if (/^#{1,3}\s/.test(ln)) {
      const lvl = ln.match(/^(#+)/)[1].length
      const cls = lvl===1?'text-sm font-black text-head mt-2 mb-0.5':lvl===2?'text-xs font-bold text-head mt-1.5':' text-xs font-semibold text-soft mt-1'
      blocks.push(<div key={blocks.length} className={cls}>{renderInline(ln.replace(/^#+\s/,''))}</div>); i++; continue
    }
    if (/^[-*]\s/.test(ln)) {
      const items = []
      while (i < lines.length && /^[-*]\s/.test(lines[i])) { items.push(<li key={i} className="text-[11px] text-soft leading-relaxed">{renderInline(lines[i].replace(/^[-*]\s/,''))}</li>); i++ }
      blocks.push(<ul key={blocks.length} className="list-disc list-inside space-y-0.5 my-1 pl-1">{items}</ul>); continue
    }
    if (/^\d+\.\s/.test(ln)) {
      const items = []
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) { items.push(<li key={i} className="text-[11px] text-soft leading-relaxed">{renderInline(lines[i].replace(/^\d+\.\s/,''))}</li>); i++ }
      blocks.push(<ol key={blocks.length} className="list-decimal list-inside space-y-0.5 my-1 pl-1">{items}</ol>); continue
    }
    if (/^---+$/.test(ln.trim())) { blocks.push(<hr key={blocks.length} className="my-2 dark:border-white/[0.06] border-black/[0.06]" />); i++; continue }
    if (!ln.trim()) { i++; continue }
    blocks.push(<p key={blocks.length} className="text-[11px] text-soft leading-relaxed">{renderInline(ln)}</p>); i++
  }
  return <div className="space-y-1">{blocks}</div>
}

/* ─── Task result card ─── */
function TaskResultCard({ result, onNavigate }) {
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied]     = useState(false)

  if (!result) return null

  if (result.type === 'code') {
    return (
      <div className="mt-2 rounded-xl border dark:border-emerald-500/20 border-emerald-400/20 dark:bg-emerald-500/[0.04] bg-emerald-50 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b dark:border-emerald-500/10 border-emerald-400/10">
          <div className="flex items-center gap-1.5">
            <CheckCircle size={12} className="text-emerald-400" />
            <span className="text-[11px] font-bold text-emerald-400">{result.label}</span>
          </div>
          <div className="flex gap-1">
            <button onClick={() => { navigator.clipboard.writeText(result.code); setCopied(true); setTimeout(()=>setCopied(false),2000) }}
              className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg font-semibold dark:bg-white/[0.06] bg-black/[0.05] text-muted hover:text-head transition">
              {copied ? <CheckCheck size={9} className="text-emerald-400"/> : <Copy size={9}/>}{copied?'Copied':'Copy'}
            </button>
            <button onClick={() => onNavigate && onNavigate(result)}
              className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg font-semibold bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition">
              <ExternalLink size={9}/>Open
            </button>
          </div>
        </div>
        <pre className="p-3 text-[10px] font-mono leading-relaxed dark:text-slate-300 text-slate-700 overflow-x-auto whitespace-pre max-h-40">
          {result.code.slice(0, 800)}{result.code.length > 800 ? '\n… (truncated)' : ''}
        </pre>
        {result.explanation && (
          <div className="px-3 pb-2 text-[10px] text-muted italic border-t dark:border-emerald-500/10 border-emerald-400/10 pt-2">
            {result.explanation.slice(0, 200)}
          </div>
        )}
      </div>
    )
  }

  if (result.type === 'fullstack') {
    return (
      <div className="mt-2 rounded-xl border dark:border-amber-500/20 border-amber-400/20 dark:bg-amber-500/[0.04] bg-amber-50 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b dark:border-amber-500/10 border-amber-400/10">
          <div className="flex items-center gap-1.5">
            <CheckCircle size={12} className="text-amber-400" />
            <span className="text-[11px] font-bold text-amber-400">{result.label}</span>
            <span className="text-[10px] text-muted">{result.files?.length} files</span>
          </div>
          <button onClick={() => onNavigate && onNavigate(result)}
            className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg font-semibold bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition">
            <ExternalLink size={9}/>View in Full Stack
          </button>
        </div>
        <button onClick={() => setExpanded(e => !e)}
          className="w-full flex items-center gap-1.5 px-3 py-2 text-[10px] text-muted hover:text-head transition">
          {expanded ? <ChevronDown size={10}/> : <ChevronRight size={10}/>}
          {result.files?.length} generated files
        </button>
        {expanded && (
          <div className="px-3 pb-2 space-y-0.5 max-h-32 overflow-y-auto">
            {result.files?.map((f, i) => (
              <div key={i} className="text-[10px] font-mono text-muted py-0.5">{f.path || f.name}</div>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (result.type === 'markdown') {
    return (
      <div className="mt-2 rounded-xl border dark:border-cyan-500/20 border-cyan-400/20 dark:bg-cyan-500/[0.04] bg-cyan-50 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b dark:border-cyan-500/10 border-cyan-400/10">
          <div className="flex items-center gap-1.5">
            <CheckCircle size={12} className="text-cyan-400" />
            <span className="text-[11px] font-bold text-cyan-400">{result.label}</span>
          </div>
          <button onClick={() => { navigator.clipboard.writeText(result.content); setCopied(true); setTimeout(()=>setCopied(false),2000) }}
            className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg font-semibold dark:bg-white/[0.06] bg-black/[0.05] text-muted hover:text-head transition">
            {copied?<CheckCheck size={9} className="text-emerald-400"/>:<Copy size={9}/>}{copied?'Copied':'Copy'}
          </button>
        </div>
        <pre className="p-3 text-[10px] font-mono leading-relaxed dark:text-slate-300 text-slate-700 whitespace-pre-wrap max-h-40 overflow-y-auto">
          {result.content.slice(0, 600)}{result.content.length > 600 ? '\n…' : ''}
        </pre>
      </div>
    )
  }
  return null
}

/* ─── Quick action buttons ─── */
const QUICK_ACTIONS = [
  { id: 'generate', label: 'Generate UI',  icon: Code2,    color: 'violet',  prompt: 'Generate a modern React dashboard component with stats cards, charts placeholder, and activity feed using Tailwind CSS' },
  { id: 'fix',      label: 'Fix Code',     icon: Wrench,   color: 'rose',    prompt: 'Fix all bugs and issues in my code' },
  { id: 'refactor', label: 'Refactor',     icon: RefreshCw,color: 'amber',   prompt: 'Refactor this code for better readability and performance' },
  { id: 'docs',     label: 'Write Docs',   icon: BookOpen, color: 'cyan',    prompt: 'Generate comprehensive documentation and README for my project' },
  { id: 'fullstack',label: 'Full Stack',   icon: Layers,   color: 'emerald', prompt: 'Build a full-stack React + Node.js todo app with MongoDB and JWT auth' },
]

const PAGE_SUGGESTIONS = {
  '/':                   ['What tools are available?', 'Generate a React dashboard', 'Build a full stack CRUD app'],
  '/code-generator':     ['Generate a responsive navbar', 'Create a pricing table component', 'Build an animated hero section', 'Make a modal with form inputs'],
  '/full-stack-generator':['Build a todo app with auth', 'Create an e-commerce platform', 'Make a blog with CMS', 'Generate a REST API with MongoDB'],
  '/figma-import':       ['Convert this design to React', 'How do I get a Figma token?', 'Best frameworks for Figma export'],
  '/chat-assistant':     ['Explain React useEffect', 'Optimize my database queries', 'Debug this async function'],
  '/api-testing':        ['Test a JWT-protected endpoint', 'What headers for REST API?', 'How to handle CORS?'],
  '/code-refactor':      ['Refactor to TypeScript', 'Add error handling', 'Optimize for performance'],
  '/doc-generator':      ['Generate JSDoc for my file', 'Create an API reference', 'Write unit test descriptions'],
}

const COLOR_MAP = {
  violet:  'bg-violet/[0.1] text-violet-400 border-violet/20 hover:bg-violet/[0.15]',
  rose:    'bg-rose/[0.1] text-rose-400 border-rose/20 hover:bg-rose/[0.15]',
  amber:   'bg-amber/[0.1] text-amber-400 border-amber/20 hover:bg-amber/[0.15]',
  cyan:    'bg-cyan/[0.1] text-cyan-400 border-cyan/20 hover:bg-cyan/[0.15]',
  emerald: 'bg-emerald/[0.1] text-emerald-400 border-emerald/20 hover:bg-emerald/[0.15]',
}

export default function CopilotPanel() {
  const [open, setOpen]           = useState(false)
  const [messages, setMessages]   = useState([])
  const [input, setInput]         = useState('')
  const [loading, setLoading]     = useState(false)
  const [autoMode, setAutoMode]   = useState(true)
  const [activeTab, setActiveTab] = useState('chat')  // 'chat' | 'actions'
  const [taskCount, setTaskCount] = useState(0)
  const bottomRef = useRef()
  const inputRef  = useRef()
  const location  = useLocation()
  const navigate  = useNavigate()

  const suggestions = PAGE_SUGGESTIONS[location.pathname] || PAGE_SUGGESTIONS['/']

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, loading])
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 300) }, [open])

  const addMsg = (role, content, taskResult = null, intentLabel = null, status = null) => {
    setMessages(prev => [...prev, { role, content, taskResult, intentLabel, status, ts: Date.now() }])
  }

  const send = useCallback(async (text) => {
    const msg = (text || input).trim()
    if (!msg || loading) return
    setInput('')

    addMsg('user', msg)
    setLoading(true)

    const intent = autoMode ? detectIntent(msg) : 'chat'
    const intentCfg = INTENTS[intent]

    try {
      const apiKey = localStorage.getItem('gemini-api-key') || ''

      if (intent !== 'chat' && autoMode) {
        // Show "executing task" placeholder
        const execId = Date.now()
        setMessages(prev => [...prev, {
          role: 'assistant', content: '', isExecuting: true, intentLabel: intentCfg?.label, execId, ts: execId
        }])

        try {
          // Execute task
          const result = await executeTask(intent, msg)
          setTaskCount(c => c + 1)

          // Get AI explanation
          const { data } = await axios.post('/api/chat', {
            messages: [{ role: 'user', content: `I just ran: "${msg}". Briefly explain what was done and suggest next steps. 2-3 sentences max.` }],
            apiKey
          })
          const reply = data.reply || data.response || ''

          // Replace executing placeholder with real result
          setMessages(prev => prev.map(m =>
            m.execId === execId
              ? { role: 'assistant', content: reply, taskResult: result, intentLabel: intentCfg?.label, status: 'done', ts: m.ts }
              : m
          ))
        } catch (taskErr) {
          setMessages(prev => prev.map(m =>
            m.execId === execId
              ? { role: 'assistant', content: `**Task failed:** ${taskErr.response?.data?.error || taskErr.message}`, status: 'error', ts: m.ts }
              : m
          ))
        }
      } else {
        // Regular chat
        const history = messages.slice(-8)
        const { data } = await axios.post('/api/chat', {
          messages: [...history.map(m => ({ role: m.role, content: m.content })), { role: 'user', content: msg }],
          apiKey,
          systemPrompt: `You are an expert AI coding copilot embedded in an AI UI Developer platform. Help users generate code, fix bugs, explain concepts, and build projects. Be concise, practical, and use markdown with code blocks. Current page: ${location.pathname}.`
        })
        addMsg('assistant', data.reply || data.response || 'No response.')
      }
    } catch (e) {
      addMsg('assistant', `**Error:** ${e.response?.data?.error || e.message}\n\nCheck your API key in **Settings**.`)
    } finally { setLoading(false) }
  }, [input, loading, messages, autoMode, location.pathname])

  const handleNavigate = (result) => {
    if (result.type === 'fullstack') navigate('/full-stack-generator')
    else if (result.type === 'code')  navigate('/code-generator')
    else if (result.type === 'markdown') navigate('/doc-generator')
  }

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }
  const clearChat = () => setMessages([])

  const intentBadge = (label) => {
    const cfg = Object.values(INTENTS).find(c => c.label === label)
    if (!cfg) return null
    return (
      <span className={`inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${COLOR_MAP[cfg.color]}`}>
        <cfg.icon size={8} />{label}
      </span>
    )
  }

  return (
    <>
      {/* ── Floating toggle button ── */}
      <button
        onClick={() => setOpen(o => !o)}
        className={`fixed bottom-6 right-6 z-[990] rounded-2xl flex items-center justify-center gap-2
          shadow-[0_8px_32px_rgba(74,144,226,0.5)] transition-all duration-300
          bg-gradient-to-br from-violet-600 to-cyan-500 text-white
          hover:shadow-[0_12px_40px_rgba(74,144,226,0.65)] hover:scale-105
          ${open ? 'opacity-0 pointer-events-none scale-90' : 'opacity-100 scale-100'}`}
        style={{ width: 52, height: 52 }}>
        <Sparkles size={20} />
        {taskCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-emerald-500 text-white text-[9px] font-bold flex items-center justify-center shadow">
            {taskCount}
          </span>
        )}
      </button>

      {/* ── Mobile backdrop ── */}
      {open && <div className="fixed inset-0 z-[995] bg-black/40 md:hidden" onClick={() => setOpen(false)} />}

      {/* ── Panel ── */}
      <div className={`fixed top-0 right-0 bottom-0 z-[996] flex flex-col w-full md:w-[420px]
        dark:bg-[rgba(7,7,15,0.98)] bg-white/[0.99]
        border-l dark:border-white/[0.08] border-black/[0.08]
        backdrop-blur-2xl shadow-[-12px_0_60px_rgba(0,0,0,0.35)]
        transition-transform duration-300 ease-in-out
        ${open ? 'translate-x-0' : 'translate-x-full'}`}>

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-4 py-3 border-b dark:border-white/[0.08] border-black/[0.08] flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-gradient-to-br from-violet-600 to-cyan-500 text-white flex-shrink-0">
              <Sparkles size={14} />
            </div>
            <div>
              <div className="text-sm font-bold text-head leading-tight">AI Copilot</div>
              <div className="text-[10px] text-muted leading-tight">
                {autoMode ? <span className="text-emerald-400 font-semibold">● Auto-execute ON</span> : <span className="text-muted">● Chat only</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {/* Auto mode toggle */}
            <button onClick={() => setAutoMode(m => !m)} title="Toggle auto-execute"
              className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[10px] font-bold border transition
                ${autoMode
                  ? 'bg-emerald/[0.1] text-emerald-400 border-emerald/20 hover:bg-emerald/[0.16]'
                  : 'dark:border-white/[0.08] border-black/[0.08] text-muted hover:text-head'}`}>
              <Zap size={10} />{autoMode ? 'Auto' : 'Chat'}
            </button>
            {messages.length > 0 && (
              <button onClick={clearChat} title="New chat"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-head hover:dark:bg-white/[0.08] hover:bg-black/[0.05] transition">
                <RotateCcw size={13} />
              </button>
            )}
            <button onClick={() => setOpen(false)}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-head hover:dark:bg-white/[0.08] hover:bg-black/[0.05] transition">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* ── Sub tabs ── */}
        <div className="flex gap-0.5 px-4 pt-2 pb-0 flex-shrink-0">
          {[
            { id: 'chat',    icon: MessageSquare, label: 'Chat' },
            { id: 'actions', icon: Terminal,      label: 'Quick Actions' },
          ].map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition
                ${activeTab === t.id
                  ? 'dark:bg-white/[0.08] bg-black/[0.06] text-head'
                  : 'text-muted hover:text-soft'}`}>
              <t.icon size={11} />{t.label}
              {t.id === 'chat' && messages.length > 0 && (
                <span className="text-[9px] bg-violet/20 text-violet-400 px-1 rounded-full">{messages.filter(m=>m.role==='assistant').length}</span>
              )}
            </button>
          ))}
        </div>

        {/* ── Content ── */}
        {activeTab === 'actions' ? (
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            <div className="text-xs font-bold text-head mb-1">Automated Tasks</div>
            <p className="text-[11px] text-muted mb-3">Click any action to instantly execute it with AI — no setup needed.</p>

            {QUICK_ACTIONS.map(action => {
              const Icon = action.icon
              return (
                <button key={action.id}
                  onClick={() => { setActiveTab('chat'); send(action.prompt) }}
                  className={`w-full flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all hover:-translate-y-0.5
                    ${COLOR_MAP[action.color]}`}>
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5
                    bg-current/10`}>
                    <Icon size={15} />
                  </div>
                  <div>
                    <div className="text-xs font-bold mb-0.5">{action.label}</div>
                    <div className="text-[10px] leading-snug opacity-70">{action.prompt.slice(0,80)}…</div>
                  </div>
                  <ChevronRight size={12} className="ml-auto self-center opacity-50 flex-shrink-0" />
                </button>
              )
            })}

            <div className="pt-3 border-t dark:border-white/[0.06] border-black/[0.06]">
              <div className="text-xs font-bold text-head mb-2">Stats</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Tasks Run',    value: taskCount },
                  { label: 'Messages',     value: messages.length },
                  { label: 'Auto Mode',    value: autoMode ? 'ON' : 'OFF' },
                ].map(s => (
                  <div key={s.label} className="p-2.5 rounded-xl dark:bg-white/[0.04] bg-black/[0.04] border dark:border-white/[0.06] border-black/[0.06] text-center">
                    <div className="text-sm font-black text-head">{s.value}</div>
                    <div className="text-[9px] text-muted mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* ── Chat messages ── */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full gap-4 text-center pb-4">
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-gradient-to-br from-violet-600/20 to-cyan-500/20 border dark:border-violet/20 border-violet/10">
                    <Bot size={28} className="text-violet-400" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-head mb-1">AI Copilot</div>
                    <div className="text-[11px] text-muted leading-relaxed">
                      {autoMode
                        ? 'Auto-execute is ON. I\'ll automatically run tasks like generating code, fixing bugs, or creating docs.'
                        : 'Chat mode. Ask me anything about code, frameworks, or your project.'}
                    </div>
                  </div>
                  {/* Suggestions */}
                  <div className="w-full space-y-1.5">
                    {suggestions.map((s, i) => (
                      <button key={i} onClick={() => send(s)}
                        className="w-full text-left text-[11px] px-3 py-2 rounded-xl border transition
                          dark:border-white/[0.06] dark:text-slate-400 dark:hover:border-violet/30 dark:hover:text-violet-300 dark:hover:bg-violet/[0.06]
                          border-black/[0.06] text-slate-500 hover:border-violet/25 hover:bg-violet/[0.04]">
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, i) => (
                <div key={i} className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5
                    ${msg.role === 'user'
                      ? 'bg-violet/20 text-violet-300'
                      : msg.status === 'error'
                        ? 'bg-rose/20 text-rose-400'
                        : 'bg-gradient-to-br from-violet-600/30 to-cyan-500/30 text-cyan-300'}`}>
                    {msg.role === 'user' ? <MessageSquare size={11}/> : msg.isExecuting ? <Loader2 size={11} className="animate-spin"/> : <Sparkles size={11}/>}
                  </div>
                  <div className={`max-w-[88%] ${msg.role==='user'?'items-end':''}`}>
                    {msg.intentLabel && msg.role === 'assistant' && (
                      <div className="mb-1">{intentBadge(msg.intentLabel)}</div>
                    )}
                    <div className={`rounded-2xl px-3 py-2.5
                      ${msg.role==='user'
                        ? 'dark:bg-violet/[0.15] bg-violet/[0.1] border dark:border-violet/20 border-violet/15 rounded-tr-sm'
                        : msg.status==='error'
                          ? 'dark:bg-rose/[0.08] bg-rose-50 border dark:border-rose/20 border-rose/15 rounded-tl-sm'
                          : 'dark:bg-white/[0.04] bg-black/[0.04] border dark:border-white/[0.07] border-black/[0.07] rounded-tl-sm'}`}>
                      {msg.isExecuting ? (
                        <div className="flex items-center gap-2">
                          <Loader2 size={12} className="animate-spin text-violet-400" />
                          <span className="text-[11px] text-muted">Executing <strong className="text-violet-400">{msg.intentLabel}</strong>…</span>
                        </div>
                      ) : msg.role === 'user' ? (
                        <p className="text-[11px] text-soft leading-relaxed">{msg.content}</p>
                      ) : (
                        <MsgContent text={msg.content} />
                      )}
                    </div>
                    {msg.taskResult && (
                      <TaskResultCard result={msg.taskResult} onNavigate={handleNavigate} />
                    )}
                  </div>
                </div>
              ))}

              {loading && !messages.some(m => m.isExecuting) && (
                <div className="flex gap-2.5">
                  <div className="w-7 h-7 rounded-xl flex items-center justify-center bg-gradient-to-br from-violet-600/30 to-cyan-500/30 text-cyan-300 flex-shrink-0">
                    <Sparkles size={11} />
                  </div>
                  <div className="dark:bg-white/[0.04] bg-black/[0.04] border dark:border-white/[0.07] border-black/[0.07] rounded-2xl rounded-tl-sm px-4 py-3">
                    <div className="flex gap-1.5">
                      {[0,1,2].map(i=><div key={i} className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce" style={{animationDelay:`${i*0.15}s`}}/>)}
                    </div>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* ── Input ── */}
            <div className="px-4 pb-4 pt-2 border-t dark:border-white/[0.08] border-black/[0.08] flex-shrink-0">
              {autoMode && (
                <div className="flex gap-1.5 mb-2 overflow-x-auto pb-1 scrollbar-none">
                  {QUICK_ACTIONS.slice(0,4).map(a => {
                    const Icon = a.icon
                    return (
                      <button key={a.id} onClick={() => send(a.prompt)}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border flex-shrink-0 transition ${COLOR_MAP[a.color]}`}>
                        <Icon size={9} />{a.label}
                      </button>
                    )
                  })}
                </div>
              )}
              <div className="flex gap-2 items-end dark:bg-white/[0.04] bg-black/[0.03] border dark:border-white/[0.08] border-black/[0.08] rounded-2xl px-3 py-2">
                <textarea ref={inputRef} value={input}
                  onChange={e => setInput(e.target.value)} onKeyDown={onKey}
                  placeholder={autoMode ? 'Type a task or question… (auto-executes)' : 'Ask anything…'}
                  rows={1}
                  className="flex-1 text-sm bg-transparent outline-none resize-none leading-relaxed
                    dark:text-slate-200 dark:placeholder-slate-600 text-slate-800 placeholder-slate-400 max-h-28 overflow-y-auto"
                  style={{ minHeight: '24px' }}
                  onInput={e => { e.target.style.height='auto'; e.target.style.height=Math.min(e.target.scrollHeight,112)+'px' }}
                />
                <button onClick={() => send()} disabled={!input.trim() || loading}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-all
                    ${input.trim() && !loading
                      ? 'bg-gradient-to-br from-violet-600 to-cyan-500 text-white shadow-[0_4px_12px_rgba(74,144,226,0.4)] hover:scale-105'
                      : 'dark:bg-white/[0.06] bg-black/[0.06] text-muted cursor-not-allowed'}`}>
                  {loading
                    ? <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"/>
                    : <Send size={13}/>}
                </button>
              </div>
              <div className="flex items-center justify-between mt-1.5 px-1">
                <span className="text-[10px] text-muted">Shift+Enter new line · Enter send</span>
                <span className="text-[10px] text-muted flex items-center gap-1">
                  <CheckCircle size={9} className="text-emerald-400" />{taskCount} tasks completed
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  )
}

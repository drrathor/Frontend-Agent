import { useState, useRef, useEffect } from 'react'
import axios from 'axios'
import { Send, Bot, User, Trash2, Key, MessageSquare, Copy, Download, ChevronDown } from 'lucide-react'

const SUGGESTIONS = [
  'How do I build a REST API with Express and MongoDB?',
  'Explain React hooks with examples',
  'Best practices for responsive CSS layouts',
  'How to implement JWT authentication?',
  'Difference between SQL and NoSQL databases',
  'How to optimize React performance?',
  'Explain async/await vs Promises',
  'How to set up CI/CD with GitHub Actions?',
]

/* ── Inline markdown (bold, inline code) ── */
function renderInline(text, key = 0) {
  const parts = []
  let k = key * 1000
  let rem = text
  while (rem.length > 0) {
    const cm = rem.match(/^([\s\S]*?)`([^`\n]+)`([\s\S]*)$/)
    if (cm) {
      if (cm[1]) parts.push(<span key={k++}>{cm[1]}</span>)
      parts.push(<code key={k++} className="px-1.5 py-0.5 rounded text-[11px] dark:bg-black/50 bg-slate-200 dark:text-emerald-300 text-emerald-700 font-mono border dark:border-white/[0.08] border-black/[0.08]">{cm[2]}</code>)
      rem = cm[3]; continue
    }
    const bm = rem.match(/^([\s\S]*?)\*\*([^*\n]+)\*\*([\s\S]*)$/)
    if (bm) {
      if (bm[1]) parts.push(<span key={k++}>{bm[1]}</span>)
      parts.push(<strong key={k++} className="font-bold dark:text-white text-slate-900">{bm[2]}</strong>)
      rem = bm[3]; continue
    }
    parts.push(<span key={k++}>{rem}</span>); break
  }
  return parts
}

/* ── Code block with copy button ── */
function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="my-2 rounded-xl overflow-hidden border dark:border-white/[0.08] border-black/[0.1]">
      <div className="flex items-center justify-between px-3 py-1.5 dark:bg-black/50 bg-slate-100 border-b dark:border-white/[0.06] border-black/[0.08]">
        <span className="text-[10px] font-bold uppercase tracking-wider dark:text-slate-400 text-slate-500">{lang || 'code'}</span>
        <button onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
          className="flex items-center gap-1 text-[10px] font-semibold dark:text-slate-400 text-slate-500 hover:text-violet-400 transition">
          <Copy size={9} />{copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre className="p-3 dark:bg-[#0d1117] bg-slate-50 text-xs font-mono overflow-x-auto dark:text-emerald-300 text-emerald-700 whitespace-pre leading-relaxed">{code}</pre>
    </div>
  )
}

/* ── Full markdown renderer ── */
function MarkdownContent({ content }) {
  const lines = content.split('\n')
  const elements = []
  let i = 0, key = 0

  while (i < lines.length) {
    const line = lines[i]
    // Code block
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim()
      let code = ''
      i++
      while (i < lines.length && !lines[i].startsWith('```')) { code += lines[i] + '\n'; i++ }
      elements.push(<CodeBlock key={key++} lang={lang} code={code.trimEnd()} />)
      i++; continue
    }
    if (line.startsWith('### ')) elements.push(<h3 key={key++} className="text-sm font-bold dark:text-white text-slate-900 mt-3 mb-1">{renderInline(line.slice(4), key)}</h3>)
    else if (line.startsWith('## ')) elements.push(<h2 key={key++} className="text-base font-bold dark:text-white text-slate-900 mt-3 mb-1">{renderInline(line.slice(3), key)}</h2>)
    else if (line.startsWith('# ')) elements.push(<h1 key={key++} className="text-lg font-black dark:text-white text-slate-900 mt-3 mb-1.5">{renderInline(line.slice(2), key)}</h1>)
    else if (line === '---') elements.push(<hr key={key++} className="my-2 dark:border-white/[0.1] border-black/[0.1]" />)
    else if (line.match(/^[-*•]\s/)) elements.push(
      <div key={key++} className="flex gap-2 my-0.5 text-sm">
        <span className="text-violet-400 flex-shrink-0 mt-0.5">•</span>
        <span>{renderInline(line.replace(/^[-*•]\s/, ''), key)}</span>
      </div>
    )
    else if (line.match(/^\d+\.\s/)) {
      const m = line.match(/^(\d+)\.\s(.*)$/)
      elements.push(
        <div key={key++} className="flex gap-2 my-0.5 text-sm">
          <span className="text-violet-400 font-bold flex-shrink-0 min-w-[1.2rem]">{m[1]}.</span>
          <span>{renderInline(m[2], key)}</span>
        </div>
      )
    }
    else if (line.trim() === '') elements.push(<div key={key++} className="h-1.5" />)
    else elements.push(<p key={key++} className="text-sm leading-relaxed">{renderInline(line, key)}</p>)
    i++
  }
  return <div className="space-y-0.5">{elements}</div>
}

export default function ChatAssistant() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hi! I\'m your **AI Developer Assistant**. Ask me anything about UI development, APIs, architecture, or SDLC.\n\nI support:\n- Code generation & review\n- Architecture advice\n- Debugging help\n- Best practices' }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini-api-key') || '')
  const [showKeyInput, setShowKeyInput] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [copiedMsg, setCopiedMsg] = useState(null)
  const bottomRef = useRef()

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const saveKey = () => { localStorage.setItem('gemini-api-key', apiKey); setShowKeyInput(false) }

  const send = async (text) => {
    const msg = text || input.trim()
    if (!msg || loading) return
    setInput('')
    setShowSuggestions(false)
    const newMsgs = [...messages, { role: 'user', content: msg }]
    setMessages(newMsgs)
    setLoading(true)
    try {
      const { data } = await axios.post('/api/chat', {
        messages: newMsgs.slice(-12),
        apiKey: localStorage.getItem('gemini-api-key') || ''
      })
      setMessages(m => [...m, { role: 'assistant', content: data.reply || data.response || data.content || 'No response' }])
    } catch (e) {
      setMessages(m => [...m, { role: 'assistant', content: `Error: ${e.response?.data?.error || e.message}` }])
    } finally { setLoading(false) }
  }

  const copyMsg = (content, idx) => {
    navigator.clipboard.writeText(content)
    setCopiedMsg(idx); setTimeout(() => setCopiedMsg(null), 2000)
  }

  const exportChat = () => {
    const text = messages.map(m => `[${m.role === 'user' ? 'You' : 'AI Assistant'}]\n${m.content}`).join('\n\n---\n\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    a.download = `chat-${new Date().toISOString().slice(0,10)}.txt`
    a.click()
  }

  const clearChat = () => setMessages([messages[0]])

  return (
    <div className="max-w-full h-[calc(100vh-80px)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <MessageSquare size={20} className="text-emerald-400" />
            <h1 className="text-2xl font-black text-head tracking-tight">Chat Assistant</h1>
          </div>
          <p className="text-sm text-muted">Ask anything about development, UI, APIs, or architecture</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowSuggestions(s => !s)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition
              dark:bg-white/[0.04] dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.08]
              bg-white/80 border-black/[0.08] text-slate-600 hover:bg-white">
            <ChevronDown size={13} className={`transition-transform ${showSuggestions ? 'rotate-180' : ''}`} />Ideas
          </button>
          <button onClick={() => setShowKeyInput(s => !s)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition
              dark:bg-white/[0.04] dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.08]
              bg-white/80 border-black/[0.08] text-slate-600 hover:bg-white">
            <Key size={13} />{apiKey ? 'Key ✓' : 'Add Key'}
          </button>
          {messages.length > 1 && (
            <button onClick={exportChat}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition
                dark:bg-white/[0.04] dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.08]
                bg-white/80 border-black/[0.08] text-slate-600 hover:bg-white">
              <Download size={13} />Export
            </button>
          )}
          <button onClick={clearChat}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition
              dark:bg-white/[0.04] dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.08]
              bg-white/80 border-black/[0.08] text-slate-600 hover:bg-white">
            <Trash2 size={13} />Clear
          </button>
        </div>
      </div>

      {/* API key input */}
      {showKeyInput && (
        <div className="mb-3 p-3 rounded-xl border flex gap-3 flex-shrink-0
          dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
          <input value={apiKey} onChange={e => setApiKey(e.target.value)}
            placeholder="Enter your Gemini API key (AIza...)  or OpenAI key (sk-...)"
            className="flex-1 text-sm rounded-lg px-3 py-2 outline-none font-mono
              dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
              bg-slate-50 border border-black/[0.08] text-slate-800
              focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
          <button onClick={saveKey}
            className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-gradient-to-r from-violet to-violet-500">Save</button>
        </div>
      )}

      {/* Suggestion chips */}
      {showSuggestions && (
        <div className="mb-3 flex gap-2 flex-wrap flex-shrink-0">
          {SUGGESTIONS.map(s => (
            <button key={s} onClick={() => { send(s); setShowSuggestions(false) }}
              className="text-xs px-3 py-1.5 rounded-lg border transition
                dark:bg-white/[0.04] dark:border-white/[0.08] dark:text-slate-400 dark:hover:border-violet/30 dark:hover:text-violet-300
                bg-white/80 border-black/[0.08] text-slate-500 hover:border-violet/25 hover:text-violet-600">
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto rounded-2xl border mb-4
        dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
        <div className="p-4 space-y-4">
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 group ${m.role === 'user' ? 'justify-end' : ''}`}>
              {m.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-violet to-cyan text-white text-xs font-bold">
                  <Bot size={15} />
                </div>
              )}
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 relative ${
                m.role === 'user'
                  ? 'dark:bg-violet/[0.2] dark:border dark:border-violet/30 dark:text-slate-100 bg-violet/[0.1] border border-violet/20 text-slate-800 rounded-br-sm'
                  : 'dark:bg-white/[0.06] dark:border dark:border-white/[0.06] dark:text-slate-200 bg-slate-50 border border-black/[0.06] text-slate-700 rounded-bl-sm'
              }`}>
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-50 mb-1.5">
                  {m.role === 'user' ? 'You' : 'AI Assistant'}
                </div>
                {m.role === 'assistant'
                  ? <MarkdownContent content={m.content} />
                  : <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.content}</p>
                }
                {/* Copy button */}
                <button
                  onClick={() => copyMsg(m.content, i)}
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity
                    p-1 rounded-md dark:bg-white/[0.08] bg-black/[0.06] dark:text-slate-400 text-slate-500 hover:text-violet-400">
                  <Copy size={10} />
                </button>
                {copiedMsg === i && (
                  <span className="absolute top-2 right-7 text-[10px] text-emerald-400 font-semibold">Copied!</span>
                )}
              </div>
              {m.role === 'user' && (
                <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 dark:bg-white/[0.08] bg-slate-200">
                  <User size={15} className="text-muted" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-br from-violet to-cyan text-white">
                <Bot size={15} />
              </div>
              <div className="dark:bg-white/[0.06] bg-slate-50 border dark:border-white/[0.06] border-black/[0.06] rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1.5 items-center">
                {[0,1,2].map(i => (
                  <div key={i} className="w-2 h-2 rounded-full bg-violet-400 animate-bounce"
                    style={{ animationDelay: `${i*0.15}s` }} />
                ))}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input */}
      <div className="flex gap-3 flex-shrink-0">
        <textarea value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          placeholder="Ask anything… (Enter to send, Shift+Enter for new line)"
          rows={2}
          className="flex-1 text-sm rounded-xl px-4 py-3 resize-none outline-none font-sans leading-relaxed
            dark:bg-white/[0.06] dark:border dark:border-white/[0.08] dark:text-slate-200 dark:placeholder-slate-600
            bg-white border border-black/[0.08] text-slate-800 placeholder-slate-400
            focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
        <button onClick={() => send()} disabled={loading || !input.trim()}
          className="w-12 h-12 self-end rounded-xl flex items-center justify-center
            bg-gradient-to-br from-violet to-violet-500 text-white
            shadow-[0_4px_16px_rgba(74,144,226,0.35)]
            hover:shadow-[0_6px_24px_rgba(74,144,226,0.5)] hover:-translate-y-0.5 transition-all
            disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none">
          <Send size={17} />
        </button>
      </div>
      <div className="flex justify-between mt-2 flex-shrink-0">
        <span className="text-[10px] text-muted">{messages.length - 1} messages in this session</span>
        <span className="text-[10px] text-muted">Enter to send • Shift+Enter for new line</span>
      </div>
    </div>
  )
}

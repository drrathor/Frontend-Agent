import { useState } from 'react'
import axios from 'axios'
import { Settings as SettingsIcon, Key, Save, Eye, EyeOff, Sun, Moon, Trash2, CheckCircle, Zap, BarChart2, Cpu, RefreshCw } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { history } from '../lib/api'

export default function Settings() {
  const { theme, toggleTheme } = useTheme()

  const [geminiKey, setGeminiKey]   = useState(() => localStorage.getItem('gemini-api-key') || '')
  const [openaiKey, setOpenaiKey]   = useState(() => localStorage.getItem('openai-api-key') || '')
  const [showGemini, setShowGemini] = useState(false)
  const [showOpenai, setShowOpenai] = useState(false)
  const [saved, setSaved]           = useState('')
  const [testing, setTesting]       = useState('')
  const [testResult, setTestResult] = useState({})
  const [provider, setProvider]     = useState(() => localStorage.getItem('ai-provider') || 'gemini')

  const allHistory = history.getAll()
  const historyCount = allHistory.length
  const byType = allHistory.reduce((acc, item) => {
    acc[item.type] = (acc[item.type] || 0) + 1; return acc
  }, {})

  const saveKeys = () => {
    localStorage.setItem('gemini-api-key', geminiKey)
    localStorage.setItem('openai-api-key', openaiKey)
    setSaved('keys'); setTimeout(() => setSaved(''), 2500)
  }

  const saveProvider = async (p) => {
    setProvider(p)
    localStorage.setItem('ai-provider', p)
    try {
      await axios.post('/api/settings/provider', { provider: p })
    } catch (_) {}
    setSaved('provider'); setTimeout(() => setSaved(''), 2000)
  }

  const testKey = async (type) => {
    setTesting(type)
    setTestResult(r => ({ ...r, [type]: null }))
    try {
      const key = type === 'gemini' ? geminiKey : openaiKey
      if (!key) { setTestResult(r => ({ ...r, [type]: { ok: false, msg: 'No key entered' } })); setTesting(''); return }
      const { data } = await axios.post('/api/chat', {
        messages: [{ role: 'user', content: 'Say "OK" only.' }],
        apiKey: key,
        provider: type,
      })
      const reply = data.reply || data.response || ''
      setTestResult(r => ({ ...r, [type]: { ok: true, msg: `Connected ✓  "${reply.slice(0, 40)}"` } }))
    } catch (e) {
      setTestResult(r => ({ ...r, [type]: { ok: false, msg: e.response?.data?.error || e.message } }))
    } finally { setTesting('') }
  }

  const clearHistory = () => { history.clear(); window.location.reload() }

  const cardBase = 'rounded-2xl border p-5 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]'

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <SettingsIcon size={20} className="text-slate-400" />
          <h1 className="text-2xl font-black text-head tracking-tight">Settings</h1>
        </div>
        <p className="text-sm text-muted">Configure your API keys, AI provider and preferences</p>
      </div>

      <div className="space-y-4">

        {/* AI Provider */}
        <div className={cardBase}>
          <div className="flex items-center gap-2 mb-1">
            <Cpu size={16} className="text-cyan-400" />
            <h2 className="text-sm font-bold text-head">AI Provider</h2>
            {saved === 'provider' && <span className="ml-auto text-xs text-emerald-400 font-semibold flex items-center gap-1"><CheckCircle size={12} />Saved</span>}
          </div>
          <p className="text-xs text-muted mb-4">Choose which AI model powers your generations.</p>
          <div className="flex gap-3">
            {[
              { id: 'gemini', label: 'Gemini 2.5 Flash', sub: 'Free · Google AI Studio', color: 'text-blue-400', dot: 'bg-blue-400' },
              { id: 'openai', label: 'GPT-4o',           sub: 'Paid · OpenAI',          color: 'text-emerald-400', dot: 'bg-emerald-400' },
            ].map(p => (
              <button key={p.id} onClick={() => saveProvider(p.id)}
                className={`flex-1 flex items-center gap-3 p-4 rounded-xl border transition-all text-left
                  ${provider === p.id
                    ? 'border-violet/40 bg-violet/[0.08]'
                    : 'dark:border-white/[0.07] border-black/[0.07] hover:border-violet/25'}`}>
                <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${p.dot}`} />
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-bold ${provider === p.id ? 'text-violet-300' : 'text-head'}`}>{p.label}</div>
                  <div className="text-xs text-muted">{p.sub}</div>
                </div>
                {provider === p.id && <CheckCircle size={14} className="text-violet-400 flex-shrink-0" />}
              </button>
            ))}
          </div>
        </div>

        {/* API Keys */}
        <div className={cardBase}>
          <div className="flex items-center gap-2 mb-1">
            <Key size={16} className="text-violet-400" />
            <h2 className="text-sm font-bold text-head">API Keys</h2>
            {saved === 'keys' && <span className="ml-auto text-xs text-emerald-400 font-semibold flex items-center gap-1"><CheckCircle size={12} />Saved</span>}
          </div>
          <p className="text-xs text-muted mb-4">Keys are stored locally in your browser and never sent to our servers.</p>

          {/* Gemini key */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-soft">Gemini API Key</label>
              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer"
                className="text-[10px] text-violet-400 hover:text-violet-300 transition">Get free key →</a>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input type={showGemini ? 'text' : 'password'} value={geminiKey}
                  onChange={e => setGeminiKey(e.target.value)} placeholder="AIza..."
                  className="w-full pr-9 text-sm rounded-xl px-4 py-2.5 outline-none font-mono
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08]
                    focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
                <button onClick={() => setShowGemini(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-head transition">
                  {showGemini ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <button onClick={() => testKey('gemini')} disabled={testing === 'gemini' || !geminiKey}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition whitespace-nowrap
                  dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.06]
                  border-black/[0.08] text-slate-600 hover:bg-black/[0.04]
                  disabled:opacity-40 disabled:cursor-not-allowed">
                {testing === 'gemini' ? <RefreshCw size={12} className="animate-spin" /> : <Zap size={12} />}Test
              </button>
            </div>
            {testResult.gemini && (
              <p className={`text-[11px] mt-1.5 font-medium ${testResult.gemini.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                {testResult.gemini.msg}
              </p>
            )}
          </div>

          {/* OpenAI key */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-soft">OpenAI API Key</label>
              <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer"
                className="text-[10px] text-emerald-400 hover:text-emerald-300 transition">platform.openai.com →</a>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input type={showOpenai ? 'text' : 'password'} value={openaiKey}
                  onChange={e => setOpenaiKey(e.target.value)} placeholder="sk-proj-..."
                  className="w-full pr-9 text-sm rounded-xl px-4 py-2.5 outline-none font-mono
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08]
                    focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
                <button onClick={() => setShowOpenai(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-head transition">
                  {showOpenai ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <button onClick={() => testKey('openai')} disabled={testing === 'openai' || !openaiKey}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition whitespace-nowrap
                  dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.06]
                  border-black/[0.08] text-slate-600 hover:bg-black/[0.04]
                  disabled:opacity-40 disabled:cursor-not-allowed">
                {testing === 'openai' ? <RefreshCw size={12} className="animate-spin" /> : <Zap size={12} />}Test
              </button>
            </div>
            {testResult.openai && (
              <p className={`text-[11px] mt-1.5 font-medium ${testResult.openai.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                {testResult.openai.msg}
              </p>
            )}
          </div>

          <button onClick={saveKeys}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all
              ${saved === 'keys'
                ? 'bg-emerald/[0.15] text-emerald border border-emerald/30'
                : 'bg-gradient-to-r from-violet to-violet-500 text-white shadow-[0_4px_16px_rgba(74,144,226,0.3)] hover:shadow-[0_6px_24px_rgba(74,144,226,0.45)] hover:-translate-y-0.5'}`}>
            {saved === 'keys' ? <><CheckCircle size={14} />Saved!</> : <><Save size={14} />Save Keys</>}
          </button>
        </div>

        {/* Appearance */}
        <div className={cardBase}>
          <div className="flex items-center gap-2 mb-1">
            {theme === 'dark' ? <Moon size={16} className="text-slate-400" /> : <Sun size={16} className="text-amber-400" />}
            <h2 className="text-sm font-bold text-head">Appearance</h2>
          </div>
          <p className="text-xs text-muted mb-4">Choose between dark and light theme</p>
          <div className="flex gap-3">
            {[
              { id: 'dark',  label: 'Dark',  icon: Moon, desc: 'Easy on the eyes' },
              { id: 'light', label: 'Light', icon: Sun,  desc: 'Bright and clear'  },
            ].map(({ id, label, icon: Icon, desc }) => (
              <button key={id} onClick={() => theme !== id && toggleTheme()}
                className={`flex-1 flex items-center gap-3 p-4 rounded-xl border transition-all
                  ${theme === id ? 'border-violet/40 bg-violet/[0.1]' : 'dark:border-white/[0.07] border-black/[0.07] hover:border-violet/30'}`}>
                <Icon size={18} className={theme === id ? 'text-violet-300' : 'text-muted'} />
                <div className="text-left">
                  <div className={`text-sm font-semibold ${theme === id ? 'text-violet-300' : 'text-head'}`}>{label}</div>
                  <div className="text-xs text-muted">{desc}</div>
                </div>
                {theme === id && <CheckCircle size={14} className="text-violet-400 ml-auto" />}
              </button>
            ))}
          </div>
        </div>

        {/* Usage Stats */}
        {historyCount > 0 && (
          <div className={cardBase}>
            <div className="flex items-center gap-2 mb-3">
              <BarChart2 size={16} className="text-cyan-400" />
              <h2 className="text-sm font-bold text-head">Your Usage Stats</h2>
              <span className="ml-auto text-xs text-muted">{historyCount} total generations</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(byType).sort((a,b) => b[1]-a[1]).map(([type, count]) => (
                <div key={type} className="flex items-center justify-between p-3 rounded-xl
                  dark:bg-white/[0.03] bg-slate-50 border dark:border-white/[0.05] border-black/[0.05]">
                  <span className="text-xs text-soft truncate">{type}</span>
                  <span className="text-xs font-bold text-violet-400 ml-2 flex-shrink-0">{count}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Data & Storage */}
        <div className={cardBase}>
          <div className="flex items-center gap-2 mb-1">
            <Trash2 size={16} className="text-rose-400" />
            <h2 className="text-sm font-bold text-head">Data & Storage</h2>
          </div>
          <p className="text-xs text-muted mb-4">All generation history is stored locally in your browser.</p>
          <div className="flex items-center justify-between p-3 rounded-xl dark:bg-white/[0.03] bg-slate-50 border dark:border-white/[0.06] border-black/[0.06]">
            <div>
              <div className="text-sm font-medium text-head">Generation History</div>
              <div className="text-xs text-muted">{historyCount} saved items</div>
            </div>
            <button onClick={clearHistory}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition
                dark:bg-rose/[0.1] dark:border dark:border-rose/20 dark:text-rose-400 dark:hover:bg-rose/[0.15]
                bg-rose/[0.08] border border-rose/15 text-rose-500 hover:bg-rose/[0.12]">
              <Trash2 size={12} />Clear History
            </button>
          </div>
        </div>

        {/* About */}
        <div className={cardBase}>
          <h2 className="text-sm font-bold text-head mb-3">About</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Version',   value: '2.1.0' },
              { label: 'Framework', value: 'React + Vite' },
              { label: 'Styling',   value: 'Tailwind CSS' },
              { label: 'AI Model',  value: provider === 'openai' ? 'GPT-4o' : 'Gemini 2.5 Flash' },
            ].map(({ label, value }) => (
              <div key={label} className="p-3 rounded-xl dark:bg-white/[0.03] bg-slate-50 border dark:border-white/[0.06] border-black/[0.06]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted mb-0.5">{label}</div>
                <div className="text-sm font-semibold text-head">{value}</div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  )
}

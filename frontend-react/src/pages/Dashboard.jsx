import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Zap, MessageSquare, BarChart2, Layers, Figma, Code2, Pencil, FileText, History, ArrowRight } from 'lucide-react'

function StatCard({ value, suffix = '', label, color, icon: Icon, delay = 0 }) {
  const [display, setDisplay] = useState(0)
  const ref = useRef()
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      let n = 0, step = value / 45
      const t = setInterval(() => {
        n = Math.min(n + step, value)
        setDisplay(Math.floor(n))
        if (n >= value) clearInterval(t)
      }, 30)
      obs.disconnect()
    }, { threshold: 0.4 })
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [value])

  return (
    <div ref={ref} className="relative overflow-hidden rounded-2xl p-5 border transition-all duration-300
      hover:-translate-y-1.5 group cursor-default
      dark:bg-white/[0.04] dark:border-white/[0.08] dark:hover:border-violet/50
      bg-white/90 border-black/[0.08] hover:border-violet/30
      shadow-sm hover:shadow-glow-violet"
      style={{ animationDelay: `${delay}ms` }}>
      <div className="text-3xl font-black tracking-tight text-head leading-none">
        {display}{suffix}
      </div>
      <div className="text-xs text-muted mt-1 font-semibold uppercase tracking-wider">{label}</div>
      <div className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl flex items-center justify-center opacity-20 group-hover:opacity-40 transition-opacity"
        style={{ background: color + '20' }}>
        <Icon size={20} style={{ color }} />
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-b-2xl opacity-70"
        style={{ background: color }} />
    </div>
  )
}

function FeatureCard({ to, icon: Icon, iconColor, iconBg, title, desc, tag, tagColor }) {
  return (
    <Link to={to} className="group relative block p-5 rounded-2xl border no-underline transition-all duration-300
      hover:-translate-y-1.5 hover:shadow-glow-violet
      dark:bg-white/[0.04] dark:border-white/[0.08] dark:hover:border-violet/40
      bg-white/90 border-black/[0.08] hover:border-violet/30 shadow-sm">
      <div className="w-12 h-12 rounded-[14px] flex items-center justify-center mb-3.5 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110"
        style={{ background: iconBg, border: `1px solid ${iconColor}30` }}>
        <Icon size={22} style={{ color: iconColor }} />
      </div>
      <div className="text-[15px] font-bold text-head mb-1.5">{title}</div>
      <div className="text-[12.5px] text-muted leading-relaxed mb-3">{desc}</div>
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md"
          style={{ background: tagColor + '15', color: tagColor }}>{tag}</span>
        <ArrowRight size={14} className="text-muted opacity-0 group-hover:opacity-100 transition-all group-hover:translate-x-1" />
      </div>
    </Link>
  )
}

function ToolCard({ to, icon: Icon, iconColor, iconBg, title, desc }) {
  return (
    <Link to={to} className="group flex items-center gap-3.5 px-4 py-3.5 rounded-xl border no-underline transition-all duration-200
      hover:-translate-y-0.5 hover:shadow-sm
      dark:bg-white/[0.04] dark:border-white/[0.08] dark:hover:border-violet/30
      bg-white/90 border-black/[0.08] hover:border-violet/25">
      <div className="w-10 h-10 rounded-[11px] flex items-center justify-center flex-shrink-0"
        style={{ background: iconBg, border: `1px solid ${iconColor}25` }}>
        <Icon size={19} style={{ color: iconColor }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[13.5px] font-bold text-head">{title}</div>
        <div className="text-[11.5px] text-muted">{desc}</div>
      </div>
      <ArrowRight size={14} className="text-muted opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all flex-shrink-0" />
    </Link>
  )
}

function ProgBar({ label, value, color, tags, delay = 0 }) {
  const [w, setW] = useState(0)
  const ref = useRef()
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      setTimeout(() => setW(value), delay)
      obs.disconnect()
    }, { threshold: 0.3 })
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [value, delay])

  return (
    <div ref={ref} className="mb-2.5">
      <div className="flex justify-between items-center mb-1.5 text-xs">
        <span className="font-medium text-soft">{label}</span>
        <span className="font-semibold" style={{ color }}>{tags}</span>
      </div>
      <div className="h-1.5 rounded-full dark:bg-white/[0.08] bg-black/[0.07] overflow-hidden">
        <div className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${w}%`, background: `linear-gradient(90deg, ${color}, ${color}aa)` }} />
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [word, setWord] = useState('Code')
  useEffect(() => {
    const words = ['Code', 'React', 'Vue', 'Next.js', 'Full Stack', 'Apps']
    let i = 1
    const t = setInterval(() => { setWord(words[i++ % words.length]) }, 2200)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="space-y-6 max-w-full">

      {/* Hero */}
      <div className="animate-fade-up">
        <div className="flex items-center gap-2 mb-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider
            bg-emerald/[0.12] text-emerald border border-emerald/25">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald animate-pulse-dot" />
            Live
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border
            dark:bg-violet/[0.12] dark:text-violet-300 dark:border-violet/20
            bg-violet/[0.08] text-violet border-violet/20">Gemini 2.5 Flash</span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border
            dark:bg-cyan/[0.1] dark:text-cyan dark:border-cyan/20
            bg-cyan/[0.08] text-cyan-600 border-cyan/20">v2.0</span>
        </div>

        <h1 className="text-[clamp(28px,4vw,44px)] font-black tracking-tight leading-[1.1] text-head mb-3.5">
          Build Full-Stack Apps<br />
          with{' '}
          <span className="gradient-text-anim">{word}</span>
          {' '}in Seconds
        </h1>
        <p className="text-[15px] text-muted max-w-lg leading-relaxed mb-6">
          From Figma designs to complete full-stack applications — generate production-ready code with Frontend, Backend, Database & Auth using Gemini AI.
        </p>
        <div className="flex gap-3 flex-wrap">
          <Link to="/full-stack-generator"
            className="btn-shimmer inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white no-underline
              bg-gradient-to-r from-violet to-[#5BA3F5] shadow-[0_4px_20px_rgba(74,144,226,0.35)]
              hover:-translate-y-0.5 hover:shadow-[0_8px_30px_rgba(74,144,226,0.5)] transition-all duration-200">
            <Zap size={16} />
            Generate Full Stack App
          </Link>
          <Link to="/code-generator"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold no-underline
              dark:bg-white/[0.06] dark:border dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.1]
              bg-white/80 border border-black/[0.08] text-slate-600 hover:bg-white
              transition-all duration-200">
            <Code2 size={16} />
            Code Generator
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard value={10} label="AI-Powered Tools"    color="#4A90E2" icon={Layers}    delay={0} />
        <StatCard value={15} label="Frameworks"           color="#6BB0F5" icon={Code2}     delay={50} />
        <StatCard value={65} suffix="K" label="Output Tokens" color="#10b981" icon={Zap}  delay={100} />
        <StatCard value={100} suffix="%" label="Free to Use"  color="#f59e0b" icon={BarChart2} delay={150} />
      </div>

      {/* Featured card */}
      <Link to="/full-stack-generator"
        className="group relative flex items-center gap-5 p-5 md:p-6 rounded-2xl border no-underline
          transition-all duration-300 hover:-translate-y-1 overflow-hidden
          dark:bg-gradient-to-r dark:from-violet/[0.08] dark:to-cyan/[0.03] dark:border-violet/[0.25] dark:hover:border-violet/50
          bg-gradient-to-r from-violet/[0.05] to-cyan/[0.02] border-violet/[0.2] hover:border-violet/40
          hover:shadow-[0_20px_60px_rgba(0,0,0,0.18),0_0_40px_rgba(74,144,226,0.12)]">
        <div className="absolute right-0 top-0 w-48 h-48 rounded-full opacity-20 pointer-events-none"
          style={{ background: 'radial-gradient(circle, #4A90E2, transparent 70%)', transform: 'translate(30%,-30%)' }} />
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 border
          border-violet/30 bg-gradient-to-br from-violet/30 to-cyan/15">
          <Layers size={26} className="text-violet-300" />
        </div>
        <div className="flex-1 min-w-0 relative z-10">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[17px] font-black text-head">Full Stack Generator</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-violet/[0.15] text-violet-300 border border-violet/20">New</span>
          </div>
          <p className="text-[13px] text-muted leading-relaxed mb-2.5">
            Describe your app → AI generates complete Frontend + Backend + Database + Auth.
            Download as ZIP and run with <code className="px-1.5 py-0.5 rounded text-xs dark:bg-white/[0.08] bg-black/[0.06] font-mono">npm run dev</code>
          </p>
          <div className="flex gap-1.5 flex-wrap">
            {['React/Vue/Next','Express/FastAPI','MongoDB/Postgres','JWT Auth'].map(t => (
              <span key={t} className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md
                dark:bg-violet/[0.12] dark:text-violet-300 dark:border dark:border-violet/20
                bg-violet/[0.08] text-violet border border-violet/15">{t}</span>
            ))}
          </div>
        </div>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0
          dark:bg-violet/[0.12] dark:border dark:border-violet/25
          bg-violet/[0.08] border border-violet/20 text-violet-300
          group-hover:translate-x-1 transition-transform">
          <ArrowRight size={16} />
        </div>
      </Link>

      {/* Feature cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <FeatureCard to="/figma-import"   icon={Figma}        iconColor="#5BA3F5" iconBg="rgba(91,163,245,0.12)"  title="Figma Import"    desc="Upload screenshot or Figma URL — AI generates pixel-perfect code"   tag="HTML / React"     tagColor="#5BA3F5" />
        <FeatureCard to="/code-generator" icon={Code2}        iconColor="#6BB0F5" iconBg="rgba(107,176,245,0.1)"   title="Code Generator"  desc="Describe any UI component — get instant framework-specific code"    tag="Multi-framework"  tagColor="#6BB0F5" />
        <FeatureCard to="/chat-assistant" icon={MessageSquare} iconColor="#10b981" iconBg="rgba(16,185,129,0.1)"  title="Chat Assistant"  desc="Ask anything about UI, APIs, architecture, SDLC or testing"         tag="AI Chat"          tagColor="#10b981" />
        <FeatureCard to="/api-testing"    icon={BarChart2}    iconColor="#6B9FD4" iconBg="rgba(107,159,212,0.1)"   title="API Testing"     desc="Test GET, POST, PUT, DELETE endpoints visually in-browser"          tag="REST API"         tagColor="#6B9FD4" />
      </div>

      {/* Tools row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <ToolCard to="/code-refactor" icon={Pencil}   iconColor="#f59e0b" iconBg="rgba(245,158,11,0.1)"   title="Code Refactor"  desc="AI improves, cleans & explains your code" />
        <ToolCard to="/doc-generator" icon={FileText} iconColor="#4A90E2" iconBg="rgba(74,144,226,0.1)"    title="Doc Generator"  desc="Generate README, JSDoc & API docs instantly" />
        <ToolCard to="/history"       icon={History}  iconColor="#5BA3F5" iconBg="rgba(91,163,245,0.1)"   title="History"        desc="Browse all your previous AI generations" />
      </div>

      {/* Bottom */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Quick start */}
        <div className="rounded-2xl border p-5 dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
          <div className="flex items-center gap-2 mb-4 text-xs font-bold uppercase tracking-widest text-muted">
            <span className="w-2 h-2 rounded-full bg-violet-500 animate-pulse-dot" />
            Quick Start — 4 Steps
          </div>
          <div className="space-y-1">
            {[
              { n:1, c:'#5BA3F5', bg:'rgba(91,163,245,0.15)', title:'Get a free Gemini API key', sub:'Visit aistudio.google.com — free, no credit card needed' },
              { n:2, c:'#6BB0F5', bg:'rgba(107,176,245,0.12)',  title:'Save API key in Chat Assistant', sub:'Stored locally, works across all tools automatically' },
              { n:3, c:'#10b981', bg:'rgba(16,185,129,0.12)',  title:'Pick a tool & describe your idea', sub:'Use Figma Import, Code Generator, or Full Stack' },
              { n:4, c:'#6B9FD4', bg:'rgba(107,159,212,0.12)',  title:'Download & run instantly', sub:'ZIP with complete code → npm install && npm run dev' },
            ].map(s => (
              <div key={s.n} className="flex gap-3 p-3 rounded-xl transition-colors hover:dark:bg-white/[0.04] hover:bg-black/[0.02]">
                <div className="w-7 h-7 rounded-[8px] flex items-center justify-center text-xs font-black flex-shrink-0"
                  style={{ background: s.bg, color: s.c }}>{s.n}</div>
                <div>
                  <div className="text-[13px] font-semibold text-head">{s.title}</div>
                  <div className="text-[11.5px] text-muted mt-0.5">{s.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tech stack */}
        <div className="rounded-2xl border p-5 dark:bg-white/[0.03] dark:border-white/[0.08] bg-white/90 border-black/[0.08]">
          <div className="flex items-center gap-2 mb-4 text-xs font-bold uppercase tracking-widest text-muted">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse-dot" />
            Supported Tech Stack
          </div>
          <div className="space-y-0.5">
            <ProgBar label="Frontend" value={92} color="#5BA3F5" tags="React, Vue, Next.js, Angular, Svelte" delay={0} />
            <ProgBar label="Backend"  value={78} color="#6BB0F5" tags="Express, FastAPI, Django"             delay={100} />
            <ProgBar label="Database" value={85} color="#10b981" tags="MongoDB, PostgreSQL, Firebase"        delay={200} />
            <ProgBar label="Styling"  value={95} color="#f59e0b" tags="Tailwind, Bootstrap, Material UI"     delay={300} />
            <ProgBar label="Auth"     value={88} color="#6B9FD4" tags="JWT, Firebase Auth, OAuth"            delay={400} />
          </div>
          <div className="mt-4 p-3 rounded-xl dark:bg-white/[0.04] dark:border dark:border-white/[0.06] bg-violet/[0.04] border border-violet/10">
            <p className="text-xs text-muted leading-relaxed">
              <span className="text-violet-400 font-bold">✦ Gemini 2.5 Flash</span> — thinking model with up to <span className="text-soft font-semibold">65,536 output tokens</span> for generating complete multi-file applications in one request.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Palette, Check, RotateCcw, Monitor, Smartphone, Type, Layout, Eye } from 'lucide-react'
import { useThemeSettings, PRESETS } from '../context/ThemeSettingsContext'

const FONTS = ['Inter', 'Roboto', 'Poppins', 'Lato', 'Nunito', 'JetBrains Mono']

const HEADER_STYLES = [
  { id: 'solid',       label: 'Solid',       desc: 'Clean flat background' },
  { id: 'gradient',    label: 'Gradient',    desc: 'Left-to-right gradient' },
  { id: 'bordered',    label: 'Bordered',    desc: 'Border bottom accent' },
  { id: 'transparent', label: 'Transparent', desc: 'No background fill' },
]

const FOOTER_STYLES = [
  { id: 'none',    label: 'None',    desc: 'No footer' },
  { id: 'minimal', label: 'Minimal', desc: 'Simple one-line footer' },
  { id: 'full',    label: 'Full',    desc: 'Full footer with columns' },
]

function ColorSwatch({ label, value, settingKey }) {
  const { update } = useThemeSettings()
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</label>
      <div className="flex items-center gap-2">
        <label className="relative cursor-pointer group">
          <input
            type="color"
            value={value}
            onChange={e => update(settingKey, e.target.value)}
            className="sr-only"
          />
          <div
            className="w-9 h-9 rounded-xl border-2 border-white/20 shadow-md transition group-hover:scale-110 group-hover:shadow-lg"
            style={{ background: value }}
          />
        </label>
        <input
          type="text"
          value={value}
          onChange={e => {
            if (/^#[0-9a-fA-F]{0,6}$/.test(e.target.value)) update(settingKey, e.target.value)
          }}
          className="w-24 text-xs font-mono rounded-lg px-2.5 py-1.5 outline-none
            dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-300
            bg-slate-100 border border-black/[0.08] text-slate-700
            focus:ring-2 focus:ring-violet/30"
        />
      </div>
    </div>
  )
}

function LivePreview({ settings }) {
  const [device, setDevice] = useState('desktop')
  const isMobile = device === 'mobile'

  const headerStyle = () => {
    if (settings.headerStyle === 'gradient')
      return { background: `linear-gradient(135deg, ${settings.headerBg}, ${settings.accent}33)` }
    if (settings.headerStyle === 'transparent')
      return { background: 'transparent', backdropFilter: 'blur(12px)' }
    return { background: settings.headerBg }
  }

  const borderBottom = settings.headerStyle === 'bordered'
    ? `2px solid ${settings.accent}`
    : '1px solid rgba(255,255,255,0.08)'

  return (
    <div className="rounded-2xl border dark:border-white/[0.08] border-black/[0.08] overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5
        dark:bg-white/[0.03] bg-slate-50 border-b dark:border-white/[0.06] border-black/[0.06]">
        <div className="flex items-center gap-1.5">
          <Eye size={13} className="text-violet-400" />
          <span className="text-xs font-semibold text-muted">Live Preview</span>
        </div>
        <div className="flex gap-1 border dark:border-white/[0.08] border-black/[0.08] rounded-lg p-0.5">
          {[
            { id: 'desktop', icon: Monitor },
            { id: 'mobile',  icon: Smartphone },
          ].map(({ id, icon: Icon }) => (
            <button key={id} onClick={() => setDevice(id)}
              className={`p-1.5 rounded-md transition ${device === id
                ? 'dark:bg-white/[0.12] bg-black/[0.08] text-head'
                : 'text-muted hover:text-soft'}`}>
              <Icon size={13} />
            </button>
          ))}
        </div>
      </div>

      {/* Preview frame */}
      <div className="flex justify-center bg-slate-100 dark:bg-black/20 py-6 px-4" style={{ minHeight: 340 }}>
        <div
          className="rounded-xl overflow-hidden shadow-2xl transition-all duration-300 flex flex-col"
          style={{
            width: isMobile ? 320 : '100%',
            maxWidth: isMobile ? 320 : 700,
            background: settings.bg,
            color: settings.text,
            fontFamily: `'${settings.font}', system-ui, sans-serif`,
            minHeight: 280,
          }}
        >
          {/* Preview Header */}
          <header style={{ ...headerStyle(), borderBottom, flexShrink: 0 }}>
            <div className="flex items-center justify-between px-5 py-3">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold text-white"
                  style={{ background: settings.accent }}>✦</div>
                <span className="font-bold text-sm" style={{ color: settings.text }}>My App</span>
              </div>
              {!isMobile && (
                <nav className="flex gap-5">
                  {['Home', 'About', 'Services', 'Contact'].map(item => (
                    <a key={item} href="#"
                      className="text-xs font-medium hover:opacity-80 transition"
                      style={{ color: settings.text, opacity: 0.7, textDecoration: 'none' }}>{item}</a>
                  ))}
                </nav>
              )}
              <button className="text-xs font-semibold px-3 py-1.5 rounded-lg transition hover:opacity-90"
                style={{ background: settings.accent, color: '#fff' }}>
                Get Started
              </button>
            </div>
          </header>

          {/* Preview Body */}
          <main className="flex-1 px-5 py-6">
            <div className="mb-5">
              <div className="text-lg font-black mb-2 leading-tight" style={{ color: settings.text }}>
                Welcome to My Website
              </div>
              <p className="text-xs leading-relaxed" style={{ color: settings.text, opacity: 0.65 }}>
                A beautiful, modern website built with your custom theme. Customize colors, fonts, and layout to match your brand.
              </p>
              <button className="mt-3 text-xs font-bold px-4 py-2 rounded-lg transition hover:opacity-90"
                style={{ background: settings.accent, color: '#fff' }}>
                Learn More →
              </button>
            </div>

            <div className={`grid gap-3 ${isMobile ? 'grid-cols-1' : 'grid-cols-3'}`}>
              {['Feature One', 'Feature Two', 'Feature Three'].map((f, i) => (
                <div key={i} className="rounded-xl p-3"
                  style={{ background: `${settings.accent}15`, border: `1px solid ${settings.accent}30` }}>
                  <div className="w-7 h-7 rounded-lg mb-2 flex items-center justify-center text-sm"
                    style={{ background: `${settings.accent}30`, color: settings.accent }}>
                    {['⚡', '🎯', '✨'][i]}
                  </div>
                  <div className="text-xs font-bold mb-1" style={{ color: settings.text }}>{f}</div>
                  <div className="text-[10px]" style={{ color: settings.text, opacity: 0.55 }}>
                    Short description of this feature.
                  </div>
                </div>
              ))}
            </div>
          </main>

          {/* Preview Footer */}
          {settings.showFooter && settings.footerStyle !== 'none' && (
            <footer style={{ background: settings.footerBg, borderTop: `1px solid ${settings.accent}20`, flexShrink: 0 }}>
              {settings.footerStyle === 'full' && !isMobile ? (
                <div className="grid grid-cols-3 gap-4 px-5 py-4">
                  {['Company', 'Links', 'Contact'].map(col => (
                    <div key={col}>
                      <div className="text-[10px] font-bold uppercase tracking-wider mb-2"
                        style={{ color: settings.accent }}>{col}</div>
                      {['Item 1', 'Item 2', 'Item 3'].map(item => (
                        <div key={item} className="text-[10px] mb-1" style={{ color: settings.text, opacity: 0.5 }}>{item}</div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-[10px]" style={{ color: settings.text, opacity: 0.45 }}>
                    © 2025 My App. All rights reserved.
                  </span>
                  <span className="text-[10px] font-semibold" style={{ color: settings.accent }}>
                    Privacy · Terms
                  </span>
                </div>
              )}
            </footer>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ThemeSettings() {
  const { settings, update, applyPreset, reset } = useThemeSettings()
  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const card = 'rounded-2xl border p-5 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]'

  return (
    <div className="max-w-5xl">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Palette size={20} className="text-violet-400" />
          <h1 className="text-2xl font-black text-head tracking-tight">Theme Settings</h1>
        </div>
        <p className="text-sm text-muted">Customize your website's colors, fonts, header, and footer layout</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-5">

        {/* LEFT COLUMN */}
        <div className="space-y-5">

          {/* Preset Themes */}
          <div className={card}>
            <div className="flex items-center gap-2 mb-4">
              <Layout size={15} className="text-violet-400" />
              <h2 className="text-sm font-bold text-head">Preset Themes</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Object.entries(PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  onClick={() => applyPreset(key)}
                  className={`relative rounded-xl overflow-hidden border-2 transition-all hover:scale-[1.03]
                    ${settings.preset === key
                      ? 'border-violet/60 shadow-[0_0_0_3px_rgba(74,144,226,0.25)]'
                      : 'border-transparent hover:border-white/20'}`}
                >
                  {/* Color strip */}
                  <div className="h-14" style={{ background: preset.bg }}>
                    <div className="h-5 w-full flex items-center px-2 gap-1"
                      style={{ background: preset.headerBg }}>
                      <div className="w-3 h-1.5 rounded-sm opacity-80"
                        style={{ background: preset.accent }} />
                      <div className="flex-1 h-1 rounded-sm opacity-40"
                        style={{ background: preset.text }} />
                      <div className="w-4 h-1.5 rounded-sm"
                        style={{ background: preset.accent }} />
                    </div>
                    <div className="px-2 pt-1.5 flex gap-1">
                      <div className="flex-1 h-1.5 rounded-sm opacity-30"
                        style={{ background: preset.text }} />
                      <div className="w-6 h-1.5 rounded-sm opacity-50"
                        style={{ background: preset.accent }} />
                    </div>
                    {preset.showFooter && (
                      <div className="absolute bottom-0 left-0 right-0 h-3"
                        style={{ background: preset.footerBg }} />
                    )}
                  </div>
                  {/* Label */}
                  <div className="px-2 py-1.5 dark:bg-white/[0.05] bg-slate-50 text-center">
                    <div className="text-[10px] font-bold text-head truncate">
                      {preset.emoji} {preset.name}
                    </div>
                  </div>
                  {/* Active check */}
                  {settings.preset === key && (
                    <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-violet flex items-center justify-center">
                      <Check size={9} className="text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Color Customization */}
          <div className={card}>
            <div className="flex items-center gap-2 mb-4">
              <Palette size={15} className="text-pink-400" />
              <h2 className="text-sm font-bold text-head">Colors</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
              <ColorSwatch label="Background"  value={settings.bg}        settingKey="bg" />
              <ColorSwatch label="Text"         value={settings.text}      settingKey="text" />
              <ColorSwatch label="Accent"       value={settings.accent}    settingKey="accent" />
              <ColorSwatch label="Header Bg"    value={settings.headerBg}  settingKey="headerBg" />
              <ColorSwatch label="Footer Bg"    value={settings.footerBg}  settingKey="footerBg" />
            </div>
          </div>

          {/* Typography */}
          <div className={card}>
            <div className="flex items-center gap-2 mb-4">
              <Type size={15} className="text-cyan-400" />
              <h2 className="text-sm font-bold text-head">Font Family</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {FONTS.map(font => (
                <button key={font}
                  onClick={() => update('font', font)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all
                    ${settings.font === font
                      ? 'border-violet/50 bg-violet/[0.12] text-violet-300'
                      : 'dark:border-white/[0.08] dark:text-slate-400 border-black/[0.08] text-slate-500 hover:border-violet/30'}`}
                  style={{ fontFamily: `'${font}', system-ui` }}>
                  {font}
                </button>
              ))}
            </div>
          </div>

          {/* Header Style */}
          <div className={card}>
            <div className="flex items-center gap-2 mb-4">
              <Layout size={15} className="text-amber-400" />
              <h2 className="text-sm font-bold text-head">Header Style</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {HEADER_STYLES.map(({ id, label, desc }) => (
                <button key={id}
                  onClick={() => update('headerStyle', id)}
                  className={`p-3 rounded-xl border text-left transition-all
                    ${settings.headerStyle === id
                      ? 'border-violet/50 bg-violet/[0.08]'
                      : 'dark:border-white/[0.07] border-black/[0.07] hover:border-violet/25'}`}>
                  {/* Mini header preview */}
                  <div className="h-6 rounded-lg mb-2 overflow-hidden"
                    style={{
                      background: id === 'gradient'
                        ? `linear-gradient(135deg, ${settings.headerBg}, ${settings.accent}66)`
                        : id === 'transparent'
                          ? 'rgba(255,255,255,0.05)'
                          : settings.headerBg,
                      borderBottom: id === 'bordered' ? `2px solid ${settings.accent}` : 'none',
                      border: id === 'transparent' ? '1px dashed rgba(255,255,255,0.2)' : '',
                    }} />
                  <div className={`text-xs font-semibold mb-0.5 ${settings.headerStyle === id ? 'text-violet-300' : 'text-head'}`}>
                    {label}
                  </div>
                  <div className="text-[10px] text-muted">{desc}</div>
                  {settings.headerStyle === id && (
                    <div className="flex justify-end mt-1">
                      <Check size={11} className="text-violet-400" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Footer Style */}
          <div className={card}>
            <div className="flex items-center gap-2 mb-4">
              <Layout size={15} className="text-emerald-400" />
              <h2 className="text-sm font-bold text-head">Footer Layout</h2>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FOOTER_STYLES.map(({ id, label, desc }) => (
                <button key={id}
                  onClick={() => {
                    update('footerStyle', id)
                    update('showFooter', id !== 'none')
                  }}
                  className={`p-3 rounded-xl border text-left transition-all
                    ${settings.footerStyle === id
                      ? 'border-violet/50 bg-violet/[0.08]'
                      : 'dark:border-white/[0.07] border-black/[0.07] hover:border-violet/25'}`}>
                  {/* Mini footer preview */}
                  <div className="h-8 rounded-lg mb-2 overflow-hidden flex items-end"
                    style={{ background: settings.bg, border: '1px solid rgba(255,255,255,0.06)' }}>
                    {id !== 'none' && (
                      <div className="w-full flex gap-1 px-2 py-1.5"
                        style={{ background: settings.footerBg, borderTop: `1px solid ${settings.accent}20` }}>
                        {id === 'full'
                          ? [1,2,3].map(i => <div key={i} className="flex-1 h-1 rounded-sm opacity-30"
                              style={{ background: settings.text }} />)
                          : <div className="flex-1 h-1 rounded-sm opacity-25"
                              style={{ background: settings.text }} />}
                      </div>
                    )}
                  </div>
                  <div className={`text-xs font-semibold mb-0.5 ${settings.footerStyle === id ? 'text-violet-300' : 'text-head'}`}>
                    {label}
                  </div>
                  <div className="text-[10px] text-muted">{desc}</div>
                  {settings.footerStyle === id && (
                    <div className="flex justify-end mt-1">
                      <Check size={11} className="text-violet-400" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button onClick={handleSave}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all
                ${saved
                  ? 'bg-emerald/[0.15] text-emerald border border-emerald/30'
                  : 'bg-gradient-to-r from-violet to-violet-500 text-white shadow-[0_4px_16px_rgba(74,144,226,0.35)] hover:shadow-[0_6px_24px_rgba(74,144,226,0.5)] hover:-translate-y-0.5'}`}>
              {saved ? <><Check size={14} />Saved!</> : <><Palette size={14} />Apply Theme</>}
            </button>
            <button onClick={reset}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition
                dark:border dark:border-white/[0.1] dark:text-slate-400 dark:hover:bg-white/[0.06]
                border border-black/[0.08] text-slate-500 hover:bg-black/[0.04]">
              <RotateCcw size={13} />Reset
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN — Live Preview */}
        <div className="space-y-5">
          <LivePreview settings={settings} />

          {/* Current Settings Summary */}
          <div className={card}>
            <h3 className="text-xs font-bold text-head mb-3 uppercase tracking-wider">Current Settings</h3>
            <div className="space-y-2">
              {[
                { label: 'Preset',       value: settings.preset === 'custom' ? 'Custom' : PRESETS[settings.preset]?.name || settings.preset },
                { label: 'Font',         value: settings.font },
                { label: 'Header Style', value: settings.headerStyle },
                { label: 'Footer',       value: settings.showFooter ? settings.footerStyle : 'hidden' },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between text-xs">
                  <span className="text-muted">{label}</span>
                  <span className="font-semibold text-head capitalize">{value}</span>
                </div>
              ))}
              <div className="flex items-center justify-between text-xs mt-1">
                <span className="text-muted">Accent</span>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full border border-white/20"
                    style={{ background: settings.accent }} />
                  <span className="font-mono font-semibold text-head">{settings.accent}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

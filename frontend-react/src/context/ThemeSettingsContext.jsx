import { createContext, useContext, useState, useEffect } from 'react'

export const PRESETS = {
  default: {
    name: 'Default Blue',
    emoji: '🔵',
    bg: '#1A2332',
    text: '#e2e8f0',
    accent: '#4A90E2',
    headerBg: '#1F2A3A',
    footerBg: '#1F2A3A',
    font: 'Inter',
    headerStyle: 'solid',
    footerStyle: 'minimal',
    showFooter: false,
  },
  ocean: {
    name: 'Ocean Dark',
    emoji: '🌊',
    bg: '#0d1b2a',
    text: '#cdd9e5',
    accent: '#38bdf8',
    headerBg: '#0f2d4a',
    footerBg: '#0a1a28',
    font: 'Inter',
    headerStyle: 'gradient',
    footerStyle: 'full',
    showFooter: true,
  },
  forest: {
    name: 'Forest',
    emoji: '🌲',
    bg: '#0f1f14',
    text: '#d1fae5',
    accent: '#34d399',
    headerBg: '#1a3626',
    footerBg: '#122319',
    font: 'Inter',
    headerStyle: 'solid',
    footerStyle: 'minimal',
    showFooter: false,
  },
  sunset: {
    name: 'Sunset',
    emoji: '🌅',
    bg: '#1c1020',
    text: '#fde8d8',
    accent: '#f97316',
    headerBg: '#2d1a38',
    footerBg: '#1c1020',
    font: 'Inter',
    headerStyle: 'gradient',
    footerStyle: 'full',
    showFooter: true,
  },
  minimal: {
    name: 'Minimal Light',
    emoji: '☀️',
    bg: '#f8fafc',
    text: '#1e293b',
    accent: '#6366f1',
    headerBg: '#ffffff',
    footerBg: '#f1f5f9',
    font: 'Inter',
    headerStyle: 'bordered',
    footerStyle: 'minimal',
    showFooter: true,
  },
  midnight: {
    name: 'Midnight',
    emoji: '🌙',
    bg: '#0f0f17',
    text: '#e2e8f0',
    accent: '#a78bfa',
    headerBg: '#1a1a2e',
    footerBg: '#0f0f17',
    font: 'JetBrains Mono',
    headerStyle: 'gradient',
    footerStyle: 'minimal',
    showFooter: false,
  },
  rose: {
    name: 'Rose Gold',
    emoji: '🌸',
    bg: '#1a0f14',
    text: '#fce7f3',
    accent: '#f43f5e',
    headerBg: '#2d1a23',
    footerBg: '#1a0f14',
    font: 'Inter',
    headerStyle: 'gradient',
    footerStyle: 'full',
    showFooter: true,
  },
  slate: {
    name: 'Slate Pro',
    emoji: '🩶',
    bg: '#0f172a',
    text: '#cbd5e1',
    accent: '#64748b',
    headerBg: '#1e293b',
    footerBg: '#0f172a',
    font: 'Inter',
    headerStyle: 'bordered',
    footerStyle: 'minimal',
    showFooter: false,
  },
}

const DEFAULT_SETTINGS = {
  preset: 'default',
  ...PRESETS.default,
}

const ThemeSettingsContext = createContext()

export function ThemeSettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('ai-ui-theme-settings')
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS
    } catch {
      return DEFAULT_SETTINGS
    }
  })

  useEffect(() => {
    localStorage.setItem('ai-ui-theme-settings', JSON.stringify(settings))
    const root = document.documentElement
    root.style.setProperty('--ts-bg',         settings.bg)
    root.style.setProperty('--ts-text',        settings.text)
    root.style.setProperty('--ts-accent',      settings.accent)
    root.style.setProperty('--ts-header-bg',   settings.headerBg)
    root.style.setProperty('--ts-footer-bg',   settings.footerBg)
    root.style.setProperty('--ts-font',        `'${settings.font}', system-ui, sans-serif`)
  }, [settings])

  const applyPreset = (key) => {
    const p = PRESETS[key]
    if (p) setSettings({ ...p, preset: key })
  }

  const update = (key, value) =>
    setSettings(s => ({ ...s, [key]: value, preset: 'custom' }))

  const reset = () => setSettings({ ...DEFAULT_SETTINGS })

  return (
    <ThemeSettingsContext.Provider value={{ settings, update, applyPreset, reset, PRESETS }}>
      {children}
    </ThemeSettingsContext.Provider>
  )
}

export const useThemeSettings = () => useContext(ThemeSettingsContext)

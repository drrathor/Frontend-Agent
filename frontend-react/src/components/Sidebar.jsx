import { NavLink } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import {
  LayoutDashboard, Figma, Code2, Layers, MessageSquare,
  BarChart2, Pencil, FileText, History, Settings, Sun, Moon, Braces, LogOut, FlaskConical, Palette
} from 'lucide-react'

const BUILD = [
  { to: '/',                    icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/figma-import',        icon: Figma,           label: 'Figma Import' },
  { to: '/code-generator',      icon: Code2,           label: 'Code Generator' },
  { to: '/full-stack-generator',icon: Layers,          label: 'Full Stack' },
]
const TOOLS = [
  { to: '/chat-assistant', icon: MessageSquare, label: 'Chat Assistant' },
  { to: '/api-testing',    icon: BarChart2,     label: 'API Testing' },
  { to: '/code-refactor',  icon: Pencil,        label: 'Code Refactor' },
  { to: '/doc-generator',  icon: FileText,      label: 'Doc Generator' },
  { to: '/qa-tester',      icon: FlaskConical,  label: 'QA Tester' },
]
const MANAGE = [
  { to: '/history',        icon: History,  label: 'History' },
  { to: '/api-creator',    icon: Braces,   label: 'API Creator' },
  { to: '/theme-settings', icon: Palette,  label: 'Theme Settings' },
  { to: '/settings',       icon: Settings, label: 'Settings' },
]

function NavItem({ to, icon: Icon, label, onClick }) {
  return (
    <NavLink to={to} end={to === '/'}
      onClick={onClick}
      className={({ isActive }) =>
        `relative flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium mb-0.5
        transition-all duration-200 no-underline
        ${isActive
          ? 'bg-[#EAF3FF] dark:bg-[#4A90E2]/[0.15] text-[#2563EB] dark:text-[#5BA3F5] font-semibold nav-active-bar'
          : 'text-[#7B8A97] dark:text-slate-400 hover:bg-[#EAF3FF] dark:hover:bg-white/[0.07] hover:text-[#2C3E50] dark:hover:text-slate-100'
        }`
      }>
      <Icon size={17} className="flex-shrink-0 opacity-80" />
      {label}
    </NavLink>
  )
}

function SectionLabel({ children }) {
  return (
    <div className="text-[10px] font-semibold tracking-widest uppercase
      text-slate-500 dark:text-slate-500 px-3 mb-1.5 mt-4 first:mt-0">
      {children}
    </div>
  )
}

export default function Sidebar({ open, onClose }) {
  const { theme, toggleTheme } = useTheme()
  const { user, logout } = useAuth()

  return (
    <aside className={`
      fixed top-0 left-0 bottom-0 w-60 z-50 flex flex-col py-6 px-4
      backdrop-blur-2xl border-r transition-transform duration-300
      dark:bg-[rgba(26,35,50,0.95)] dark:border-white/[0.08]
      bg-white/95 border-black/[0.08]
      ${open ? 'translate-x-0' : '-translate-x-full'}
      md:translate-x-0
    `}>
      {/* Logo */}
      <a href="/" className="flex items-center gap-2.5 px-2 pb-5 mb-3 border-b
        dark:border-white/[0.08] border-black/[0.08] no-underline">
        <div className="w-9 h-9 rounded-[10px] flex items-center justify-center text-lg
          bg-gradient-to-br from-[#4A90E2] to-[#6BB0F5] text-white
          animate-float flex-shrink-0">✦</div>
        <div>
          <div className="text-sm font-bold text-head leading-tight">AI UI Agent</div>
          <div className="text-[10px] text-muted uppercase tracking-wider">Developer Tools</div>
        </div>
      </a>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto">
        <SectionLabel>Build</SectionLabel>
        {BUILD.map(n => <NavItem key={n.to} {...n} onClick={onClose} />)}

        <SectionLabel>Tools</SectionLabel>
        {TOOLS.map(n => <NavItem key={n.to} {...n} onClick={onClose} />)}

        <SectionLabel>Manage</SectionLabel>
        {MANAGE.map(n => <NavItem key={n.to} {...n} onClick={onClose} />)}
      </nav>

      {/* User & Theme */}
      <div className="pt-4 border-t dark:border-white/[0.08] border-black/[0.08] space-y-1">
        {/* User info (mobile) */}
        {user && (
          <div className="flex items-center gap-2.5 px-3 py-2 mb-1 md:hidden">
            <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold
              bg-gradient-to-br from-violet to-violet-500 text-white flex-shrink-0">
              {user.name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-head truncate">{user.name}</div>
              <div className="text-[10px] text-muted truncate">{user.email}</div>
            </div>
          </div>
        )}

        <button onClick={toggleTheme}
          className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm font-medium
            text-muted transition-all hover:bg-white/[0.07] hover:text-head">
          {theme === 'dark'
            ? <><Sun size={17} className="opacity-80" /> Switch to Light</>
            : <><Moon size={17} className="opacity-80" /> Switch to Dark</>
          }
        </button>

        <button onClick={logout}
          className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm font-medium
            text-rose-400/70 transition-all hover:bg-rose-500/10 hover:text-rose-400">
          <LogOut size={17} className="opacity-80" /> Sign Out
        </button>
      </div>
    </aside>
  )
}

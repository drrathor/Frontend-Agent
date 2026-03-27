import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import CopilotPanel from './CopilotPanel'
import { Menu, Sun, Moon, LogOut } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { useThemeSettings } from '../context/ThemeSettingsContext'
import usePageTitle from '../hooks/usePageTitle'

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const { theme, toggleTheme } = useTheme()
  const { user, logout } = useAuth()
  const { settings: ts } = useThemeSettings()
  const location = useLocation()
  usePageTitle(location.pathname)

  const initials = user?.name
    ? user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : '?'

  return (
    <div className="min-h-screen dark:bg-[#1A2332] dark:text-slate-200
                    bg-[#F5F7FA] text-[#2C3E50] relative"
      style={{ fontFamily: `'${ts.font}', system-ui, sans-serif` }}>

      {/* Background orbs */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="orb w-[500px] h-[500px] -top-36 -left-24"
          style={{ background: 'radial-gradient(circle, #4A90E2, transparent 70%)' }} />
        <div className="orb w-[400px] h-[400px] top-[30%] -right-28"
          style={{ background: 'radial-gradient(circle, #6BB0F5, transparent 70%)', animationDelay: '-7s' }} />
        <div className="orb w-[350px] h-[350px] -bottom-24 left-[30%]"
          style={{ background: 'radial-gradient(circle, #6B9FD4, transparent 70%)', animationDelay: '-14s' }} />
        <div className="orb w-[280px] h-[280px] bottom-[20%] right-[10%]"
          style={{ background: 'radial-gradient(circle, #4A90E2, transparent 70%)', animationDelay: '-3s' }} />
      </div>

      {/* Mobile header */}
      <header className="md:hidden sticky top-0 z-50 flex items-center justify-between px-4 py-3
        backdrop-blur-2xl border-b
        dark:bg-[rgba(26,35,50,0.95)] dark:border-white/[0.08]
        bg-white/95 border-black/[0.08]">
        <a href="/" className="flex items-center gap-2 text-sm font-bold text-head no-underline">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm
            bg-gradient-to-br from-[#4A90E2] to-[#6BB0F5] text-white">✦</div>
          AI UI Agent
        </a>
        <div className="flex gap-2">
          <button onClick={toggleTheme}
            className="w-9 h-9 rounded-lg border flex items-center justify-center
              dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300
              border-black/[0.08] bg-white/80 text-slate-600">
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button onClick={() => setSidebarOpen(o => !o)}
            className="w-9 h-9 rounded-lg border flex items-center justify-center
              dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300
              border-black/[0.08] bg-white/80 text-slate-600">
            <Menu size={15} />
          </button>
        </div>
      </header>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setSidebarOpen(false)} />
      )}

      {/* User menu overlay */}
      {showUserMenu && (
        <div className="fixed inset-0 z-50" onClick={() => setShowUserMenu(false)} />
      )}

      <div className="flex relative z-10">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 md:ml-60 min-h-screen px-5 py-8 md:px-9 md:py-8">
          {/* Top bar with user profile */}
          <div className="hidden md:flex items-center justify-end mb-6 gap-3">
            <div className="relative">
              <button onClick={() => setShowUserMenu(s => !s)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all
                  dark:hover:bg-white/[0.06] hover:bg-black/[0.04]">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold
                  bg-gradient-to-br from-violet to-violet-500 text-white flex-shrink-0">
                  {initials}
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-head leading-tight">{user?.name}</div>
                  <div className="text-[10px] text-muted">{user?.email}</div>
                </div>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-full mt-1 w-48 rounded-xl border p-1.5 z-50
                  dark:bg-[rgba(26,35,50,0.98)] dark:border-white/[0.1] backdrop-blur-2xl
                  bg-white border-black/[0.1] shadow-xl">
                  <div className="px-3 py-2 border-b dark:border-white/[0.06] border-black/[0.06] mb-1">
                    <div className="text-xs font-semibold text-head">{user?.name}</div>
                    <div className="text-[10px] text-muted truncate">{user?.email}</div>
                  </div>
                  <button onClick={() => { setShowUserMenu(false); logout() }}
                    className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs font-medium
                      text-rose-400 hover:bg-rose-500/10 transition">
                    <LogOut size={13} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>

          <Outlet />
        </main>
      </div>

      <CopilotPanel />
    </div>
  )
}

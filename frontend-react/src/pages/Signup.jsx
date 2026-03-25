import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { UserPlus, Mail, Lock, Eye, EyeOff, AlertTriangle, RefreshCw, User } from 'lucide-react'

export default function Signup() {
  const { signup } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name || !email || !password) return setError('Please fill in all fields')
    if (password.length < 6) return setError('Password must be at least 6 characters')
    if (password !== confirmPass) return setError('Passwords do not match')
    setLoading(true)
    setError('')
    try {
      await signup(name, email, password)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.error || 'Signup failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4
      dark:bg-[#1A2332] bg-[#F5F7FA] relative overflow-hidden">

      {/* Background orbs */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="orb w-[500px] h-[500px] -top-36 -left-24"
          style={{ background: 'radial-gradient(circle, #4A90E2, transparent 70%)' }} />
        <div className="orb w-[400px] h-[400px] top-[30%] -right-28"
          style={{ background: 'radial-gradient(circle, #6BB0F5, transparent 70%)', animationDelay: '-7s' }} />
        <div className="orb w-[350px] h-[350px] -bottom-24 left-[30%]"
          style={{ background: 'radial-gradient(circle, #6B9FD4, transparent 70%)', animationDelay: '-14s' }} />
      </div>

      <div className="w-full max-w-md z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mx-auto mb-4
            bg-gradient-to-br from-[#4A90E2] to-[#6BB0F5] text-white shadow-[0_8px_32px_rgba(74,144,226,0.3)]
            animate-float">✦</div>
          <h1 className="text-2xl font-black text-head tracking-tight">Create Account</h1>
          <p className="text-sm text-muted mt-1">Join AI UI Developer Agent</p>
        </div>

        {/* Card */}
        <div className="rounded-2xl border p-6
          dark:bg-white/[0.04] dark:border-white/[0.08] backdrop-blur-xl
          bg-white/90 border-black/[0.08] shadow-xl">

          {error && (
            <div className="flex items-center gap-2 p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
              <AlertTriangle size={14} />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name */}
            <div>
              <label className="text-xs font-semibold text-soft mb-1.5 block">Full Name</label>
              <div className="relative">
                <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input type="text" value={name} onChange={e => setName(e.target.value)}
                  placeholder="John Doe" autoComplete="name"
                  className="w-full text-sm rounded-xl pl-10 pr-4 py-3 outline-none
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08]
                    focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="text-xs font-semibold text-soft mb-1.5 block">Email</label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com" autoComplete="email"
                  className="w-full text-sm rounded-xl pl-10 pr-4 py-3 outline-none
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08]
                    focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="text-xs font-semibold text-soft mb-1.5 block">Password</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input type={showPass ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Min 6 characters" autoComplete="new-password"
                  className="w-full text-sm rounded-xl pl-10 pr-10 py-3 outline-none
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08]
                    focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
                <button type="button" onClick={() => setShowPass(s => !s)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-head transition">
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label className="text-xs font-semibold text-soft mb-1.5 block">Confirm Password</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input type={showPass ? 'text' : 'password'} value={confirmPass}
                  onChange={e => setConfirmPass(e.target.value)}
                  placeholder="Re-enter password" autoComplete="new-password"
                  className="w-full text-sm rounded-xl pl-10 pr-4 py-3 outline-none
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08]
                    focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
              </div>
            </div>

            {/* Submit */}
            <button type="submit" disabled={loading}
              className="flex items-center gap-2 w-full justify-center px-5 py-3 rounded-xl text-sm font-bold transition-all
                bg-gradient-to-r from-violet to-violet-500 text-white
                shadow-[0_4px_16px_rgba(74,144,226,0.3)]
                hover:shadow-[0_6px_24px_rgba(74,144,226,0.45)] hover:-translate-y-0.5
                disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0">
              {loading
                ? <><RefreshCw size={15} className="animate-spin" />Creating account...</>
                : <><UserPlus size={15} />Create Account</>}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px dark:bg-white/[0.08] bg-black/[0.08]" />
            <span className="text-[10px] font-semibold text-muted uppercase tracking-wider">Already a member?</span>
            <div className="flex-1 h-px dark:bg-white/[0.08] bg-black/[0.08]" />
          </div>

          {/* Login link */}
          <Link to="/login"
            className="flex items-center justify-center gap-2 w-full px-5 py-3 rounded-xl text-sm font-semibold
              border transition-all no-underline
              dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.06]
              border-black/[0.08] text-slate-600 hover:bg-black/[0.04]">
            Sign In Instead
          </Link>
        </div>

        <p className="text-center text-xs text-muted mt-4">
          AI UI Developer Agent &middot; v2.1.0
        </p>
      </div>
    </div>
  )
}

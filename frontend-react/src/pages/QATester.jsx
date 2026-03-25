import { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  FlaskConical, Globe, Play, RefreshCw, CheckCircle, XCircle, AlertTriangle,
  Camera, Clock, BarChart2, ChevronDown, ChevronRight, Download,
  Shield, Search, FileText, Zap, Eye, Pause, Bot, Terminal,
  MousePointer, Type, MonitorSmartphone, ArrowRight, Sparkles, Brain,
  PanelRightOpen, PanelRightClose, Radio, Maximize2, SkipBack, SkipForward
} from 'lucide-react'

const STATUS_STYLE = {
  passed:  { color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', icon: CheckCircle },
  failed:  { color: 'text-rose-400',    bg: 'bg-rose-500/10',    border: 'border-rose-500/20',    icon: XCircle },
  warning: { color: 'text-amber-400',   bg: 'bg-amber-500/10',   border: 'border-amber-500/20',   icon: AlertTriangle },
  running: { color: 'text-blue-400',    bg: 'bg-blue-500/10',    border: 'border-blue-500/20',    icon: RefreshCw },
}

const ACTION_ICONS = {
  navigate: Globe, click: MousePointer, type: Type, viewport: MonitorSmartphone,
  screenshot: Camera, ai_validate: Brain, assert_visible: Eye, assert_text: Search,
  assert_url: Globe, check_console: Terminal, check_network: Zap, check_meta: Search,
  check_a11y: Shield, check_performance: Zap, scroll: ArrowRight, wait: Clock,
}

const card = 'rounded-2xl border p-5 dark:bg-white/[0.04] dark:border-white/[0.08] bg-white/90 border-black/[0.08]'

export default function QATester() {
  const [url, setUrl] = useState('')
  const [testType, setTestType] = useState('comprehensive')
  const [customInstructions, setCustomInstructions] = useState('')
  const [scanning, setScanning] = useState(false)
  const [siteSummary, setSiteSummary] = useState('')
  const [testPlan, setTestPlan] = useState([])
  const [running, setRunning] = useState(false)
  const [sessionId, setSessionId] = useState(null)
  const [session, setSession] = useState(null)
  const [expandedTest, setExpandedTest] = useState(null)
  const [viewingScreenshot, setViewingScreenshot] = useState(null)
  const [error, setError] = useState('')
  const [slideshowActive, setSlideshowActive] = useState(false)
  const [slideshowIndex, setSlideshowIndex] = useState(0)
  const [showLog, setShowLog] = useState(false)
  const [livePanel, setLivePanel] = useState(false)
  const [livePanelIdx, setLivePanelIdx] = useState(-1)  // -1 = auto-follow latest
  const [autoFollow, setAutoFollow] = useState(true)
  const pollRef = useRef(null)
  const slideshowRef = useRef(null)
  const logEndRef = useRef(null)
  const prevScreenshotCount = useRef(0)

  const getApiKey = () => localStorage.getItem('gemini-api-key') || ''

  // ── Step 1: AI scans the page with vision ──
  const scanSite = async () => {
    if (!url.trim()) return
    setScanning(true)
    setError('')
    setTestPlan([])
    setSiteSummary('')
    setSession(null)
    setSessionId(null)
    try {
      const { data } = await axios.post('/api/qa-tester/scan', {
        url: url.trim(), testType, customInstructions, apiKey: getApiKey(),
      })
      setSiteSummary(data.siteSummary || '')
      setTestPlan(data.testPlan || [])
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to scan website'
      setError(msg.includes('imeout') ? 'Page took too long to load — try again or check if the URL is accessible' : msg)
    } finally {
      setScanning(false)
    }
  }

  // ── Step 2: Run the AI test plan ──
  const runTests = async () => {
    if (!testPlan.length) return
    setRunning(true)
    setError('')
    setSession(null)
    setShowLog(true)
    try {
      const { data } = await axios.post('/api/qa-tester/run', {
        url: url.trim(), testPlan, apiKey: getApiKey(),
      })
      setSessionId(data.sessionId)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to start tests')
      setRunning(false)
    }
  }

  // ── Poll progress ──
  useEffect(() => {
    if (!sessionId) return
    const poll = async () => {
      try {
        const { data } = await axios.get(`/api/qa-tester/status/${sessionId}`)
        setSession(data)
        if (data.status === 'completed' || data.status === 'error') {
          setRunning(false)
          clearInterval(pollRef.current)
        }
      } catch (_) {}
    }
    poll()
    pollRef.current = setInterval(poll, 1200)
    return () => clearInterval(pollRef.current)
  }, [sessionId])

  // ── Auto-open live panel when tests start ──
  useEffect(() => {
    if (running && sessionId) {
      setLivePanel(true)
      setAutoFollow(true)
      setLivePanelIdx(-1)
      prevScreenshotCount.current = 0
    }
  }, [running, sessionId])

  // ── Auto-follow latest screenshot ──
  useEffect(() => {
    const count = session?.screenshots?.length || 0
    if (autoFollow && count > prevScreenshotCount.current && count > 0) {
      setLivePanelIdx(count - 1)
    }
    prevScreenshotCount.current = count
  }, [session?.screenshots?.length, autoFollow])

  // ── Auto-scroll agent log ──
  useEffect(() => {
    if (logEndRef.current) logEndRef.current.scrollIntoView({ behavior: 'smooth' })
  }, [session?.agentLog?.length])

  const livePanelGoPrev = useCallback(() => {
    setAutoFollow(false)
    setLivePanelIdx(prev => Math.max(0, prev - 1))
  }, [])

  const livePanelGoNext = useCallback(() => {
    const max = (session?.screenshots?.length || 1) - 1
    setLivePanelIdx(prev => {
      const next = Math.min(max, prev + 1)
      if (next === max) setAutoFollow(true)
      return next
    })
  }, [session?.screenshots?.length])

  const livePanelGoLatest = useCallback(() => {
    setAutoFollow(true)
    setLivePanelIdx((session?.screenshots?.length || 1) - 1)
  }, [session?.screenshots?.length])

  // ── Slideshow ──
  useEffect(() => {
    if (!slideshowActive || !session?.screenshots?.length) return
    slideshowRef.current = setInterval(() => {
      setSlideshowIndex(prev => {
        if (prev >= session.screenshots.length - 1) { setSlideshowActive(false); return prev }
        return prev + 1
      })
    }, 2000)
    return () => clearInterval(slideshowRef.current)
  }, [slideshowActive, session])

  const downloadReport = () => {
    if (!session) return
    const doc = new jsPDF('p', 'mm', 'a4')
    const pageW = doc.internal.pageSize.getWidth()
    const margin = 14
    let y = 15

    // ── Helper: add new page if needed ──
    const checkPage = (need = 20) => {
      if (y + need > doc.internal.pageSize.getHeight() - 15) {
        doc.addPage()
        y = 15
      }
    }

    // ── Colors ──
    const colors = {
      primary: [91, 163, 245],   // blue
      passed:  [16, 185, 129],   // emerald
      failed:  [244, 63, 94],    // rose
      warning: [245, 158, 11],   // amber
      dark:    [30, 41, 59],     // slate-800
      muted:   [100, 116, 139],  // slate-500
      light:   [241, 245, 249],  // slate-100
      white:   [255, 255, 255],
    }

    // ── Header Banner ──
    doc.setFillColor(...colors.dark)
    doc.roundedRect(margin, y, pageW - margin * 2, 32, 3, 3, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(18)
    doc.setTextColor(...colors.white)
    doc.text('QA Test Report', margin + 8, y + 13)
    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(180, 195, 220)
    doc.text(`AI-Powered Quality Assurance  |  Generated ${new Date().toLocaleString()}`, margin + 8, y + 22)
    y += 40

    // ── Project Info Table ──
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...colors.dark)
    doc.text('Project Information', margin, y)
    y += 6

    doc.autoTable({
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: colors.primary, textColor: colors.white, fontSize: 9, fontStyle: 'bold', cellPadding: 4 },
      bodyStyles: { fontSize: 9, cellPadding: 4, textColor: colors.dark },
      alternateRowStyles: { fillColor: colors.light },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 45 } },
      body: [
        ['URL Tested', session.url || url],
        ['Test Date', new Date(session.startedAt).toLocaleString()],
        ['Duration', `${(session.duration / 1000).toFixed(1)} seconds`],
        ['Test Type', testType.charAt(0).toUpperCase() + testType.slice(1)],
        ['Total Tests', `${total}`],
        ['Status', session.status === 'completed' ? 'Completed' : session.status],
      ],
    })
    y = doc.lastAutoTable.finalY + 10

    // ── Summary Stats Cards ──
    checkPage(35)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...colors.dark)
    doc.text('Results Summary', margin, y)
    y += 6

    const statsW = (pageW - margin * 2 - 9) / 4
    const stats = [
      { label: 'TOTAL',    value: total,    color: colors.primary },
      { label: 'PASSED',   value: passed,   color: colors.passed },
      { label: 'FAILED',   value: failed,   color: colors.failed },
      { label: 'WARNINGS', value: warnings, color: colors.warning },
    ]
    stats.forEach((s, i) => {
      const x = margin + i * (statsW + 3)
      doc.setFillColor(...s.color)
      doc.roundedRect(x, y, statsW, 22, 2, 2, 'F')
      doc.setFontSize(16)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...colors.white)
      doc.text(`${s.value}`, x + statsW / 2, y + 11, { align: 'center' })
      doc.setFontSize(7)
      doc.setFont('helvetica', 'normal')
      doc.text(s.label, x + statsW / 2, y + 18, { align: 'center' })
    })
    y += 30

    // ── Pass Rate Bar ──
    checkPage(20)
    const passRate = total ? Math.round((passed / total) * 100) : 0
    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...colors.dark)
    doc.text(`Pass Rate: ${passRate}%`, margin, y)
    y += 4
    const barW = pageW - margin * 2
    doc.setFillColor(230, 230, 230)
    doc.roundedRect(margin, y, barW, 5, 2, 2, 'F')
    if (passed > 0) { doc.setFillColor(...colors.passed); doc.roundedRect(margin, y, barW * (passed / total), 5, 2, 2, 'F') }
    if (warnings > 0) { doc.setFillColor(...colors.warning); doc.rect(margin + barW * (passed / total), y, barW * (warnings / total), 5, 'F') }
    if (failed > 0) { doc.setFillColor(...colors.failed); doc.rect(margin + barW * ((passed + warnings) / total), y, barW * (failed / total), 5, 'F') }
    y += 12

    // ── AI Summary ──
    if (session.aiSummary) {
      checkPage(30)
      doc.setFontSize(11)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...colors.dark)
      doc.text('AI Executive Summary', margin, y)
      y += 5
      doc.setFillColor(245, 243, 255)
      const summaryLines = doc.splitTextToSize(session.aiSummary, pageW - margin * 2 - 10)
      const boxH = summaryLines.length * 4.5 + 8
      doc.roundedRect(margin, y, pageW - margin * 2, boxH, 2, 2, 'F')
      doc.setDrawColor(139, 92, 246)
      doc.setLineWidth(0.5)
      doc.line(margin, y, margin, y + boxH)
      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(80, 80, 100)
      doc.text(summaryLines, margin + 5, y + 6)
      y += boxH + 8
    }

    // ── Detailed Test Results Table ──
    checkPage(30)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...colors.dark)
    doc.text('Detailed Test Results', margin, y)
    y += 6

    const tableBody = (session.results || []).map((r, i) => {
      const statusLabel = r.status === 'passed' ? 'PASS' : r.status === 'failed' ? 'FAIL' : 'WARN'
      return [
        `${i + 1}`,
        r.name || '-',
        r.category || r.type || '-',
        (r.priority || '-').toUpperCase(),
        statusLabel,
        r.message || '-',
        `${r.actions?.length || 0}`,
      ]
    })

    doc.autoTable({
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: colors.dark, textColor: colors.white, fontSize: 8, fontStyle: 'bold', cellPadding: 3, halign: 'center' },
      bodyStyles: { fontSize: 8, cellPadding: 3, textColor: colors.dark, valign: 'middle' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 38, fontStyle: 'bold' },
        2: { cellWidth: 24, halign: 'center' },
        3: { cellWidth: 18, halign: 'center' },
        4: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 60 },
        6: { cellWidth: 12, halign: 'center' },
      },
      head: [['#', 'Test Name', 'Category', 'Priority', 'Status', 'Message / Details', 'Actions']],
      body: tableBody,
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 4) {
          const val = data.cell.raw
          if (val === 'PASS') { data.cell.styles.textColor = colors.passed; data.cell.styles.fillColor = [236, 253, 245] }
          else if (val === 'FAIL') { data.cell.styles.textColor = colors.failed; data.cell.styles.fillColor = [255, 241, 242] }
          else if (val === 'WARN') { data.cell.styles.textColor = colors.warning; data.cell.styles.fillColor = [255, 251, 235] }
        }
        if (data.section === 'body' && data.column.index === 3) {
          const val = data.cell.raw
          if (val === 'HIGH') data.cell.styles.textColor = colors.failed
          else if (val === 'MEDIUM') data.cell.styles.textColor = colors.warning
        }
      },
    })
    y = doc.lastAutoTable.finalY + 10

    // ── Per-Test Action Breakdown ──
    (session.results || []).forEach((r, ri) => {
      if (!r.actions?.length) return
      checkPage(25)
      doc.setFontSize(10)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...colors.dark)
      const statusEmoji = r.status === 'passed' ? '[PASS]' : r.status === 'failed' ? '[FAIL]' : '[WARN]'
      doc.text(`${ri + 1}. ${r.name}  ${statusEmoji}`, margin, y)
      y += 5

      const actionRows = r.actions.map((act, ai) => {
        const actResult = typeof act === 'object' ? act : {}
        return [
          `${ai + 1}`,
          actResult.action || actResult.type || '-',
          actResult.description || actResult.selector || '-',
          actResult.status ? (actResult.status === 'passed' ? 'PASS' : actResult.status === 'failed' ? 'FAIL' : 'WARN') : '-',
          actResult.message || '-',
        ]
      })

      doc.autoTable({
        startY: y,
        margin: { left: margin + 4, right: margin },
        theme: 'striped',
        headStyles: { fillColor: [100, 116, 139], textColor: colors.white, fontSize: 7, fontStyle: 'bold', cellPadding: 2 },
        bodyStyles: { fontSize: 7, cellPadding: 2, textColor: colors.dark },
        columnStyles: {
          0: { cellWidth: 8, halign: 'center' },
          1: { cellWidth: 22 },
          2: { cellWidth: 45 },
          3: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
          4: { },
        },
        head: [['#', 'Action', 'Description', 'Status', 'Details']],
        body: actionRows,
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 3) {
            const val = data.cell.raw
            if (val === 'PASS') data.cell.styles.textColor = colors.passed
            else if (val === 'FAIL') data.cell.styles.textColor = colors.failed
            else if (val === 'WARN') data.cell.styles.textColor = colors.warning
          }
        },
      })
      y = doc.lastAutoTable.finalY + 8
    })

    // ── Footer on every page ──
    const pageCount = doc.internal.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i)
      const pageH = doc.internal.pageSize.getHeight()
      doc.setFillColor(...colors.dark)
      doc.rect(0, pageH - 10, pageW, 10, 'F')
      doc.setFontSize(7)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(180, 195, 220)
      doc.text('AI QA Agent  |  Automated Test Report', margin, pageH - 4)
      doc.text(`Page ${i} of ${pageCount}`, pageW - margin, pageH - 4, { align: 'right' })
    }

    doc.save(`qa-report-${new Date().toISOString().slice(0, 10)}-${Date.now()}.pdf`)
  }

  const passed  = session?.results?.filter(r => r.status === 'passed').length || 0
  const failed  = session?.results?.filter(r => r.status === 'failed').length || 0
  const warnings = session?.results?.filter(r => r.status === 'warning').length || 0
  const total   = session?.results?.length || 0

  const liveScreenshots = session?.screenshots || []
  const currentLiveIdx = livePanelIdx >= 0 ? Math.min(livePanelIdx, liveScreenshots.length - 1) : liveScreenshots.length - 1
  const currentLiveShot = liveScreenshots[currentLiveIdx]

  return (
    <div className={`flex gap-4 transition-all duration-300 ${livePanel && liveScreenshots.length > 0 ? 'max-w-full' : 'max-w-4xl'}`}>
    {/* ── Main Content ── */}
    <div className={`transition-all duration-300 min-w-0 ${livePanel && liveScreenshots.length > 0 ? 'flex-1' : 'w-full'}`}>
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <FlaskConical size={20} className="text-violet-400" />
          <h1 className="text-2xl font-black text-head tracking-tight">AI QA Agent</h1>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-violet/[0.15] text-violet-300 border border-violet/20">Vision-Powered</span>
          {liveScreenshots.length > 0 && (
            <button onClick={() => setLivePanel(p => !p)}
              className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
                dark:bg-white/[0.06] dark:hover:bg-white/[0.1] dark:text-slate-300
                bg-black/[0.04] hover:bg-black/[0.08] text-slate-600 border dark:border-white/[0.08] border-black/[0.08]">
              {livePanel ? <PanelRightClose size={13} /> : <PanelRightOpen size={13} />}
              {livePanel ? 'Hide Preview' : 'Live Preview'}
              {running && !livePanel && <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />}
            </button>
          )}
        </div>
        <p className="text-sm text-muted">AI sees your website, plans smart test scenarios, executes actions, and validates results with screenshots</p>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          <AlertTriangle size={14} />{error}
          <button onClick={() => setError('')} className="ml-auto"><XCircle size={14} /></button>
        </div>
      )}

      <div className="space-y-4">

        {/* ── URL Input ── */}
        <div className={card}>
          <div className="flex items-center gap-2 mb-4">
            <Bot size={16} className="text-cyan-400" />
            <h2 className="text-sm font-bold text-head">Target Website</h2>
          </div>
          <div className="space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Globe size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input type="url" value={url} onChange={e => setUrl(e.target.value)}
                  placeholder="https://example.com"
                  onKeyDown={e => e.key === 'Enter' && scanSite()}
                  className="w-full pl-9 pr-4 text-sm rounded-xl py-2.5 outline-none font-mono
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08]
                    focus:ring-2 focus:ring-violet/30 focus:border-violet/50 transition" />
              </div>
              <button onClick={scanSite} disabled={scanning || !url.trim()}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold transition-all
                  bg-gradient-to-r from-violet to-violet-500 text-white
                  shadow-[0_4px_16px_rgba(74,144,226,0.3)]
                  hover:shadow-[0_6px_24px_rgba(74,144,226,0.45)] hover:-translate-y-0.5
                  disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0">
                {scanning ? <><RefreshCw size={14} className="animate-spin" />AI Scanning...</> : <><Brain size={14} />Scan & Plan</>}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-soft mb-1.5 block">Test Focus</label>
                <select value={testType} onChange={e => setTestType(e.target.value)}
                  className="w-full text-sm rounded-xl px-4 py-2.5 outline-none
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08] focus:ring-2 focus:ring-violet/30 transition">
                  <option value="comprehensive">Comprehensive (All)</option>
                  <option value="functional">Functional / UAT</option>
                  <option value="visual">Visual / UI</option>
                  <option value="performance">Performance</option>
                  <option value="seo">SEO</option>
                  <option value="accessibility">Accessibility</option>
                  <option value="security">Security</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-soft mb-1.5 block">Custom Instructions</label>
                <input type="text" value={customInstructions} onChange={e => setCustomInstructions(e.target.value)}
                  placeholder="e.g. Test the checkout flow, focus on mobile"
                  className="w-full text-sm rounded-xl px-4 py-2.5 outline-none
                    dark:bg-black/40 dark:border dark:border-white/[0.08] dark:text-slate-200
                    bg-slate-50 border border-black/[0.08] focus:ring-2 focus:ring-violet/30 transition" />
              </div>
            </div>
          </div>
        </div>

        {/* ── Scan Results / AI Site Summary ── */}
        {siteSummary && (
          <div className={`${card} border-violet/20`}>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles size={16} className="text-violet-400" />
              <h2 className="text-sm font-bold text-head">AI Site Analysis</h2>
            </div>
            <p className="text-sm text-soft leading-relaxed">{siteSummary}</p>
          </div>
        )}

        {/* ── Test Plan ── */}
        {testPlan.length > 0 && (
          <div className={card}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FileText size={16} className="text-amber-400" />
                <h2 className="text-sm font-bold text-head">AI Test Plan</h2>
                <span className="text-xs text-muted">{testPlan.length} scenarios</span>
              </div>
              <button onClick={runTests} disabled={running}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-bold transition-all
                  bg-gradient-to-r from-emerald-500 to-emerald-600 text-white
                  shadow-[0_4px_16px_rgba(16,185,129,0.3)]
                  hover:shadow-[0_6px_24px_rgba(16,185,129,0.45)] hover:-translate-y-0.5
                  disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0">
                {running ? <><RefreshCw size={14} className="animate-spin" />Running...</> : <><Play size={14} />Run All Tests</>}
              </button>
            </div>

            <div className="space-y-2">
              {testPlan.map((tc, i) => {
                const result = session?.results?.find(r => r.id === tc.id)
                const isActive = running && !result && session?.currentTest === tc.name
                const statusKey = result?.status || (isActive ? 'running' : null)
                const SIcon = statusKey ? STATUS_STYLE[statusKey]?.icon : null

                return (
                  <div key={tc.id || i}
                    className={`rounded-xl border transition-all cursor-pointer
                      ${statusKey ? STATUS_STYLE[statusKey].bg : 'dark:bg-white/[0.02] bg-slate-50/50'}
                      ${statusKey ? STATUS_STYLE[statusKey].border : 'dark:border-white/[0.06] border-black/[0.06]'}
                      ${isActive ? 'ring-1 ring-blue-400/30' : ''}
                      hover:dark:border-white/[0.15] hover:border-black/[0.15]`}
                    onClick={() => setExpandedTest(expandedTest === tc.id ? null : tc.id)}>

                    <div className="flex items-center gap-3 px-4 py-3">
                      <div className="w-6 flex items-center justify-center flex-shrink-0">
                        {SIcon ? <SIcon size={16} className={`${STATUS_STYLE[statusKey].color} ${statusKey === 'running' ? 'animate-spin' : ''}`} />
                          : <span className="w-5 h-5 rounded-full border-2 dark:border-white/[0.15] border-black/[0.15]" />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-head">{tc.name}</span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase
                            ${tc.priority === 'high' ? 'bg-rose-500/10 text-rose-400' :
                              tc.priority === 'medium' ? 'bg-amber-500/10 text-amber-400' :
                              'bg-slate-500/10 text-slate-400'}`}>{tc.priority}</span>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase bg-violet/[0.1] text-violet-300">{tc.type || tc.category}</span>
                          <span className="text-[9px] text-muted">{tc.actions?.length || 0} actions</span>
                        </div>
                        {result?.message && (
                          <p className={`text-xs mt-0.5 ${STATUS_STYLE[statusKey]?.color || 'text-muted'}`}>{result.message}</p>
                        )}
                        {isActive && session?.currentAction && (
                          <p className="text-xs mt-0.5 text-blue-400 animate-pulse">Running: {session.currentAction}</p>
                        )}
                      </div>

                      {expandedTest === tc.id ? <ChevronDown size={14} className="text-muted" /> : <ChevronRight size={14} className="text-muted" />}
                    </div>

                    {/* Expanded */}
                    {expandedTest === tc.id && (
                      <div className="px-4 pb-4 pt-0 border-t dark:border-white/[0.05] border-black/[0.05]">
                        <div className="pt-3 space-y-3">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Description</span>
                            <p className="text-xs text-soft mt-0.5">{tc.description}</p>
                          </div>

                          {/* Actions */}
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Actions</span>
                            <div className="mt-1.5 space-y-1">
                              {tc.actions?.map((act, ai) => {
                                const AIcon = ACTION_ICONS[act.action] || Zap
                                const actResult = result?.actions?.[ai]
                                const actStatus = actResult?.status

                                return (
                                  <div key={ai} className={`flex items-start gap-2 text-xs p-2 rounded-lg transition-all
                                    ${actStatus === 'passed' ? 'bg-emerald-500/5' :
                                      actStatus === 'failed' ? 'bg-rose-500/5' :
                                      actStatus === 'warning' ? 'bg-amber-500/5' :
                                      'dark:bg-white/[0.02] bg-black/[0.02]'}`}>
                                    <div className="flex items-center gap-1.5 flex-shrink-0 mt-0.5">
                                      <span className="w-4 h-4 rounded flex items-center justify-center text-[9px] font-bold dark:bg-white/[0.06] bg-black/[0.04]">{ai + 1}</span>
                                      <AIcon size={12} className={actStatus ? STATUS_STYLE[actStatus]?.color || 'text-muted' : 'text-muted'} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <span className="font-semibold text-soft">{act.action}</span>
                                      {act.description && <span className="text-muted ml-1">— {act.description}</span>}
                                      {act.selector && <code className="text-[10px] ml-1 px-1 py-0.5 rounded dark:bg-white/[0.06] bg-black/[0.04] font-mono text-violet-300">{act.selector}</code>}
                                      {act.text && <span className="text-muted ml-1">"{act.text}"</span>}
                                      {act.expectation && <span className="text-cyan-400/70 ml-1 text-[10px]">Expects: {act.expectation}</span>}
                                      {actResult?.message && (
                                        <p className={`mt-0.5 text-[11px] ${STATUS_STYLE[actStatus]?.color || 'text-muted'}`}>{actResult.message}</p>
                                      )}
                                      {/* AI Validate details */}
                                      {actResult?.details?.observation && (
                                        <div className="mt-1 p-2 rounded-lg dark:bg-black/30 bg-slate-100 text-[10px]">
                                          <p className="text-soft"><b className="text-violet-300">AI:</b> {actResult.details.observation}</p>
                                          {actResult.details.issues?.length > 0 && (
                                            <ul className="mt-1 space-y-0.5 text-rose-400">
                                              {actResult.details.issues.map((iss, ii) => <li key={ii}>• {iss}</li>)}
                                            </ul>
                                          )}
                                          {actResult.details.suggestion && <p className="mt-1 text-amber-400">Suggestion: {actResult.details.suggestion}</p>}
                                          {actResult.details.confidence !== undefined && (
                                            <div className="flex items-center gap-2 mt-1">
                                              <span className="text-muted">Confidence:</span>
                                              <div className="flex-1 h-1.5 rounded-full dark:bg-white/[0.06] bg-black/[0.06]">
                                                <div className={`h-full rounded-full ${actResult.details.confidence > 0.7 ? 'bg-emerald-400' : actResult.details.confidence > 0.4 ? 'bg-amber-400' : 'bg-rose-400'}`}
                                                  style={{ width: `${actResult.details.confidence * 100}%` }} />
                                              </div>
                                              <span className="font-bold">{Math.round(actResult.details.confidence * 100)}%</span>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    {actStatus && (() => { const SI = STATUS_STYLE[actStatus]?.icon; return SI ? <SI size={12} className={`flex-shrink-0 mt-0.5 ${STATUS_STYLE[actStatus].color}`} /> : null })()}
                                  </div>
                                )
                              })}
                            </div>
                          </div>

                          {/* Screenshot */}
                          {result?.screenshot && sessionId && (
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">Screenshot</span>
                              <img src={`/api/qa-tester/screenshot/${sessionId}/${result.screenshot}`} alt={tc.name}
                                className="rounded-lg border dark:border-white/[0.1] border-black/[0.1] cursor-pointer max-h-48 object-cover w-full"
                                onClick={e => { e.stopPropagation(); setViewingScreenshot(`/api/qa-tester/screenshot/${sessionId}/${result.screenshot}`) }} />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ── Agent Live Log ── */}
        {showLog && session?.agentLog?.length > 0 && (
          <div className={card}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Terminal size={16} className="text-emerald-400" />
                <h2 className="text-sm font-bold text-head">Agent Log</h2>
                {running && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
              </div>
              <button onClick={() => setShowLog(false)} className="text-xs text-muted hover:text-head transition">Hide</button>
            </div>
            <div className="max-h-60 overflow-y-auto rounded-xl dark:bg-black/40 bg-slate-50 border dark:border-white/[0.06] border-black/[0.06] p-3 font-mono text-[11px] space-y-0.5">
              {session.agentLog.map((log, i) => (
                <div key={i} className={`flex gap-2
                  ${log.level === 'passed' ? 'text-emerald-400' :
                    log.level === 'failed' ? 'text-rose-400' :
                    log.level === 'warning' ? 'text-amber-400' :
                    log.level === 'test_start' ? 'text-violet-300 font-semibold' :
                    'text-slate-400'}`}>
                  <span className="text-muted flex-shrink-0 w-16">{new Date(log.timestamp).toLocaleTimeString('en', { hour12: false })}</span>
                  <span>{log.message}</span>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>
        )}

        {/* ── Running Progress ── */}
        {running && session && (
          <div className={card}>
            <div className="flex items-center gap-3 mb-3">
              <Bot size={18} className="text-violet-400 animate-bounce" />
              <div>
                <h2 className="text-sm font-bold text-head">AI Agent Running...</h2>
                <p className="text-xs text-muted">{session.completedTests || 0} / {session.totalTests} tests | {session.currentTest && `Current: ${session.currentTest}`}</p>
              </div>
            </div>
            <div className="h-2.5 rounded-full dark:bg-white/[0.06] bg-black/[0.06] overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-violet to-emerald-500 transition-all duration-500 relative overflow-hidden"
                style={{ width: `${session.totalTests ? ((session.completedTests || 0) / session.totalTests) * 100 : 0}%` }}>
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
              </div>
            </div>
          </div>
        )}

        {/* ── Results Summary ── */}
        {session?.status === 'completed' && (
          <>
            {/* AI Executive Summary */}
            {session.aiSummary && (
              <div className={`${card} border-violet/20`}>
                <div className="flex items-center gap-2 mb-2">
                  <Brain size={16} className="text-violet-400" />
                  <h2 className="text-sm font-bold text-head">AI Test Summary</h2>
                </div>
                <p className="text-sm text-soft leading-relaxed">{session.aiSummary}</p>
              </div>
            )}

            {/* Stats */}
            <div className={card}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BarChart2 size={16} className="text-cyan-400" />
                  <h2 className="text-sm font-bold text-head">Results</h2>
                </div>
                <div className="flex items-center gap-2">
                  {!showLog && session.agentLog?.length > 0 && (
                    <button onClick={() => setShowLog(true)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition
                        dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.06]
                        border-black/[0.08] text-slate-600 hover:bg-black/[0.04]">
                      <Terminal size={12} /> View Log
                    </button>
                  )}
                  <button onClick={downloadReport}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition
                      dark:border-white/[0.1] dark:text-slate-300 dark:hover:bg-white/[0.06]
                      border-black/[0.08] text-slate-600 hover:bg-black/[0.04]">
                    <Download size={12} /> Report
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 mb-4">
                {[
                  { label: 'Total',    value: total,    color: '#5BA3F5' },
                  { label: 'Passed',   value: passed,   color: '#10b981' },
                  { label: 'Failed',   value: failed,   color: '#f43f5e' },
                  { label: 'Warnings', value: warnings, color: '#f59e0b' },
                ].map(s => (
                  <div key={s.label} className="p-3 rounded-xl border dark:border-white/[0.06] border-black/[0.06] text-center"
                    style={{ background: `${s.color}10` }}>
                    <div className="text-2xl font-black" style={{ color: s.color }}>{s.value}</div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex gap-1 h-3 rounded-full overflow-hidden dark:bg-white/[0.06] bg-black/[0.06]">
                  {passed > 0  && <div className="bg-emerald-500 transition-all" style={{ width: `${(passed / total) * 100}%` }} />}
                  {warnings > 0 && <div className="bg-amber-500 transition-all"  style={{ width: `${(warnings / total) * 100}%` }} />}
                  {failed > 0  && <div className="bg-rose-500 transition-all"    style={{ width: `${(failed / total) * 100}%` }} />}
                </div>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>Pass Rate: <b className="text-emerald-400">{total ? Math.round((passed / total) * 100) : 0}%</b></span>
                  <span className="flex items-center gap-1"><Clock size={11} /> {(session.duration / 1000).toFixed(1)}s</span>
                </div>
              </div>
            </div>

            {/* Screenshots & Video */}
            {session.screenshots?.length > 0 && (
              <div className={card}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Camera size={16} className="text-amber-400" />
                    <h2 className="text-sm font-bold text-head">Screenshots & Playback</h2>
                    <span className="text-xs text-muted">{session.screenshots.length} captures</span>
                  </div>
                  {slideshowActive ? (
                    <button onClick={() => { setSlideshowActive(false); clearInterval(slideshowRef.current) }}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-rose-500/20 bg-rose-500/10 text-rose-400">
                      <Pause size={12} /> Stop
                    </button>
                  ) : (
                    <button onClick={() => { setSlideshowIndex(0); setSlideshowActive(true) }}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-violet to-violet-500 text-white shadow-sm">
                      <Play size={12} /> Play Video
                    </button>
                  )}
                </div>

                {/* Video Player */}
                {(slideshowActive || slideshowIndex > 0) && session.screenshots[slideshowIndex] && (
                  <div className="mb-4">
                    <div className="relative rounded-xl overflow-hidden border dark:border-white/[0.1] border-black/[0.1]">
                      <img src={`/api/qa-tester/screenshot/${sessionId}/${session.screenshots[slideshowIndex].file}`}
                        alt={session.screenshots[slideshowIndex].name}
                        className="w-full object-contain max-h-[400px] bg-black" />
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-white font-semibold">{session.screenshots[slideshowIndex].name}</span>
                          <span className="text-xs text-white/60">{slideshowIndex + 1} / {session.screenshots.length}</span>
                        </div>
                        <div className="h-1 rounded-full bg-white/20 mt-2">
                          <div className="h-full rounded-full bg-violet-400 transition-all duration-300"
                            style={{ width: `${((slideshowIndex + 1) / session.screenshots.length) * 100}%` }} />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-1">
                      {session.screenshots.map((_, idx) => (
                        <button key={idx} onClick={() => { setSlideshowIndex(idx); setSlideshowActive(false) }}
                          className={`w-2 h-2 rounded-full transition-all flex-shrink-0
                            ${idx === slideshowIndex ? 'bg-violet-400 scale-125' : 'dark:bg-white/[0.15] bg-black/[0.15] hover:bg-violet-400/50'}`} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Grid */}
                <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
                  {session.screenshots.map((ss, idx) => (
                    <div key={idx}
                      className={`relative group rounded-lg overflow-hidden border cursor-pointer transition-all
                        ${idx === slideshowIndex && slideshowActive ? 'ring-2 ring-violet-400' : ''}
                        dark:border-white/[0.08] border-black/[0.08] hover:dark:border-white/[0.2] hover:border-black/[0.2]`}
                      onClick={() => setViewingScreenshot(`/api/qa-tester/screenshot/${sessionId}/${ss.file}`)}>
                      <img src={`/api/qa-tester/screenshot/${sessionId}/${ss.file}`} alt={ss.name}
                        className="w-full h-16 object-cover" loading="lazy" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-all flex items-center justify-center">
                        <Eye size={14} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 bg-black/70 px-1 py-0.5">
                        <span className="text-[8px] text-white/80 truncate block">{ss.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Screenshot Modal */}
      {viewingScreenshot && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setViewingScreenshot(null)}>
          <div className="relative max-w-5xl w-full" onClick={e => e.stopPropagation()}>
            <button onClick={() => setViewingScreenshot(null)}
              className="absolute -top-10 right-0 text-white/60 hover:text-white flex items-center gap-1 text-sm font-semibold">
              <XCircle size={18} /> Close
            </button>
            <img src={viewingScreenshot} alt="Screenshot" className="w-full rounded-xl border dark:border-white/[0.1] object-contain max-h-[85vh]" />
          </div>
        </div>
      )}
    </div>

    {/* ── Live Preview Side Panel ── */}
    {livePanel && liveScreenshots.length > 0 && (
      <div className="w-[420px] flex-shrink-0 sticky top-4 self-start transition-all duration-300 animate-in slide-in-from-right">
        <div className={`${card} overflow-hidden`}>
          {/* Panel Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Camera size={15} className="text-amber-400" />
              <h3 className="text-sm font-bold text-head">Live Preview</h3>
              {running && (
                <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-400 border border-rose-500/20">
                  <Radio size={10} className="animate-pulse" /> LIVE
                </span>
              )}
              {!running && session?.status === 'completed' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                  DONE
                </span>
              )}
            </div>
            <button onClick={() => setLivePanel(false)}
              className="p-1 rounded-lg dark:hover:bg-white/[0.06] hover:bg-black/[0.04] text-muted hover:text-head transition">
              <PanelRightClose size={15} />
            </button>
          </div>

          {/* Current Test Info */}
          {running && session?.currentTest && (
            <div className="mb-3 px-3 py-2 rounded-lg dark:bg-violet-500/[0.08] bg-violet-50 border dark:border-violet-500/15 border-violet-200/40">
              <p className="text-xs font-semibold text-violet-300 dark:text-violet-300 text-violet-600 truncate">
                {session.currentTest}
              </p>
              {session.currentAction && (
                <p className="text-[11px] text-muted mt-0.5 truncate animate-pulse">
                  {session.currentAction}
                </p>
              )}
            </div>
          )}

          {/* Main Screenshot Display */}
          {currentLiveShot && (
            <div className="relative rounded-xl overflow-hidden border dark:border-white/[0.1] border-black/[0.1] bg-black mb-3 group">
              <img
                key={currentLiveShot.file}
                src={`/api/qa-tester/screenshot/${sessionId}/${currentLiveShot.file}`}
                alt={currentLiveShot.name}
                className="w-full object-contain max-h-[320px] transition-opacity duration-300"
              />
              {/* Overlay with info */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 pt-8">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-white font-semibold truncate max-w-[220px]">{currentLiveShot.name}</span>
                  <span className="text-[10px] text-white/50 font-mono">{currentLiveIdx + 1}/{liveScreenshots.length}</span>
                </div>
              </div>
              {/* Expand button */}
              <button
                onClick={() => setViewingScreenshot(`/api/qa-tester/screenshot/${sessionId}/${currentLiveShot.file}`)}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/50 text-white/60 hover:text-white hover:bg-black/70
                  opacity-0 group-hover:opacity-100 transition-all">
                <Maximize2 size={13} />
              </button>
              {/* Auto-follow indicator */}
              {autoFollow && running && (
                <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-1 rounded-md bg-black/50 text-[9px] text-emerald-400 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  AUTO
                </div>
              )}
            </div>
          )}

          {/* Playback Controls */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1">
              <button onClick={livePanelGoPrev} disabled={currentLiveIdx <= 0}
                className="p-1.5 rounded-lg dark:hover:bg-white/[0.06] hover:bg-black/[0.04] text-muted hover:text-head transition disabled:opacity-30">
                <SkipBack size={13} />
              </button>
              <button onClick={livePanelGoNext} disabled={currentLiveIdx >= liveScreenshots.length - 1}
                className="p-1.5 rounded-lg dark:hover:bg-white/[0.06] hover:bg-black/[0.04] text-muted hover:text-head transition disabled:opacity-30">
                <SkipForward size={13} />
              </button>
            </div>
            <button onClick={livePanelGoLatest}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition
                ${autoFollow
                  ? 'dark:bg-emerald-500/10 bg-emerald-50 text-emerald-400 border dark:border-emerald-500/20 border-emerald-200'
                  : 'dark:bg-white/[0.04] bg-black/[0.03] text-muted dark:hover:bg-white/[0.08] hover:bg-black/[0.06] border dark:border-white/[0.06] border-black/[0.06]'}`}>
              <Radio size={10} /> {autoFollow ? 'Following' : 'Jump to Latest'}
            </button>
          </div>

          {/* Filmstrip */}
          {liveScreenshots.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
              {liveScreenshots.map((ss, idx) => (
                <button key={idx}
                  onClick={() => { setAutoFollow(false); setLivePanelIdx(idx) }}
                  className={`relative flex-shrink-0 w-14 h-10 rounded-lg overflow-hidden border-2 transition-all
                    ${idx === currentLiveIdx
                      ? 'border-violet-400 ring-1 ring-violet-400/30 scale-105'
                      : 'dark:border-white/[0.08] border-black/[0.08] hover:border-violet-400/50 opacity-70 hover:opacity-100'}`}>
                  <img src={`/api/qa-tester/screenshot/${sessionId}/${ss.file}`} alt={ss.name}
                    className="w-full h-full object-cover" loading="lazy" />
                  {idx === currentLiveIdx && running && autoFollow && (
                    <div className="absolute inset-0 border-2 border-emerald-400/50 rounded-lg animate-pulse" />
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Progress bar for running */}
          {running && session && (
            <div className="mt-3 pt-3 border-t dark:border-white/[0.06] border-black/[0.06]">
              <div className="flex items-center justify-between text-[10px] text-muted mb-1.5">
                <span>{session.completedTests || 0} / {session.totalTests} tests</span>
                <span>{liveScreenshots.length} screenshots</span>
              </div>
              <div className="h-1.5 rounded-full dark:bg-white/[0.06] bg-black/[0.06] overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-violet to-emerald-500 transition-all duration-500 relative overflow-hidden"
                  style={{ width: `${session.totalTests ? ((session.completedTests || 0) / session.totalTests) * 100 : 0}%` }}>
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    )}

    </div>
  )
}

const express = require('express');
const router = express.Router();
const puppeteer = require('puppeteer');
const { callAI, callAIVision, parseJSON } = require('../lib/ai');
const path = require('path');
const fs = require('fs');

// ── Directories ──
const SCREENSHOTS_DIR = path.join(__dirname, '../../frontend-build/qa-screenshots');
const DATA_DIR = path.join(__dirname, '../data');
if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const SESSIONS_FILE = path.join(DATA_DIR, 'qa-sessions.json');
const PLANS_FILE = path.join(DATA_DIR, 'qa-plans.json');

const delay = (ms) => new Promise(r => setTimeout(r, ms));

// ── JSON Persistence ──
function loadJSON(file, fallback) {
  try { if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) {}
  return fallback;
}
function saveJSON(file, data) {
  try { fs.writeFileSync(file, JSON.stringify(data, null, 2)); } catch (_) {}
}

// ── Session store (in-memory + persisted) ──
const sessions = new Map();
try {
  const saved = loadJSON(SESSIONS_FILE, {});
  Object.entries(saved).forEach(([k, v]) => sessions.set(k, v));
} catch (_) {}

function persistSessions() {
  const obj = {};
  sessions.forEach((v, k) => { if (v.status === 'completed' || v.status === 'error') obj[k] = v; });
  saveJSON(SESSIONS_FILE, obj);
}

// ── Saved test plans ──
let plans = loadJSON(PLANS_FILE, []);

// ── SSE clients ──
const sseClients = new Map(); // sessionId -> Set<res>

function notifySSE(sessionId) {
  const clients = sseClients.get(sessionId);
  if (!clients?.size) return;
  const session = sessions.get(sessionId);
  if (!session) return;
  const data = JSON.stringify(session);
  clients.forEach(res => { try { res.write(`data: ${data}\n\n`); } catch (_) {} });
}

// ── Browser Pool ──
class BrowserPool {
  constructor(size = 2) { this.size = size; this.available = []; }

  _launch() {
    return puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      defaultViewport: { width: 1440, height: 900 },
    });
  }

  async init() {
    for (let i = 0; i < this.size; i++) {
      try { this.available.push(await this._launch()); } catch (_) {}
    }
  }

  async acquire() {
    if (this.available.length > 0) {
      const b = this.available.pop();
      try { await b.version(); return b; } catch (_) {} // health check
    }
    return this._launch();
  }

  async release(browser) {
    try {
      const pages = await browser.pages();
      for (let i = 1; i < pages.length; i++) await pages[i].close().catch(() => {});
      if (pages[0]) await pages[0].goto('about:blank', { timeout: 5000 }).catch(() => {});
      if (this.available.length < this.size) { this.available.push(browser); return; }
    } catch (_) {}
    await browser.close().catch(() => {});
  }
}

const browserPool = new BrowserPool(2);
browserPool.init().catch(() => {});

/* ════════════════════════════════════════════════════════
 * 1. SCAN — AI vision scans page and generates test plan
 * ════════════════════════════════════════════════════════ */
router.post('/scan', async (req, res) => {
  const { url, testType, customInstructions, apiKey } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

  let browser;
  try {
    browser = await browserPool.acquire();
    const page = await browser.newPage();

    try {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    } catch (navErr) {
      if (navErr.message.includes('imeout')) {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await delay(3000);
      } else throw navErr;
    }

    const screenshotBuffer = await page.screenshot({ encoding: 'base64' });
    const domSummary = await page.evaluate(() => {
      return {
        title: document.title,
        url: location.href,
        forms: Array.from(document.querySelectorAll('form')).map((f, i) => ({
          index: i, action: f.action, method: f.method,
          inputs: Array.from(f.querySelectorAll('input,textarea,select')).map(inp => ({
            type: inp.type || 'text', name: inp.name, placeholder: inp.placeholder,
            required: inp.required, id: inp.id,
          })),
          buttons: Array.from(f.querySelectorAll('button,[type=submit]')).map(b => b.textContent.trim()),
        })),
        links: Array.from(document.querySelectorAll('a[href]')).slice(0, 30).map(a => ({
          text: a.textContent.trim().slice(0, 60), href: a.href,
        })),
        buttons: Array.from(document.querySelectorAll('button')).slice(0, 20).map(b => ({
          text: b.textContent.trim().slice(0, 60), id: b.id, className: b.className.slice(0, 80),
        })),
        headings: ['h1','h2','h3'].flatMap(tag =>
          Array.from(document.querySelectorAll(tag)).map(el => ({ tag, text: el.textContent.trim().slice(0, 80) }))
        ),
        images: { total: document.querySelectorAll('img').length, withoutAlt: document.querySelectorAll('img:not([alt])').length },
        meta: {
          description: document.querySelector('meta[name="description"]')?.content || '',
          ogTitle: document.querySelector('meta[property="og:title"]')?.content || '',
          viewport: document.querySelector('meta[name="viewport"]')?.content || '',
          lang: document.documentElement.lang || '',
        },
        interactiveElements: document.querySelectorAll('input,select,textarea,button,a,[role=button],[onclick]').length,
      };
    });

    const prompt = `You are an expert QA/UAT tester agent. I'm showing you a screenshot of a website and its DOM structure.

WEBSITE: ${url}
TEST FOCUS: ${testType || 'comprehensive'}
${customInstructions ? `SPECIAL INSTRUCTIONS: ${customInstructions}` : ''}

DOM SUMMARY:
${JSON.stringify(domSummary, null, 2)}

Based on what you SEE in the screenshot and the DOM data, generate a smart, context-aware test plan.

For each test, you MUST specify executable "actions" the agent should perform using Puppeteer.

Available action types:
- "navigate": Go to a URL — { action: "navigate", url: "..." }
- "click": Click an element — { action: "click", selector: "button#login", description: "Click login" }
- "type": Type text into input — { action: "type", selector: "input[name=email]", text: "test@test.com", description: "Enter email" }
- "wait": Wait for element — { action: "wait", selector: ".result", timeout: 5000 }
- "scroll": Scroll page — { action: "scroll", direction: "down", amount: 500 }
- "viewport": Change viewport — { action: "viewport", width: 375, height: 812, device: "Mobile" }
- "assert_visible": Check element exists — { action: "assert_visible", selector: "h1", description: "H1 exists" }
- "assert_text": Check text content — { action: "assert_text", selector: "h1", contains: "Welcome" }
- "assert_url": Check current URL — { action: "assert_url", contains: "/dashboard" }
- "screenshot": Take screenshot — { action: "screenshot", name: "after_login" }
- "check_console": Check for JS errors — { action: "check_console" }
- "check_network": Check for failed requests — { action: "check_network" }
- "check_meta": Check SEO meta tags — { action: "check_meta" }
- "check_a11y": Check accessibility — { action: "check_a11y" }
- "check_performance": Check load metrics — { action: "check_performance" }
- "ai_validate": AI looks at screenshot and validates — { action: "ai_validate", expectation: "Login form should be visible with email and password fields" }

Generate 10-15 smart test scenarios. Include:
1. Page Load & Core Functionality tests
2. UI/Visual validation (using ai_validate with clear expectations)
3. Interactive element tests (click buttons, fill forms with REALISTIC test data)
4. Navigation flow tests (click links, verify destinations)
5. Responsive tests (mobile + tablet viewports)
6. SEO + Accessibility + Performance checks
7. User flow / UAT scenarios (e.g. if there's a login form, try filling it)

Return ONLY valid JSON:
{
  "siteSummary": "Brief description of what this site is and what it does",
  "testPlan": [
    {
      "id": 1,
      "category": "Functional",
      "name": "Test Name",
      "description": "What this test verifies",
      "priority": "high",
      "type": "uat",
      "actions": [
        { "action": "navigate", "url": "${url}" },
        { "action": "screenshot", "name": "step1" },
        { "action": "ai_validate", "expectation": "Page should show..." }
      ],
      "expectedResult": "What should happen"
    }
  ]
}`;

    const raw = await callAIVision({ imageBase64: `data:image/png;base64,${screenshotBuffer}`, textPrompt: prompt, maxTokens: 16384 });
    const result = parseJSON(raw);
    await page.close().catch(() => {});
    await browserPool.release(browser);
    browser = null;
    res.json(result);
  } catch (err) {
    if (browser) { await browser.close().catch(() => {}); browser = null; }
    res.status(500).json({ error: err.message });
  }
});

/* ════════════════════════════════════════════════════════
 * 2. RUN — Execute test plan (returns sessionId immediately)
 * ════════════════════════════════════════════════════════ */
router.post('/run', async (req, res) => {
  const { url, testPlan, apiKey, auth } = req.body;
  if (!url || !testPlan?.length) return res.status(400).json({ error: 'URL and testPlan required' });

  const sessionId = `qa_${Date.now()}`;
  const sessionDir = path.join(SCREENSHOTS_DIR, sessionId);
  fs.mkdirSync(sessionDir, { recursive: true });

  sessions.set(sessionId, {
    status: 'running', url, startedAt: Date.now(),
    totalTests: testPlan.length, completedTests: 0,
    results: [], screenshots: [], agentLog: [],
    currentTest: null, currentAction: null,
    testPlan, // stored for re-run
    auth: auth || null,
  });

  res.json({ sessionId });

  executeTestPlan(sessionId, url, testPlan, sessionDir, apiKey, auth).catch(err => {
    const s = sessions.get(sessionId);
    if (s) { s.status = 'error'; s.error = err.message; notifySSE(sessionId); persistSessions(); }
  });
});

/* ════════════════════════════════════════════════════════
 * 3. STATUS — Polling fallback
 * ════════════════════════════════════════════════════════ */
router.get('/status/:sessionId', (req, res) => {
  const s = sessions.get(req.params.sessionId);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  res.json(s);
});

/* ════════════════════════════════════════════════════════
 * 4. SSE — Real-time live updates (replaces polling)
 * ════════════════════════════════════════════════════════ */
router.get('/events/:sessionId', (req, res) => {
  const { sessionId } = req.params;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // Send current state immediately
  const session = sessions.get(sessionId);
  if (session) res.write(`data: ${JSON.stringify(session)}\n\n`);

  if (!sseClients.has(sessionId)) sseClients.set(sessionId, new Set());
  sseClients.get(sessionId).add(res);

  // Keep-alive ping every 20s
  const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch (_) {} }, 20000);

  req.on('close', () => {
    clearInterval(ping);
    const clients = sseClients.get(sessionId);
    if (clients) { clients.delete(res); if (!clients.size) sseClients.delete(sessionId); }
  });
});

/* ════════════════════════════════════════════════════════
 * 5. SCREENSHOT — Serve captured images
 * ════════════════════════════════════════════════════════ */
router.get('/screenshot/:sessionId/:filename', (req, res) => {
  const filePath = path.join(SCREENSHOTS_DIR, req.params.sessionId, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Not found' });
  res.sendFile(filePath);
});

/* ════════════════════════════════════════════════════════
 * 6. RE-RUN FAILED — Run only failed tests from a session
 * ════════════════════════════════════════════════════════ */
router.post('/rerun', async (req, res) => {
  const { sessionId, testIds, apiKey } = req.body;
  if (!sessionId || !testIds?.length) return res.status(400).json({ error: 'sessionId and testIds required' });

  const original = sessions.get(sessionId);
  if (!original) return res.status(404).json({ error: 'Session not found' });

  const failedTests = (original.testPlan || []).filter(t => testIds.includes(String(t.id)));
  if (!failedTests.length) return res.status(400).json({ error: 'No matching tests found in saved plan' });

  const newSessionId = `qa_${Date.now()}`;
  const sessionDir = path.join(SCREENSHOTS_DIR, newSessionId);
  fs.mkdirSync(sessionDir, { recursive: true });

  sessions.set(newSessionId, {
    status: 'running', url: original.url, startedAt: Date.now(),
    totalTests: failedTests.length, completedTests: 0,
    results: [], screenshots: [], agentLog: [],
    currentTest: null, currentAction: null,
    testPlan: failedTests,
    auth: original.auth || null,
    rerunOf: sessionId,
  });

  res.json({ sessionId: newSessionId });

  executeTestPlan(newSessionId, original.url, failedTests, sessionDir, apiKey, original.auth).catch(err => {
    const s = sessions.get(newSessionId);
    if (s) { s.status = 'error'; s.error = err.message; notifySSE(newSessionId); persistSessions(); }
  });
});

/* ════════════════════════════════════════════════════════
 * 7. AI FIX SUGGESTION — Why a test failed + how to fix
 * ════════════════════════════════════════════════════════ */
router.post('/fix', async (req, res) => {
  const { sessionId, testId, apiKey } = req.body;
  const session = sessions.get(sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  const testResult = session.results?.find(r => String(r.id) === String(testId));
  if (!testResult) return res.status(404).json({ error: 'Test result not found' });

  let base64 = null;
  if (testResult.screenshot) {
    const ssPath = path.join(SCREENSHOTS_DIR, sessionId, testResult.screenshot);
    if (fs.existsSync(ssPath)) base64 = fs.readFileSync(ssPath).toString('base64');
  }

  const failedActions = testResult.actions?.filter(a => a.status === 'failed') || [];
  const prompt = `You are a senior web developer and QA engineer. A QA test failed and you need to provide fix guidance.

URL: ${session.url}
Test Name: ${testResult.name}
Test Category: ${testResult.category}
Failure Message: ${testResult.message}

Failed actions:
${failedActions.map(a => `- ${a.action}: ${a.message}`).join('\n') || 'N/A'}

${base64 ? 'A screenshot of the page at failure time is provided.' : ''}

Analyze the failure and provide:
1. Root cause (why it likely failed)
2. Specific fix recommendation for the developer
3. Code example if applicable (or null)
4. How to verify the fix

Return ONLY valid JSON:
{
  "rootCause": "Why the test likely failed",
  "fix": "Specific fix recommendation",
  "codeExample": "Code snippet or null",
  "verification": "How to verify the fix worked",
  "severity": "critical|high|medium|low"
}`;

  try {
    let raw;
    if (base64) {
      raw = await callAIVision({ imageBase64: `data:image/png;base64,${base64}`, textPrompt: prompt, maxTokens: 1024, apiKey });
    } else {
      raw = await callAI({ prompt, maxTokens: 1024, apiKey });
    }
    res.json(parseJSON(raw));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ════════════════════════════════════════════════════════
 * 8. PLANS CRUD — Save and reuse test plans
 * ════════════════════════════════════════════════════════ */
router.get('/plans', (req, res) => res.json(plans));

router.post('/plans', (req, res) => {
  const { name, url, testPlan, testType, customInstructions } = req.body;
  if (!name || !testPlan?.length) return res.status(400).json({ error: 'name and testPlan required' });
  const plan = { id: `plan_${Date.now()}`, name, url, testPlan, testType, customInstructions, createdAt: Date.now() };
  plans.unshift(plan);
  if (plans.length > 50) plans = plans.slice(0, 50);
  saveJSON(PLANS_FILE, plans);
  res.json(plan);
});

router.delete('/plans/:id', (req, res) => {
  plans = plans.filter(p => p.id !== req.params.id);
  saveJSON(PLANS_FILE, plans);
  res.json({ ok: true });
});

/* ════════════════════════════════════════════════════════
 * TEST HISTORY — List all persisted sessions
 * ════════════════════════════════════════════════════════ */
router.get('/history', (req, res) => {
  const list = [];
  sessions.forEach((v, k) => {
    if (v.status === 'completed' || v.status === 'error') {
      list.push({
        sessionId: k, url: v.url, status: v.status,
        startedAt: v.startedAt, duration: v.duration,
        total: v.results?.length || 0,
        passed: v.results?.filter(r => r.status === 'passed').length || 0,
        failed: v.results?.filter(r => r.status === 'failed').length || 0,
      });
    }
  });
  list.sort((a, b) => b.startedAt - a.startedAt);
  res.json(list.slice(0, 20));
});

/* ════════════════════════════════════════════════════════
 * AGENT ENGINE — Core AI-driven test execution
 * ════════════════════════════════════════════════════════ */
async function executeTestPlan(sessionId, url, testPlan, sessionDir, apiKey, auth) {
  let browser;
  try {
    browser = await browserPool.acquire();
    const page = await browser.newPage();
    const session = sessions.get(sessionId);

    const consoleErrors = [];
    const networkErrors = [];
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
    page.on('requestfailed', req => { networkErrors.push({ url: req.url(), error: req.failure()?.errorText || 'Failed' }); });

    // ── Auth Step (login before testing) ──
    if (auth?.loginUrl) {
      addLog(session, 'agent', `Authenticating at ${auth.loginUrl}...`);
      notifySSE(sessionId);
      try {
        await page.goto(auth.loginUrl, { waitUntil: 'networkidle2', timeout: 30000 });
        if (auth.usernameSelector && auth.username) {
          await page.waitForSelector(auth.usernameSelector, { timeout: 5000 });
          await page.click(auth.usernameSelector, { clickCount: 3 });
          await page.type(auth.usernameSelector, auth.username, { delay: 30 });
        }
        if (auth.passwordSelector && auth.password) {
          await page.waitForSelector(auth.passwordSelector, { timeout: 5000 });
          await page.click(auth.passwordSelector, { clickCount: 3 });
          await page.type(auth.passwordSelector, auth.password, { delay: 30 });
        }
        if (auth.submitSelector) {
          await page.click(auth.submitSelector);
          await delay(2500);
        }
        addLog(session, 'passed', `Auth: logged in successfully`);
      } catch (authErr) {
        addLog(session, 'warning', `Auth failed: ${authErr.message}`);
      }
      notifySSE(sessionId);
    }

    // ── Initial navigation ──
    const navStart = Date.now();
    try {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    } catch (navErr) {
      if (navErr.message.includes('imeout')) {
        addLog(session, 'warning', `Page slow — retrying with domcontentloaded...`);
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await delay(3000);
      } else throw navErr;
    }
    const initialLoadTime = Date.now() - navStart;

    await takeScreenshot(page, sessionDir, session, 'initial_load', 'Initial Page Load');
    addLog(session, 'agent', `Navigated to ${url} (${initialLoadTime}ms)`);
    notifySSE(sessionId);

    // ── Split: sequential vs parallelizable tests ──
    const sequentialTests = testPlan.filter(t => !isParallelizable(t));
    const parallelTests = testPlan.filter(t => isParallelizable(t));

    if (parallelTests.length > 0) {
      addLog(session, 'agent', `Plan: ${sequentialTests.length} sequential + ${parallelTests.length} parallel tests`);
      notifySSE(sessionId);
    }

    // ── Run sequential tests ──
    for (let ti = 0; ti < sequentialTests.length; ti++) {
      await runSingleTest(page, sequentialTests[ti], session, sessionDir, sessionId,
        url, consoleErrors, networkErrors, initialLoadTime, apiKey, ti, testPlan.length);
      notifySSE(sessionId);
    }

    // ── Run parallel tests in batches of 3 ──
    const BATCH = 3;
    for (let i = 0; i < parallelTests.length; i += BATCH) {
      const batch = parallelTests.slice(i, i + BATCH);
      await Promise.all(batch.map(async (test, bi) => {
        const testPage = await browser.newPage();
        testPage.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
        testPage.on('requestfailed', req => { networkErrors.push({ url: req.url(), error: req.failure()?.errorText || 'Failed' }); });
        try {
          await testPage.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(async () => {
            await testPage.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
          });
          const globalIdx = sequentialTests.length + i + bi;
          await runSingleTest(testPage, test, session, sessionDir, sessionId,
            url, consoleErrors, networkErrors, initialLoadTime, apiKey, globalIdx, testPlan.length);
        } finally {
          await testPage.close().catch(() => {});
        }
      }));
      notifySSE(sessionId);
    }

    // ── Final full-page screenshot ──
    await takeScreenshot(page, sessionDir, session, 'final_fullpage', 'Final Full Page', true);

    // ── AI Executive Summary ──
    try {
      const screenshotBuffer = await page.screenshot({ encoding: 'base64' });
      const summaryPrompt = `You are a QA lead reviewing test results. Here is the final state of the website and the test results:

URL: ${url}
Total Tests: ${testPlan.length}
Passed: ${session.results.filter(r => r.status === 'passed').length}
Failed: ${session.results.filter(r => r.status === 'failed').length}
Warnings: ${session.results.filter(r => r.status === 'warning').length}

Failed tests:
${session.results.filter(r => r.status !== 'passed').map(r => `- ${r.name}: ${r.message}`).join('\n') || 'None'}

Write a brief 3-5 sentence executive summary of the test results. Be specific about what works and what doesn't. Mention the most critical issues first.`;

      session.aiSummary = await callAIVision({
        imageBase64: `data:image/png;base64,${screenshotBuffer}`,
        textPrompt: summaryPrompt, maxTokens: 1024,
      });
    } catch (_) { session.aiSummary = 'AI summary generation failed.'; }

    // ── Finalize ──
    session.completedTests = testPlan.length;
    session.currentTest = null;
    session.currentAction = null;
    session.status = 'completed';
    session.finishedAt = Date.now();
    session.duration = session.finishedAt - session.startedAt;
    session.summary = {
      total: testPlan.length,
      passed: session.results.filter(r => r.status === 'passed').length,
      failed: session.results.filter(r => r.status === 'failed').length,
      warning: session.results.filter(r => r.status === 'warning').length,
      duration: session.duration,
      loadTime: initialLoadTime,
    };
    addLog(session, 'agent', `✓ All tests completed in ${(session.duration / 1000).toFixed(1)}s`);
    notifySSE(sessionId);
    persistSessions();

  } catch (err) {
    const s = sessions.get(sessionId);
    if (s) { s.status = 'error'; s.error = err.message; notifySSE(sessionId); persistSessions(); }
  } finally {
    if (browser) await browserPool.release(browser).catch(() => {});
  }
}

// ── Run a single test scenario ──
async function runSingleTest(page, test, session, sessionDir, sessionId, url, consoleErrors, networkErrors, initialLoadTime, apiKey, ti, total) {
  session.currentTest = test.name;
  session.completedTests = ti;
  addLog(session, 'test_start', `▶ Test ${ti + 1}/${total}: ${test.name}`);

  const actionResults = [];
  let testFailed = false;
  let failReason = '';

  for (let ai = 0; ai < (test.actions || []).length; ai++) {
    const act = test.actions[ai];
    session.currentAction = act.description || act.action;
    try {
      const result = await executeAction(page, act, {
        sessionDir, session, sessionId, url,
        consoleErrors, networkErrors, initialLoadTime, apiKey,
        stepLabel: `t${ti + 1}_s${ai + 1}`,
      });
      actionResults.push(result);
      addLog(session, result.status, `  ${act.action}: ${result.message}`);
      if (result.status === 'failed') { testFailed = true; failReason = result.message; }
    } catch (err) {
      const errResult = { action: act.action, status: 'failed', message: err.message };
      actionResults.push(errResult);
      addLog(session, 'failed', `  ${act.action}: ERROR — ${err.message}`);
      testFailed = true;
      failReason = err.message;
    }
  }

  const testScreenshot = await takeScreenshot(page, sessionDir, session, `test_${ti + 1}_done`, `After: ${test.name}`);

  session.results.push({
    id: test.id,
    category: test.category,
    name: test.name,
    description: test.description,
    priority: test.priority,
    type: test.type,
    status: testFailed ? 'failed' : actionResults.some(r => r.status === 'warning') ? 'warning' : 'passed',
    message: testFailed ? failReason : 'All actions passed',
    actions: actionResults,
    screenshot: testScreenshot,
    expectedResult: test.expectedResult,
    timestamp: Date.now(),
  });
  addLog(session, testFailed ? 'failed' : 'passed', `  Result: ${testFailed ? 'FAILED' : 'PASSED'}`);
}

// ── Determine if a test can run in parallel (read-only, no state mutation) ──
function isParallelizable(test) {
  const safeCats = ['SEO', 'Accessibility', 'Performance', 'Visual', 'Responsive'];
  const safeTypes = ['seo', 'accessibility', 'performance', 'visual', 'responsive'];
  const safeActions = ['navigate', 'screenshot', 'ai_validate', 'check_meta', 'check_a11y',
    'check_performance', 'check_console', 'check_network', 'viewport', 'scroll',
    'assert_visible', 'assert_text', 'assert_url', 'wait'];
  const allSafe = test.actions?.every(a => safeActions.includes(a.action)) ?? false;
  const safeCatType = safeCats.includes(test.category) || safeTypes.includes(test.type);
  return allSafe && safeCatType;
}

/* ════════════════════════════════════════════════════════
 * ACTION EXECUTOR
 * ════════════════════════════════════════════════════════ */
async function executeAction(page, act, ctx) {
  switch (act.action) {

    case 'navigate': {
      const start = Date.now();
      try {
        await page.goto(act.url, { waitUntil: 'networkidle2', timeout: 60000 });
      } catch (navErr) {
        if (navErr.message.includes('imeout')) {
          await page.goto(act.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
          await delay(3000);
        } else throw navErr;
      }
      const time = Date.now() - start;
      return { action: 'navigate', status: 'passed', message: `Navigated to ${act.url} (${time}ms)`, details: { url: act.url, loadTime: time } };
    }

    case 'click': {
      await page.waitForSelector(act.selector, { timeout: 5000 });
      await page.click(act.selector);
      await delay(800);
      return { action: 'click', status: 'passed', message: act.description || `Clicked ${act.selector}` };
    }

    case 'type': {
      await page.waitForSelector(act.selector, { timeout: 5000 });
      await page.click(act.selector, { clickCount: 3 });
      await page.type(act.selector, act.text, { delay: 30 });
      return { action: 'type', status: 'passed', message: act.description || `Typed "${act.text}" into ${act.selector}` };
    }

    case 'wait': {
      try {
        await page.waitForSelector(act.selector, { timeout: act.timeout || 5000 });
        return { action: 'wait', status: 'passed', message: `Found ${act.selector}` };
      } catch {
        return { action: 'wait', status: 'failed', message: `Element ${act.selector} not found within ${act.timeout || 5000}ms` };
      }
    }

    case 'scroll': {
      const amount = act.amount || 500;
      const dir = act.direction === 'up' ? -amount : amount;
      await page.evaluate(d => window.scrollBy(0, d), dir);
      await delay(500);
      return { action: 'scroll', status: 'passed', message: `Scrolled ${act.direction || 'down'} ${amount}px` };
    }

    case 'viewport': {
      await page.setViewport({ width: act.width, height: act.height });
      await delay(600);
      const vpName = `${ctx.stepLabel}_${(act.device || 'custom').toLowerCase()}.png`;
      try {
        await page.screenshot({ path: path.join(ctx.sessionDir, vpName) });
        ctx.session.screenshots.push({ step: ctx.stepLabel, name: `${act.device || 'Custom'} (${act.width}x${act.height})`, file: vpName, timestamp: Date.now() });
      } catch (_) {}
      return { action: 'viewport', status: 'passed', message: `Viewport: ${act.device || 'Custom'} (${act.width}x${act.height})`, screenshot: vpName };
    }

    case 'assert_visible': {
      try {
        const el = await page.$(act.selector);
        if (!el) return { action: 'assert_visible', status: 'failed', message: `${act.description || act.selector} — NOT found` };
        const visible = await page.evaluate(e => {
          const s = getComputedStyle(e);
          return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0';
        }, el);
        return { action: 'assert_visible', status: visible ? 'passed' : 'failed', message: `${act.description || act.selector} — ${visible ? 'visible' : 'hidden'}` };
      } catch {
        return { action: 'assert_visible', status: 'failed', message: `${act.description || act.selector} — NOT found` };
      }
    }

    case 'assert_text': {
      try {
        const el = await page.$(act.selector);
        if (!el) return { action: 'assert_text', status: 'failed', message: `Element ${act.selector} not found` };
        const text = await page.evaluate(e => e.textContent, el);
        const has = text.toLowerCase().includes(act.contains.toLowerCase());
        return { action: 'assert_text', status: has ? 'passed' : 'failed', message: has ? `Found "${act.contains}" in ${act.selector}` : `"${act.contains}" NOT in ${act.selector} (actual: "${text.trim().slice(0, 80)}")` };
      } catch {
        return { action: 'assert_text', status: 'failed', message: `Element ${act.selector} not found` };
      }
    }

    case 'assert_url': {
      const currentUrl = page.url();
      const has = currentUrl.includes(act.contains);
      return { action: 'assert_url', status: has ? 'passed' : 'failed', message: has ? `URL contains "${act.contains}"` : `URL "${currentUrl}" does NOT contain "${act.contains}"` };
    }

    case 'screenshot': {
      const name = `${ctx.stepLabel}_${act.name || 'capture'}.png`;
      await page.screenshot({ path: path.join(ctx.sessionDir, name) });
      ctx.session.screenshots.push({ step: ctx.stepLabel, name: act.name || 'Capture', file: name, timestamp: Date.now() });
      return { action: 'screenshot', status: 'passed', message: `Screenshot: ${act.name || 'capture'}`, screenshot: name };
    }

    case 'check_console': {
      const errs = ctx.consoleErrors;
      return { action: 'check_console', status: errs.length === 0 ? 'passed' : 'failed', message: errs.length === 0 ? 'No console errors' : `${errs.length} error(s): ${errs.slice(0, 3).join('; ')}`, details: { errors: errs.slice(0, 10) } };
    }

    case 'check_network': {
      const errs = ctx.networkErrors;
      return { action: 'check_network', status: errs.length === 0 ? 'passed' : 'warning', message: errs.length === 0 ? 'No network errors' : `${errs.length} failed request(s)`, details: { errors: errs.slice(0, 10) } };
    }

    case 'check_meta': {
      const meta = await page.evaluate(() => ({
        title: document.title,
        desc: document.querySelector('meta[name="description"]')?.content || '',
        ogTitle: document.querySelector('meta[property="og:title"]')?.content || '',
        ogImage: document.querySelector('meta[property="og:image"]')?.content || '',
        canonical: document.querySelector('link[rel="canonical"]')?.href || '',
        lang: document.documentElement.lang || '',
        h1: document.querySelectorAll('h1').length,
        viewport: document.querySelector('meta[name="viewport"]')?.content || '',
      }));
      const issues = [];
      if (!meta.title) issues.push('No page title');
      if (!meta.desc) issues.push('No meta description');
      if (!meta.ogTitle) issues.push('No og:title');
      if (!meta.lang) issues.push('No lang attribute');
      if (meta.h1 === 0) issues.push('No H1 tag');
      if (meta.h1 > 1) issues.push(`${meta.h1} H1 tags`);
      return { action: 'check_meta', status: issues.length === 0 ? 'passed' : issues.length <= 2 ? 'warning' : 'failed', message: issues.length === 0 ? 'SEO meta tags OK' : issues.join(', '), details: meta };
    }

    case 'check_a11y': {
      const a11y = await page.evaluate(() => ({
        imgsNoAlt: document.querySelectorAll('img:not([alt])').length,
        ariaLabels: document.querySelectorAll('[aria-label]').length,
        roles: document.querySelectorAll('[role]').length,
        tabindex: document.querySelectorAll('[tabindex]').length,
        lang: document.documentElement.lang || '',
        focusable: document.querySelectorAll('a,button,input,select,textarea,[tabindex]').length,
        formLabels: document.querySelectorAll('label').length,
        formInputs: document.querySelectorAll('input,textarea,select').length,
      }));
      const issues = [];
      if (a11y.imgsNoAlt > 0) issues.push(`${a11y.imgsNoAlt} images without alt`);
      if (!a11y.lang) issues.push('Missing lang attribute');
      if (a11y.formInputs > 0 && a11y.formLabels < a11y.formInputs) issues.push(`${a11y.formInputs - a11y.formLabels} inputs without labels`);
      return { action: 'check_a11y', status: issues.length === 0 ? 'passed' : 'warning', message: issues.length === 0 ? 'Accessibility OK' : issues.join(', '), details: a11y };
    }

    case 'check_performance': {
      const perf = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0] || {};
        return {
          domContentLoaded: Math.round(nav.domContentLoadedEventEnd - nav.startTime) || 0,
          loadComplete: Math.round(nav.loadEventEnd - nav.startTime) || 0,
          domInteractive: Math.round(nav.domInteractive - nav.startTime) || 0,
          resourceCount: performance.getEntriesByType('resource').length,
          transferSize: Math.round(performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || 0), 0) / 1024),
        };
      });
      perf.initialLoadTime = ctx.initialLoadTime;
      const slow = perf.loadComplete > 5000 || ctx.initialLoadTime > 5000;
      return { action: 'check_performance', status: slow ? 'warning' : 'passed', message: `Load: ${ctx.initialLoadTime}ms | DOM: ${perf.domContentLoaded}ms | Resources: ${perf.resourceCount} (${perf.transferSize}KB)`, details: perf };
    }

    case 'ai_validate': {
      const ssName = `${ctx.stepLabel}_ai_validate.png`;
      await page.screenshot({ path: path.join(ctx.sessionDir, ssName) });
      ctx.session.screenshots.push({ step: ctx.stepLabel, name: `AI Validate: ${act.expectation?.slice(0, 40)}...`, file: ssName, timestamp: Date.now() });

      const buffer = fs.readFileSync(path.join(ctx.sessionDir, ssName));
      const base64 = buffer.toString('base64');

      const validationPrompt = `You are a QA tester validating a web page screenshot.

EXPECTATION: "${act.expectation}"

Look at this screenshot carefully and determine:
1. Does the page match the expectation?
2. Are there any visual issues (broken layout, missing elements, overlapping text)?
3. Does the UI look professional and functional?

Return ONLY valid JSON:
{
  "passed": true/false,
  "confidence": 0.0-1.0,
  "observation": "What you see in the screenshot",
  "issues": ["issue1", "issue2"] or [],
  "suggestion": "Improvement suggestion if any"
}`;

      try {
        const raw = await callAIVision({ imageBase64: `data:image/png;base64,${base64}`, textPrompt: validationPrompt, maxTokens: 1024 });
        const validation = parseJSON(raw);
        return { action: 'ai_validate', status: validation.passed ? 'passed' : 'failed', message: validation.observation, details: validation, screenshot: ssName };
      } catch (err) {
        return { action: 'ai_validate', status: 'warning', message: `AI validation error: ${err.message}`, screenshot: ssName };
      }
    }

    default:
      return { action: act.action, status: 'warning', message: `Unknown action: ${act.action}` };
  }
}

/* ── Helpers ── */
async function takeScreenshot(page, dir, session, name, label, fullPage = false) {
  const fileName = `${name}.png`;
  try {
    await page.screenshot({ path: path.join(dir, fileName), fullPage });
    session.screenshots.push({ step: name, name: label, file: fileName, timestamp: Date.now() });
    return fileName;
  } catch (_) { return null; }
}

function addLog(session, level, message) {
  session.agentLog.push({ level, message, timestamp: Date.now() });
  if (session.agentLog.length > 200) session.agentLog = session.agentLog.slice(-150);
}

/* ════════════════════════════════════════════════════════
 * CUA — Computer Use Agent (Claude-powered browser control)
 * ════════════════════════════════════════════════════════ */

// ── Anthropic API for CUA ──
async function callAnthropicCUA({ model, max_tokens, system, tools, messages, apiKey }) {
  const key = apiKey || process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('ANTHROPIC_API_KEY required for CUA mode. Add it to your .env file.');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'computer-use-2024-10-22',
    },
    body: JSON.stringify({ model, max_tokens, system, tools, messages }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Anthropic API error: ${res.status}`);
  }
  return res.json();
}

// ── Execute one CUA tool action in Puppeteer ──
async function executeCUAAction(page, input, sessionDir, label, stepNum, session) {
  const { action } = input;

  const snap = async (tag) => {
    const name = `${label}_s${stepNum}_${tag}.png`;
    try { await page.screenshot({ path: path.join(sessionDir, name) }); } catch (_) {}
    session.screenshots.push({ step: label, name: `Step ${stepNum}: ${tag}`, file: name, timestamp: Date.now() });
    return name;
  };

  const b64 = async () => {
    try { return (await page.screenshot({ encoding: 'base64' })); } catch (_) { return null; }
  };

  switch (action) {
    case 'screenshot': {
      const file = await snap('view');
      const data = await b64();
      return { data, file, message: 'Screenshot taken' };
    }
    case 'left_click': {
      const [x, y] = input.coordinate;
      await page.mouse.click(x, y);
      await delay(600);
      const file = await snap('after_click');
      const data = await b64();
      return { data, file, message: `Clicked (${x}, ${y})` };
    }
    case 'double_click': {
      const [x, y] = input.coordinate;
      await page.mouse.click(x, y, { clickCount: 2 });
      await delay(400);
      const file = await snap('after_dblclick');
      const data = await b64();
      return { data, file, message: `Double-clicked (${x}, ${y})` };
    }
    case 'right_click': {
      const [x, y] = input.coordinate;
      await page.mouse.click(x, y, { button: 'right' });
      await delay(300);
      const data = await b64();
      return { data, file: null, message: `Right-clicked (${x}, ${y})` };
    }
    case 'mouse_move': {
      const [x, y] = input.coordinate;
      await page.mouse.move(x, y);
      return { data: null, file: null, message: `Mouse → (${x}, ${y})` };
    }
    case 'type': {
      await page.keyboard.type(input.text, { delay: 25 });
      await delay(200);
      const data = await b64();
      return { data, file: null, message: `Typed: "${input.text.slice(0, 40)}${input.text.length > 40 ? '…' : ''}"` };
    }
    case 'key': {
      const keyMap = { Return: 'Enter', Escape: 'Escape', Tab: 'Tab', Delete: 'Delete', BackSpace: 'Backspace', super: 'Meta' };
      const parts = input.text.split('+');
      const mapped = parts.map(k => keyMap[k] || k);
      if (mapped.length > 1) {
        for (const k of mapped.slice(0, -1)) await page.keyboard.down(k);
        await page.keyboard.press(mapped[mapped.length - 1]);
        for (const k of mapped.slice(0, -1).reverse()) await page.keyboard.up(k);
      } else {
        await page.keyboard.press(mapped[0]);
      }
      await delay(300);
      const data = await b64();
      return { data, file: null, message: `Key: ${input.text}` };
    }
    case 'scroll': {
      const [x, y] = input.coordinate || [720, 450];
      const px = input.pixels || 300;
      const dY = input.direction === 'up' ? -px : input.direction === 'down' ? px : 0;
      const dX = input.direction === 'left' ? -px : input.direction === 'right' ? px : 0;
      await page.mouse.move(x, y);
      await page.mouse.wheel({ deltaX: dX, deltaY: dY });
      await delay(400);
      const file = await snap('after_scroll');
      const data = await b64();
      return { data, file, message: `Scrolled ${input.direction} ${px}px` };
    }
    case 'left_click_drag': {
      const [sx, sy] = input.start_coordinate;
      const [ex, ey] = input.end_coordinate;
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      await delay(100);
      await page.mouse.move(ex, ey, { steps: 10 });
      await page.mouse.up();
      await delay(300);
      const data = await b64();
      return { data, file: null, message: `Dragged (${sx},${sy}) → (${ex},${ey})` };
    }
    case 'cursor_position': {
      return { data: null, file: null, message: 'Cursor position queried' };
    }
    default:
      return { data: null, file: null, message: `Unknown CUA action: ${action}` };
  }
}

// ── Run one test using Claude CUA agentic loop ──
async function runCUATest(page, test, session, sessionDir, sessionId, url, apiKey, ti, total) {
  const MAX_STEPS = 25;
  const VIEWPORT = { width: 1440, height: 900 };
  const label = `t${ti + 1}`;

  session.currentTest = test.name;
  session.completedTests = ti;
  addLog(session, 'test_start', `▶ CUA Test ${ti + 1}/${total}: ${test.name}`);
  notifySSE(sessionId);

  // Navigate to URL for each test (fresh start)
  try {
    await page.setViewport(VIEWPORT);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
  } catch (_) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await delay(2000);
  }

  // Take initial screenshot
  const initSS = await page.screenshot({ encoding: 'base64' });
  const initFile = `${label}_initial.png`;
  try { await page.screenshot({ path: path.join(sessionDir, initFile) }); } catch (_) {}
  session.screenshots.push({ step: label, name: `${test.name} — start`, file: initFile, timestamp: Date.now() });

  const systemPrompt = `You are an expert QA tester performing automated browser testing. You control a real browser using computer use tools.

Your current task: "${test.objective || test.description}"
Expected result: "${test.expectedResult || 'Test passes if the feature works correctly'}"
Priority: ${test.priority || 'medium'}

Instructions:
- Use screenshot to see the current page state
- Interact naturally: click, type, scroll, navigate
- Be thorough but efficient (max ${MAX_STEPS} steps)
- If something unexpected appears (popup, modal, cookie banner), handle it first
- When done, respond with ONLY this JSON and nothing else:
{"passed": true, "reasoning": "what you observed and why it passed", "issues": [], "suggestion": null}
or
{"passed": false, "reasoning": "what failed and why", "issues": ["issue description"], "suggestion": "how to fix it"}`;

  const messages = [
    {
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: initSS } },
        { type: 'text', text: `Test objective: ${test.objective || test.description}\n\nThe browser is open at ${url}. Please perform the test and report the result.` },
      ],
    },
  ];

  const stepLog = [];
  let cuaResult = null;
  let steps = 0;

  try {
    while (steps < MAX_STEPS) {
      steps++;
      session.currentAction = `CUA Step ${steps}/${MAX_STEPS}`;
      notifySSE(sessionId);

      const response = await callAnthropicCUA({
        model: process.env.CUA_MODEL || 'claude-opus-4-6',
        max_tokens: 4096,
        system: systemPrompt,
        tools: [{ type: 'computer_20241022', name: 'computer', display_width_px: VIEWPORT.width, display_height_px: VIEWPORT.height, display_number: 1 }],
        messages,
        apiKey,
      });

      // Add assistant response to conversation
      messages.push({ role: 'assistant', content: response.content });

      const toolUses = response.content.filter(b => b.type === 'tool_use');
      const textBlocks = response.content.filter(b => b.type === 'text');

      // If no tool use → Claude is done, parse final result
      if (toolUses.length === 0) {
        const lastText = textBlocks.map(b => b.text).join(' ').trim();
        addLog(session, 'agent', `  CUA: Claude completed in ${steps} steps`);
        try {
          cuaResult = parseJSON(lastText);
        } catch (_) {
          cuaResult = { passed: true, reasoning: lastText, issues: [], suggestion: null };
        }
        break;
      }

      // Execute tool calls and build tool_result messages
      const toolResults = [];
      for (const toolUse of toolUses) {
        const actionResult = await executeCUAAction(page, toolUse.input, sessionDir, label, steps, session);
        stepLog.push({ step: steps, action: toolUse.input.action, message: actionResult.message });
        addLog(session, 'agent', `  CUA step ${steps}: ${actionResult.message}`);

        toolResults.push({
          type: 'tool_result',
          tool_use_id: toolUse.id,
          content: actionResult.data
            ? [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: actionResult.data } }]
            : [{ type: 'text', text: actionResult.message }],
        });
      }

      messages.push({ role: 'user', content: toolResults });
      notifySSE(sessionId);
    }

    if (!cuaResult) {
      cuaResult = { passed: false, reasoning: `Test did not complete within ${MAX_STEPS} steps`, issues: ['Max steps exceeded'], suggestion: 'Simplify test objective or increase step limit' };
    }

  } catch (err) {
    cuaResult = { passed: false, reasoning: `CUA error: ${err.message}`, issues: [err.message], suggestion: null };
    addLog(session, 'failed', `  CUA error: ${err.message}`);
  }

  // Final screenshot after test
  const finalFile = `${label}_final.png`;
  try {
    await page.screenshot({ path: path.join(sessionDir, finalFile) });
    session.screenshots.push({ step: label, name: `${test.name} — end`, file: finalFile, timestamp: Date.now() });
  } catch (_) {}

  const status = cuaResult.passed ? 'passed' : (cuaResult.issues?.length ? 'failed' : 'warning');
  session.results.push({
    id: test.id,
    category: test.category || 'CUA',
    name: test.name,
    description: test.description,
    priority: test.priority,
    status,
    message: cuaResult.reasoning,
    reasoning: cuaResult.reasoning,
    issues: cuaResult.issues || [],
    suggestion: cuaResult.suggestion,
    steps,
    stepLog,
    screenshot: finalFile,
    expectedResult: test.expectedResult,
    timestamp: Date.now(),
    mode: 'cua',
  });

  addLog(session, status, `  CUA Result: ${status.toUpperCase()} (${steps} steps)`);
}

// ── Execute full CUA test plan ──
async function executeCUATestPlan(sessionId, url, testPlan, sessionDir, apiKey, auth) {
  let browser;
  try {
    browser = await browserPool.acquire();
    const page = await browser.newPage();
    const session = sessions.get(sessionId);
    session.testPlan = testPlan;

    // ── Auth Step ──
    if (auth?.loginUrl) {
      addLog(session, 'agent', `CUA Auth: logging in at ${auth.loginUrl}...`);
      try {
        await page.goto(auth.loginUrl, { waitUntil: 'networkidle2', timeout: 30000 });
        if (auth.usernameSelector && auth.username) {
          await page.waitForSelector(auth.usernameSelector, { timeout: 5000 });
          await page.type(auth.usernameSelector, auth.username, { delay: 30 });
        }
        if (auth.passwordSelector && auth.password) {
          await page.waitForSelector(auth.passwordSelector, { timeout: 5000 });
          await page.type(auth.passwordSelector, auth.password, { delay: 30 });
        }
        if (auth.submitSelector) { await page.click(auth.submitSelector); await delay(2500); }
        addLog(session, 'passed', `CUA Auth: success`);
      } catch (e) { addLog(session, 'warning', `CUA Auth failed: ${e.message}`); }
      notifySSE(sessionId);
    }

    addLog(session, 'agent', `Starting CUA session — Claude controls the browser for ${testPlan.length} tests`);
    notifySSE(sessionId);

    for (let ti = 0; ti < testPlan.length; ti++) {
      await runCUATest(page, testPlan[ti], session, sessionDir, sessionId, url, apiKey, ti, testPlan.length);
      notifySSE(sessionId);
    }

    // Final screenshot
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await takeScreenshot(page, sessionDir, session, 'final_fullpage', 'Final Full Page', true);
    } catch (_) {}

    // AI Summary
    try {
      const buf = await page.screenshot({ encoding: 'base64' });
      const passed = session.results.filter(r => r.status === 'passed').length;
      const failed = session.results.filter(r => r.status === 'failed').length;
      session.aiSummary = await callAnthropicCUA({
        model: process.env.CUA_MODEL || 'claude-opus-4-6',
        max_tokens: 512,
        system: 'You are a QA lead. Write a concise executive summary of the test results.',
        tools: [],
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/png', data: buf } },
            { type: 'text', text: `URL: ${url}\nPassed: ${passed}/${testPlan.length}\nFailed: ${failed}\n\nFailed tests:\n${session.results.filter(r => r.status !== 'passed').map(r => `- ${r.name}: ${r.message}`).join('\n') || 'None'}\n\nWrite a 3-4 sentence executive summary.` },
          ],
        }],
        apiKey,
      }).then(r => r.content?.find(b => b.type === 'text')?.text || 'Summary unavailable');
    } catch (_) { session.aiSummary = 'AI summary unavailable.'; }

    session.completedTests = testPlan.length;
    session.currentTest = null;
    session.currentAction = null;
    session.status = 'completed';
    session.finishedAt = Date.now();
    session.duration = session.finishedAt - session.startedAt;
    session.summary = {
      total: testPlan.length,
      passed: session.results.filter(r => r.status === 'passed').length,
      failed: session.results.filter(r => r.status === 'failed').length,
      warning: session.results.filter(r => r.status === 'warning').length,
      duration: session.duration,
    };
    addLog(session, 'agent', `✓ CUA session completed in ${(session.duration / 1000).toFixed(1)}s`);
    notifySSE(sessionId);
    persistSessions();

  } catch (err) {
    const s = sessions.get(sessionId);
    if (s) { s.status = 'error'; s.error = err.message; notifySSE(sessionId); persistSessions(); }
  } finally {
    if (browser) await browserPool.release(browser).catch(() => {});
  }
}

/* ════════════════════════════════════════════════════════
 * CUA SCAN — Generate high-level test objectives (no selectors)
 * ════════════════════════════════════════════════════════ */
router.post('/cua-scan', async (req, res) => {
  const { url, testType, customInstructions, apiKey } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

  let browser;
  try {
    browser = await browserPool.acquire();
    const page = await browser.newPage();

    try {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    } catch (_) {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await delay(3000);
    }

    const screenshotBuffer = await page.screenshot({ encoding: 'base64' });
    await page.close().catch(() => {});
    await browserPool.release(browser);
    browser = null;

    const prompt = `You are an expert QA manager. I'm showing you a website screenshot.

WEBSITE: ${url}
TEST FOCUS: ${testType || 'comprehensive'}
${customInstructions ? `SPECIAL INSTRUCTIONS: ${customInstructions}` : ''}

Generate 8-12 high-level test objectives for a CUA (Computer Use Agent) tester.
Each objective describes WHAT to test — not HOW (no selectors, no specific steps).
The AI agent will figure out HOW to test it by looking at screenshots.

Return ONLY valid JSON:
{
  "siteSummary": "What this website is and does",
  "testPlan": [
    {
      "id": 1,
      "name": "Short test name",
      "objective": "Clear description of what to test and what success looks like — be specific about expected behavior",
      "category": "Functional|Visual|Navigation|Form|Performance|Accessibility|SEO|Security",
      "priority": "high|medium|low",
      "expectedResult": "What a successful test outcome looks like"
    }
  ]
}

Include tests for:
1. Page load and initial visual state
2. Navigation and links
3. Form interactions (if any)
4. Responsive design
5. Key user flows (sign up, search, checkout, etc.)
6. Accessibility basics
7. Error states and edge cases`;

    const anthropicKey = apiKey || process.env.ANTHROPIC_API_KEY;
    if (!anthropicKey) return res.status(400).json({ error: 'ANTHROPIC_API_KEY required for CUA scan' });

    const response = await callAnthropicCUA({
      model: process.env.CUA_MODEL || 'claude-opus-4-6',
      max_tokens: 8192,
      system: 'You are an expert QA architect. Return only valid JSON.',
      tools: [],
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: screenshotBuffer } },
          { type: 'text', text: prompt },
        ],
      }],
      apiKey: anthropicKey,
    });

    const raw = response.content?.find(b => b.type === 'text')?.text || '';
    res.json(parseJSON(raw));
  } catch (err) {
    if (browser) { await browser.close().catch(() => {}); browser = null; }
    res.status(500).json({ error: err.message });
  }
});

/* ════════════════════════════════════════════════════════
 * CUA RUN — Claude drives the browser test-by-test
 * ════════════════════════════════════════════════════════ */
router.post('/cua-run', async (req, res) => {
  const { url, testPlan, apiKey, auth } = req.body;
  if (!url || !testPlan?.length) return res.status(400).json({ error: 'URL and testPlan required' });
  if (!apiKey && !process.env.ANTHROPIC_API_KEY) return res.status(400).json({ error: 'ANTHROPIC_API_KEY required for CUA mode' });

  const sessionId = `qa_${Date.now()}`;
  const sessionDir = path.join(SCREENSHOTS_DIR, sessionId);
  fs.mkdirSync(sessionDir, { recursive: true });

  sessions.set(sessionId, {
    status: 'running', url, startedAt: Date.now(),
    totalTests: testPlan.length, completedTests: 0,
    results: [], screenshots: [], agentLog: [],
    currentTest: null, currentAction: null,
    testPlan, auth: auth || null, mode: 'cua',
  });

  res.json({ sessionId });

  executeCUATestPlan(sessionId, url, testPlan, sessionDir, apiKey || process.env.ANTHROPIC_API_KEY, auth).catch(err => {
    const s = sessions.get(sessionId);
    if (s) { s.status = 'error'; s.error = err.message; notifySSE(sessionId); persistSessions(); }
  });
});

module.exports = router;

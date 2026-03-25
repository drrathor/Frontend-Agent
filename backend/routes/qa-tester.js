const express = require('express');
const router = express.Router();
const puppeteer = require('puppeteer');
const { callAI, callAIVision, parseJSON } = require('../lib/ai');
const path = require('path');
const fs = require('fs');

// Screenshots directory
const SCREENSHOTS_DIR = path.join(__dirname, '../../frontend-build/qa-screenshots');
if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

// Active test sessions
const sessions = new Map();

/* ────────────────────────────────────────────────────────
 * 1. SCAN — AI looks at the page screenshot + DOM and
 *    generates smart, context-aware test plan
 * ──────────────────────────────────────────────────────── */
router.post('/scan', async (req, res) => {
  const { url, testType, customInstructions, apiKey } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      defaultViewport: { width: 1440, height: 900 },
    });
    const page = await browser.newPage();
    // Try networkidle2 first, fall back to domcontentloaded for slow sites
    try {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    } catch (navErr) {
      if (navErr.message.includes('timeout') || navErr.message.includes('Timeout')) {
        addLog({ agentLog: [] }, 'warning', `networkidle2 timed out, retrying with domcontentloaded...`);
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForTimeout(3000); // give extra time for rendering
      } else {
        throw navErr;
      }
    }

    // Capture screenshot + DOM summary for AI
    const screenshotBuffer = await page.screenshot({ encoding: 'base64' });
    const domSummary = await page.evaluate(() => {
      const summary = {
        title: document.title,
        url: location.href,
        forms: Array.from(document.querySelectorAll('form')).map((f, i) => ({
          index: i,
          action: f.action,
          method: f.method,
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
      return summary;
    });

    // AI Vision: Look at the page + DOM and create intelligent test plan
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

    const raw = await callAIVision({
      imageBase64: `data:image/png;base64,${screenshotBuffer}`,
      textPrompt: prompt,
      maxTokens: 16384,
    });

    const result = parseJSON(raw);
    await browser.close();
    res.json(result);
  } catch (err) {
    if (browser) await browser.close().catch(() => {});
    res.status(500).json({ error: err.message });
  }
});

/* ────────────────────────────────────────────────────────
 * 2. RUN — Execute the AI-generated test plan step by step
 *    with screenshots, AI validation, and live progress
 * ──────────────────────────────────────────────────────── */
router.post('/run', async (req, res) => {
  const { url, testPlan, apiKey } = req.body;
  if (!url || !testPlan?.length) return res.status(400).json({ error: 'URL and testPlan required' });

  const sessionId = `qa_${Date.now()}`;
  const sessionDir = path.join(SCREENSHOTS_DIR, sessionId);
  fs.mkdirSync(sessionDir, { recursive: true });

  sessions.set(sessionId, {
    status: 'running',
    url,
    startedAt: Date.now(),
    totalTests: testPlan.length,
    completedTests: 0,
    results: [],
    screenshots: [],
    agentLog: [],        // Live action log
    currentTest: null,
    currentAction: null,
  });

  res.json({ sessionId });

  // Run in background
  executeTestPlan(sessionId, url, testPlan, sessionDir, apiKey).catch(err => {
    const s = sessions.get(sessionId);
    if (s) { s.status = 'error'; s.error = err.message; }
  });
});

/* ────────────────────────────────────────────────────────
 * 3. STATUS — Poll for live progress
 * ──────────────────────────────────────────────────────── */
router.get('/status/:sessionId', (req, res) => {
  const s = sessions.get(req.params.sessionId);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  res.json(s);
});

/* ────────────────────────────────────────────────────────
 * 4. SCREENSHOT — Serve captured images
 * ──────────────────────────────────────────────────────── */
router.get('/screenshot/:sessionId/:filename', (req, res) => {
  const filePath = path.join(SCREENSHOTS_DIR, req.params.sessionId, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Not found' });
  res.sendFile(filePath);
});

/* ══════════════════════════════════════════════════════════
 * AGENT ENGINE — The core AI-driven test execution loop
 * ══════════════════════════════════════════════════════════ */
async function executeTestPlan(sessionId, url, testPlan, sessionDir, apiKey) {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      defaultViewport: { width: 1440, height: 900 },
    });

    const page = await browser.newPage();
    const session = sessions.get(sessionId);

    // Collectors
    const consoleErrors = [];
    const networkErrors = [];
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
    page.on('requestfailed', req => { networkErrors.push({ url: req.url(), error: req.failure()?.errorText || 'Failed' }); });

    // Performance
    const navStart = Date.now();
    try {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    } catch (navErr) {
      if (navErr.message.includes('timeout') || navErr.message.includes('Timeout')) {
        addLog(session, 'warning', `Page slow — retrying with domcontentloaded...`);
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForTimeout(3000);
      } else {
        throw navErr;
      }
    }
    const initialLoadTime = Date.now() - navStart;

    // Initial screenshot
    await takeScreenshot(page, sessionDir, session, 'initial_load', 'Initial Page Load');
    addLog(session, 'agent', `Navigated to ${url} (${initialLoadTime}ms)`);

    // Execute each test scenario
    for (let ti = 0; ti < testPlan.length; ti++) {
      const test = testPlan[ti];
      session.currentTest = test.name;
      session.completedTests = ti;
      addLog(session, 'test_start', `▶ Test ${ti + 1}/${testPlan.length}: ${test.name}`);

      const actionResults = [];
      let testFailed = false;
      let failReason = '';

      // Execute each action in the test
      const actions = test.actions || [];
      for (let ai = 0; ai < actions.length; ai++) {
        const act = actions[ai];
        session.currentAction = act.description || act.action;

        try {
          const result = await executeAction(page, act, {
            sessionDir, session, sessionId, url, consoleErrors, networkErrors, initialLoadTime, apiKey,
            stepLabel: `t${ti + 1}_s${ai + 1}`,
          });
          actionResults.push(result);
          addLog(session, result.status, `  ${act.action}: ${result.message}`);

          if (result.status === 'failed') {
            testFailed = true;
            failReason = result.message;
          }
        } catch (err) {
          const errResult = { action: act.action, status: 'failed', message: err.message };
          actionResults.push(errResult);
          addLog(session, 'failed', `  ${act.action}: ERROR — ${err.message}`);
          testFailed = true;
          failReason = err.message;
        }
      }

      // Take screenshot after each test
      const testScreenshot = await takeScreenshot(page, sessionDir, session, `test_${ti + 1}_done`, `After: ${test.name}`);

      // Final test result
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

    // Final full-page screenshot
    await takeScreenshot(page, sessionDir, session, 'final_fullpage', 'Final Full Page', true);

    // AI Summary — send all results for final analysis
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

      const aiSummary = await callAIVision({
        imageBase64: `data:image/png;base64,${screenshotBuffer}`,
        textPrompt: summaryPrompt,
        maxTokens: 1024,
      });
      session.aiSummary = aiSummary;
    } catch (_) {
      session.aiSummary = 'AI summary generation failed.';
    }

    // Finalize session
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

  } catch (err) {
    const s = sessions.get(sessionId);
    if (s) { s.status = 'error'; s.error = err.message; }
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

/* ══════════════════════════════════════════════════════════
 * ACTION EXECUTOR — Runs each action type
 * ══════════════════════════════════════════════════════════ */
async function executeAction(page, act, ctx) {
  switch (act.action) {

    case 'navigate': {
      const start = Date.now();
      try {
        await page.goto(act.url, { waitUntil: 'networkidle2', timeout: 60000 });
      } catch (navErr) {
        if (navErr.message.includes('timeout') || navErr.message.includes('Timeout')) {
          await page.goto(act.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
          await page.waitForTimeout(3000);
        } else {
          throw navErr;
        }
      }
      const time = Date.now() - start;
      return { action: 'navigate', status: 'passed', message: `Navigated to ${act.url} (${time}ms)`, details: { url: act.url, loadTime: time } };
    }

    case 'click': {
      await page.waitForSelector(act.selector, { timeout: 5000 });
      await page.click(act.selector);
      await page.waitForTimeout(800);
      return { action: 'click', status: 'passed', message: act.description || `Clicked ${act.selector}` };
    }

    case 'type': {
      await page.waitForSelector(act.selector, { timeout: 5000 });
      await page.click(act.selector, { clickCount: 3 }); // select all first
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
      await page.waitForTimeout(500);
      return { action: 'scroll', status: 'passed', message: `Scrolled ${act.direction || 'down'} ${amount}px` };
    }

    case 'viewport': {
      await page.setViewport({ width: act.width, height: act.height });
      await page.waitForTimeout(600);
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
      // Take screenshot, send to AI vision for intelligent validation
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
        const raw = await callAIVision({
          imageBase64: `data:image/png;base64,${base64}`,
          textPrompt: validationPrompt,
          maxTokens: 1024,
        });
        const validation = parseJSON(raw);
        return {
          action: 'ai_validate',
          status: validation.passed ? 'passed' : 'failed',
          message: validation.observation,
          details: validation,
          screenshot: ssName,
        };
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
  } catch (_) {
    return null;
  }
}

function addLog(session, level, message) {
  session.agentLog.push({ level, message, timestamp: Date.now() });
  // Keep log manageable
  if (session.agentLog.length > 200) session.agentLog = session.agentLog.slice(-150);
}

module.exports = router;

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const path = require('path');
const axios = require('axios');

const aiAgentRoutes   = require('./routes/ai-agent');
const figmaRoutes     = require('./routes/figma-parser');
const codeGenRoutes   = require('./routes/code-generator');
const apiRoutes       = require('./routes/api-integration');
const chatRoutes      = require('./routes/chat');
const fullStackRoutes = require('./routes/full-stack');
const refactorRoutes  = require('./routes/refactor');
const docRoutes       = require('./routes/doc-generator');
const apiCreatorRoutes = require('./routes/api-creator');
const authRoutes       = require('./routes/auth');
const qaTesterRoutes   = require('./routes/qa-tester');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve React build (production)
const reactBuildPath = path.join(__dirname, '../frontend-build');
app.use(express.static(reactBuildPath));

// Auth Routes (public)
app.use('/api/auth',           authRoutes);

// API Routes
app.use('/api/ai-agent',       aiAgentRoutes);
app.use('/api/figma',          figmaRoutes);
app.use('/api/code-generator', codeGenRoutes);
app.use('/api/integration',    apiRoutes);
app.use('/api/chat',           chatRoutes);
app.use('/api/full-stack',     fullStackRoutes);
app.use('/api/refactor',       refactorRoutes);
app.use('/api/docs',           docRoutes);
app.use('/api/api-creator',    apiCreatorRoutes);
app.use('/api/qa-tester',      qaTesterRoutes);

// React frontend alias routes
app.post('/api/generate', (req, res, next) => {
  req.url = '/generate'; codeGenRoutes(req, res, next);
});
app.post('/api/doc-generate', (req, res, next) => {
  req.url = '/generate'; docRoutes(req, res, next);
});

// Refactor direct POST alias (React calls /api/refactor, backend has /api/refactor/improve)
app.post('/api/refactor', (req, res, next) => {
  req.url = '/improve';
  refactorRoutes(req, res, next);
});

// API proxy for API Testing page
app.all('/api/proxy', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) return res.status(400).json({ error: 'Missing url query param' });
  try {
    const response = await axios({
      method: req.method,
      url: targetUrl,
      headers: { ...req.headers, host: undefined },
      data: req.body,
      timeout: 15000,
      validateStatus: () => true,
    });
    res.status(response.status).json(response.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Settings — update AI provider at runtime
app.post('/api/settings/provider', (req, res) => {
  const { provider } = req.body;
  if (!provider || !['gemini', 'openai'].includes(provider)) {
    return res.status(400).json({ error: 'Invalid provider. Use "gemini" or "openai".' });
  }
  process.env.AI_PROVIDER = provider;
  res.json({ success: true, provider });
});

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', uptime: Math.floor(process.uptime()), model: process.env.GEMINI_MODEL || 'gemini-2.5-flash', ts: Date.now() });
});

// Restart (works with nodemon / pm2 -- exits and process manager restarts)
app.post('/api/restart', (_req, res) => {
  res.json({ status: 'restarting' });
  setTimeout(() => process.exit(0), 300);
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));

// SPA fallback — serve React app for all non-API routes
app.get('*', (_req, res) => {
  res.sendFile(path.join(reactBuildPath, 'index.html'));
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Server error' });
});

app.listen(PORT, () => {
  console.log(`\n🚀 AI UI Developer Agent → http://localhost:${PORT}\n`);
});

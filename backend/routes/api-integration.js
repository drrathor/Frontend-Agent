const express = require('express');
const router = express.Router();

// API Integration - helper for testing APIs
router.post('/test', async (req, res) => {
  try {
    const { url, method = 'GET', headers = {}, body } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'URL required' });
    }

    const options = {
      method: method.toUpperCase(),
      headers: { 'Content-Type': 'application/json', ...headers }
    };
    if (body && ['POST', 'PUT', 'PATCH'].includes(options.method)) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    const data = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(data);
    } catch {
      parsed = data;
    }

    res.json({
      status: response.status,
      statusText: response.statusText,
      data: parsed
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

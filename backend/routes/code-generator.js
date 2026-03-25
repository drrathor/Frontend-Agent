const express = require('express');
const router = express.Router();
const { callAI } = require('../lib/ai');

router.post('/generate', async (req, res) => {
  try {
    const { prompt, format } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt required' });

    const systemPrompt = `Generate COMPLETE ${format || 'HTML/CSS'} code. CRITICAL: Return the FULL code — from <!DOCTYPE html> to </html> for HTML. Every CSS rule must end with }; every HTML tag must be properly closed. Do NOT truncate. Output the complete file. No markdown, no explanation, only raw code.`;

    const code = await callAI({
      systemPrompt,
      prompt,
      maxTokens: 16384,
      temperature: 0.2,
    });

    res.json({ code, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message, success: false });
  }
});

module.exports = router;

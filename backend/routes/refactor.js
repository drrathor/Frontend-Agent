const express = require('express');
const router = express.Router();
const { callAI } = require('../lib/ai');

router.post('/improve', async (req, res) => {
  try {
    const { code, instruction, language, goal } = req.body;
    if (!code) return res.status(400).json({ error: 'Code is required' });

    const instr = instruction || (goal ? `Refactor for ${goal}` : 'Improve code quality');
    const prompt = `EXISTING CODE (${language || 'auto-detected'}):\n\`\`\`\n${code}\n\`\`\`\n\nINSTRUCTION: ${instr}\n\nReturn valid JSON only, no markdown fences:\n{"code":"<complete refactored code with \\n for newlines>","explanation":"<bullet-point summary of what changed and why>"}`;

    const raw = await callAI({
      systemPrompt: 'You are a senior software engineer. Refactor the provided code according to the instruction. Return ONLY valid JSON with keys "code" (complete refactored code) and "explanation" (concise bullet-point summary of changes). No markdown fences, no extra text.',
      prompt,
      maxTokens: 16384,
      temperature: 0.2,
      jsonMode: true,
    });

    let parsed;
    try {
      const clean = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
      parsed = JSON.parse(clean);
    } catch (_) {
      // Fallback: treat entire response as code
      parsed = { code: raw, explanation: '' };
    }

    res.json({ code: parsed.code || raw, explanation: parsed.explanation || '', success: true });
  } catch (err) {
    res.status(500).json({ error: err.message, success: false });
  }
});

router.post('/explain', async (req, res) => {
  try {
    const { code, language } = req.body;
    if (!code) return res.status(400).json({ error: 'Code is required' });

    const explanation = await callAI({
      systemPrompt: 'You are a senior software engineer. Explain code clearly for a developer. Cover: what it does, how it works, potential issues or improvements. Be concise and structured.',
      prompt: `Explain this ${language || ''} code:\n\n${code}`,
      maxTokens: 2048,
      temperature: 0.5,
    });

    res.json({ explanation, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message, success: false });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { callAI } = require('../lib/ai');

// Handle both POST /api/chat and POST /api/chat/message
async function handleChat(req, res) {
  try {
    // Frontend sends { messages: [{role, content}, ...] }
    // Fallback: { message: "string" }
    const { messages, message } = req.body;

    let prompt = '';
    let systemPrompt = 'You are a Senior Full-Stack Developer Assistant. Help with HTML, CSS, JavaScript, React, Vue, Angular, Node.js, APIs, databases, DevOps, and SDLC best practices. Be concise, helpful, and give code examples when relevant.';

    if (messages && Array.isArray(messages)) {
      // Build conversation — last message is the user query
      const history = messages
        .filter(m => m.content)
        .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n\n');
      prompt = history;
    } else if (message) {
      prompt = message;
    } else {
      return res.status(400).json({ error: 'Message required' });
    }

    const reply = await callAI({
      systemPrompt,
      prompt,
      maxTokens: 2048,
      temperature: 0.7,
    });

    // Return both `reply` and `response` so either field works
    res.json({ reply, response: reply, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message, success: false });
  }
}

router.post('/', handleChat);
router.post('/message', handleChat);

module.exports = router;

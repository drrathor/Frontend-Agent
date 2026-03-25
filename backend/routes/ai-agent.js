const express = require('express');
const multer = require('multer');
const router = express.Router();
const { callAIVision } = require('../lib/ai');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const FRAMEWORK_PROMPTS = {
  html:         'Convert this UI design to COMPLETE HTML and CSS. Return the FULL code from <!DOCTYPE html> to </html>. No markdown, no explanation, only raw code.',
  react:        'Convert this UI design to a COMPLETE React component with Tailwind CSS. Return the full component. No explanation, only code.',
  'vue 3':      'Convert this UI design to COMPLETE Vue 3 single-file component with Tailwind. Return the full component. No explanation, only code.',
  vue:          'Convert this UI design to COMPLETE Vue 3 single-file component with Tailwind. Return the full component. No explanation, only code.',
  tailwind:     'Convert this UI design to COMPLETE HTML with Tailwind CSS. Return the entire file from <!DOCTYPE html> to </html>. No explanation, only code.',
  'tailwindcss':'Convert this UI design to COMPLETE HTML with Tailwind CSS. Return the entire file from <!DOCTYPE html> to </html>. No explanation, only code.',
  bootstrap:    'Convert this UI design to COMPLETE HTML with Bootstrap 5. Return the entire file from <!DOCTYPE html> to </html>. No explanation, only code.',
  angular:      'Convert this UI design to COMPLETE Angular component (HTML + TypeScript + CSS). Return the full component. No explanation, only code.',
};

function getPrompt(framework) {
  const key = (framework || 'react').toLowerCase().replace(/[\s/]/g, '').replace(/css$/, '');
  return FRAMEWORK_PROMPTS[key] || FRAMEWORK_PROMPTS[key.replace('tailwind', '')] || FRAMEWORK_PROMPTS.html;
}

// POST /api/ai-agent/generate — multipart image upload → code
router.post('/generate', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Image file required' });

    const base64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const code = await callAIVision({ imageBase64: base64, textPrompt: getPrompt(req.body.framework) });
    res.json({ code, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message, success: false });
  }
});

// POST /api/ai-agent/figma-url — Figma URL → fetch image via Figma API → code
router.post('/figma-url', async (req, res) => {
  try {
    const { url, framework } = req.body;
    if (!url) return res.status(400).json({ error: 'Figma URL required' });

    const figmaToken = process.env.FIGMA_ACCESS_TOKEN || req.headers['x-figma-token'];

    const match = url.match(/figma\.com\/(file|design|make|proto)\/([a-zA-Z0-9]+)/);
    if (!match) return res.status(400).json({ error: 'Invalid Figma URL. Expected: https://www.figma.com/design/... or /file/... or /proto/...' });
    const fileKey = match[2];

    if (!figmaToken) {
      return res.status(400).json({
        error: 'Figma access token required. Add FIGMA_ACCESS_TOKEN in .env, or take a screenshot and use Upload Image instead.'
      });
    }

    const fileRes = await fetch(`https://api.figma.com/v1/files/${fileKey}`, {
      headers: { 'X-Figma-Token': figmaToken }
    });
    if (!fileRes.ok) {
      const err = await fileRes.json().catch(() => ({}));
      throw new Error(err.err || `Figma API error: ${fileRes.status} — check your Figma token`);
    }
    const fileData = await fileRes.json();

    let nodeIds = [];
    const nodeMatch = url.match(/node-id=([\w\-%]+)/);
    if (nodeMatch) {
      nodeIds = [decodeURIComponent(nodeMatch[1]).replace(/-/g, ':')];
    } else {
      for (const page of (fileData.document?.children || [])) {
        for (const frame of (page.children || [])) {
          if (['FRAME', 'COMPONENT', 'INSTANCE', 'RECTANGLE'].includes(frame.type)) {
            nodeIds.push(frame.id); break;
          }
        }
        if (nodeIds.length > 0) break;
      }
      if (!nodeIds.length && fileData.document?.id) nodeIds = [fileData.document.id];
    }

    const imgRes = await fetch(
      `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(nodeIds.join(','))}&format=png&scale=2`,
      { headers: { 'X-Figma-Token': figmaToken } }
    );
    if (!imgRes.ok) {
      const err = await imgRes.json().catch(() => ({}));
      throw new Error(err.err || `Figma Images API error: ${imgRes.status}`);
    }
    const imgData = await imgRes.json();
    const imageUrl = imgData.images?.[nodeIds[0]];
    if (!imageUrl) throw new Error('No image returned from Figma API');

    const imgFetch = await fetch(imageUrl);
    if (!imgFetch.ok) throw new Error('Failed to download design image from Figma');
    const buffer = await imgFetch.arrayBuffer();
    const base64 = `data:image/png;base64,${Buffer.from(buffer).toString('base64')}`;

    const code = await callAIVision({ imageBase64: base64, textPrompt: getPrompt(framework) });
    res.json({ code, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message, success: false });
  }
});

// POST /api/ai-agent/convert — legacy base64 image → code
router.post('/convert', async (req, res) => {
  try {
    const { imageBase64, format } = req.body;
    if (!imageBase64) return res.status(400).json({ error: 'Image required' });

    const code = await callAIVision({ imageBase64, textPrompt: getPrompt(format) });
    res.json({ code, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message, success: false });
  }
});

module.exports = router;

const express = require('express');
const multer = require('multer');
const router = express.Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Figma Parser - accepts image upload, returns base64 for AI processing
router.post('/upload', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image uploaded' });
    }
    const base64 = req.file.buffer.toString('base64');
    const mimeType = req.file.mimetype;
    res.json({ base64: `data:${mimeType};base64,${base64}`, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fetch design image from Figma URL
router.post('/fetch-from-url', async (req, res) => {
  try {
    const { figmaUrl } = req.body;
    const token = process.env.FIGMA_ACCESS_TOKEN || req.headers['x-figma-token'];

    if (!figmaUrl) {
      return res.status(400).json({ error: 'Figma URL required' });
    }

    // Parse file key from URL (file, design, make)
    const match = figmaUrl.match(/figma\.com\/(file|design|make)\/([a-zA-Z0-9]+)/);
    if (!match) {
      return res.status(400).json({
        error: 'Invalid Figma URL. Use: https://www.figma.com/file/... or design/... or make/...',
        fallback: 'Take screenshot of design and upload instead'
      });
    }
    const fileKey = match[2];

    // Parse node-id from URL if present (e.g. ?node-id=2149-388)
    const nodeMatch = figmaUrl.match(/node-id=([\d\-]+)/);
    let nodeIds = [];
    if (nodeMatch) {
      nodeIds = [nodeMatch[1].replace(/-/g, ':')];
    }

    if (!token) {
      return res.status(400).json({
        error: 'Figma token required. Add FIGMA_ACCESS_TOKEN in .env or in Settings.',
        fallback: 'Or take screenshot of Figma design and upload — works without token'
      });
    }

    // Get file structure
    const fileRes = await fetch(`https://api.figma.com/v1/files/${fileKey}`, {
      headers: { 'X-Figma-Token': token }
    });
    if (!fileRes.ok) {
      const err = await fileRes.json().catch(() => ({}));
      throw new Error(err.err || `Figma API: ${fileRes.status}`);
    }
    const fileData = await fileRes.json();

    // Get node IDs - use from URL or find first frame
    const doc = fileData.document;
    const pages = doc?.children || [];
    if (nodeIds.length === 0) {
      nodeIds = [];
    }
    if (nodeIds.length === 0) {
      for (const page of pages) {
        const frames = page.children || [];
        for (const frame of frames) {
          if (['FRAME', 'COMPONENT', 'INSTANCE', 'RECTANGLE'].includes(frame.type)) {
            nodeIds.push(frame.id);
            break;
          }
        }
        if (nodeIds.length > 0) break;
      }
      if (nodeIds.length === 0 && pages[0]?.children?.[0]) {
        nodeIds = [pages[0].children[0].id];
      }
      if (nodeIds.length === 0 && doc?.id) {
        nodeIds = [doc.id];
      }
    }

    // Get image URLs
    const idsParam = nodeIds.join(',');
    const imgRes = await fetch(
      `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(idsParam)}&format=png&scale=2`,
      { headers: { 'X-Figma-Token': token } }
    );
    if (!imgRes.ok) {
      const err = await imgRes.json().catch(() => ({}));
      throw new Error(err.err || `Figma Images API: ${imgRes.status}`);
    }
    const imgData = await imgRes.json();
    const imageUrl = imgData.images?.[nodeIds[0]];
    if (!imageUrl) {
      throw new Error('No image returned from Figma');
    }

    // Fetch image and convert to base64
    const imgFetch = await fetch(imageUrl);
    const buffer = await imgFetch.arrayBuffer();
    const base64 = Buffer.from(buffer).toString('base64');
    res.json({ base64: `data:image/png;base64,${base64}`, success: true });
  } catch (err) {
    res.status(500).json({
      error: err.message,
      fallback: 'Take screenshot of Figma design and upload — works without Figma token'
    });
  }
});

module.exports = router;

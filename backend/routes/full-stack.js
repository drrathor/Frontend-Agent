const express = require('express');
const router = express.Router();
const { callAI } = require('../lib/ai');

/* ── Repair truncated JSON by salvaging complete file entries ── */
function repairJSON(text) {
  // 1. Strip markdown fences
  let clean = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  // 2. Try direct parse first
  try { return JSON.parse(clean); } catch (_) {}

  // 3. Try extracting the largest { } block
  const fullMatch = clean.match(/^\{[\s\S]*\}$/);
  if (fullMatch) {
    try { return JSON.parse(fullMatch[0]); } catch (_) {}
  }

  // 4. Response was truncated — salvage complete file objects from the files array
  console.warn('[full-stack] JSON truncated — attempting repair...');

  // Pull out every complete file object: {"path":...,"content":...,"language":...,"description":...}
  const fileRegex = /\{\s*"path"\s*:\s*"([^"\\]*(\\.[^"\\]*)*)"\s*,\s*"content"\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*"language"\s*:\s*"([^"]*)"\s*,\s*"description"\s*:\s*"([^"]*)"\s*\}/g;
  const files = [];
  let m;
  while ((m = fileRegex.exec(clean)) !== null) {
    try {
      // Re-parse just this object to get proper unescaping
      const obj = JSON.parse(m[0]);
      files.push(obj);
    } catch (_) {
      files.push({ path: m[1], content: m[3].replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"'), language: m[4], description: m[5] });
    }
  }

  // Extract projectName and description from the truncated text
  const nameMatch  = clean.match(/"projectName"\s*:\s*"([^"]*)"/);
  const descMatch  = clean.match(/"description"\s*:\s*"([^"]*)"/);
  const envFMatch  = clean.match(/"envFrontend"\s*:\s*"([^"]*)"/);
  const envBMatch  = clean.match(/"envBackend"\s*:\s*"([^"]*)"/);

  if (files.length === 0) {
    throw new Error('AI response was too long and could not be repaired. Try a simpler app description or fewer features.');
  }

  console.log(`[full-stack] Repaired: salvaged ${files.length} files from truncated response.`);

  return {
    projectName:  nameMatch?.[1]  || 'generated-app',
    description:  descMatch?.[1]  || 'Generated full-stack application',
    files,
    envFrontend:  envFMatch?.[1]  || 'VITE_API_URL=http://localhost:3001',
    envBackend:   envBMatch?.[1]  || 'PORT=3001\nJWT_SECRET=change-me-in-production',
    setupSteps: [
      { step: 1, title: 'Install Frontend', commands: ['cd frontend', 'npm install', 'npm run dev'], note: '' },
      { step: 2, title: 'Install Backend',  commands: ['cd backend',  'npm install', 'npm start'],   note: '' },
    ],
    _repaired: true,
  };
}

router.post('/generate', async (req, res) => {
  try {
    const { prompt, frontend, backend, database, styling, auth } = req.body;
    if (!prompt) return res.status(400).json({ error: 'App description required' });

    const fe  = frontend || 'React';
    const be  = backend  || 'Node.js + Express';
    const db  = database || 'MongoDB';
    const css = styling  || 'Tailwind CSS';
    const au  = auth     || 'JWT';

    const frontendPackages = {
      'React':    '"react":"^18","react-dom":"^18","react-router-dom":"^6","axios":"^1"',
      'Vue 3':    '"vue":"^3","vue-router":"^4","axios":"^1","pinia":"^2"',
      'Next.js':  '"next":"^14","react":"^18","react-dom":"^18","axios":"^1"',
      'Angular':  '"@angular/core":"^17","@angular/router":"^17","@angular/forms":"^17"',
      'Svelte':   '"svelte":"^4","@sveltejs/vite-plugin-svelte":"^2","axios":"^1"',
      'HTML/CSS': '"vite":"^5"',
    };
    const backendPackages = {
      'Node.js + Express': '"express":"^4","cors":"^2","dotenv":"^16","bcryptjs":"^2","jsonwebtoken":"^9","mongoose":"^8"',
      'Python + FastAPI':  'fastapi uvicorn sqlalchemy python-dotenv bcrypt python-jose',
      'Python + Django':   'django djangorestframework django-cors-headers psycopg2-binary',
    };
    const dbPackages = {
      'MongoDB':    '"mongoose":"^8"',
      'PostgreSQL': '"pg":"^8","sequelize":"^6"',
      'MySQL':      '"mysql2":"^3","sequelize":"^6"',
      'SQLite':     '"better-sqlite3":"^9"',
      'Firebase':   '"firebase":"^10"',
      'None':       '',
    };

    const isNode   = be.includes('Node') || be.includes('Express');
    const isPython = be.includes('Python') || be.includes('FastAPI') || be.includes('Django');
    const useAuth  = au !== 'None';
    const useDB    = db !== 'None';

    const systemPrompt = `You are a world-class full-stack senior developer. Generate a COMPLETE, fully working web application. Return ONLY valid JSON — no markdown, no code fences, no explanation outside the JSON.

CRITICAL RULES FOR JSON OUTPUT:
- Every string value must be properly escaped: use \\n for newlines, \\\\ for backslashes, \\" for quotes inside strings
- Do NOT use actual newline characters inside JSON string values
- Keep file contents concise but complete — no TODO comments, no placeholders
- Finish the entire JSON object completely — never truncate mid-way

EXACT JSON STRUCTURE:
{
  "projectName": "kebab-case-name",
  "description": "one-sentence description",
  "files": [
    { "path": "relative/path/file.ext", "content": "complete file content with \\n for newlines", "language": "js", "description": "what this file does" }
  ],
  "envFrontend": "VITE_API_URL=http://localhost:3001",
  "envBackend": "PORT=3001\\nJWT_SECRET=change-me",
  "setupSteps": [
    { "step": 1, "title": "Install & Run", "commands": ["cd frontend && npm install && npm run dev", "cd backend && npm install && npm start"], "note": "Open two terminals" }
  ]
}`;

    const userPrompt = `APP: ${prompt}

STACK: Frontend=${fe}+${css} | Backend=${be} | DB=${db} | Auth=${au}

GENERATE THESE FILES (keep each file concise but complete):
1. frontend/package.json
2. frontend/index.html
3. frontend/src/main.${fe.includes('Vue') ? 'js' : 'jsx'}
4. frontend/src/App.${fe.includes('Vue') ? 'vue' : 'jsx'}
5. frontend/src/pages/Home.${fe.includes('Vue') ? 'vue' : 'jsx'}
${useAuth ? `6. frontend/src/pages/Login.${fe.includes('Vue') ? 'vue' : 'jsx'}
7. frontend/src/pages/Register.${fe.includes('Vue') ? 'vue' : 'jsx'}` : `6. frontend/src/pages/Dashboard.${fe.includes('Vue') ? 'vue' : 'jsx'}`}
8. frontend/src/services/api.js
${isNode ? `9. backend/package.json (include: ${(backendPackages[be] || '')},${(dbPackages[db] || '')})
10. backend/server.js
11. backend/routes/auth.js
${useDB ? `12. backend/models/${db === 'MongoDB' ? 'User.js' : 'index.js'}` : ''}
${useAuth ? '13. backend/middleware/auth.js' : ''}` : ''}
${isPython ? `9. backend/main.py
10. backend/requirements.txt` : ''}
14. README.md

REQUIREMENTS:
- Real working code, zero TODOs or placeholders
- All \\n in file content must be escaped as \\\\n in JSON
- Concise but functional — prioritize working over verbose
- ${css} styling, responsive design
- JWT auth protecting routes (if auth enabled)
- Proper CORS setup`;

    const text = await callAI({
      systemPrompt,
      prompt: userPrompt,
      maxTokens: 65536,   // max tokens for Gemini
      temperature: 0.2,
      jsonMode: true,
    });

    let result;
    try {
      result = repairJSON(text);
    } catch (parseErr) {
      console.error('[full-stack] Parse error:', parseErr.message, '| First 300 chars:', text.slice(0, 300));
      throw new Error('AI response was too long and got cut off. Please try a simpler app description (fewer features).');
    }

    if (!result.files || !Array.isArray(result.files) || result.files.length === 0) {
      throw new Error('AI did not generate any files. Please try again with a clearer description.');
    }

    res.json({ ...result, success: true });
  } catch (err) {
    console.error('[full-stack] Error:', err.message);
    res.status(500).json({ error: err.message, success: false });
  }
});

module.exports = router;

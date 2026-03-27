# AI UI Developer Agent

Senior UI Developer AI — Figma to HTML, Code Generator, Chat Assistant, API Testing.

## Features

- **Figma Import** — Paste Figma URL or upload screenshot → Same design output. Choose skill: HTML, React, Angular, Tailwind, Bootstrap, Vue
- **Code Generator** — Describe UI, get code
- **Chat Assistant** — Ask about UI, APIs, SDLC, testing
- **API Integration** — Test APIs

## Quick Start

```bash
cd ai-ui-developer-agent
npm install
npm start
```

Open http://localhost:3001

## API Key (Google Gemini — Free)

1. Get free key: https://aistudio.google.com/app/apikey
2. Add to `.env`: `GEMINI_API_KEY=your-key`
3. Or add in **Chat Assistant** page → Save

Gemini has a free tier — no billing required.

**Model not found?** Add to `.env`: `GEMINI_MODEL=gemini-2.0-flash`

## Figma URL

1. Paste Figma URL (e.g. `https://www.figma.com/design/...` or `make/...`) in Figma Import
2. Add Figma token in **Chat Assistant** or `.env`: `FIGMA_ACCESS_TOKEN=figd_...`
3. Click **Fetch** → design image loads → choose skill → **Convert to Code**

Or screenshot the Figma design and upload — works without token.

## Structure

```
ai-ui-developer-agent
├── frontend
│   ├── dashboard
│   ├── figma-import
│   ├── code-generator
│   └── chat-assistant
├── backend
│   ├── ai-agent
│   ├── figma-parser
│   ├── code-generator
│   └── api-integration
└── package.json
```

## Environment

Optional: `OPENAI_API_KEY=sk-...` for server-side API calls.
# AI-Agent
# Frontend-Agent
# Frontend-Agent

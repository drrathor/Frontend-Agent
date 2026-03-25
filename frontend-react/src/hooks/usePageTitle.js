import { useEffect } from 'react'

const BASE = 'AI UI Developer Agent'

const PAGE_TITLES = {
  '/': `${BASE} - Build Full-Stack Apps with AI`,
  '/login': `Sign In - ${BASE}`,
  '/signup': `Create Account - ${BASE}`,
  '/figma-import': `Figma to Code - Convert Designs to React, Vue, HTML | ${BASE}`,
  '/code-generator': `AI Code Generator - Generate React, Vue, Next.js Components | ${BASE}`,
  '/full-stack-generator': `Full Stack App Generator - Frontend + Backend + Database | ${BASE}`,
  '/chat-assistant': `AI Chat Assistant for Developers | ${BASE}`,
  '/api-testing': `REST API Testing Tool - Test GET, POST, PUT, DELETE | ${BASE}`,
  '/code-refactor': `AI Code Refactor - Clean, Optimize & Explain Code | ${BASE}`,
  '/doc-generator': `AI Documentation Generator - README, JSDoc, API Docs | ${BASE}`,
  '/api-creator': `API Structure Creator - Design REST APIs with JSON Schema | ${BASE}`,
  '/history': `Generation History | ${BASE}`,
  '/settings': `Settings | ${BASE}`,
}

export default function usePageTitle(path) {
  useEffect(() => {
    document.title = PAGE_TITLES[path] || BASE
  }, [path])
}

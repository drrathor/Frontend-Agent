const express = require('express');
const router = express.Router();
const { callAI } = require('../lib/ai');

router.post('/generate', async (req, res) => {
  try {
    const { code, type, projectName, extra } = req.body;
    if (!code) return res.status(400).json({ error: 'Code or description is required' });

    const docType = type || 'readme';

    const prompts = {
      readme: `Generate a professional, complete README.md for this project.
${projectName ? `Project name: ${projectName}` : ''}

Code/Description:
${code}

Include: Overview, Features, Tech Stack, Prerequisites, Installation, Configuration, API Endpoints, Usage, Project Structure, Contributing, License. Use proper Markdown. Ready to publish on GitHub.`,

      apidocs: `Generate comprehensive API documentation for this backend code.

Code:
${code}

Format as Markdown with: Base URL, Authentication, Endpoints (method, path, description, request/response bodies, error responses), Error Codes table.`,

      jsdoc: `Add complete JSDoc comments to ALL functions, classes, and exports in this code.

Code:
${code}

Rules: Add @param, @returns, @throws, @example for every function. Keep all existing code exactly as-is — only add JSDoc comments. Return the complete code with JSDoc added — no markdown fences.`,

      changelog: `Generate a professional CHANGELOG.md for this project.

Code/Description:
${code}
${extra ? `Recent changes: ${extra}` : ''}

Follow "Keep a Changelog" format. Include [Unreleased] and [1.0.0] - ${new Date().toISOString().split('T')[0]} sections.`,

      tests: `Generate comprehensive unit tests for this code.

Code:
${code}

Rules: Detect the framework (Jest, Vitest, Mocha, Pytest) or default to Jest. Write tests for ALL exported functions/components. Include happy path, edge cases, error cases. Mock external dependencies. Return only the test file code — no explanation.`,
    };

    const doc = await callAI({
      prompt: prompts[docType] || prompts.readme,
      maxTokens: 8192,
      temperature: 0.3,
    });

    res.json({ doc, type: docType, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message, success: false });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { callAI, parseJSON } = require('../lib/ai');

// POST /api/api-creator/generate — AI generates full API JSON structure from description
router.post('/generate', async (req, res) => {
  try {
    const { description, apiKey, endpoints } = req.body;

    if (!description && (!endpoints || endpoints.length === 0)) {
      return res.status(400).json({ error: 'Provide a description or at least one endpoint' });
    }

    const systemPrompt = `You are an expert API architect. Generate a complete, production-ready REST API structure in JSON format.

Return ONLY valid JSON with this exact structure:
{
  "apiName": "string",
  "baseUrl": "/api/v1",
  "version": "1.0.0",
  "description": "string",
  "auth": {
    "type": "bearer|apiKey|none",
    "headerName": "Authorization",
    "description": "string"
  },
  "endpoints": [
    {
      "method": "GET|POST|PUT|PATCH|DELETE",
      "path": "/resource",
      "summary": "string",
      "description": "string",
      "auth": true,
      "headers": { "Content-Type": "application/json" },
      "queryParams": [
        { "name": "string", "type": "string|number|boolean", "required": false, "description": "string", "example": "value" }
      ],
      "pathParams": [
        { "name": "id", "type": "string", "required": true, "description": "string", "example": "123" }
      ],
      "requestBody": {
        "contentType": "application/json",
        "schema": {
          "type": "object",
          "properties": {
            "fieldName": { "type": "string", "required": true, "description": "string", "example": "value" }
          }
        },
        "example": {}
      },
      "responses": [
        {
          "status": 200,
          "description": "Success",
          "schema": {
            "type": "object",
            "properties": {}
          },
          "example": {}
        },
        {
          "status": 400,
          "description": "Bad request",
          "example": { "error": "message" }
        }
      ]
    }
  ],
  "models": [
    {
      "name": "ModelName",
      "description": "string",
      "fields": [
        { "name": "id", "type": "string", "required": true, "description": "string", "example": "uuid" }
      ]
    }
  ],
  "errorCodes": [
    { "status": 400, "code": "BAD_REQUEST", "description": "Invalid input" },
    { "status": 401, "code": "UNAUTHORIZED", "description": "Missing or invalid auth" },
    { "status": 404, "code": "NOT_FOUND", "description": "Resource not found" },
    { "status": 500, "code": "SERVER_ERROR", "description": "Internal server error" }
  ]
}

Rules:
- Include realistic example values for all fields
- Generate proper request/response bodies with all needed fields
- Include all CRUD endpoints where appropriate
- Add proper error responses (400, 401, 404, 500)
- Make field types specific (string, number, boolean, array, object)
- Include pagination for list endpoints (page, limit, total)
- Add timestamps (createdAt, updatedAt) to models`;

    let prompt = '';
    if (description) {
      prompt = `Create a complete REST API structure for: ${description}`;
    }
    if (endpoints && endpoints.length > 0) {
      prompt += `\n\nUser has also defined these custom endpoints to include:\n${JSON.stringify(endpoints, null, 2)}`;
    }

    const raw = await callAI({
      prompt,
      systemPrompt,
      apiKey,
      jsonMode: true,
      temperature: 0.3,
    });

    const result = parseJSON(raw);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

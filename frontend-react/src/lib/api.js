import axios from 'axios'

const BASE = '/api'

const getApiKey = () => localStorage.getItem('gemini-api-key') || ''

export const api = {
  generateCode: (data) =>
    axios.post(`${BASE}/generate`, { ...data, apiKey: getApiKey() }),

  generateFromImage: (formData) =>
    axios.post(`${BASE}/ai-agent/generate`, formData, {
      headers: { 'x-api-key': getApiKey(), 'Content-Type': 'multipart/form-data' }
    }),

  generateFullStack: (data) =>
    axios.post(`${BASE}/full-stack/generate`, { ...data }, {
      headers: { 'x-api-key': getApiKey() }
    }),

  chat: (messages, model) =>
    axios.post(`${BASE}/chat`, { messages, model, apiKey: getApiKey() }),

  refactorCode: (code, language, instructions) =>
    axios.post(`${BASE}/refactor/improve`, { code, language, instructions, apiKey: getApiKey() }),

  explainCode: (code, language) =>
    axios.post(`${BASE}/refactor/explain`, { code, language, apiKey: getApiKey() }),

  generateDocs: (code, language, docType) =>
    axios.post(`${BASE}/doc-generator/generate`, { code, language, docType, apiKey: getApiKey() }),

  health: () => axios.get(`${BASE}/health`),
}

// History helpers
export const history = {
  getAll: () => JSON.parse(localStorage.getItem('ai-ui-history') || '[]'),
  add: (item) => {
    const all = history.getAll()
    all.unshift({ ...item, id: Date.now(), date: new Date().toISOString() })
    localStorage.setItem('ai-ui-history', JSON.stringify(all.slice(0, 100)))
  },
  clear: () => localStorage.removeItem('ai-ui-history'),
  remove: (id) => {
    const all = history.getAll().filter(h => h.id !== id)
    localStorage.setItem('ai-ui-history', JSON.stringify(all))
  }
}
